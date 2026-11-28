package server

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/modelcontextprotocol/go-sdk/mcp"

	"koinote/backend/internal/config"
	"koinote/backend/internal/model"
)

func TestMCPActivationClientNames(t *testing.T) {
	for _, tc := range []struct{ name, want string }{
		{"codex", "codex"}, {" Codex-MCP-Client ", "codex"},
		{"CLAUDE-CODE", "claude-code"}, {"OpenCode", "opencode"}, {"OpenClaw", "openclaw"},
		{"", "other"}, {"unknown", "other"}, {"my-codex-client", "other"},
		{"claude-code/1.0", "other"}, {"codex\nprivate title", "other"},
		{strings.Repeat("codex", 1000), "other"},
	} {
		if got := normalizeMCPClient(tc.name); got != tc.want {
			t.Errorf("normalize %q = %q, want %q", tc.name, got, tc.want)
		}
	}
}

func TestMCPActivationCoversRegisteredTools(t *testing.T) {
	registered := make(map[string]bool)
	for _, scope := range []string{"read", "write", "publish", "agent_read", "agent_write"} {
		for _, name := range listInMemoryMCPTools(t, mcpPrincipal{Scope: scope}) {
			registered[name] = true
			if _, ok := mcpActivationTools[name]; !ok {
				t.Errorf("registered tool %s needs an explicit activation decision", name)
			}
		}
	}
	for name, event := range mcpActivationTools {
		if !registered[name] || (event != "" && event != milestoneMCPFirstRead && event != milestoneMCPFirstWrite) {
			t.Errorf("invalid classification %s = %s", name, event)
		}
	}
	for _, name := range []string{"get_agent_credits", "push_wechat_draft", "sync_document_to_feishu", "list_wechat_accounts", "get_unregistered", "update_unregistered"} {
		if mcpActivationTools[name] != "" {
			t.Errorf("excluded tool %s records a read/write", name)
		}
	}
}

type activationFact struct {
	At     time.Time
	Client *string
}

func activationFacts(t *testing.T, pool *pgxpool.Pool, userID int) map[productMilestone]activationFact {
	t.Helper()
	rows, err := pool.Query(context.Background(), `SELECT event_name, occurred_at, client FROM product_milestones WHERE user_id=$1 AND event_name LIKE 'mcp_%'`, userID)
	if err != nil {
		t.Fatal(err)
	}
	defer rows.Close()
	facts := make(map[productMilestone]activationFact)
	for rows.Next() {
		var event productMilestone
		var fact activationFact
		if err := rows.Scan(&event, &fact.At, &fact.Client); err != nil {
			t.Fatal(err)
		}
		if _, exists := facts[event]; exists {
			t.Fatalf("duplicate event %s", event)
		}
		facts[event] = fact
	}
	if err := rows.Err(); err != nil {
		t.Fatal(err)
	}
	return facts
}

func waitActivationFacts(t *testing.T, pool *pgxpool.Pool, userID int, client string, events ...productMilestone) map[productMilestone]activationFact {
	t.Helper()
	deadline := time.Now().Add(4 * time.Second)
	for {
		facts := activationFacts(t, pool, userID)
		ready := len(facts) == len(events)
		for _, event := range events {
			_, ok := facts[event]
			ready = ready && ok
		}
		if client != "" {
			got := facts[milestoneMCPConnected].Client
			ready = ready && got != nil && *got == client
		}
		if ready {
			return facts
		}
		if time.Now().After(deadline) {
			t.Fatalf("activation facts = %+v, want %v client=%q", facts, events, client)
		}
		time.Sleep(10 * time.Millisecond)
	}
}

func activationTestApp(t *testing.T) (*App, *httptest.Server) {
	t.Helper()
	app := New(config.Config{SessionSecret: "activation-integration", AppURL: "http://127.0.0.1"}, newGCTestPool(t))
	server := httptest.NewServer(app.Routes())
	t.Cleanup(server.Close)
	return app, server
}

func activationClient(t *testing.T, server *httptest.Server, secret, name string) *mcp.ClientSession {
	t.Helper()
	client := mcp.NewClient(&mcp.Implementation{Name: name, Version: "1.0.0"}, nil)
	session, err := client.Connect(context.Background(), &mcp.StreamableClientTransport{
		Endpoint: server.URL + "/mcp", DisableStandaloneSSE: true, MaxRetries: -1,
		HTTPClient: &http.Client{Transport: mcpBearerTransport{token: secret, base: http.DefaultTransport}},
	}, nil)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = session.Close() })
	return session
}

func TestMCPActivationTokenScopesAndClientsHTTP(t *testing.T) {
	app, server := activationTestApp(t)
	for _, tc := range []struct{ scope, name, category, tool string }{
		{"read", "codex-mcp-client", "codex", "list_documents"},
		{"write", "claude-code", "claude-code", "list_documents"},
		{"agent_read", "opencode", "opencode", "list_agent_workspaces"},
		{"agent_write", "openclaw", "openclaw", "list_agent_workspaces"},
		{"read", "private-client-name", "other", "list_documents"},
	} {
		t.Run(tc.scope+"/"+tc.category, func(t *testing.T) {
			user := seedMCPUser(t, app.db, app, membershipTierLifetime)
			if _, err := app.db.Exec(context.Background(), `INSERT INTO agent_workspace_settings (user_id,enabled) VALUES ($1,true)`, user.ID); err != nil {
				t.Fatal(err)
			}
			token := createMCPTokenForTest(t, server, mcpSessionCookie(app, user.AuthUserID), "Private token label", tc.scope)
			waitActivationFacts(t, app.db, user.ID, "", milestoneMCPTokenCreated)
			session := activationClient(t, server, token.Secret, tc.name)
			if _, err := session.ListTools(context.Background(), nil); err != nil {
				t.Fatal(err)
			}
			if facts := activationFacts(t, app.db, user.ID); len(facts) != 1 {
				t.Fatalf("initialize/tools/list recorded success: %+v", facts)
			}
			var client string
			if err := app.db.QueryRow(context.Background(), `SELECT client FROM mcp_tokens WHERE token_id=$1`, token.Token.TokenID).Scan(&client); err != nil || client != tc.category {
				t.Fatalf("persisted client=%q, err=%v", client, err)
			}
			var wg sync.WaitGroup
			errors := make(chan error, 8)
			for range 8 {
				wg.Add(1)
				go func() {
					defer wg.Done()
					result, err := session.CallTool(context.Background(), &mcp.CallToolParams{Name: tc.tool, Arguments: map[string]any{}})
					if err != nil {
						errors <- err
						return
					}
					if result.IsError {
						errors <- fmt.Errorf("tool returned IsError")
					}
				}()
			}
			wg.Wait()
			close(errors)
			for err := range errors {
				t.Error(err)
			}
			first := waitActivationFacts(t, app.db, user.ID, tc.category, milestoneMCPTokenCreated, milestoneMCPConnected, milestoneMCPFirstRead)
			// A second token for the same user cannot replace a known connection category.
			second := createMCPTokenForTest(t, server, mcpSessionCookie(app, user.AuthUserID), "Second", tc.scope)
			again := activationClient(t, server, second.Secret, tc.name)
			callMCPToolOK(t, again, tc.tool, map[string]any{})
			facts := waitActivationFacts(t, app.db, user.ID, tc.category, milestoneMCPTokenCreated, milestoneMCPConnected, milestoneMCPFirstRead)
			for event, fact := range first {
				if !facts[event].At.Equal(fact.At) {
					t.Errorf("%s first time changed", event)
				}
			}
		})
	}
	user := seedMCPUser(t, app.db, app, membershipTierLifetime)
	token := createMCPTokenForTest(t, server, mcpSessionCookie(app, user.AuthUserID), "Publishing", "publish")
	session := activationClient(t, server, token.Secret, "codex")
	callMCPToolOK(t, session, "get_agent_credits", map[string]any{})
	waitActivationFacts(t, app.db, user.ID, "codex", milestoneMCPConnected)
}

func TestMCPActivationWritesAndFailuresHTTP(t *testing.T) {
	app, server := activationTestApp(t)
	ctx := context.Background()
	for _, repo := range []bool{false, true} {
		t.Run(fmt.Sprintf("repository=%t", repo), func(t *testing.T) {
			owner := seedMCPUser(t, app.db, app, membershipTierLifetime)
			reader := seedMCPUser(t, app.db, app, membershipTierLifetime)
			scope, readScope, create := "write", "read", "create_document"
			args := map[string]any{"title": "Private title", "content": "Private body"}
			if repo {
				scope, readScope, create = "agent_write", "agent_read", "create_agent_workspace"
				args = map[string]any{"name": "Private repo"}
				for _, user := range []model.User{owner, reader} {
					if _, err := app.db.Exec(ctx, `INSERT INTO agent_workspace_settings (user_id,enabled) VALUES ($1,true)`, user.ID); err != nil {
						t.Fatal(err)
					}
				}
			}
			writeToken := createMCPTokenForTest(t, server, mcpSessionCookie(app, owner.AuthUserID), "Writer", scope)
			readToken := createMCPTokenForTest(t, server, mcpSessionCookie(app, reader.AuthUserID), "Reader", readScope)
			writer := activationClient(t, server, writeToken.Secret, "opencode")
			read := activationClient(t, server, readToken.Secret, "claude-code")
			waitActivationFacts(t, app.db, owner.ID, "", milestoneMCPTokenCreated)
			waitActivationFacts(t, app.db, reader.ID, "", milestoneMCPTokenCreated)
			assertError := func(session *mcp.ClientSession, name string, input any) string {
				t.Helper()
				result, err := session.CallTool(ctx, &mcp.CallToolParams{Name: name, Arguments: input})
				if err == nil && !result.IsError {
					t.Fatalf("%s unexpectedly succeeded", name)
				}
				if err != nil {
					return err.Error()
				}
				return mcpResultText(result)
			}
			assertError(read, create, args)
			assertError(writer, create, map[string]any{"title": strings.Repeat("x", 201), "name": ""})
			if len(activationFacts(t, app.db, owner.ID)) != 1 || len(activationFacts(t, app.db, reader.ID)) != 1 {
				t.Fatal("failed/forbidden call recorded activation")
			}
			created := callMCPToolOK(t, writer, create, args)
			first := waitActivationFacts(t, app.db, owner.ID, "opencode", milestoneMCPTokenCreated, milestoneMCPConnected, milestoneMCPFirstWrite)
			// A separate user reaches a real version conflict before any successful call.
			conflictUser := seedMCPUser(t, app.db, app, membershipTierLifetime)
			if repo {
				if _, err := app.db.Exec(ctx, `INSERT INTO agent_workspace_settings (user_id,enabled) VALUES ($1,true)`, conflictUser.ID); err != nil {
					t.Fatal(err)
				}
			}
			conflictToken := createMCPTokenForTest(t, server, mcpSessionCookie(app, conflictUser.AuthUserID), "Conflict", scope)
			conflict := activationClient(t, server, conflictToken.Secret, "openclaw")
			waitActivationFacts(t, app.db, conflictUser.ID, "", milestoneMCPTokenCreated)
			if repo {
				var workspace agentWorkspaceView
				decodeMCPStructured(t, created, &workspace)
				assertError(read, "get_agent_workspace", map[string]any{"workspaceId": workspace.WorkspaceID})
				own, err := app.createAgentWorkspace(ctx, conflictUser.ID, "Conflict repo", "", "en")
				if err != nil {
					t.Fatal(err)
				}
				if message := assertError(conflict, "update_agent_workspace", map[string]any{"workspaceId": own.WorkspaceID, "expectedRevision": own.Revision + 9, "upsert": []any{map[string]any{"path": "test.md", "contentBase64": base64.StdEncoding.EncodeToString([]byte("private content"))}}}); !strings.Contains(message, "revision conflict") {
					t.Fatalf("expected revision conflict, got %q", message)
				}
				// Existing clients can still use the legacy full-files request.
				callMCPToolOK(t, writer, "update_agent_workspace", map[string]any{"expectedRevision": workspace.Revision, "replaceAll": true, "files": []any{map[string]any{"path": "test.md", "contentBase64": base64.StdEncoding.EncodeToString([]byte("private content"))}}})
			} else {
				var doc struct {
					DocID    string `json:"docId"`
					Revision int64  `json:"revision"`
				}
				decodeMCPStructured(t, created, &doc)
				assertError(read, "get_document", map[string]any{"docId": doc.DocID})
				if _, err := app.db.Exec(ctx, `INSERT INTO documents (doc_id,user_id,title,content,revision) VALUES ($1,$2,'private','before',1)`, conflictUser.AuthUserID, conflictUser.ID); err != nil {
					t.Fatal(err)
				}
				if message := assertError(conflict, "update_document", map[string]any{"docId": conflictUser.AuthUserID, "expectedRevision": 9, "title": "private", "content": "after"}); !strings.Contains(message, "revision conflict") {
					t.Fatalf("expected revision conflict, got %q", message)
				}
				callMCPToolOK(t, writer, "append_to_document", map[string]any{"docId": doc.DocID, "expectedRevision": doc.Revision, "content": "more private content"})
			}
			if len(activationFacts(t, app.db, conflictUser.ID)) != 1 || len(activationFacts(t, app.db, reader.ID)) != 1 {
				t.Fatal("conflict or cross-user read recorded success")
			}
			facts := waitActivationFacts(t, app.db, owner.ID, "opencode", milestoneMCPTokenCreated, milestoneMCPConnected, milestoneMCPFirstWrite)
			if !facts[milestoneMCPFirstWrite].At.Equal(first[milestoneMCPFirstWrite].At) {
				t.Fatal("repeat write changed first time")
			}
		})
	}
}

func activationRPC(t *testing.T, server *httptest.Server, secret, origin, method string, params any) (int, string) {
	t.Helper()
	body, err := json.Marshal(map[string]any{"jsonrpc": "2.0", "id": 1, "method": method, "params": params})
	if err != nil {
		t.Fatal(err)
	}
	req, err := http.NewRequest(http.MethodPost, server.URL+"/mcp", bytes.NewReader(body))
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "application/json, text/event-stream")
	req.Header.Set("MCP-Protocol-Version", "2025-06-18")
	req.Header.Set("Authorization", "Bearer "+secret)
	if origin != "" {
		req.Header.Set("Origin", origin)
	}
	response, err := server.Client().Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	data, err := io.ReadAll(response.Body)
	if err != nil {
		t.Fatal(err)
	}
	return response.StatusCode, string(data)
}

func TestMCPActivationHistoricalClientEnrichmentHTTP(t *testing.T) {
	app, server := activationTestApp(t)
	ctx := context.Background()
	user := seedMCPUser(t, app.db, app, membershipTierLifetime)
	token := createMCPTokenForTest(t, server, mcpSessionCookie(app, user.AuthUserID), "private label", "read")
	waitActivationFacts(t, app.db, user.ID, "", milestoneMCPTokenCreated)
	oldTime := time.Date(2020, 1, 2, 3, 4, 5, 0, time.UTC)
	if _, err := app.db.Exec(ctx, `INSERT INTO product_milestones(user_id,event_name,occurred_at) VALUES ($1,'mcp_connected',$2)`, user.ID, oldTime); err != nil {
		t.Fatal(err)
	}
	initialize := map[string]any{"protocolVersion": "2025-06-18", "capabilities": map[string]any{}}
	// Old clients can omit clientInfo and still use stateless tools.
	status, body := activationRPC(t, server, token.Secret, "", "initialize", initialize)
	if status != 200 || strings.Contains(body, `"error"`) {
		t.Fatalf("missing info: %d %s", status, body)
	}
	if fact := activationFacts(t, app.db, user.ID)[milestoneMCPConnected]; fact.Client != nil || !fact.At.Equal(oldTime) {
		t.Fatal("initialize changed historical connection")
	}
	status, body = activationRPC(t, server, token.Secret, "", "tools/call", map[string]any{"name": "list_documents", "arguments": map[string]any{}})
	if status != 200 || strings.Contains(body, `"isError":true`) {
		t.Fatalf("legacy call: %d %s", status, body)
	}
	waitActivationFacts(t, app.db, user.ID, "other", milestoneMCPTokenCreated, milestoneMCPConnected, milestoneMCPFirstRead)
	initialize["clientInfo"] = map[string]any{"name": "codex", "version": "private-version", "title": "private-title", "filename": "private-file"}
	for _, tc := range []struct {
		secret, origin string
		status         int
	}{
		{token.Secret, "https://attacker.example", 403}, {"invalid", "", 401},
	} {
		if status, _ := activationRPC(t, server, tc.secret, tc.origin, "initialize", initialize); status != tc.status {
			t.Fatalf("status=%d, want=%d", status, tc.status)
		}
	}
	var category string
	if err := app.db.QueryRow(ctx, `SELECT client FROM mcp_tokens WHERE token_id=$1`, token.Token.TokenID).Scan(&category); err != nil || category != "other" {
		t.Fatalf("rejected initialization changed category: %s %v", category, err)
	}
	status, body = activationRPC(t, server, token.Secret, "", "initialize", initialize)
	if status != 200 || strings.Contains(body, `"error"`) {
		t.Fatalf("initialize: %d %s", status, body)
	}
	if *activationFacts(t, app.db, user.ID)[milestoneMCPConnected].Client != "other" {
		t.Fatal("initialize alone enriched connection")
	}
	session := activationClient(t, server, token.Secret, "openclaw")
	callMCPToolOK(t, session, "list_documents", map[string]any{})
	facts := waitActivationFacts(t, app.db, user.ID, "codex", milestoneMCPTokenCreated, milestoneMCPConnected, milestoneMCPFirstRead)
	if !facts[milestoneMCPConnected].At.Equal(oldTime) {
		t.Fatal("historical timestamp changed")
	}
	second := createMCPTokenForTest(t, server, mcpSessionCookie(app, user.AuthUserID), "other token", "read")
	secondSession := activationClient(t, server, second.Secret, "claude-code")
	callMCPToolOK(t, secondSession, "list_documents", map[string]any{})
	waitActivationFacts(t, app.db, user.ID, "codex", milestoneMCPTokenCreated, milestoneMCPConnected, milestoneMCPFirstRead)
	var stored string
	if err := app.db.QueryRow(ctx, `SELECT json_agg(m)::text FROM product_milestones m WHERE user_id=$1`, user.ID).Scan(&stored); err != nil {
		t.Fatal(err)
	}
	for _, forbidden := range []string{"private-", token.Secret, second.Secret, "clientInfo", "filename", "title", "content"} {
		if strings.Contains(stored, forbidden) {
			t.Fatalf("private property %q persisted", forbidden)
		}
	}
}

func TestMCPActivationTokenRejectionsAndRollbackHTTP(t *testing.T) {
	app, server := activationTestApp(t)
	ctx := context.Background()
	free := seedMCPUser(t, app.db, app, membershipTierFree)
	user := seedMCPUser(t, app.db, app, membershipTierLifetime)
	for _, tc := range []struct {
		cookie *http.Cookie
		body   any
		status int
	}{
		{nil, map[string]any{"name": "test", "scope": "read"}, 401},
		{mcpSessionCookie(app, free.AuthUserID), map[string]any{"name": "test", "scope": "read"}, 403},
		{mcpSessionCookie(app, user.AuthUserID), map[string]any{"name": "", "scope": "read"}, 400},
		{mcpSessionCookie(app, user.AuthUserID), map[string]any{"name": "test", "scope": "unknown"}, 400},
	} {
		resp := requestMCPTokenAPI(t, server.Client(), "POST", server.URL+"/api/mcp/tokens", tc.cookie, tc.body)
		resp.Body.Close()
		if resp.StatusCode != tc.status {
			t.Fatalf("token status=%d, want=%d", resp.StatusCode, tc.status)
		}
	}
	// A deferred constraint fails at COMMIT, after the INSERT has succeeded.
	_, err := app.db.Exec(ctx, fmt.Sprintf(`
		CREATE FUNCTION activation_test_token_rollback() RETURNS trigger LANGUAGE plpgsql AS $$
		BEGIN RAISE EXCEPTION 'forced token commit failure'; END $$;
		CREATE CONSTRAINT TRIGGER activation_test_token_rollback AFTER INSERT ON mcp_tokens
		DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.user_id = %d)
		EXECUTE FUNCTION activation_test_token_rollback();`, user.ID))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_, err := app.db.Exec(ctx, `DROP TRIGGER activation_test_token_rollback ON mcp_tokens; DROP FUNCTION activation_test_token_rollback()`)
		if err != nil {
			t.Error(err)
		}
	})
	resp := requestMCPTokenAPI(t, server.Client(), "POST", server.URL+"/api/mcp/tokens", mcpSessionCookie(app, user.AuthUserID), map[string]any{"name": "test", "scope": "read"})
	resp.Body.Close()
	if resp.StatusCode != 500 {
		t.Fatalf("commit failure status=%d", resp.StatusCode)
	}
	var count int
	if err := app.db.QueryRow(ctx, `SELECT count(*) FROM mcp_tokens WHERE user_id=$1`, user.ID).Scan(&count); err != nil || count != 0 {
		t.Fatalf("rolled-back token count=%d err=%v", count, err)
	}
	if len(activationFacts(t, app.db, user.ID)) != 0 || len(activationFacts(t, app.db, free.ID)) != 0 {
		t.Fatal("failed token creation recorded milestone")
	}
}

func TestMCPActivationAnalyticsFailureIsIsolatedHTTP(t *testing.T) {
	app, server := activationTestApp(t)
	ctx := context.Background()
	user := seedMCPUser(t, app.db, app, membershipTierLifetime)
	// Reject only this user's analytics, with sensitive-looking DB detail to check logs.
	_, err := app.db.Exec(ctx, fmt.Sprintf(`
		CREATE FUNCTION activation_test_reject_analytics() RETURNS trigger LANGUAGE plpgsql AS $$
		BEGIN RAISE EXCEPTION 'private-error-detail-client-token-title'; END $$;
		CREATE TRIGGER activation_test_reject_analytics BEFORE INSERT OR UPDATE ON product_milestones
		FOR EACH ROW WHEN (NEW.user_id = %d AND NEW.event_name LIKE 'mcp_%%')
		EXECUTE FUNCTION activation_test_reject_analytics();
		CREATE TRIGGER activation_test_reject_client BEFORE UPDATE OF client ON mcp_tokens
		FOR EACH ROW WHEN (NEW.user_id = %d) EXECUTE FUNCTION activation_test_reject_analytics();`, user.ID, user.ID))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_, err := app.db.Exec(ctx, `DROP TRIGGER activation_test_reject_analytics ON product_milestones; DROP TRIGGER activation_test_reject_client ON mcp_tokens; DROP FUNCTION activation_test_reject_analytics()`)
		if err != nil {
			t.Error(err)
		}
	})
	logFile, err := os.CreateTemp(t.TempDir(), "activation-log")
	if err != nil {
		t.Fatal(err)
	}
	originalLog := log.Writer()
	log.SetOutput(logFile)
	t.Cleanup(func() { log.SetOutput(originalLog); logFile.Close() })
	token := createMCPTokenForTest(t, server, mcpSessionCookie(app, user.AuthUserID), "Secret label", "write")
	session := activationClient(t, server, token.Secret, "codex")
	if _, err := app.db.Exec(ctx, `INSERT INTO documents(doc_id,user_id,title,content,revision) VALUES($1,$2,'before','before',1)`, user.AuthUserID, user.ID); err != nil {
		t.Fatal(err)
	}
	callMCPToolOK(t, session, "update_document", map[string]any{"docId": user.AuthUserID, "expectedRevision": 1, "title": "after", "content": "after"})
	callMCPToolOK(t, session, "list_documents", map[string]any{})
	var revision int
	var content string
	if err := app.db.QueryRow(ctx, `SELECT revision,content FROM documents WHERE doc_id=$1`, user.AuthUserID).Scan(&revision, &content); err != nil || revision != 2 || content != "after" {
		t.Fatalf("business write failed: %d %s %v", revision, content, err)
	}
	deadline := time.Now().Add(3 * time.Second)
	for {
		data, err := os.ReadFile(logFile.Name())
		if err != nil {
			t.Fatal(err)
		}
		if bytes.Contains(data, []byte("private-error-detail")) || bytes.Contains(data, []byte(token.Secret)) {
			t.Fatal("analytics logged private DB details")
		}
		if bytes.Contains(data, []byte("product activation mcp_first_read: write_failed")) && bytes.Contains(data, []byte("product activation mcp_first_write: write_failed")) && bytes.Contains(data, []byte("product activation mcp_token_created: write_failed")) {
			break
		}
		if time.Now().After(deadline) {
			t.Fatalf("expected safe failure logs, got %s", data)
		}
		time.Sleep(10 * time.Millisecond)
	}
	if len(activationFacts(t, app.db, user.ID)) != 0 {
		t.Fatal("rejected analytics unexpectedly persisted")
	}
}

func TestMCPActivationConfigGrantAndTokenQuotaHTTP(t *testing.T) {
	app, server := activationTestApp(t)
	user := seedMCPUser(t, app.db, app, membershipTierFree)
	cookie := mcpSessionCookie(app, user.AuthUserID)
	envelope, err := json.Marshal(map[string]any{
		"version": 1, "kdf": "PBKDF2-SHA-256", "iterations": 310000,
		"salt":       base64.StdEncoding.EncodeToString(make([]byte, 16)),
		"iv":         base64.StdEncoding.EncodeToString(make([]byte, 12)),
		"ciphertext": base64.StdEncoding.EncodeToString(make([]byte, 16)),
	})
	if err != nil {
		t.Fatal(err)
	}
	resp := requestMCPTokenAPI(t, server.Client(), "POST", server.URL+"/api/config-snapshots", cookie, configSnapshotCreateInput{Name: "private config", FileCount: 1, EnvelopeVersion: 1, Envelope: string(envelope)})
	var created struct {
		Snapshot configSnapshotSummary `json:"snapshot"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&created); err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	if resp.StatusCode != 201 {
		t.Fatalf("snapshot status=%d", resp.StatusCode)
	}
	resp = requestMCPTokenAPI(t, server.Client(), "POST", server.URL+"/api/config-snapshots/"+created.Snapshot.SnapshotID+"/agent-sync", cookie, map[string]any{"revision": 1})
	var grant struct {
		Token string `json:"token"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&grant); err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	if resp.StatusCode != 201 {
		t.Fatalf("grant status=%d", resp.StatusCode)
	}
	session, err := connectMCPClient(context.Background(), server.URL+"/api/config-sync/mcp", grant.Token)
	if err != nil {
		t.Fatal(err)
	}
	defer session.Close()
	callMCPToolOK(t, session, "get_config_sync_snapshot", map[string]any{})
	if len(activationFacts(t, app.db, user.ID)) != 0 {
		t.Fatal("config grant produced document MCP activation")
	}
	limited := seedMCPUser(t, app.db, app, membershipTierLifetime)
	for range mcpTokenMaxActive {
		createMCPTokenForTest(t, server, mcpSessionCookie(app, limited.AuthUserID), "publish only", "publish")
	}
	resp = requestMCPTokenAPI(t, server.Client(), "POST", server.URL+"/api/mcp/tokens", mcpSessionCookie(app, limited.AuthUserID), map[string]any{"name": "over quota", "scope": "read"})
	defer resp.Body.Close()
	if resp.StatusCode != 409 || decodeHTTPErrorCode(t, resp) != "mcp_token_limit_reached" {
		t.Fatal("token quota was not enforced")
	}
	if len(activationFacts(t, app.db, limited.ID)) != 0 {
		t.Fatal("publish tokens or rejected creation produced activation")
	}
}

func TestMCPActivationTimeoutDoesNotBlockHTTP(t *testing.T) {
	app, server := activationTestApp(t)
	user := seedMCPUser(t, app.db, app, membershipTierLifetime)
	token := createMCPTokenForTest(t, server, mcpSessionCookie(app, user.AuthUserID), "reader", "read")
	waitActivationFacts(t, app.db, user.ID, "", milestoneMCPTokenCreated)
	session := activationClient(t, server, token.Secret, "codex")
	ctx := context.Background()
	tx, err := app.db.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer tx.Rollback(ctx)
	if _, err := tx.Exec(ctx, `LOCK TABLE product_milestones IN ACCESS EXCLUSIVE MODE`); err != nil {
		t.Fatal(err)
	}
	started := time.Now()
	callCtx, cancel := context.WithTimeout(ctx, time.Second)
	defer cancel()
	result, err := session.CallTool(callCtx, &mcp.CallToolParams{Name: "list_documents", Arguments: map[string]any{}})
	if err != nil || result.IsError {
		t.Fatalf("analytics lock blocked the tool: %v", err)
	}
	// Keep the statistics table unavailable past the writer's two-second deadline.
	time.Sleep(time.Until(started.Add(2500 * time.Millisecond)))
	if err := tx.Rollback(ctx); err != nil {
		t.Fatal(err)
	}
	if facts := activationFacts(t, app.db, user.ID); len(facts) != 1 {
		t.Fatalf("timed-out analytics persisted: %+v", facts)
	}
	callMCPToolOK(t, session, "list_documents", map[string]any{})
	waitActivationFacts(t, app.db, user.ID, "codex", milestoneMCPTokenCreated, milestoneMCPConnected, milestoneMCPFirstRead)
}

func TestMCPActivationAccountDeletionHTTP(t *testing.T) {
	app, server := activationTestApp(t)
	user := seedMCPUser(t, app.db, app, membershipTierLifetime)
	cookie := mcpSessionCookie(app, user.AuthUserID)
	token := createMCPTokenForTest(t, server, cookie, "reader", "read")
	session := activationClient(t, server, token.Secret, "codex")
	callMCPToolOK(t, session, "list_documents", map[string]any{})
	waitActivationFacts(t, app.db, user.ID, "codex", milestoneMCPTokenCreated, milestoneMCPConnected, milestoneMCPFirstRead)
	if _, err := app.db.Exec(context.Background(), `INSERT INTO product_feature_gate_hits(user_id,feature) VALUES($1,'mcp')`, user.ID); err != nil {
		t.Fatal(err)
	}
	response := requestMCPTokenAPI(t, server.Client(), "DELETE", server.URL+"/api/account", cookie, map[string]any{"confirmation": user.Email})
	defer response.Body.Close()
	if response.StatusCode != 200 {
		t.Fatalf("account deletion status=%d", response.StatusCode)
	}
	var count int
	if err := app.db.QueryRow(context.Background(), `SELECT (SELECT count(*) FROM product_milestones WHERE user_id=$1)+(SELECT count(*) FROM product_feature_gate_hits WHERE user_id=$1)+(SELECT count(*) FROM mcp_tokens WHERE user_id=$1)`, user.ID).Scan(&count); err != nil || count != 0 {
		t.Fatalf("deleted account retained %d analytics/token rows: %v", count, err)
	}
	status, _ := activationRPC(t, server, token.Secret, "", "tools/list", map[string]any{})
	if status != 401 {
		t.Fatalf("deleted token status=%d", status)
	}
}

func TestMCPActivationConcurrentWritesHTTP(t *testing.T) {
	app, server := activationTestApp(t)
	user := seedMCPUser(t, app.db, app, membershipTierLifetime)
	token := createMCPTokenForTest(t, server, mcpSessionCookie(app, user.AuthUserID), "writer", "write")
	session := activationClient(t, server, token.Secret, "codex")
	var wg sync.WaitGroup
	errors := make(chan error, 8)
	for i := range 8 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			result, err := session.CallTool(context.Background(), &mcp.CallToolParams{Name: "create_folder", Arguments: map[string]any{"name": fmt.Sprintf("private-folder-%d", i)}})
			if err != nil {
				errors <- err
				return
			}
			if result.IsError {
				errors <- fmt.Errorf("create_folder returned IsError")
			}
		}()
	}
	wg.Wait()
	close(errors)
	for err := range errors {
		t.Error(err)
	}
	first := waitActivationFacts(t, app.db, user.ID, "codex", milestoneMCPTokenCreated, milestoneMCPConnected, milestoneMCPFirstWrite)
	var count int
	if err := app.db.QueryRow(context.Background(), `SELECT count(*) FROM folders WHERE user_id=$1`, user.ID).Scan(&count); err != nil || count != 8 {
		t.Fatalf("concurrent business writes=%d err=%v", count, err)
	}
	callMCPToolOK(t, session, "create_folder", map[string]any{"name": "one more"})
	facts := waitActivationFacts(t, app.db, user.ID, "codex", milestoneMCPTokenCreated, milestoneMCPConnected, milestoneMCPFirstWrite)
	if !facts[milestoneMCPFirstWrite].At.Equal(first[milestoneMCPFirstWrite].At) {
		t.Fatal("repeat write changed first time")
	}
}
