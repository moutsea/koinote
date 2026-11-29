package server

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/http/httptest"
	"os"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

func configActivationInput(t *testing.T) configSnapshotCreateInput {
	t.Helper()
	envelope, err := json.Marshal(map[string]any{
		"version": 1, "kdf": "PBKDF2-SHA-256", "iterations": 310000,
		"salt":       base64.StdEncoding.EncodeToString(make([]byte, 16)),
		"iv":         base64.StdEncoding.EncodeToString(make([]byte, 12)),
		"ciphertext": base64.StdEncoding.EncodeToString([]byte("private-config-file-content")),
	})
	if err != nil {
		t.Fatal(err)
	}
	return configSnapshotCreateInput{Name: "private-config-name.env", FileCount: 7, EnvelopeVersion: 1, Envelope: string(envelope)}
}

type configActivationResponse struct {
	Snapshot configSnapshotSummary `json:"snapshot"`
	Token    string                `json:"token"`
	Code     string                `json:"code"`
}

func configActivationHTTP(t *testing.T, server *httptest.Server, cookie *http.Cookie, method, path string, body any, status int) configActivationResponse {
	t.Helper()
	response := requestMCPTokenAPI(t, server.Client(), method, server.URL+path, cookie, body)
	defer response.Body.Close()
	if response.StatusCode != status {
		t.Fatalf("%s %s status=%d, want=%d", method, path, response.StatusCode, status)
	}
	var result configActivationResponse
	if err := json.NewDecoder(response.Body).Decode(&result); err != nil {
		t.Fatal(err)
	}
	return result
}

func configActivationFacts(t *testing.T, pool *pgxpool.Pool, userID int) map[productMilestone]time.Time {
	t.Helper()
	rows, err := pool.Query(context.Background(), `SELECT event_name, occurred_at, client IS NULL AND share_source_key IS NULL FROM product_milestones WHERE user_id=$1 AND event_name IN ('config_first_snapshot','config_first_agent_sync')`, userID)
	if err != nil {
		t.Fatal(err)
	}
	defer rows.Close()
	facts := make(map[productMilestone]time.Time)
	for rows.Next() {
		var event productMilestone
		var at time.Time
		var noAttributes bool
		if err := rows.Scan(&event, &at, &noAttributes); err != nil {
			t.Fatal(err)
		}
		if _, duplicate := facts[event]; duplicate || !noAttributes {
			t.Fatalf("duplicate event or unexpected attributes on %s", event)
		}
		facts[event] = at
	}
	if err := rows.Err(); err != nil {
		t.Fatal(err)
	}
	return facts
}

func waitConfigActivationFacts(t *testing.T, pool *pgxpool.Pool, userID, count int) map[productMilestone]time.Time {
	t.Helper()
	deadline := time.Now().Add(4 * time.Second)
	for {
		facts := configActivationFacts(t, pool, userID)
		if len(facts) == count {
			return facts
		}
		if time.Now().After(deadline) {
			t.Fatalf("config facts=%v, want %d events", facts, count)
		}
		time.Sleep(10 * time.Millisecond)
	}
}

func assertNoConfigActivation(t *testing.T, pool *pgxpool.Pool, userID int) {
	t.Helper()
	// Observe a quiet interval so an accidentally scheduled async write can surface.
	deadline := time.Now().Add(250 * time.Millisecond)
	for {
		if facts := configActivationFacts(t, pool, userID); len(facts) != 0 {
			t.Fatalf("unsuccessful action recorded facts: %v", facts)
		}
		if time.Now().After(deadline) {
			return
		}
		time.Sleep(10 * time.Millisecond)
	}
}

func seedConfigActivationSnapshot(t *testing.T, pool *pgxpool.Pool, userID int) string {
	t.Helper()
	input := configActivationInput(t)
	var id string
	if err := pool.QueryRow(context.Background(), `INSERT INTO config_snapshots(user_id,name,file_count,bytes,envelope_version,envelope) VALUES($1,$2,$3,$4,$5,$6) RETURNING snapshot_id::text`, userID, input.Name, input.FileCount, len(input.Envelope), input.EnvelopeVersion, []byte(input.Envelope)).Scan(&id); err != nil {
		t.Fatal(err)
	}
	return id
}

func TestConfigActivationLifecycleHTTP(t *testing.T) {
	app, server := activationTestApp(t)
	ctx := context.Background()
	for _, tier := range []string{membershipTierFree, membershipTierLifetime} {
		t.Run(tier, func(t *testing.T) {
			user := seedMCPUser(t, app.db, app, tier)
			other := seedMCPUser(t, app.db, app, membershipTierFree)
			cookie := mcpSessionCookie(app, user.AuthUserID)
			input := configActivationInput(t)
			created := configActivationHTTP(t, server, cookie, "POST", "/api/config-snapshots", input, 201)
			first := waitConfigActivationFacts(t, app.db, user.ID, 1)
			if first[milestoneConfigFirstSnapshot].IsZero() {
				t.Fatal("creation did not record snapshot event")
			}
			status := 201
			if tier == membershipTierFree {
				status = 409
			}
			repeat := configActivationHTTP(t, server, cookie, "POST", "/api/config-snapshots", input, status)
			if tier == membershipTierFree && repeat.Code != "config_snapshot_limit" {
				t.Fatalf("wrong free quota error: %s", repeat.Code)
			}
			path := "/api/config-snapshots/" + created.Snapshot.SnapshotID
			input.Revision = 1
			updated := configActivationHTTP(t, server, cookie, "PUT", path, input, 200)
			if updated.Snapshot.Revision != 2 {
				t.Fatal("update did not advance revision")
			}
			endpoint := path + "/agent-sync"
			grant := configActivationHTTP(t, server, cookie, "POST", endpoint, map[string]int{"revision": 2}, 201)
			facts := waitConfigActivationFacts(t, app.db, user.ID, 2)
			if !facts[milestoneConfigFirstSnapshot].Equal(first[milestoneConfigFirstSnapshot]) || facts[milestoneConfigFirstAgentSync].IsZero() {
				t.Fatal("first creation time or sync event incorrect")
			}
			// Issuance alone is observed, before any token download or MCP call.
			configActivationHTTP(t, server, cookie, "POST", endpoint, map[string]int{"revision": 2}, 201)
			configActivationHTTP(t, server, mcpSessionCookie(app, other.AuthUserID), "DELETE", endpoint, nil, 404)
			client := &http.Client{Transport: mcpBearerTransport{token: grant.Token, base: server.Client().Transport}, Timeout: time.Second}
			response, err := client.Get(server.URL + "/api/config-sync/envelope")
			if err != nil {
				t.Fatal(err)
			}
			data, err := io.ReadAll(response.Body)
			response.Body.Close()
			if err != nil || response.StatusCode != 200 || string(data) != input.Envelope {
				t.Fatalf("free/member download status=%d, err=%v", response.StatusCode, err)
			}
			var stored string
			if err := app.db.QueryRow(ctx, `SELECT json_agg(m)::text FROM product_milestones m WHERE user_id=$1`, user.ID).Scan(&stored); err != nil {
				t.Fatal(err)
			}
			for _, secret := range []string{input.Name, input.Envelope, grant.Token, base64.StdEncoding.EncodeToString([]byte("private-config-file-content"))} {
				if strings.Contains(stored, secret) {
					t.Fatal("private configuration data entered analytics")
				}
			}
			configActivationHTTP(t, server, cookie, "DELETE", endpoint, nil, 200)
			response, err = client.Get(server.URL + "/api/config-sync/envelope")
			if err != nil {
				t.Fatal(err)
			}
			response.Body.Close()
			if response.StatusCode != 401 {
				t.Fatalf("revoked token status=%d", response.StatusCode)
			}
			grant = configActivationHTTP(t, server, cookie, "POST", endpoint, map[string]int{"revision": 2}, 201)
			hash := sha256.Sum256([]byte(grant.Token))
			if _, err := app.db.Exec(ctx, `UPDATE config_sync_grants SET expires_at=now()-interval '1 second' WHERE token_hash=$1`, hash[:]); err != nil {
				t.Fatal(err)
			}
			client.Transport = mcpBearerTransport{token: grant.Token, base: server.Client().Transport}
			response, err = client.Get(server.URL + "/api/config-sync/envelope")
			if err != nil {
				t.Fatal(err)
			}
			response.Body.Close()
			if response.StatusCode != 401 {
				t.Fatalf("expired token status=%d", response.StatusCode)
			}
			configActivationHTTP(t, server, cookie, "DELETE", path+"?revision=2", nil, 200)
			configActivationHTTP(t, server, cookie, "POST", "/api/config-snapshots", input, 201)
			time.Sleep(100 * time.Millisecond)
			for event, at := range configActivationFacts(t, app.db, user.ID) {
				if !at.Equal(facts[event]) {
					t.Fatalf("repeat/update/recreate changed %s time", event)
				}
			}
			assertNoConfigActivation(t, app.db, other.ID)
			if len(activationFacts(t, app.db, user.ID)) != 0 {
				t.Fatal("config authorization counted as document MCP activation")
			}
			configActivationHTTP(t, server, cookie, "DELETE", "/api/account", map[string]string{"confirmation": user.Email}, 200)
			var remaining int
			if err := app.db.QueryRow(ctx, `SELECT (SELECT count(*) FROM product_milestones WHERE user_id=$1)+(SELECT count(*) FROM config_snapshots WHERE user_id=$1)+(SELECT count(*) FROM config_sync_grants WHERE user_id=$1)`, user.ID).Scan(&remaining); err != nil || remaining != 0 {
				t.Fatalf("account cascade remaining=%d, err=%v", remaining, err)
			}
		})
	}
}

func TestConfigActivationExistingSnapshotUpdateHTTP(t *testing.T) {
	app, server := activationTestApp(t)
	user := seedMCPUser(t, app.db, app, membershipTierFree)
	cookie := mcpSessionCookie(app, user.AuthUserID)
	id := seedConfigActivationSnapshot(t, app.db, user.ID)
	input := configActivationInput(t)
	input.Revision = 1
	configActivationHTTP(t, server, cookie, "PUT", "/api/config-snapshots/"+id, input, 200)
	assertNoConfigActivation(t, app.db, user.ID)
	configActivationHTTP(t, server, cookie, "POST", "/api/config-snapshots/"+id+"/agent-sync", map[string]int{"revision": 2}, 201)
	facts := waitConfigActivationFacts(t, app.db, user.ID, 1)
	if facts[milestoneConfigFirstAgentSync].IsZero() {
		t.Fatal("existing free snapshot did not record sync authorization")
	}
}

func TestConfigActivationRejectedSnapshotHTTP(t *testing.T) {
	app, server := activationTestApp(t)
	app.cfg.ImageQuotaBytes = 1
	for _, name := range []string{"anonymous", "invalid envelope", "invalid name", "invalid file count", "second free snapshot", "rate limit", "storage quota"} {
		t.Run(name, func(t *testing.T) {
			user := seedMCPUser(t, app.db, app, membershipTierFree)
			cookie := mcpSessionCookie(app, user.AuthUserID)
			input := configActivationInput(t)
			status := 400
			switch name {
			case "anonymous":
				cookie, status = nil, 401
			case "invalid envelope":
				input.Envelope = "{}"
			case "invalid name":
				input.Name = ""
			case "invalid file count":
				input.FileCount = 0
			case "second free snapshot":
				seedConfigActivationSnapshot(t, app.db, user.ID)
				status = 409
			case "rate limit":
				for range configSnapshotWriteLimit {
					app.rateLimit().allow("config-snapshot-write:"+strconv.Itoa(user.ID), configSnapshotWriteLimit, time.Minute)
				}
				status = 429
			case "storage quota":
				status = 409
			}
			result := configActivationHTTP(t, server, cookie, "POST", "/api/config-snapshots", input, status)
			if name == "storage quota" && result.Code != "config_snapshot_quota_exceeded" {
				t.Fatalf("wrong capacity error: %s", result.Code)
			}
			assertNoConfigActivation(t, app.db, user.ID)
		})
	}
}

func TestConfigActivationRejectedGrantHTTP(t *testing.T) {
	app, server := activationTestApp(t)
	ctx := context.Background()
	for _, name := range []string{"anonymous", "other account", "invalid id", "invalid revision", "stale revision", "expired session", "rate limit", "active grant limit"} {
		t.Run(name, func(t *testing.T) {
			user := seedMCPUser(t, app.db, app, membershipTierFree)
			other := seedMCPUser(t, app.db, app, membershipTierFree)
			cookie := mcpSessionCookie(app, user.AuthUserID)
			id := seedConfigActivationSnapshot(t, app.db, user.ID)
			body := map[string]int{"revision": 1}
			status := 400
			switch name {
			case "anonymous":
				cookie, status = nil, 401
			case "other account":
				cookie, status = mcpSessionCookie(app, other.AuthUserID), 404
			case "invalid id":
				id = "invalid"
			case "invalid revision":
				body["revision"] = 0
			case "stale revision":
				body["revision"], status = 2, 409
			case "expired session":
				if _, err := app.db.Exec(ctx, `UPDATE users SET session_version=session_version+1 WHERE id=$1`, user.ID); err != nil {
					t.Fatal(err)
				}
				status = 401
			case "rate limit":
				for range 10 {
					app.rateLimit().allow("config-sync-create:"+strconv.Itoa(user.ID), 10, time.Minute)
				}
				status = 429
			case "active grant limit":
				for i := range configSyncMaxActive {
					hash := sha256.Sum256([]byte(fmt.Sprintf("fixture-%d-%d", user.ID, i)))
					if _, err := app.db.Exec(ctx, `INSERT INTO config_sync_grants(token_hash,user_id,snapshot_id,revision,expires_at,session_version) VALUES($1,$2,$3,1,now()+interval '30 minutes',1)`, hash[:], user.ID, id); err != nil {
						t.Fatal(err)
					}
				}
				status = 429
			}
			configActivationHTTP(t, server, cookie, "POST", "/api/config-snapshots/"+id+"/agent-sync", body, status)
			assertNoConfigActivation(t, app.db, user.ID)
			assertNoConfigActivation(t, app.db, other.ID)
		})
	}
}

func TestConfigActivationCommitFailureHTTP(t *testing.T) {
	app, server := activationTestApp(t)
	ctx := context.Background()
	for _, table := range []string{"config_snapshots", "config_sync_grants"} {
		t.Run(table, func(t *testing.T) {
			user := seedMCPUser(t, app.db, app, membershipTierFree)
			path := "/api/config-snapshots"
			var input any = configActivationInput(t)
			if table == "config_sync_grants" {
				path += "/" + seedConfigActivationSnapshot(t, app.db, user.ID) + "/agent-sync"
				input = map[string]int{"revision": 1}
			}
			_, err := app.db.Exec(ctx, fmt.Sprintf(`
				CREATE FUNCTION config_activation_rollback() RETURNS trigger LANGUAGE plpgsql AS $$
				BEGIN RAISE EXCEPTION 'forced config commit failure'; END $$;
				CREATE CONSTRAINT TRIGGER config_activation_rollback AFTER INSERT ON %s
				DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.user_id=%d)
				EXECUTE FUNCTION config_activation_rollback();`, table, user.ID))
			if err != nil {
				t.Fatal(err)
			}
			t.Cleanup(func() {
				if _, err := app.db.Exec(ctx, fmt.Sprintf(`DROP TRIGGER config_activation_rollback ON %s; DROP FUNCTION config_activation_rollback()`, table)); err != nil {
					t.Error(err)
				}
			})
			configActivationHTTP(t, server, mcpSessionCookie(app, user.AuthUserID), "POST", path, input, 500)
			var count int
			if err := app.db.QueryRow(ctx, "SELECT count(*) FROM "+table+" WHERE user_id=$1", user.ID).Scan(&count); err != nil || count != 0 {
				t.Fatalf("rolled-back rows=%d, err=%v", count, err)
			}
			assertNoConfigActivation(t, app.db, user.ID)
		})
	}
}

func TestConfigActivationAnalyticsFailureHTTP(t *testing.T) {
	app, server := activationTestApp(t)
	ctx := context.Background()
	user := seedMCPUser(t, app.db, app, membershipTierFree)
	_, err := app.db.Exec(ctx, fmt.Sprintf(`
		CREATE FUNCTION config_activation_reject() RETURNS trigger LANGUAGE plpgsql AS $$
		BEGIN RAISE EXCEPTION 'private-config-error-token-envelope'; END $$;
		CREATE TRIGGER config_activation_reject BEFORE INSERT ON product_milestones
		FOR EACH ROW WHEN (NEW.user_id=%d AND NEW.event_name IN ('config_first_snapshot','config_first_agent_sync'))
		EXECUTE FUNCTION config_activation_reject();`, user.ID))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if _, err := app.db.Exec(ctx, `DROP TRIGGER config_activation_reject ON product_milestones; DROP FUNCTION config_activation_reject()`); err != nil {
			t.Error(err)
		}
	})
	logFile, err := os.CreateTemp(t.TempDir(), "config-activation-log")
	if err != nil {
		t.Fatal(err)
	}
	originalLog := log.Writer()
	log.SetOutput(logFile)
	t.Cleanup(func() { log.SetOutput(originalLog); logFile.Close() })
	cookie := mcpSessionCookie(app, user.AuthUserID)
	input := configActivationInput(t)
	created := configActivationHTTP(t, server, cookie, "POST", "/api/config-snapshots", input, 201)
	grant := configActivationHTTP(t, server, cookie, "POST", "/api/config-snapshots/"+created.Snapshot.SnapshotID+"/agent-sync", map[string]int{"revision": 1}, 201)
	var count int
	if err := app.db.QueryRow(ctx, `SELECT (SELECT count(*) FROM config_snapshots WHERE user_id=$1)+(SELECT count(*) FROM config_sync_grants WHERE user_id=$1)`, user.ID).Scan(&count); err != nil || count != 2 {
		t.Fatalf("business rows=%d, err=%v", count, err)
	}
	deadline := time.Now().Add(4 * time.Second)
	for {
		data, err := os.ReadFile(logFile.Name())
		if err != nil {
			t.Fatal(err)
		}
		for _, secret := range []string{"private-config-error", input.Name, input.Envelope, grant.Token} {
			if bytes.Contains(data, []byte(secret)) {
				t.Fatal("analytics logged private data")
			}
		}
		if bytes.Contains(data, []byte("product activation config_first_snapshot: write_failed")) && bytes.Contains(data, []byte("product activation config_first_agent_sync: write_failed")) {
			break
		}
		if time.Now().After(deadline) {
			t.Fatal("missing safe analytics failure logs")
		}
		time.Sleep(10 * time.Millisecond)
	}
	assertNoConfigActivation(t, app.db, user.ID)
}

func TestConfigActivationTimeoutHTTP(t *testing.T) {
	app, server := activationTestApp(t)
	user := seedMCPUser(t, app.db, app, membershipTierLifetime)
	cookie := mcpSessionCookie(app, user.AuthUserID)
	ctx := context.Background()
	tx, err := app.db.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer tx.Rollback(ctx)
	if _, err := tx.Exec(ctx, `LOCK TABLE product_milestones IN ACCESS EXCLUSIVE MODE`); err != nil {
		t.Fatal(err)
	}
	server.Client().Timeout = time.Second
	input := configActivationInput(t)
	created := configActivationHTTP(t, server, cookie, "POST", "/api/config-snapshots", input, 201)
	path := "/api/config-snapshots/" + created.Snapshot.SnapshotID + "/agent-sync"
	configActivationHTTP(t, server, cookie, "POST", path, map[string]int{"revision": 1}, 201)
	// Hold the lock beyond both writers' two-second deadlines.
	time.Sleep(2500 * time.Millisecond)
	if err := tx.Rollback(ctx); err != nil {
		t.Fatal(err)
	}
	assertNoConfigActivation(t, app.db, user.ID)
	configActivationHTTP(t, server, cookie, "POST", path, map[string]int{"revision": 1}, 201)
	configActivationHTTP(t, server, cookie, "POST", "/api/config-snapshots", input, 201)
	waitConfigActivationFacts(t, app.db, user.ID, 2)
}

func TestConfigActivationConcurrentHTTP(t *testing.T) {
	app, server := activationTestApp(t)
	user := seedMCPUser(t, app.db, app, membershipTierLifetime)
	cookie := mcpSessionCookie(app, user.AuthUserID)
	concurrent := func(path string, input any) map[int]int {
		t.Helper()
		body, err := json.Marshal(input)
		if err != nil {
			t.Fatal(err)
		}
		results := make(chan int, 8)
		errors := make(chan error, 8)
		var wg sync.WaitGroup
		for range 8 {
			wg.Add(1)
			go func() {
				defer wg.Done()
				req, err := http.NewRequest("POST", server.URL+path, bytes.NewReader(body))
				if err != nil {
					errors <- err
					return
				}
				req.Header.Set("Content-Type", "application/json")
				req.AddCookie(cookie)
				response, err := server.Client().Do(req)
				if err != nil {
					errors <- err
					return
				}
				io.Copy(io.Discard, response.Body)
				response.Body.Close()
				results <- response.StatusCode
			}()
		}
		wg.Wait()
		close(results)
		close(errors)
		for err := range errors {
			t.Error(err)
		}
		counts := make(map[int]int)
		for status := range results {
			counts[status]++
		}
		return counts
	}
	statuses := concurrent("/api/config-snapshots", configActivationInput(t))
	if statuses[201] < 1 || statuses[201]+statuses[429] != 8 {
		t.Fatalf("snapshot concurrency statuses=%v", statuses)
	}
	var rows int
	var id string
	if err := app.db.QueryRow(context.Background(), `SELECT count(*),min(snapshot_id::text) FROM config_snapshots WHERE user_id=$1`, user.ID).Scan(&rows, &id); err != nil || rows != statuses[201] {
		t.Fatalf("concurrent snapshots=%d, err=%v", rows, err)
	}
	waitConfigActivationFacts(t, app.db, user.ID, 1)
	path := "/api/config-snapshots/" + id + "/agent-sync"
	statuses = concurrent(path, map[string]int{"revision": 1})
	if statuses[201] != 8 {
		t.Fatalf("grant concurrency statuses=%v", statuses)
	}
	if err := app.db.QueryRow(context.Background(), `SELECT count(*) FROM config_sync_grants WHERE user_id=$1`, user.ID).Scan(&rows); err != nil || rows != 8 {
		t.Fatalf("concurrent grants=%d, err=%v", rows, err)
	}
	facts := waitConfigActivationFacts(t, app.db, user.ID, 2)
	configActivationHTTP(t, server, cookie, "POST", "/api/config-snapshots", configActivationInput(t), 201)
	configActivationHTTP(t, server, cookie, "POST", path, map[string]int{"revision": 1}, 201)
	time.Sleep(100 * time.Millisecond)
	for event, at := range configActivationFacts(t, app.db, user.ID) {
		if !at.Equal(facts[event]) {
			t.Fatalf("repeated concurrent event changed %s time", event)
		}
	}
}
