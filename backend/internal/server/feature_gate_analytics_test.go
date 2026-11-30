package server

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"sort"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"koinote/backend/internal/config"
)

func gateTestApp(t *testing.T) (*App, *httptest.Server) {
	t.Helper()
	app := New(config.Config{SessionSecret: "gate-test", AppURL: "http://127.0.0.1", FeishuClientID: "test", FeishuClientSecret: "test", FeishuCredentialEncryptionKey: "test"}, newGCTestPool(t))
	server := httptest.NewServer(app.Routes())
	t.Cleanup(server.Close)
	return app, server
}

func gateHTTP(t *testing.T, server *httptest.Server, cookie *http.Cookie, method, path, body string, status int, headers map[string]string) string {
	t.Helper()
	req, err := http.NewRequest(method, server.URL+path, strings.NewReader(body))
	if err != nil {
		t.Fatal(err)
	}
	if cookie != nil {
		req.AddCookie(cookie)
	}
	req.Header.Set("Content-Type", "application/json")
	for name, value := range headers {
		req.Header.Set(name, value)
	}
	resp, err := server.Client().Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	data, err := io.ReadAll(resp.Body)
	if err != nil {
		t.Fatal(err)
	}
	if resp.StatusCode != status {
		t.Fatalf("%s %s status=%d want=%d body=%s", method, path, resp.StatusCode, status, data)
	}
	return string(data)
}

func gateFacts(t *testing.T, pool *pgxpool.Pool, id int) map[string]time.Time {
	t.Helper()
	rows, err := pool.Query(context.Background(), `SELECT feature,occurred_at FROM product_feature_gate_hits WHERE user_id=$1`, id)
	if err != nil {
		t.Fatal(err)
	}
	defer rows.Close()
	facts := map[string]time.Time{}
	for rows.Next() {
		var feature string
		var at time.Time
		if err := rows.Scan(&feature, &at); err != nil {
			t.Fatal(err)
		}
		facts[feature] = at
	}
	if err := rows.Err(); err != nil {
		t.Fatal(err)
	}
	return facts
}

func waitGateFacts(t *testing.T, pool *pgxpool.Pool, id, count int) map[string]time.Time {
	t.Helper()
	deadline := time.Now().Add(4 * time.Second)
	for {
		facts := gateFacts(t, pool, id)
		if len(facts) == count {
			return facts
		}
		if time.Now().After(deadline) {
			t.Fatalf("gate facts=%v want count=%d", facts, count)
		}
		time.Sleep(10 * time.Millisecond)
	}
}

func noGateFacts(t *testing.T, pool *pgxpool.Pool, id int) {
	t.Helper()
	deadline := time.Now().Add(200 * time.Millisecond)
	for {
		if facts := gateFacts(t, pool, id); len(facts) != 0 {
			t.Fatalf("unexpected gates %v", facts)
		}
		if time.Now().After(deadline) {
			return
		}
		time.Sleep(10 * time.Millisecond)
	}
}

func TestFeatureGateMatchedActionsHTTP(t *testing.T) {
	app, server := gateTestApp(t)
	patterns := make([]string, 0, len(featureGateRoutes))
	for pattern := range featureGateRoutes {
		patterns = append(patterns, pattern)
	}
	sort.Strings(patterns)
	for _, pattern := range patterns {
		t.Run(pattern, func(t *testing.T) {
			user := seedMCPUser(t, app.db, app, membershipTierFree)
			parts := strings.SplitN(pattern, " ", 2)
			path := parts[1]
			for strings.Contains(path, "{") {
				start := strings.Index(path, "{")
				end := strings.Index(path, "}")
				path = path[:start] + "1" + path[end+1:]
			}
			body := gateHTTP(t, server, mcpSessionCookie(app, user.AuthUserID), parts[0], path, `{}`, 403, nil)
			if !strings.Contains(body, `"code":"membership_required"`) {
				t.Fatal(body)
			}
			facts := waitGateFacts(t, app.db, user.ID, 1)
			if facts[featureGateRoutes[pattern]].IsZero() {
				t.Fatalf("wrong classification %v", facts)
			}
		})
	}
}

func TestFeatureGateAPIPrivacyAndIdentityHTTP(t *testing.T) {
	app, server := gateTestApp(t)
	user := seedMCPUser(t, app.db, app, membershipTierFree)
	other := seedMCPUser(t, app.db, app, membershipTierFree)
	cookie := mcpSessionCookie(app, user.AuthUserID)
	const endpoint = "/api/analytics/feature-gates"
	gateHTTP(t, server, nil, "POST", endpoint, `{"feature":"mcp"}`, 401, nil)
	gateHTTP(t, server, nil, "POST", endpoint, `{"feature":"mcp"}`, 401, map[string]string{"X-Auth-User-Id": other.AuthUserID})
	gateHTTP(t, server, cookie, "POST", endpoint, `{"feature":"mcp"}`, 403, map[string]string{"Origin": "https://untrusted.example"})
	gateHTTP(t, server, cookie, "GET", endpoint, "", 405, nil)
	for _, field := range []string{"userId", "title", "content", "query", "filename", "token", "url", "ip", "clientInfo"} {
		gateHTTP(t, server, cookie, "POST", endpoint, `{"feature":"mcp","`+field+`":"private-value"}`, 400, nil)
	}
	for _, body := range []string{`{}`, `null`, `[]`, `{"feature":"x"}`, `{"feature":"unknown"}`, `{"feature":2}`, `{"feature":"mcp"} {"token":"private"}`, `{"feature":"mcp"}` + strings.Repeat(" ", 256)} {
		gateHTTP(t, server, cookie, "POST", endpoint, body, 400, nil)
	}
	noGateFacts(t, app.db, user.ID)
	for _, feature := range []string{"mcp", "assistant", "repo", "config", "wechat", "feishu"} {
		gateHTTP(t, server, cookie, "POST", endpoint, `{"feature":"`+feature+`"}`, 200, map[string]string{"Origin": app.cfg.AppURL, "X-Auth-User-Id": other.AuthUserID})
	}
	waitGateFacts(t, app.db, user.ID, 6)
	noGateFacts(t, app.db, other.ID)
	// A stale browser must not turn a newly paid member into a free-user fact.
	if _, err := app.db.Exec(context.Background(), `UPDATE users SET membership_tier='lifetime' WHERE id=$1`, other.ID); err != nil {
		t.Fatal(err)
	}
	gateHTTP(t, server, mcpSessionCookie(app, other.AuthUserID), "POST", endpoint, `{"feature":"mcp"}`, 200, nil)
	noGateFacts(t, app.db, other.ID)
	// Preserve the existing first-export-only endpoint.
	gateHTTP(t, server, cookie, "POST", "/api/analytics/events", `{"event":"feature_gate_hit"}`, 400, nil)
	gateHTTP(t, server, cookie, "POST", "/api/analytics/events", `{"event":"first_export"}`, 200, nil)
	var exported bool
	if err := app.db.QueryRow(context.Background(), `SELECT EXISTS(SELECT 1 FROM product_milestones WHERE user_id=$1 AND event_name='first_export')`, user.ID).Scan(&exported); err != nil || !exported {
		t.Fatalf("old export contract %v %v", exported, err)
	}
}

func TestFeatureGateConcurrentSourcesHTTP(t *testing.T) {
	app, server := gateTestApp(t)
	user := seedMCPUser(t, app.db, app, membershipTierFree)
	cookie := mcpSessionCookie(app, user.AuthUserID)
	gateHTTP(t, server, cookie, "POST", "/api/analytics/feature-gates", `{"feature":"mcp"}`, 200, nil)
	first := waitGateFacts(t, app.db, user.ID, 1)["mcp"]
	var wg sync.WaitGroup
	for i := 0; i < 16; i++ {
		wg.Add(1)
		go func(i int) {
			defer wg.Done()
			if i%2 == 0 {
				gateHTTP(t, server, cookie, "POST", "/api/mcp/tokens", `{"scope":"agent_read"}`, 403, nil)
			} else {
				gateHTTP(t, server, cookie, "POST", "/api/analytics/feature-gates", `{"feature":"mcp"}`, 200, nil)
			}
		}(i)
	}
	wg.Wait()
	gateHTTP(t, server, cookie, "POST", "/api/analytics/feature-gates", `{"feature":"repo"}`, 200, nil)
	facts := waitGateFacts(t, app.db, user.ID, 2)
	if !facts["mcp"].Equal(first) {
		t.Fatal("duplicate changed first time")
	}
	second := seedMCPUser(t, app.db, app, membershipTierFree)
	gateHTTP(t, server, mcpSessionCookie(app, second.AuthUserID), "POST", "/api/mcp/tokens", `{}`, 403, nil)
	waitGateFacts(t, app.db, second.ID, 1)
	if _, err := app.db.Exec(context.Background(), `DELETE FROM users WHERE id=$1`, user.ID); err != nil {
		t.Fatal(err)
	}
	noGateFacts(t, app.db, user.ID)
	waitGateFacts(t, app.db, second.ID, 1)
}

func TestFeatureGateExcludedRequestsHTTP(t *testing.T) {
	app, server := gateTestApp(t)
	user := seedMCPUser(t, app.db, app, membershipTierFree)
	cookie := mcpSessionCookie(app, user.AuthUserID)
	// Reads and automatic article-session loading are not explicit intent.
	for _, path := range []string{"/api/mcp/tokens", "/api/mcp/activity", "/api/agent/sessions", "/api/agent/session-settings", "/api/agent/workspaces", "/api/wechat/accounts", "/api/feishu/account", "/api/writing-agent/tasks"} {
		gateHTTP(t, server, cookie, "GET", path, "", 403, nil)
	}
	gateHTTP(t, server, cookie, "POST", "/api/documents/test/koi-session", `{}`, 403, nil)
	// Actual X settings/publishing paths have no lifetime gate.
	gateHTTP(t, server, cookie, "GET", "/api/x/account", "", 200, nil)
	response := gateHTTP(t, server, cookie, "POST", "/api/documents/missing/x/publish", `{}`, 400, nil)
	if strings.Contains(response, "membership_required") {
		t.Fatal("X unexpectedly gated")
	}
	// An unmapped membership gate is not guessed from the URL.
	gateHTTP(t, server, cookie, "POST", "/api/documents/test/versions/1/restore", `{}`, 403, nil)
	noGateFacts(t, app.db, user.ID)
	if _, err := app.db.Exec(context.Background(), `INSERT INTO media_platform_settings(user_id,wechat_enabled) VALUES($1,false)`, user.ID); err != nil {
		t.Fatal(err)
	}
	gateHTTP(t, server, cookie, "POST", "/api/documents/test/wechat-draft", `{}`, 403, nil)
	gateHTTP(t, server, cookie, "POST", "/api/analytics/feature-gates", `{"feature":"wechat"}`, 200, nil)
	app.cfg.FeishuClientID = ""
	gateHTTP(t, server, cookie, "POST", "/api/documents/test/feishu-sync", `{}`, 403, nil)
	gateHTTP(t, server, cookie, "POST", "/api/analytics/feature-gates", `{"feature":"feishu"}`, 200, nil)
	noGateFacts(t, app.db, user.ID)
	member := seedMCPUser(t, app.db, app, membershipTierLifetime)
	// A malformed member operation is an input error, never a membership hit.
	gateHTTP(t, server, mcpSessionCookie(app, member.AuthUserID), "POST", "/api/mcp/tokens", `{}`, 400, nil)
	noGateFacts(t, app.db, member.ID)
}

func TestFeatureGateConfigLimitHTTP(t *testing.T) {
	app, server := gateTestApp(t)
	user := seedMCPUser(t, app.db, app, membershipTierFree)
	cookie := mcpSessionCookie(app, user.AuthUserID)
	input := configActivationInput(t)
	created := configActivationHTTP(t, server, cookie, "POST", "/api/config-snapshots", input, 201)
	path := "/api/config-snapshots/" + created.Snapshot.SnapshotID
	configActivationHTTP(t, server, cookie, "POST", path+"/agent-sync", map[string]int{"revision": 1}, 201)
	input.Revision = 1
	configActivationHTTP(t, server, cookie, "PUT", path, input, 200)
	noGateFacts(t, app.db, user.ID)
	response := configActivationHTTP(t, server, cookie, "POST", "/api/config-snapshots", input, 409)
	if response.Code != "config_snapshot_limit" {
		t.Fatal(response.Code)
	}
	first := waitGateFacts(t, app.db, user.ID, 1)["config"]
	configActivationHTTP(t, server, cookie, "POST", "/api/config-snapshots", input, 409)
	gateHTTP(t, server, cookie, "POST", "/api/analytics/feature-gates", `{"feature":"config"}`, 200, nil)
	if got := waitGateFacts(t, app.db, user.ID, 1)["config"]; !got.Equal(first) {
		t.Fatal("config first time changed")
	}
}

func TestFeatureGateRateLimitHTTP(t *testing.T) {
	app, server := gateTestApp(t)
	user := seedMCPUser(t, app.db, app, membershipTierFree)
	cookie := mcpSessionCookie(app, user.AuthUserID)
	for i := 0; i < 60; i++ {
		gateHTTP(t, server, cookie, "POST", "/api/analytics/feature-gates", `{}`, 400, nil)
	}
	gateHTTP(t, server, cookie, "POST", "/api/analytics/feature-gates", `{"feature":"mcp"}`, 429, nil)
	noGateFacts(t, app.db, user.ID)
	other := seedMCPUser(t, app.db, app, membershipTierFree)
	gateHTTP(t, server, mcpSessionCookie(app, other.AuthUserID), "POST", "/api/analytics/feature-gates", `{"feature":"mcp"}`, 200, nil)
	waitGateFacts(t, app.db, other.ID, 1)
}

func TestFeatureGateFailureIsolationHTTP(t *testing.T) {
	app, server := gateTestApp(t)
	user := seedMCPUser(t, app.db, app, membershipTierFree)
	ctx := context.Background()
	_, err := app.db.Exec(ctx, fmt.Sprintf(`CREATE FUNCTION gate_test_failure() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'private-title-token-content'; END $$;
 CREATE TRIGGER gate_test_failure BEFORE INSERT ON product_feature_gate_hits FOR EACH ROW WHEN (NEW.user_id=%d) EXECUTE FUNCTION gate_test_failure()`, user.ID))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_, err := app.db.Exec(ctx, `DROP TRIGGER gate_test_failure ON product_feature_gate_hits; DROP FUNCTION gate_test_failure()`)
		if err != nil {
			t.Error(err)
		}
	})
	file, err := os.CreateTemp(t.TempDir(), "gate-logs")
	if err != nil {
		t.Fatal(err)
	}
	original := log.Writer()
	log.SetOutput(file)
	t.Cleanup(func() { log.SetOutput(original); file.Close() })
	cookie := mcpSessionCookie(app, user.AuthUserID)
	gateHTTP(t, server, cookie, "POST", "/api/mcp/tokens", `{}`, 403, nil)
	gateHTTP(t, server, cookie, "POST", "/api/analytics/feature-gates", `{"feature":"mcp"}`, 200, nil)
	deadline := time.Now().Add(4 * time.Second)
	for {
		data, err := os.ReadFile(file.Name())
		if err != nil {
			t.Fatal(err)
		}
		if strings.Contains(string(data), "private-title-token-content") {
			t.Fatal("private error leaked")
		}
		if strings.Count(string(data), "feature_gate_hit: write_failed") >= 2 {
			break
		}
		if time.Now().After(deadline) {
			t.Fatal("missing fixed safe error")
		}
		time.Sleep(10 * time.Millisecond)
	}
	noGateFacts(t, app.db, user.ID)
}

func TestFeatureGateStorageContractAndDesktopScope(t *testing.T) {
	pool := newGCTestPool(t)
	app := New(config.Config{SessionSecret: "gate-contract"}, pool)
	user := seedMCPUser(t, pool, app, membershipTierFree)
	// Reserved x remains valid at the storage layer.
	if _, err := pool.Exec(context.Background(), `INSERT INTO product_feature_gate_hits(user_id,feature) VALUES($1,'x')`, user.ID); err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(context.Background(), `INSERT INTO product_feature_gate_hits(user_id,feature) VALUES($1,'invalid')`, user.ID); err == nil {
		t.Fatal("invalid feature accepted")
	}
	var columns []string
	if err := pool.QueryRow(context.Background(), `SELECT array_agg(column_name::text ORDER BY ordinal_position) FROM information_schema.columns WHERE table_schema=current_schema() AND table_name='product_feature_gate_hits'`).Scan(&columns); err != nil {
		t.Fatal(err)
	}
	encoded, _ := json.Marshal(columns)
	if string(encoded) != `["user_id","feature","occurred_at"]` {
		t.Fatalf("unexpected properties %s", encoded)
	}
	for _, method := range []string{"GET", "POST", "PUT"} {
		req := httptest.NewRequest(method, "/api/analytics/feature-gates", nil)
		if desktopRequestAllowed(req) != (method == "POST") {
			t.Fatalf("wrong desktop scope %s", method)
		}
	}
}

func TestFeatureGateTimeoutAndMembershipRecheckHTTP(t *testing.T) {
	app, server := gateTestApp(t)
	ctx := context.Background()
	user := seedMCPUser(t, app.db, app, membershipTierFree)
	if _, err := app.db.Exec(ctx, `UPDATE users SET membership_tier='lifetime' WHERE id=$1`, user.ID); err != nil {
		t.Fatal(err)
	}
	app.recordFeatureGateAsync(user, "mcp")
	noGateFacts(t, app.db, user.ID)
	free := seedMCPUser(t, app.db, app, membershipTierFree)
	tx, err := app.db.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer tx.Rollback(ctx)
	if _, err := tx.Exec(ctx, `LOCK TABLE product_feature_gate_hits IN ACCESS EXCLUSIVE MODE`); err != nil {
		t.Fatal(err)
	}
	start := time.Now()
	gateHTTP(t, server, mcpSessionCookie(app, free.AuthUserID), "POST", "/api/mcp/tokens", `{}`, 403, nil)
	gateHTTP(t, server, mcpSessionCookie(app, free.AuthUserID), "POST", "/api/analytics/feature-gates", `{"feature":"repo"}`, 200, nil)
	if time.Since(start) > time.Second {
		t.Fatal("analytics lock delayed original response")
	}
	time.Sleep(2300 * time.Millisecond)
	if err := tx.Rollback(ctx); err != nil {
		t.Fatal(err)
	}
	noGateFacts(t, app.db, free.ID)
}

func TestFeatureGatePublicCloneIsFreeHTTP(t *testing.T) {
	app, server := gateTestApp(t)
	ctx := context.Background()
	owner := seedMCPUser(t, app.db, app, membershipTierLifetime)
	free := seedMCPUser(t, app.db, app, membershipTierFree)
	if _, err := app.db.Exec(ctx, `INSERT INTO agent_workspace_settings(user_id,enabled) VALUES($1,true)`, owner.ID); err != nil {
		t.Fatal(err)
	}
	workspace, err := app.createAgentWorkspace(ctx, owner.ID, "Gate clone regression", "", "en")
	if err != nil {
		t.Fatal(err)
	}
	if err := app.setAgentRepositoryPublication(ctx, owner.ID, workspace.WorkspaceID, workspace.Revision, "MIT", false); err != nil {
		t.Fatal(err)
	}
	path := fmt.Sprintf("/api/agent/repositories/%d/clone", workspace.WorkspaceID)
	for _, cookie := range []*http.Cookie{nil, mcpSessionCookie(app, free.AuthUserID)} {
		id, err := randomUUID()
		if err != nil {
			t.Fatal(err)
		}
		body := fmt.Sprintf(`{"expectedRevision":%d,"requestId":%q,"method":"zip"}`, workspace.Revision, id)
		gateHTTP(t, server, cookie, "POST", path, body, 200, nil)
	}
	noGateFacts(t, app.db, free.ID)
}

func TestFeatureGateBrowserHTTP(t *testing.T) {
	if os.Getenv("WRITING_TEST_CHROMIUM") == "" {
		t.Skip("WRITING_TEST_CHROMIUM is required for the separate real-browser suite")
	}
	app, server := gateTestApp(t)
	user := seedMCPUser(t, app.db, app, membershipTierFree)
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
	defer cancel()
	command := exec.CommandContext(ctx, "node", "scripts/_check_feature_gates_ui.mjs")
	command.Dir = "../../.."
	command.Env = append(os.Environ(), "FEATURE_GATE_TEST_BACKEND="+server.URL, "FEATURE_GATE_TEST_COOKIE="+mcpSessionCookie(app, user.AuthUserID).String())
	output, err := command.CombinedOutput()
	t.Log(string(output))
	if err != nil {
		t.Fatal(err)
	}
	facts := waitGateFacts(t, app.db, user.ID, 5)
	for _, feature := range []string{"mcp", "assistant", "repo", "wechat", "feishu"} {
		if facts[feature].IsZero() {
			t.Fatalf("browser missed %s", feature)
		}
	}
}

func TestFeatureGateDesktopIdentityHTTP(t *testing.T) {
	app, server := gateTestApp(t)
	ctx := context.Background()
	user := seedMCPUser(t, app.db, app, membershipTierFree)
	other := seedMCPUser(t, app.db, app, membershipTierFree)
	pair, err := app.issueDesktopTokenPair(ctx, app.db, user.ID, "")
	if err != nil {
		t.Fatal(err)
	}
	headers := map[string]string{"Authorization": "Bearer " + pair.AccessToken, "X-Auth-User-Id": other.AuthUserID}
	gateHTTP(t, server, nil, "POST", "/api/analytics/feature-gates", `{"feature":"mcp"}`, 200, headers)
	waitGateFacts(t, app.db, user.ID, 1)
	noGateFacts(t, app.db, other.ID)
	if _, err := app.db.Exec(ctx, `UPDATE users SET session_version=session_version+1 WHERE id=$1`, user.ID); err != nil {
		t.Fatal(err)
	}
	gateHTTP(t, server, nil, "POST", "/api/analytics/feature-gates", `{"feature":"repo"}`, 401, headers)
	if len(gateFacts(t, app.db, user.ID)) != 1 {
		t.Fatal("revoked desktop session recorded intent")
	}
}
