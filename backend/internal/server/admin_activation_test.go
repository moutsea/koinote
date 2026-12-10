package server

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"koinote/backend/internal/config"
	"koinote/backend/internal/migrations"
	"koinote/backend/internal/model"
)

// Each suite has its own schema, so exact totals and failure injection cannot
// affect other database tests. TEST_DATABASE_URL still points to a test DB.
func newAdminActivationTestApp(t *testing.T) *App {
	t.Helper()
	root := newGCTestPool(t)
	id, err := randomUUID()
	if err != nil {
		t.Fatal(err)
	}
	schema := "admin_activation_" + strings.ReplaceAll(id, "-", "")
	identifier := pgx.Identifier{schema}.Sanitize()
	if _, err := root.Exec(context.Background(), "CREATE SCHEMA "+identifier); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if _, err := root.Exec(context.Background(), "DROP SCHEMA "+identifier+" CASCADE"); err != nil {
			t.Error(err)
		}
	})
	// Keep public tables out of search_path. Only expose the real pgcrypto
	// digest function needed by historical migrations in this isolated schema.
	var cryptoSchema string
	if err := root.QueryRow(context.Background(), `SELECT n.nspname FROM pg_extension e
		JOIN pg_namespace n ON n.oid=e.extnamespace WHERE e.extname='pgcrypto'`).Scan(&cryptoSchema); err != nil {
		t.Fatal(err)
	}
	if _, err := root.Exec(context.Background(), "CREATE FUNCTION "+identifier+".digest(bytea,text) RETURNS bytea LANGUAGE sql IMMUTABLE STRICT AS 'SELECT "+pgx.Identifier{cryptoSchema}.Sanitize()+".digest($1,$2)'"); err != nil {
		t.Fatal(err)
	}
	cfg := root.Config().Copy()
	cfg.ConnConfig.RuntimeParams["search_path"] = schema
	pool, err := pgxpool.NewWithConfig(context.Background(), cfg)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)
	if err := migrations.Apply(context.Background(), pool, "../../migrations"); err != nil {
		t.Fatal(err)
	}
	// Explicitly model A-only collection even after other producers are shipped.
	if _, err := pool.Exec(context.Background(), `UPDATE product_analytics_meta
		SET mcp_tracking_started_at=now(), assistant_tracking_started_at=NULL,
		    hub_tracking_started_at=NULL, config_tracking_started_at=NULL, gate_tracking_started_at=NULL`); err != nil {
		t.Fatal(err)
	}
	return New(config.Config{SessionSecret: "activation-admin-test", TimeZone: "Asia/Singapore"}, pool)
}

func seedAdminActivationUser(t *testing.T, app *App, registeredAt time.Time, admin bool) model.User {
	t.Helper()
	user := seedMCPUser(t, app.db, app, membershipTierFree)
	if _, err := app.db.Exec(context.Background(), `UPDATE users SET created_at=$2, is_admin=$3 WHERE id=$1`, user.ID, registeredAt, admin); err != nil {
		t.Fatal(err)
	}
	return user
}

func seedAdminActivationEvent(t *testing.T, app *App, user model.User, event productMilestone, at time.Time) {
	t.Helper()
	if _, err := app.db.Exec(context.Background(), `INSERT INTO product_milestones(user_id,event_name,occurred_at) VALUES($1,$2,$3)`, user.ID, event, at); err != nil {
		t.Fatal(err)
	}
}

func seedAdminActivationGate(t *testing.T, app *App, user model.User, feature string, at time.Time) {
	t.Helper()
	if _, err := app.db.Exec(context.Background(), `INSERT INTO product_feature_gate_hits(user_id,feature,occurred_at) VALUES($1,$2,$3)`, user.ID, feature, at); err != nil {
		t.Fatal(err)
	}
}

func readAdminActivationHTTP(t *testing.T, server *httptest.Server, app *App, user model.User, query string) (adminStatsResponse, []byte) {
	t.Helper()
	req, err := http.NewRequest(http.MethodGet, server.URL+"/api/admin/stats"+query, nil)
	if err != nil {
		t.Fatal(err)
	}
	req.AddCookie(mcpSessionCookie(app, user.AuthUserID))
	response, err := server.Client().Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	body, err := io.ReadAll(response.Body)
	if err != nil {
		t.Fatal(err)
	}
	if response.StatusCode != http.StatusOK {
		t.Fatalf("HTTP status=%d body=%s", response.StatusCode, body)
	}
	if response.Header.Get("Cache-Control") != "no-store" {
		t.Fatalf("admin stats response must not be cached, Cache-Control=%q", response.Header.Get("Cache-Control"))
	}
	var stats adminStatsResponse
	if err := json.Unmarshal(body, &stats); err != nil {
		t.Fatal(err)
	}
	return stats, body
}

func TestAdminActivationHTTPWindows(t *testing.T) {
	app := newAdminActivationTestApp(t)
	// The production handler supplies time.Now to this same implementation.
	// Use a fixed non-UTC clock over real HTTP to verify UTC boundaries exactly.
	asOf := time.Date(2026, 10, 25, 12, 34, 56, 0, time.FixedZone("test", 8*60*60))
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/admin/stats", func(w http.ResponseWriter, r *http.Request) {
		app.adminStatsAt(w, r, asOf)
	})
	server := httptest.NewServer(mux)
	defer server.Close()

	for _, days := range []int{7, 28, 90} {
		t.Run(fmt.Sprint(days), func(t *testing.T) {
			start := asOf.UTC().AddDate(0, 0, -days)
			admin := seedAdminActivationUser(t, app, start.AddDate(0, 0, -200), true)
			if _, err := app.db.Exec(context.Background(), `UPDATE product_analytics_meta SET tracking_started_at=$1,
				mcp_tracking_started_at=$1,assistant_tracking_started_at=$1,hub_tracking_started_at=$1,
				config_tracking_started_at=$1,gate_tracking_started_at=$1`, start.AddDate(0, 0, -1)); err != nil {
				t.Fatal(err)
			}
			atStart := seedAdminActivationUser(t, app, start, false)
			inside := seedAdminActivationUser(t, app, asOf.Add(-2*time.Hour), false)
			before := seedAdminActivationUser(t, app, start.Add(-time.Microsecond), false)
			atEnd := seedAdminActivationUser(t, app, asOf, false)
			future := seedAdminActivationUser(t, app, asOf.Add(time.Hour), false)
			assistantOnly := seedAdminActivationUser(t, app, asOf.Add(-2*time.Hour), false)
			seedAdminActivationEvent(t, app, assistantOnly, milestoneAssistantFirstTask, asOf.Add(-time.Hour))
			preRegistration := seedAdminActivationUser(t, app, asOf.Add(-30*time.Minute), false)
			events := []productMilestone{
				milestoneMCPTokenCreated, milestoneMCPConnected, milestoneMCPFirstRead, milestoneMCPFirstWrite,
				milestoneAssistantFirstTask, milestoneAssistantFirstChangeApplied,
				milestoneHubFirstClone, milestoneHubFirstFork, milestoneConfigFirstSnapshot, milestoneConfigFirstAgentSync,
			}
			for _, event := range events {
				seedAdminActivationEvent(t, app, atStart, event, start)
				seedAdminActivationEvent(t, app, before, event, start.Add(-time.Microsecond))
				seedAdminActivationEvent(t, app, atEnd, event, asOf)
				seedAdminActivationEvent(t, app, future, event, asOf.Add(time.Hour))
				// Exercise the shared writer's real conflict path, including a
				// repeat timestamp inside the reporting window.
				if _, err := app.db.Exec(context.Background(), `INSERT INTO product_milestones(user_id,event_name,occurred_at)
					VALUES($1,$2,$3) ON CONFLICT(user_id,event_name) DO NOTHING`, before.ID, event, asOf.Add(-time.Hour)); err != nil {
					t.Fatal(err)
				}
				if err := app.insertProductMilestone(context.Background(), before.ID, event); err != nil {
					t.Fatal(err)
				}
			}
			seedAdminActivationEvent(t, app, atStart, milestoneFirstDocument, start)
			seedAdminActivationEvent(t, app, inside, milestoneFirstDocument, asOf.Add(-110*time.Minute))
			seedAdminActivationEvent(t, app, inside, milestoneCheckoutStarted, asOf.Add(-100*time.Minute))
			seedAdminActivationEvent(t, app, inside, milestoneCheckoutCompleted, asOf.Add(-90*time.Minute))
			seedAdminActivationEvent(t, app, inside, milestoneMCPConnected, asOf.Add(-80*time.Minute))
			seedAdminActivationEvent(t, app, inside, milestoneAssistantFirstTask, asOf.Add(-70*time.Minute))
			for _, event := range []productMilestone{milestoneMCPConnected, milestoneFirstDocument, milestoneCheckoutCompleted} {
				seedAdminActivationEvent(t, app, preRegistration, event, asOf.Add(-time.Hour))
			}
			if _, err := app.db.Exec(context.Background(), `UPDATE product_milestones SET client=CASE WHEN user_id=$1 THEN 'codex' ELSE 'opencode' END
				WHERE user_id IN ($1,$2) AND event_name='mcp_connected'`, atStart.ID, inside.ID); err != nil {
				t.Fatal(err)
			}
			for _, client := range []string{"claude-code", "openclaw", "other"} {
				user := seedAdminActivationUser(t, app, start.Add(-time.Hour), false)
				seedAdminActivationEvent(t, app, user, milestoneMCPConnected, asOf.Add(-time.Microsecond))
				if _, err := app.db.Exec(context.Background(), `UPDATE product_milestones SET client=$2 WHERE user_id=$1 AND event_name='mcp_connected'`, user.ID, client); err != nil {
					t.Fatal(err)
				}
			}
			for _, feature := range []string{"mcp", "assistant", "repo", "config", "wechat", "x", "feishu"} {
				seedAdminActivationGate(t, app, atStart, feature, start)
				seedAdminActivationGate(t, app, before, feature, start.Add(-time.Microsecond))
				seedAdminActivationGate(t, app, atEnd, feature, asOf)
				seedAdminActivationGate(t, app, future, feature, asOf.Add(time.Hour))
				if _, err := app.db.Exec(context.Background(), `INSERT INTO product_feature_gate_hits(user_id,feature,occurred_at)
					VALUES($1,$2,$3) ON CONFLICT(user_id,feature) DO NOTHING`, before.ID, feature, asOf.Add(-time.Hour)); err != nil {
					t.Fatal(err)
				}
			}
			seedAdminActivationGate(t, app, inside, "mcp", asOf.Add(-time.Microsecond))
			funnel, err := app.loadAdminFunnel(context.Background(), adminFunnelWindow{Cumulative: true, To: asOf.UTC(), TimeZone: app.cfg.TimeZone})
			if err != nil {
				t.Fatal(err)
			}
			retention, err := app.loadAdminRetention(context.Background())
			if err != nil {
				t.Fatal(err)
			}
			stats, body := readAdminActivationHTTP(t, server, app, admin, fmt.Sprintf("?activationDays=%d", days))
			got := stats.Activation
			if !stats.Funnel.Window.Cumulative || stats.Funnel.Window.From != nil || !stats.Funnel.Window.To.Equal(asOf) {
				t.Errorf("omitted funnelDays must report cumulative counts: %+v", stats.Funnel.Window)
			}
			if got.Error != "" || got.Days != days || !got.From.Equal(start) || !got.AsOf.Equal(asOf) || got.AsOf.Location() != time.UTC || !stats.GeneratedAt.Equal(got.AsOf) {
				t.Fatalf("window/asOf mismatch: %+v", got)
			}
			for _, event := range events {
				want := int64(1)
				if event == milestoneMCPConnected {
					want = 6
				} else if event == milestoneAssistantFirstTask {
					want = 3
				}
				if got.Events[string(event)] != want {
					t.Errorf("event %s = %d, want %d", event, got.Events[string(event)], want)
				}
			}
			if len(got.Events) != 10 || len(got.Features) != 7 || len(got.Clients) != 5 {
				t.Fatalf("enum set incomplete: %+v", got)
			}
			if !reflect.DeepEqual(got.Clients, map[string]int64{"codex": 1, "claude-code": 1, "opencode": 1, "openclaw": 1, "other": 2}) {
				t.Errorf("clients = %v", got.Clients)
			}
			for feature, count := range got.Features {
				want := int64(1)
				if feature == "mcp" {
					want = 2
				}
				if count != want {
					t.Errorf("feature %s = %d, want %d", feature, count, want)
				}
			}
			if got.FeatureUsers != 2 {
				t.Errorf("feature union = %d, want 2", got.FeatureUsers)
			}
			if got.ActivatedUsers != 7 {
				t.Errorf("MCP/assistant union = %d, want 7", got.ActivatedUsers)
			}
			wantCohort := adminActivationCohort{Registered: 4, FirstDocument: 2, Activated: 3, CheckoutStarted: 1, CheckoutCompleted: 1}
			if got.Cohort != wantCohort {
				t.Errorf("cohort = %+v, want %+v", got.Cohort, wantCohort)
			}
			// pgx uses time.Local while JSON can decode the same instant as UTC.
			// Compare the timestamp semantically and every retention count exactly.
			funnelWindow := stats.Funnel
			funnelWindow.Window = funnel.Window
			if !reflect.DeepEqual(funnelWindow, funnel) ||
				!stats.Retention.TrackingStartedAt.Equal(retention.TrackingStartedAt) ||
				stats.Retention.Day1 != retention.Day1 || stats.Retention.Day7 != retention.Day7 || stats.Retention.Day30 != retention.Day30 {
				t.Errorf("legacy funnel=%+v want=%+v retention=%+v want=%+v", stats.Funnel, funnel, stats.Retention, retention)
			}
			var raw map[string]json.RawMessage
			if err := json.Unmarshal(body, &raw); err != nil {
				t.Fatal(err)
			}
			for _, secret := range []string{admin.AuthUserID, inside.Email, "user_id", "title", "content", "filename", "token\"", "query", "nickname", "password"} {
				if bytes.Contains(raw["activation"], []byte(secret)) {
					t.Errorf("activation exposes %q", secret)
				}
			}
			if days == 28 {
				defaults, _ := readAdminActivationHTTP(t, server, app, admin, "")
				if !reflect.DeepEqual(defaults.Activation, got) {
					t.Error("omitted activationDays must use 28")
				}
			}
		})
	}
}

func TestAdminActivationRoutesAndRecovery(t *testing.T) {
	app := newAdminActivationTestApp(t)
	admin := seedAdminActivationUser(t, app, time.Now().AddDate(0, 0, -200), true)
	normal := seedAdminActivationUser(t, app, time.Now().AddDate(0, 0, -200), false)
	server := httptest.NewServer(app.Routes())
	defer server.Close()
	for _, query := range []string{"?activationDays=0", "?activationDays=14", "?activationDays=-7", "?activationDays=7.0", "?activationDays=07", "?activationDays=", "?activationDays=all", "?activationDays=7&activationDays=28"} {
		t.Run(query, func(t *testing.T) {
			response := adminRequestPath(app, admin.AuthUserID, "/api/admin/stats"+query)
			if response.Code != http.StatusBadRequest || !strings.Contains(response.Body.String(), "invalid_activation_days") {
				t.Fatalf("invalid parameter: %d %s", response.Code, response.Body.String())
			}
		})
	}
	for _, query := range []string{"?funnelDays=0", "?funnelDays=14", "?funnelDays=7.0", "?funnelDays=07", "?funnelDays=", "?funnelDays=7&funnelDays=28"} {
		t.Run("funnel"+query, func(t *testing.T) {
			response := adminRequestPath(app, admin.AuthUserID, "/api/admin/stats"+query)
			if response.Code != http.StatusBadRequest || !strings.Contains(response.Body.String(), "invalid_funnel_days") {
				t.Fatalf("invalid funnel parameter: %d %s", response.Code, response.Body.String())
			}
			if response.Header().Get("Cache-Control") != "no-store" {
				t.Fatalf("invalid funnel response must not be cached, Cache-Control=%q", response.Header().Get("Cache-Control"))
			}
		})
	}
	if rec := adminRequestPath(app, admin.AuthUserID, "/api/admin/stats?funnelDays=%zz"); rec.Code != http.StatusBadRequest || rec.Header().Get("Cache-Control") != "no-store" {
		t.Errorf("invalid encoded window must return 400 with no-store, got %d %q", rec.Code, rec.Header().Get("Cache-Control"))
	}
	for _, query := range []string{"", "?activationDays=7", "?activationDays=invalid"} {
		if rec := doRequest(app, http.MethodGet, "/api/admin/stats"+query); rec.Code != http.StatusUnauthorized {
			t.Errorf("anonymous status = %d", rec.Code)
		} else if rec.Header().Get("Cache-Control") != "no-store" {
			t.Errorf("anonymous admin response must not be cached, Cache-Control=%q", rec.Header().Get("Cache-Control"))
		}
		if rec := adminRequestPath(app, normal.AuthUserID, "/api/admin/stats"+query); rec.Code != http.StatusForbidden {
			t.Errorf("non-admin status = %d", rec.Code)
		} else if rec.Header().Get("Cache-Control") != "no-store" {
			t.Errorf("non-admin response must not be cached, Cache-Control=%q", rec.Header().Get("Cache-Control"))
		}
	}
	stats, _ := readAdminActivationHTTP(t, server, app, admin, "")
	got := stats.Activation
	if stats.Funnel.Registered != 0 || stats.Funnel.FirstDocument != 0 || len(stats.Funnel.Sources) != len(adminFunnelEvents) {
		t.Fatalf("empty funnel counts or source enums = %+v", stats.Funnel)
	}
	if got.Days != 28 || got.Error != "" || got.Cohort.Registered != 0 || got.Cohort.Activated != 0 || got.FeatureUsers != 0 {
		t.Fatalf("empty cohort/counts = %+v", got)
	}
	if got.TrackingStartedAt.Assistant != nil || got.TrackingStartedAt.Hub != nil || got.TrackingStartedAt.Config != nil || got.TrackingStartedAt.Gates != nil {
		t.Fatal("unstarted collection must remain null")
	}
	if got.TrackingStartedAt.MCP == nil || !got.TrackingStartedAt.MCP.After(got.From) {
		t.Fatal("new migration must disclose incomplete historical coverage")
	}
	if len(got.Events) != 10 || len(got.Features) != 7 || len(got.Clients) != 5 {
		t.Fatal("zero values must include every allowed enum")
	}
	for _, counts := range []map[string]int64{got.Events, got.Features, got.Clients} {
		for key, count := range counts {
			if count != 0 {
				t.Errorf("empty %s = %d", key, count)
			}
		}
	}
	if _, err := app.db.Exec(context.Background(), `UPDATE product_analytics_meta SET assistant_tracking_started_at=now(),
		hub_tracking_started_at=now(), config_tracking_started_at=now(), gate_tracking_started_at=now()`); err != nil {
		t.Fatal(err)
	}
	collected, _ := readAdminActivationHTTP(t, server, app, admin, "?activationDays=90")
	if collected.Activation.TrackingStartedAt.Assistant == nil || collected.Activation.TrackingStartedAt.Gates == nil || collected.Activation.Features["x"] != 0 {
		t.Fatal("collected zero values must differ from unstarted collection")
	}
	if _, err := app.db.Exec(context.Background(), `ALTER TABLE product_feature_gate_hits RENAME TO activation_gate_unavailable`); err != nil {
		t.Fatal(err)
	}
	var logs bytes.Buffer
	previousLog := log.Writer()
	log.SetOutput(&logs)
	defer log.SetOutput(previousLog)
	failed, _ := readAdminActivationHTTP(t, server, app, admin, "?activationDays=7")
	failed.Funnel.Window.To = stats.Funnel.Window.To // Each HTTP response has its own generation time.
	if failed.Activation.Error != "unavailable" || failed.Activation.Events != nil || !reflect.DeepEqual(failed.Funnel, stats.Funnel) {
		t.Fatalf("query failure must preserve old stats and report an error: %+v", failed.Activation)
	}
	if !strings.Contains(logs.String(), "admin activation: query_failed") || strings.Contains(logs.String(), "product_feature_gate_hits") {
		t.Fatalf("query failure logging must be sanitized: %s", logs.String())
	}
	if _, err := app.db.Exec(context.Background(), `ALTER TABLE activation_gate_unavailable RENAME TO product_feature_gate_hits`); err != nil {
		t.Fatal(err)
	}
	recovered, _ := readAdminActivationHTTP(t, server, app, admin, "?activationDays=7")
	if recovered.Activation.Error != "" || len(recovered.Activation.Features) != 7 {
		t.Fatal("retry did not recover")
	}
}
