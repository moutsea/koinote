package server

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/http/httptest"
	"os"
	"reflect"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgconn"
	"koinote/backend/internal/model"
)

func hubActivationRepository(t *testing.T, app *App) (model.User, agentWorkspaceView, string) {
	t.Helper()
	owner := seedMCPUser(t, app.db, app, membershipTierLifetime)
	ctx := context.Background()
	workspace, err := app.createAgentWorkspace(ctx, owner.ID, "Private analytics title", "", "en")
	if err != nil {
		t.Fatal(err)
	}
	if err := app.setAgentRepositoryPublication(ctx, owner.ID, workspace.WorkspaceID, workspace.Revision, "MIT", false); err != nil {
		t.Fatal(err)
	}
	publication, err := app.loadPublicAgentRepository(ctx, workspace.WorkspaceID, nil)
	if err != nil {
		t.Fatal(err)
	}
	return owner, workspace, publication.PublicationID
}

func hubActivationBody(t *testing.T, workspace agentWorkspaceView, publication string) map[string]any {
	t.Helper()
	id, err := randomUUID()
	if err != nil {
		t.Fatal(err)
	}
	return map[string]any{"expectedRevision": workspace.Revision, "expectedPublication": publication, "requestId": id, "method": "agent"}
}

func hubActivationCall(t *testing.T, server *httptest.Server, cookie *http.Cookie, id int64, action string, body any, status int) []byte {
	t.Helper()
	response := requestMCPTokenAPI(t, server.Client(), http.MethodPost, fmt.Sprintf("%s/api/agent/repositories/%d/%s", server.URL, id, action), cookie, body)
	defer response.Body.Close()
	data, err := io.ReadAll(response.Body)
	if err != nil || response.StatusCode != status {
		t.Fatalf("%s status=%d want=%d body=%s err=%v", action, response.StatusCode, status, data, err)
	}
	if response.Header.Get("Cache-Control") != "no-store" {
		t.Fatal("Hub response lost no-store")
	}
	return data
}

func hubActivationFacts(t *testing.T, app *App, userID int) map[productMilestone]time.Time {
	t.Helper()
	rows, err := app.db.Query(context.Background(), `SELECT event_name,occurred_at,client,share_source_key FROM product_milestones WHERE user_id=$1 AND event_name LIKE 'hub_%'`, userID)
	if err != nil {
		t.Fatal(err)
	}
	defer rows.Close()
	facts := make(map[productMilestone]time.Time)
	for rows.Next() {
		var event productMilestone
		var at time.Time
		var client, source *string
		if err := rows.Scan(&event, &at, &client, &source); err != nil {
			t.Fatal(err)
		}
		if _, exists := facts[event]; exists || client != nil || source != nil {
			t.Fatalf("duplicate or additional Hub properties: %s client=%v source=%v", event, client, source)
		}
		facts[event] = at
	}
	if err := rows.Err(); err != nil {
		t.Fatal(err)
	}
	return facts
}

func waitHubActivation(t *testing.T, app *App, userID int, events ...productMilestone) map[productMilestone]time.Time {
	t.Helper()
	deadline := time.Now().Add(4 * time.Second)
	for {
		facts := hubActivationFacts(t, app, userID)
		ready := len(facts) == len(events)
		for _, event := range events {
			_, exists := facts[event]
			ready = ready && exists
		}
		if ready {
			return facts
		}
		if time.Now().After(deadline) {
			t.Fatalf("Hub facts=%v want=%v", facts, events)
		}
		time.Sleep(10 * time.Millisecond)
	}
}

func TestHubActivationCloneHTTP(t *testing.T) {
	app, server := activationTestApp(t)
	ctx := context.Background()
	_, source, publication := hubActivationRepository(t, app)
	_, another, anotherPublication := hubActivationRepository(t, app)
	free := seedMCPUser(t, app.db, app, membershipTierFree)
	member := seedMCPUser(t, app.db, app, membershipTierLifetime)
	for _, user := range []model.User{free, member} {
		cookie := mcpSessionCookie(app, user.AuthUserID)
		body := hubActivationBody(t, source, publication)
		hubActivationCall(t, server, cookie, source.WorkspaceID, "clone", body, 200)
		first := waitHubActivation(t, app, user.ID, milestoneHubFirstClone)
		hubActivationCall(t, server, cookie, source.WorkspaceID, "clone", body, 200)
		// Each method is an initiation. A new request still increments the original counter.
		for _, method := range []string{"home", "zip"} {
			body := hubActivationBody(t, source, publication)
			body["method"] = method
			hubActivationCall(t, server, cookie, source.WorkspaceID, "clone", body, 200)
		}
		hubActivationCall(t, server, cookie, another.WorkspaceID, "clone", hubActivationBody(t, another, anotherPublication), 200)
		time.Sleep(100 * time.Millisecond)
		if got := hubActivationFacts(t, app, user.ID); !reflect.DeepEqual(got, first) {
			t.Fatalf("repeat/cross-repository Clone changed first facts: %v -> %v", first, got)
		}
	}
	anonymous := hubActivationBody(t, source, publication)
	for range 2 {
		hubActivationCall(t, server, nil, source.WorkspaceID, "clone", anonymous, 200)
	}
	var anonymousActor *int
	if err := app.db.QueryRow(ctx, `SELECT user_id FROM agent_repository_clones WHERE request_id=$1::uuid`, anonymous["requestId"]).Scan(&anonymousActor); err != nil || anonymousActor != nil {
		t.Fatalf("anonymous identity=%v err=%v", anonymousActor, err)
	}
	var total int
	if err := app.db.QueryRow(ctx, `SELECT count(*) FROM product_milestones WHERE event_name='hub_first_clone'`).Scan(&total); err != nil || total != 2 {
		t.Fatalf("anonymous Clone added facts: count=%d err=%v", total, err)
	}
	stats, err := loadAgentRepositoryEngagement(ctx, app.db, source.WorkspaceID, nil)
	if err != nil || stats.CloneCount != 7 {
		t.Fatalf("original Clone count=%d want=7 err=%v", stats.CloneCount, err)
	}
	first := hubActivationFacts(t, app, free.ID)
	if _, err := app.db.Exec(ctx, `UPDATE agent_repository_clones SET created_at=now()-interval '31 days' WHERE user_id=$1`, free.ID); err != nil {
		t.Fatal(err)
	}
	if err := app.cleanupAgentRepositoryClones(ctx); err != nil {
		t.Fatal(err)
	}
	if got := hubActivationFacts(t, app, free.ID); !reflect.DeepEqual(got, first) {
		t.Fatal("30-day cleanup removed lifetime facts")
	}
	stats, err = loadAgentRepositoryEngagement(ctx, app.db, source.WorkspaceID, nil)
	if err != nil || stats.CloneCount != 7 {
		t.Fatalf("cleanup changed original counts: %+v %v", stats, err)
	}
}

func TestHubActivationConcurrentHTTP(t *testing.T) {
	for _, action := range []string{"clone", "fork"} {
		t.Run(action, func(t *testing.T) {
			app, server := activationTestApp(t)
			_, source, publication := hubActivationRepository(t, app)
			user := seedMCPUser(t, app.db, app, membershipTierLifetime)
			if err := app.setAgentWorkspaceEnabled(context.Background(), user.ID, true); err != nil {
				t.Fatal(err)
			}
			body := hubActivationBody(t, source, publication)
			encoded, err := json.Marshal(body)
			if err != nil {
				t.Fatal(err)
			}
			type outcome struct {
				status int
				data   []byte
				err    error
			}
			results := make(chan outcome, 4)
			start := make(chan struct{})
			for range 4 {
				go func() {
					<-start
					request, err := http.NewRequest(http.MethodPost, fmt.Sprintf("%s/api/agent/repositories/%d/%s", server.URL, source.WorkspaceID, action), bytes.NewReader(encoded))
					if err != nil {
						results <- outcome{err: err}
						return
					}
					request.Header.Set("Content-Type", "application/json")
					request.AddCookie(mcpSessionCookie(app, user.AuthUserID))
					response, err := server.Client().Do(request)
					if err != nil {
						results <- outcome{err: err}
						return
					}
					defer response.Body.Close()
					data, err := io.ReadAll(response.Body)
					results <- outcome{response.StatusCode, data, err}
				}()
			}
			close(start)
			status, event := 200, milestoneHubFirstClone
			if action == "fork" {
				status, event = 201, milestoneHubFirstFork
			}
			var forkID int64
			for range 4 {
				result := <-results
				if result.err != nil || result.status != status {
					t.Errorf("concurrent %s status=%d err=%v body=%s", action, result.status, result.err, result.data)
				}
				if action == "fork" {
					var body struct {
						Workspace agentWorkspaceView `json:"workspace"`
					}
					if err := json.Unmarshal(result.data, &body); err != nil {
						t.Fatal(err)
					}
					if body.Workspace.WorkspaceID == 0 || (forkID != 0 && body.Workspace.WorkspaceID != forkID) {
						t.Fatal("concurrent Fork created different copies")
					}
					forkID = body.Workspace.WorkspaceID
				}
			}
			first := waitHubActivation(t, app, user.ID, event)
			hubActivationCall(t, server, mcpSessionCookie(app, user.AuthUserID), source.WorkspaceID, action, body, status)
			time.Sleep(100 * time.Millisecond)
			if got := hubActivationFacts(t, app, user.ID); !reflect.DeepEqual(got, first) {
				t.Fatal("replay changed first occurrence")
			}
			var count int
			query := `SELECT count(*) FROM agent_repository_clones WHERE user_id=$1`
			if action == "fork" {
				query = `SELECT count(*) FROM agent_repository_forks WHERE user_id=$1`
			}
			if err := app.db.QueryRow(context.Background(), query, user.ID).Scan(&count); err != nil || count != 1 {
				t.Fatalf("business count=%d err=%v", count, err)
			}
		})
	}
}

func TestHubActivationForkHTTP(t *testing.T) {
	for _, storage := range []string{"database", "r2"} {
		t.Run(storage, func(t *testing.T) {
			app, server := activationTestApp(t)
			if storage == "r2" {
				enableRepositoryR2Fixture(t, app)
			}
			ctx := context.Background()
			owner, source, publication := hubActivationRepository(t, app)
			_, another, anotherPublication := hubActivationRepository(t, app)
			// Published files, not later private edits, are copied by the real handler.
			if _, err := app.patchAgentWorkspace(ctx, owner.ID, source.WorkspaceID, source.Revision, []agentWorkspaceFile{repositoryTestFile("private.txt", "secret")}, nil); err != nil {
				t.Fatal(err)
			}
			user := seedMCPUser(t, app.db, app, membershipTierLifetime)
			other := seedMCPUser(t, app.db, app, membershipTierLifetime)
			for _, user := range []model.User{user, other} {
				if err := app.setAgentWorkspaceEnabled(ctx, user.ID, true); err != nil {
					t.Fatal(err)
				}
			}
			body := hubActivationBody(t, source, publication)
			cookie := mcpSessionCookie(app, user.AuthUserID)
			data := hubActivationCall(t, server, cookie, source.WorkspaceID, "fork", body, 201)
			var fork struct {
				Workspace agentWorkspaceView `json:"workspace"`
			}
			if err := json.Unmarshal(data, &fork); err != nil {
				t.Fatal(err)
			}
			if len(fork.Workspace.Files) != 1 || fork.Workspace.Files[0].Path != "README.md" {
				t.Fatal("Fork copied private edits")
			}
			if _, err := app.loadAgentWorkspaceCommitFile(ctx, user.ID, fork.Workspace.WorkspaceID, 0, "README.md"); err != nil {
				t.Fatal(err)
			}
			if storage == "r2" {
				assertRepositoryHasNoDatabaseContent(t, app, fork.Workspace.WorkspaceID)
			}
			first := waitHubActivation(t, app, user.ID, milestoneHubFirstFork)
			hubActivationCall(t, server, cookie, source.WorkspaceID, "fork", body, 201)
			hubActivationCall(t, server, cookie, source.WorkspaceID, "fork", hubActivationBody(t, source, publication), 201)
			hubActivationCall(t, server, cookie, another.WorkspaceID, "fork", hubActivationBody(t, another, anotherPublication), 201)
			// A shared request UUID remains scoped to its authenticated Fork owner.
			hubActivationCall(t, server, mcpSessionCookie(app, other.AuthUserID), source.WorkspaceID, "fork", body, 201)
			waitHubActivation(t, app, other.ID, milestoneHubFirstFork)
			time.Sleep(100 * time.Millisecond)
			if got := hubActivationFacts(t, app, user.ID); !reflect.DeepEqual(got, first) {
				t.Fatal("repeated Fork changed first facts")
			}
			var count int
			if err := app.db.QueryRow(ctx, `SELECT count(*) FROM agent_workspaces WHERE user_id=$1`, user.ID).Scan(&count); err != nil || count != 3 {
				t.Fatalf("Fork copies=%d err=%v", count, err)
			}
			// Simulate an older completed request with no milestone. A valid replay repairs it.
			if _, err := app.db.Exec(ctx, `DELETE FROM product_milestones WHERE user_id=$1 AND event_name='hub_first_fork'`, user.ID); err != nil {
				t.Fatal(err)
			}
			if err := app.setAgentRepositoryPublication(ctx, owner.ID, source.WorkspaceID, source.Revision+1, "MIT", false); err != nil {
				t.Fatal(err)
			}
			hubActivationCall(t, server, cookie, source.WorkspaceID, "fork", body, 201)
			waitHubActivation(t, app, user.ID, milestoneHubFirstFork)
		})
	}
}

func TestHubActivationRejectedAndRolledBackHTTP(t *testing.T) {
	app, server := activationTestApp(t)
	ctx := context.Background()
	owner, source, publication := hubActivationRepository(t, app)
	free := seedMCPUser(t, app.db, app, membershipTierFree)
	user := seedMCPUser(t, app.db, app, membershipTierLifetime)
	cookie := mcpSessionCookie(app, user.AuthUserID)
	body := hubActivationBody(t, source, publication)
	hubActivationCall(t, server, nil, source.WorkspaceID, "fork", body, 401)
	hubActivationCall(t, server, mcpSessionCookie(app, free.AuthUserID), source.WorkspaceID, "fork", body, 403)
	hubActivationCall(t, server, cookie, source.WorkspaceID, "fork", body, 403)
	if err := app.setAgentWorkspaceEnabled(ctx, user.ID, true); err != nil {
		t.Fatal(err)
	}
	for _, action := range []string{"clone", "fork"} {
		hubActivationCall(t, server, cookie, source.WorkspaceID, action, map[string]any{"requestId": "invalid"}, 400)
		stale := hubActivationBody(t, source, "2000-01-01T00:00:00Z")
		hubActivationCall(t, server, cookie, source.WorkspaceID, action, stale, 409)
		stale["expectedPublication"] = publication
		stale["expectedRevision"] = source.Revision + 1
		hubActivationCall(t, server, cookie, source.WorkspaceID, action, stale, 409)
	}
	// This UUID belongs to another actor. Its conflict must not activate the caller.
	hubActivationCall(t, server, nil, source.WorkspaceID, "clone", body, 200)
	hubActivationCall(t, server, cookie, source.WorkspaceID, "clone", body, 409)
	_, err := app.db.Exec(ctx, fmt.Sprintf(`
		CREATE FUNCTION hub_activation_rollback() RETURNS trigger LANGUAGE plpgsql AS $$
		BEGIN RAISE EXCEPTION 'forced Hub commit failure'; END $$;
		CREATE CONSTRAINT TRIGGER hub_activation_clone_rollback AFTER INSERT ON agent_repository_clones
		DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.user_id = %d) EXECUTE FUNCTION hub_activation_rollback();
		CREATE CONSTRAINT TRIGGER hub_activation_fork_rollback AFTER INSERT ON agent_repository_forks
		DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.user_id = %d) EXECUTE FUNCTION hub_activation_rollback();`, user.ID, user.ID))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if _, err := app.db.Exec(ctx, `DROP TRIGGER hub_activation_clone_rollback ON agent_repository_clones; DROP TRIGGER hub_activation_fork_rollback ON agent_repository_forks; DROP FUNCTION hub_activation_rollback()`); err != nil {
			t.Error(err)
		}
	})
	for _, action := range []string{"clone", "fork"} {
		hubActivationCall(t, server, cookie, source.WorkspaceID, action, hubActivationBody(t, source, publication), 500)
	}
	var remaining int
	if err := app.db.QueryRow(ctx, `SELECT (SELECT count(*) FROM agent_repository_clones WHERE user_id=$1)+(SELECT count(*) FROM agent_repository_forks WHERE user_id=$1)+(SELECT count(*) FROM agent_workspaces WHERE user_id=$1)`, user.ID).Scan(&remaining); err != nil || remaining != 0 {
		t.Fatalf("rollback left %d business rows: %v", remaining, err)
	}
	stats, err := loadAgentRepositoryEngagement(ctx, app.db, source.WorkspaceID, nil)
	if err != nil || stats.CloneCount != 1 {
		t.Fatalf("rollback changed counter: %+v %v", stats, err)
	}
	if err := app.setAgentRepositoryPublication(ctx, owner.ID, source.WorkspaceID, source.Revision, "", true); err != nil {
		t.Fatal(err)
	}
	for _, action := range []string{"clone", "fork"} {
		hubActivationCall(t, server, cookie, source.WorkspaceID, action, hubActivationBody(t, source, publication), 404)
	}
	time.Sleep(2200 * time.Millisecond)
	for _, user := range []model.User{free, user} {
		if got := hubActivationFacts(t, app, user.ID); len(got) != 0 {
			t.Fatalf("failed requests recorded %v", got)
		}
	}
}

func TestHubActivationForkQuotaHTTP(t *testing.T) {
	app, server := activationTestApp(t)
	ctx := context.Background()
	_, source, publication := hubActivationRepository(t, app)
	user := seedMCPUser(t, app.db, app, membershipTierLifetime)
	if err := app.setAgentWorkspaceEnabled(ctx, user.ID, true); err != nil {
		t.Fatal(err)
	}
	full, err := app.createAgentWorkspace(ctx, user.ID, "Full", "", "en")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := app.db.Exec(ctx, `DELETE FROM agent_workspace_files WHERE workspace_id=$1`, full.WorkspaceID); err != nil {
		t.Fatal(err)
	}
	if _, err := app.db.Exec(ctx, `INSERT INTO agent_workspace_files(workspace_id,path,content,mime_type,size_bytes,sha256) SELECT $1,n::text,convert_to(repeat('x',1000000),'UTF8'),'text/plain',1000000,encode(digest(repeat('x',1000000),'sha256'),'hex') FROM generate_series(1,100) n`, full.WorkspaceID); err != nil {
		t.Fatal(err)
	}
	data := hubActivationCall(t, server, mcpSessionCookie(app, user.AuthUserID), source.WorkspaceID, "fork", hubActivationBody(t, source, publication), 413)
	if !bytes.Contains(data, []byte("agent_workspace_quota_exceeded")) {
		t.Fatalf("wrong rejection: %s", data)
	}
	var workspaces, forks int
	if err := app.db.QueryRow(ctx, `SELECT (SELECT count(*) FROM agent_workspaces WHERE user_id=$1),(SELECT count(*) FROM agent_repository_forks WHERE user_id=$1)`, user.ID).Scan(&workspaces, &forks); err != nil || workspaces != 1 || forks != 0 {
		t.Fatalf("quota rollback workspaces=%d forks=%d err=%v", workspaces, forks, err)
	}
	time.Sleep(2200 * time.Millisecond)
	if got := hubActivationFacts(t, app, user.ID); len(got) != 0 {
		t.Fatalf("quota failure recorded %v", got)
	}
}

func TestHubActivationFailureIsolationAndReplayHTTP(t *testing.T) {
	app, server := activationTestApp(t)
	ctx := context.Background()
	_, source, publication := hubActivationRepository(t, app)
	user := seedMCPUser(t, app.db, app, membershipTierLifetime)
	if err := app.setAgentWorkspaceEnabled(ctx, user.ID, true); err != nil {
		t.Fatal(err)
	}
	_, err := app.db.Exec(ctx, fmt.Sprintf(`CREATE FUNCTION hub_activation_reject() RETURNS trigger LANGUAGE plpgsql AS $$
		BEGIN RAISE EXCEPTION 'private-Hub-title-filename-content'; END $$;
		CREATE TRIGGER hub_activation_reject BEFORE INSERT ON product_milestones FOR EACH ROW
		WHEN (NEW.user_id = %d AND NEW.event_name LIKE 'hub_%%') EXECUTE FUNCTION hub_activation_reject();`, user.ID))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_, err := app.db.Exec(ctx, `DROP TRIGGER IF EXISTS hub_activation_reject ON product_milestones; DROP FUNCTION hub_activation_reject()`)
		if err != nil {
			t.Error(err)
		}
	})
	logFile, err := os.CreateTemp(t.TempDir(), "hub-log")
	if err != nil {
		t.Fatal(err)
	}
	original := log.Writer()
	log.SetOutput(logFile)
	t.Cleanup(func() { log.SetOutput(original); logFile.Close() })
	body := hubActivationBody(t, source, publication)
	cookie := mcpSessionCookie(app, user.AuthUserID)
	hubActivationCall(t, server, cookie, source.WorkspaceID, "clone", body, 200)
	hubActivationCall(t, server, cookie, source.WorkspaceID, "fork", body, 201)
	deadline := time.Now().Add(4 * time.Second)
	for {
		data, err := os.ReadFile(logFile.Name())
		if err != nil {
			t.Fatal(err)
		}
		if bytes.Contains(data, []byte("private-Hub")) {
			t.Fatalf("private DB detail in logs: %s", data)
		}
		if bytes.Contains(data, []byte("product activation hub_first_clone: write_failed")) && bytes.Contains(data, []byte("product activation hub_first_fork: write_failed")) {
			break
		}
		if time.Now().After(deadline) {
			t.Fatalf("missing failure logs: %s", data)
		}
		time.Sleep(10 * time.Millisecond)
	}
	if got := hubActivationFacts(t, app, user.ID); len(got) != 0 {
		t.Fatalf("rejected facts persisted: %v", got)
	}
	if _, err := app.db.Exec(ctx, `DROP TRIGGER hub_activation_reject ON product_milestones`); err != nil {
		t.Fatal(err)
	}
	for _, action := range []string{"clone", "fork"} {
		status := 200
		if action == "fork" {
			status = 201
		}
		hubActivationCall(t, server, cookie, source.WorkspaceID, action, body, status)
	}
	waitHubActivation(t, app, user.ID, milestoneHubFirstClone, milestoneHubFirstFork)
	var clones, forks int
	if err := app.db.QueryRow(ctx, `SELECT (SELECT count(*) FROM agent_repository_clones WHERE user_id=$1),(SELECT count(*) FROM agent_repository_forks WHERE user_id=$1)`, user.ID).Scan(&clones, &forks); err != nil || clones != 1 || forks != 1 {
		t.Fatalf("analytics failure changed business: %d/%d %v", clones, forks, err)
	}
}

func TestHubActivationTimeoutAndAccountDeletionHTTP(t *testing.T) {
	app, server := activationTestApp(t)
	ctx := context.Background()
	_, source, publication := hubActivationRepository(t, app)
	user := seedMCPUser(t, app.db, app, membershipTierLifetime)
	if err := app.setAgentWorkspaceEnabled(ctx, user.ID, true); err != nil {
		t.Fatal(err)
	}
	cookie := mcpSessionCookie(app, user.AuthUserID)
	body := hubActivationBody(t, source, publication)
	tx, err := app.db.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer tx.Rollback(ctx)
	if _, err := tx.Exec(ctx, `LOCK TABLE product_milestones IN ACCESS EXCLUSIVE MODE`); err != nil {
		t.Fatal(err)
	}
	server.Client().Timeout = time.Second
	for _, action := range []string{"clone", "fork"} {
		status := 200
		if action == "fork" {
			status = 201
		}
		hubActivationCall(t, server, cookie, source.WorkspaceID, action, body, status)
	}
	// Leave the table locked beyond both writers' bounded contexts.
	time.Sleep(2500 * time.Millisecond)
	if err := tx.Rollback(ctx); err != nil {
		t.Fatal(err)
	}
	if got := hubActivationFacts(t, app, user.ID); len(got) != 0 {
		t.Fatalf("timed-out facts persisted: %v", got)
	}
	server.Client().Timeout = 0
	hubActivationCall(t, server, cookie, source.WorkspaceID, "clone", body, 200)
	hubActivationCall(t, server, cookie, source.WorkspaceID, "fork", body, 201)
	waitHubActivation(t, app, user.ID, milestoneHubFirstClone, milestoneHubFirstFork)
	for _, tc := range []struct{ sql, code string }{
		{`INSERT INTO product_milestones(user_id,event_name) VALUES($1,'hub_unknown')`, "23514"},
		{`UPDATE product_milestones SET client='codex' WHERE user_id=$1 AND event_name='hub_first_clone'`, "23514"},
		{`UPDATE product_milestones SET share_source_key=repeat('a',64) WHERE user_id=$1 AND event_name='hub_first_fork'`, "23514"},
		{`INSERT INTO product_milestones(user_id,event_name,filename) VALUES($1,'hub_first_clone','private')`, "42703"},
		{`INSERT INTO product_milestones(user_id,event_name) VALUES($1,'hub_first_fork')`, "23505"},
	} {
		_, err := app.db.Exec(ctx, tc.sql, user.ID)
		var pgErr *pgconn.PgError
		if !errors.As(err, &pgErr) || pgErr.Code != tc.code {
			t.Fatalf("constraint want=%s got=%v", tc.code, err)
		}
	}
	response := requestMCPTokenAPI(t, server.Client(), "DELETE", server.URL+"/api/account", cookie, map[string]any{"confirmation": user.Email})
	defer response.Body.Close()
	if response.StatusCode != 200 {
		t.Fatalf("delete account status=%d", response.StatusCode)
	}
	var count int
	if err := app.db.QueryRow(ctx, `SELECT count(*) FROM product_milestones WHERE user_id=$1`, user.ID).Scan(&count); err != nil || count != 0 {
		t.Fatalf("deleted user retained %d facts: %v", count, err)
	}
	if got := hubActivationFacts(t, app, user.ID); len(got) != 0 {
		t.Fatal("deleted account retained Hub facts")
	}
}

func TestHubActivationRejectsInvalidCompletedReplayHTTP(t *testing.T) {
	app, server := activationTestApp(t)
	ctx := context.Background()
	owner, source, publication := hubActivationRepository(t, app)
	_, another, _ := hubActivationRepository(t, app)
	user := seedMCPUser(t, app.db, app, membershipTierLifetime)
	other := seedMCPUser(t, app.db, app, membershipTierFree)
	if err := app.setAgentWorkspaceEnabled(ctx, user.ID, true); err != nil {
		t.Fatal(err)
	}
	body := hubActivationBody(t, source, publication)
	requestID := body["requestId"].(string)
	// Seed completed business requests from before the hooks were enabled.
	fork, err := app.forkAgentRepository(ctx, user.ID, source.WorkspaceID, source.Revision, requestID)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := app.db.Exec(ctx, `INSERT INTO agent_repository_clones(request_id,workspace_id,user_id,revision,method) VALUES($1::uuid,$2,$3,$4,'agent')`, requestID, source.WorkspaceID, user.ID, source.Revision); err != nil {
		t.Fatal(err)
	}
	cookie := mcpSessionCookie(app, user.AuthUserID)
	for _, action := range []string{"clone", "fork"} {
		hubActivationCall(t, server, cookie, another.WorkspaceID, action, body, 409)
		body["expectedRevision"] = source.Revision + 1
		hubActivationCall(t, server, cookie, source.WorkspaceID, action, body, 409)
		body["expectedRevision"] = source.Revision
	}
	body["method"] = "zip"
	hubActivationCall(t, server, cookie, source.WorkspaceID, "clone", body, 409)
	body["method"] = "agent"
	hubActivationCall(t, server, mcpSessionCookie(app, other.AuthUserID), source.WorkspaceID, "clone", body, 409)
	if err := app.setAgentRepositoryPublication(ctx, owner.ID, source.WorkspaceID, source.Revision, "MIT", false); err != nil {
		t.Fatal(err)
	}
	hubActivationCall(t, server, cookie, source.WorkspaceID, "clone", body, 409)
	if _, err := app.db.Exec(ctx, `UPDATE agent_workspaces SET deleted_at=now() WHERE id=$1`, fork.WorkspaceID); err != nil {
		t.Fatal(err)
	}
	hubActivationCall(t, server, cookie, source.WorkspaceID, "fork", body, 404)
	if err := app.setAgentRepositoryPublication(ctx, owner.ID, source.WorkspaceID, source.Revision, "", true); err != nil {
		t.Fatal(err)
	}
	hubActivationCall(t, server, cookie, source.WorkspaceID, "clone", body, 404)
	time.Sleep(2200 * time.Millisecond)
	for _, user := range []model.User{user, other} {
		if facts := hubActivationFacts(t, app, user.ID); len(facts) != 0 {
			t.Fatalf("invalid replay created facts: %v", facts)
		}
	}
}
