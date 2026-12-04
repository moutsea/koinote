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

	"koinote/backend/internal/config"
)

const metricsTestToken = "fixture-metrics-only-token"

var metricsTestPaths = []string{"health", "revenue", "funnel", "agent-usage"}

func metricsRequest(t *testing.T, handler http.Handler, path, method, token string, status int) []byte {
	t.Helper()
	req := httptest.NewRequest(method, "/api/metrics/"+path, nil)
	if token != "" {
		req.Header.Set("Authorization", token)
	}
	w := httptest.NewRecorder()
	handler.ServeHTTP(w, req)
	if w.Code != status || w.Header().Get("Cache-Control") != "no-store" {
		t.Fatalf("%s %s status=%d cache=%q body=%s", method, path, w.Code, w.Header().Get("Cache-Control"), w.Body.String())
	}
	return w.Body.Bytes()
}

func TestMetricsAuthAndErrors(t *testing.T) {
	app := New(config.Config{MetricsReadToken: metricsTestToken, InternalToken: "fixture-internal", SessionSecret: "fixture-session"}, nil)
	for _, path := range metricsTestPaths {
		for _, token := range []string{"", "Bearer wrong", "Basic " + metricsTestToken, "Bearer", "Bearer " + metricsTestToken + " extra", "Bearer fixture-internal", "Bearer mcp_fixture"} {
			metricsRequest(t, app.Routes(), path, "GET", token, 401)
		}
		metricsRequest(t, app.Routes(), path, "POST", "Bearer "+metricsTestToken, 405)
		metricsRequest(t, app.Routes(), path, "GET", "Bearer "+metricsTestToken, 503)
		metricsRequest(t, New(config.Config{}, nil).Routes(), path, "GET", "Bearer "+metricsTestToken, 401)
		for _, auth := range []bool{false, true} {
			r := httptest.NewRequest("GET", "/api/metrics/"+path, nil)
			r.AddCookie(mcpSessionCookie(app, "fixture-admin"))
			r.Header.Set("X-Koinote-Internal-Token", "fixture-internal")
			r.Header.Set("X-Auth-User-Id", "fixture-admin")
			if auth {
				r.Header.Add("Authorization", "Bearer "+metricsTestToken)
				r.Header.Add("Authorization", "Bearer "+metricsTestToken)
			}
			w := httptest.NewRecorder()
			app.Routes().ServeHTTP(w, r)
			if w.Code != 401 || w.Header().Get("Cache-Control") != "no-store" {
				t.Fatalf("cookie/internal/duplicate-header bypass %d", w.Code)
			}
		}
	}
	metricsRequest(t, app.Routes(), "unknown", "GET", "Bearer "+metricsTestToken, 404)
	for _, path := range metricsTestPaths[1:] {
		for _, query := range []string{"window=", "window=0", "window=8", "window=-7", "window=007", "window=7&window=7", "window=oops", "window=%ZZ", "window=7;window=28"} {
			body := metricsRequest(t, app.Routes(), path+"?"+query, "GET", "Bearer "+metricsTestToken, 400)
			if !bytes.Contains(body, []byte("invalid_window")) {
				t.Fatal(string(body))
			}
		}
	}
}

func TestMetricsWindowUTC(t *testing.T) {
	now := time.Date(2026, 12, 1, 1, 30, 0, 0, time.FixedZone("SGT", 8*60*60))
	for _, days := range []int{7, 28, 90} {
		window, ok := parseMetricsWindow(fmt.Sprintf("window=%d", days), now)
		end := time.Date(2026, 11, 30, 0, 0, 0, 0, time.UTC)
		if !ok || window.Days != days || window.Timezone != "UTC" || !window.To.Equal(end) || !window.From.Equal(end.AddDate(0, 0, -days)) || !window.GeneratedAt.Equal(now) {
			t.Fatalf("bad UTC window %+v", window)
		}
	}
	if window, ok := parseMetricsWindow("", now); !ok || window.Days != 28 {
		t.Fatal(window, ok)
	}
}

func TestMetricsRateLimit(t *testing.T) {
	app := New(config.Config{MetricsReadToken: metricsTestToken}, nil)
	for i := 0; i < 65; i++ {
		metricsRequest(t, app.Routes(), "health", "GET", "Bearer wrong", 401)
	}
	for i := 0; i < 60; i++ {
		metricsRequest(t, app.Routes(), metricsTestPaths[i%4], "GET", "Bearer "+metricsTestToken, 503)
	}
	r := httptest.NewRequest("GET", "/api/metrics/health", nil)
	r.Header.Set("Authorization", "Bearer "+metricsTestToken)
	w := httptest.NewRecorder()
	app.Routes().ServeHTTP(w, r)
	if w.Code != 429 || w.Header().Get("Retry-After") == "" || w.Header().Get("Cache-Control") != "no-store" {
		t.Fatal(w.Code, w.Header(), w.Body.String())
	}
}

func TestMetricsDatabaseWindows(t *testing.T) {
	for _, days := range []int{7, 28, 90} {
		t.Run(fmt.Sprint(days), func(t *testing.T) {
			app := newAdminActivationTestApp(t)
			app.cfg.MetricsReadToken = metricsTestToken
			now := time.Date(2026, 12, 1, 1, 30, 0, 0, time.FixedZone("SGT", 8*60*60))
			window, _ := parseMetricsWindow(fmt.Sprintf("window=%d", days), now)
			handler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { app.metricsAt(w, r, now) })
			ctx := context.Background()
			exec := func(query string, args ...any) {
				t.Helper()
				if _, err := app.db.Exec(ctx, query, args...); err != nil {
					t.Fatal(err)
				}
			}
			exec(`UPDATE product_analytics_meta SET tracking_started_at=$1, mcp_tracking_started_at=$1,
				assistant_tracking_started_at=$1,hub_tracking_started_at=$1,gate_tracking_started_at=$1,
				action_milestones_started_at=$2`, window.From.Add(-time.Hour), window.From.Add(time.Hour))
			const sentinel = "private-metrics-sentinel"
			inside := seedMCPUser(t, app.db, app, membershipTierLifetime)
			other := seedMCPUser(t, app.db, app, membershipTierFree)
			outside := seedMCPUser(t, app.db, app, membershipTierFree)
			atEnd := seedMCPUser(t, app.db, app, membershipTierFree)
			deleted := seedMCPUser(t, app.db, app, membershipTierFree)
			exec(`UPDATE users SET email=$2,nickname=$3 WHERE id=$1`, inside.ID, sentinel+"@example.invalid", sentinel)
			// An actual document exercises privacy and request-side activity writes.
			exec(`INSERT INTO documents(doc_id,user_id,title,content) VALUES($1::text,$2,$1::text,$3)`, sentinel, inside.ID, sentinel+" body https://private.invalid/search?q="+sentinel)
			for i, at := range []time.Time{window.From, window.To.Add(-time.Microsecond), window.From.Add(-time.Microsecond), window.To} {
				id := fmt.Sprintf("%s-order-%d", sentinel, i)
				exec(`INSERT INTO stripe_payments(checkout_session_id,payment_intent_id,customer_id,user_id,plan_code,amount,currency,status,created_at)
					VALUES($1,$1,$1,$2,'lifetime',100,'USD','paid',$3) ON CONFLICT DO NOTHING`, id, deleted.ID, at)
				// Webhook replay must continue to use the existing order identity.
				exec(`INSERT INTO stripe_payments(checkout_session_id,payment_intent_id,customer_id,user_id,plan_code,amount,currency,status,created_at)
					VALUES($1,$1,$1,$2,'lifetime',100,'USD','paid',$3) ON CONFLICT DO NOTHING`, id, deleted.ID, at)
			}
			for i, currency := range []string{"usd", "JPY"} {
				exec(`INSERT INTO stripe_credit_payments(checkout_session_id,payment_intent_id,customer_id,user_id,pack_code,credits,amount,currency,status,created_at)
					VALUES($1,$1,$1,$2,'credits_3000',3000,100,$3,'paid',$4)`, fmt.Sprintf("%s-credit-%d", sentinel, i), deleted.ID, currency, window.From)
			}
			exec(`DELETE FROM users WHERE id=$1`, deleted.ID)
			for event, detail := range map[string]string{
				"registered": "", "first_document": "", "checkout_started": "", "checkout_completed": "",
				"first_share": "link", "first_sync_wechat_draft": "", "first_publish_zhihu": "",
				"first_publish_x": "oauth1_thread", "first_sync_x_draft": "oauth2_article",
				"mcp_first_write": "", "assistant_first_task": "", "assistant_first_change_applied": "", "hub_first_clone": "", "hub_first_fork": "",
			} {
				for i, at := range []time.Time{window.From, window.To.Add(-time.Microsecond), window.From.Add(-time.Microsecond), window.To} {
					id := []int{inside.ID, other.ID, outside.ID, atEnd.ID}[i]
					exec(`INSERT INTO product_milestones(user_id,event_name,detail,occurred_at) VALUES($1,$2,NULLIF($3,''),$4) ON CONFLICT DO NOTHING`, id, event, detail, at)
					exec(`INSERT INTO product_milestones(user_id,event_name,detail,occurred_at) VALUES($1,$2,NULLIF($3,''),$4) ON CONFLICT DO NOTHING`, id, event, detail, window.From.Add(time.Hour))
				}
			}
			for _, item := range []struct {
				id     int
				result string
				at     time.Time
			}{
				{inside.ID, "success", window.From}, {inside.ID, "success", window.To.Add(-time.Microsecond)},
				{other.ID, "error", window.From}, {outside.ID, "success", window.From.Add(-time.Microsecond)}, {outside.ID, "success", window.To},
			} {
				exec(`INSERT INTO mcp_audit_logs(user_id,tool_name,result,duration_ms,created_at) VALUES($1,$2,$3,1,$4)`, item.id, sentinel, item.result, item.at)
			}
			for _, item := range []struct {
				id     int
				status string
				at     time.Time
			}{
				{inside.ID, "completed", window.From}, {inside.ID, "failed", window.From}, {other.ID, "cancelled", window.To.Add(-time.Microsecond)},
				{outside.ID, "preparing", window.From.Add(-time.Microsecond)}, {outside.ID, "completed", window.To},
			} {
				id, err := randomUUID()
				if err != nil {
					t.Fatal(err)
				}
				exec(`INSERT INTO writing_agent_tasks(id,user_id,doc_id,request_key,input_hash,message,source,skill,reservation_id,reserved_credits,deadline,status,created_at)
					VALUES($1,$2,$3,$1,$3,$3,jsonb_build_object('text',$3::text),jsonb_build_object('filename',$3::text),$3,1,$4,$5,$4)`, id, item.id, sentinel, item.at, item.status)
			}
			for _, feature := range []string{"mcp", "assistant"} {
				seedAdminActivationGate(t, app, inside, feature, window.From)
				seedAdminActivationGate(t, app, outside, feature, window.To)
			}
			before := metricsDatabaseSnapshot(t, app)
			var logs bytes.Buffer
			old := log.Writer()
			log.SetOutput(&logs)
			defer log.SetOutput(old)
			for _, path := range metricsTestPaths {
				body := metricsRequest(t, handler, fmt.Sprintf("%s?window=%d", path, days), "GET", "Bearer "+metricsTestToken, 200)
				assertMetricsFields(t, path, body)
				if path != "health" {
					var got metricsWindow
					mustMetricsJSON(t, body, &got)
					if got.Days != days || !got.From.Equal(window.From) || !got.To.Equal(window.To) || !got.GeneratedAt.Equal(now) || got.Timezone != "UTC" {
						t.Fatal("response window", got)
					}
				}
				for _, private := range []string{sentinel, inside.AuthUserID, metricsTestToken} {
					if bytes.Contains(body, []byte(private)) {
						t.Fatal("private value in response", path)
					}
				}
				switch path {
				case "health":
					var got metricsHealthResponse
					mustMetricsJSON(t, body, &got)
					if got.Status != "ok" || len(got.Sources) != 11 {
						t.Fatal(got)
					}
				case "revenue":
					var got metricsRevenueResponse
					mustMetricsJSON(t, body, &got)
					if got.OrderCount != 4 || len(got.Currencies) != 2 {
						t.Fatal(got)
					}
					for _, currency := range got.Currencies {
						var amount, count int64
						for _, day := range currency.Daily {
							amount += day.AmountMinor
							count += day.OrderCount
						}
						if len(currency.Daily) != days || amount != currency.AmountMinor || count != currency.OrderCount || currency.Daily[1].OrderCount != 0 {
							t.Fatal(currency)
						}
						want := int64(100)
						if currency.Currency == "usd" {
							want = 300
						}
						if currency.AmountMinor != want {
							t.Fatal(currency)
						}
					}
				case "funnel":
					var got metricsFunnelResponse
					mustMetricsJSON(t, body, &got)
					for event, count := range got.Stages {
						if count != 2 {
							t.Fatal(event, count)
						}
					}
					for _, source := range got.Sources {
						if source.Source == "action_milestones" && source.Coverage != "partial" {
							t.Fatal(source)
						}
					}
				case "agent-usage":
					var got metricsAgentResponse
					mustMetricsJSON(t, body, &got)
					for field, count := range got.Counts {
						want := int64(2)
						if field == "mcp_success_users" || field == "feature_gate_hit_users" {
							want = 1
						}
						if count != want {
							t.Fatal(field, count, want)
						}
					}
				}
			}
			if logs.Len() != 0 {
				t.Fatal("unexpected metrics logs", logs.String())
			}
			if after := metricsDatabaseSnapshot(t, app); !reflect.DeepEqual(before, after) {
				t.Fatal("metrics modified database")
			}
		})
	}
}

func mustMetricsJSON(t *testing.T, body []byte, out any) {
	t.Helper()
	if err := json.Unmarshal(body, out); err != nil {
		t.Fatal(err)
	}
}

// Snapshot all user tables, including activity and financial rows. Requests
// must leave both row values and counts identical in this isolated schema.
func metricsDatabaseSnapshot(t *testing.T, app *App) map[string]string {
	t.Helper()
	rows, err := app.db.Query(context.Background(), `SELECT tablename FROM pg_tables WHERE schemaname=current_schema()`)
	if err != nil {
		t.Fatal(err)
	}
	var tables []string
	for rows.Next() {
		var name string
		if err := rows.Scan(&name); err != nil {
			t.Fatal(err)
		}
		tables = append(tables, name)
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		t.Fatal(err)
	}
	out := make(map[string]string)
	for _, table := range tables {
		var value string
		// Table names originate from pg_catalog, and are still identifier-quoted.
		query := `SELECT COALESCE(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text),'[]'::jsonb)::text FROM "` + strings.ReplaceAll(table, `"`, `""`) + `" t`
		if err := app.db.QueryRow(context.Background(), query).Scan(&value); err != nil {
			t.Fatal(err)
		}
		out[table] = value
	}
	return out
}

func assertMetricsFields(t *testing.T, path string, body []byte) {
	t.Helper()
	common := "window_days timezone from to generated_at sources"
	tops := map[string]string{
		"health": "status generated_at sources", "revenue": common + " basis order_count currencies",
		"funnel": common + " basis checkout_scope stages", "agent-usage": common + " counts assistant_scope gate_basis",
	}
	children := map[string]string{
		"sources":    "source tracking_started_at first_observed_at last_observed_at retention_days coverage",
		"currencies": "currency amount_minor order_count daily", "daily": "date amount_minor order_count",
		"stages": "registered first_document first_share first_sync_wechat_draft first_publish_zhihu first_publish_x first_sync_x_draft checkout_started checkout_completed",
		"counts": "mcp_success_users assistant_task_users active_agent_users feature_gate_hit_users mcp_first_write_users assistant_first_task_users assistant_first_change_applied_users hub_first_clone_users hub_first_fork_users",
	}
	var walk func(any, string)
	walk = func(value any, fields string) {
		switch value := value.(type) {
		case map[string]any:
			if len(value) != len(strings.Fields(fields)) {
				t.Fatalf("unexpected shape %v expected %s", value, fields)
			}
			for key, child := range value {
				if !strings.Contains(" "+fields+" ", " "+key+" ") {
					t.Fatal("non-whitelisted field", key)
				}
				walk(child, children[key])
			}
		case []any:
			for _, child := range value {
				walk(child, fields)
			}
		}
	}
	var value any
	mustMetricsJSON(t, body, &value)
	walk(value, tops[path])
}

func TestMetricsRoutesEmptyAndFailures(t *testing.T) {
	app := newAdminActivationTestApp(t)
	app.cfg.MetricsReadToken = metricsTestToken
	server := httptest.NewServer(app.Routes())
	defer server.Close()
	for _, path := range metricsTestPaths {
		for _, method := range []string{"GET", "HEAD"} {
			req, err := http.NewRequest(method, server.URL+"/api/metrics/"+path, nil)
			if err != nil {
				t.Fatal(err)
			}
			req.Header.Set("Authorization", "Bearer "+metricsTestToken)
			resp, err := server.Client().Do(req)
			if err != nil {
				t.Fatal(err)
			}
			body, err := io.ReadAll(resp.Body)
			resp.Body.Close()
			if err != nil {
				t.Fatal(err)
			}
			if resp.StatusCode != 200 || resp.Header.Get("Cache-Control") != "no-store" {
				t.Fatal(resp.StatusCode, string(body))
			}
			if method == "HEAD" {
				if len(body) != 0 {
					t.Fatal("HEAD body")
				}
				continue
			}
			assertMetricsFields(t, path, body)
			if path == "health" {
				var got metricsHealthResponse
				mustMetricsJSON(t, body, &got)
				for _, source := range got.Sources {
					if source.FirstObservedAt != nil || source.LastObservedAt != nil {
						t.Fatal("empty source has observations", source)
					}
					if source.Source == "hub_activation" && (source.TrackingStartedAt != nil || source.Coverage != "unknown") {
						t.Fatal("unobserved collection start", source)
					}
					if source.Source == "mcp_activity" && (source.RetentionDays == nil || *source.RetentionDays != 180) {
						t.Fatal("MCP retention", source)
					}
				}
			}
			if path == "agent-usage" {
				var got metricsAgentResponse
				mustMetricsJSON(t, body, &got)
				for _, count := range got.Counts {
					if count != 0 {
						t.Fatal(got)
					}
				}
			}
		}
	}
	for _, path := range []string{"/api/admin/stats", "/mcp"} {
		req := httptest.NewRequest("GET", path, nil)
		req.Header.Set("Authorization", "Bearer "+metricsTestToken)
		w := httptest.NewRecorder()
		app.Routes().ServeHTTP(w, req)
		if w.Code != 401 {
			t.Fatalf("metrics token gained access to %s: %d", path, w.Code)
		}
	}
	// A total outside int64 must fail explicitly, including when daily totals fit.
	if _, err := app.db.Exec(context.Background(), `INSERT INTO stripe_payments
		(checkout_session_id,payment_intent_id,customer_id,plan_code,amount,currency,status,created_at)
		VALUES('overflow-a','overflow-a','fixture','lifetime',9223372036854775807,'usd','paid',now()-interval '2 days'),
		('overflow-b','overflow-b','fixture','lifetime',1,'usd','paid',now()-interval '3 days')`); err != nil {
		t.Fatal(err)
	}
	metricsRequest(t, app.Routes(), "revenue", "GET", "Bearer "+metricsTestToken, 503)
	// A real SQL error must produce a safe 503, without disclosing the cause.
	if _, err := app.db.Exec(context.Background(), `ALTER TABLE stripe_payments RENAME TO private_metrics_failure`); err != nil {
		t.Fatal(err)
	}
	var logs bytes.Buffer
	old := log.Writer()
	log.SetOutput(&logs)
	defer log.SetOutput(old)
	body := metricsRequest(t, app.Routes(), "revenue", "GET", "Bearer "+metricsTestToken, 503)
	if strings.Contains(string(body)+logs.String(), "stripe_payments") || !strings.Contains(string(body), "metrics_unavailable") {
		t.Fatal(string(body), logs.String())
	}
	app.db.Close()
	metricsRequest(t, app.Routes(), "health", "GET", "Bearer "+metricsTestToken, 503)
}

func TestMetricsQueryTimeout(t *testing.T) {
	app := newAdminActivationTestApp(t)
	app.cfg.MetricsReadToken = metricsTestToken
	tx, err := app.db.Begin(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	defer tx.Rollback(context.Background())
	if _, err := tx.Exec(context.Background(), `LOCK TABLE stripe_payments IN ACCESS EXCLUSIVE MODE`); err != nil {
		t.Fatal(err)
	}
	start := time.Now()
	metricsRequest(t, app.Routes(), "revenue", "GET", "Bearer "+metricsTestToken, 503)
	if elapsed := time.Since(start); elapsed < metricsQueryTimeout-time.Second || elapsed > metricsQueryTimeout+3*time.Second {
		t.Fatal("query deadline", elapsed)
	}
}

func TestMetricsCredentialIsolation(t *testing.T) {
	app := newAdminActivationTestApp(t)
	app.cfg.MetricsReadToken = metricsTestToken
	user := seedMCPUser(t, app.db, app, membershipTierLifetime)
	if _, err := app.db.Exec(context.Background(), `UPDATE users SET is_admin=true WHERE id=$1`, user.ID); err != nil {
		t.Fatal(err)
	}
	server := httptest.NewServer(app.Routes())
	defer server.Close()
	cookie := mcpSessionCookie(app, user.AuthUserID)
	mcpToken := createMCPTokenForTest(t, server, cookie, "fixture-private-client", "read")
	for _, path := range metricsTestPaths {
		metricsRequest(t, app.Routes(), path, "GET", "Bearer "+mcpToken.Secret, 401)
		req := httptest.NewRequest("GET", "/api/metrics/"+path, nil)
		req.AddCookie(cookie)
		w := httptest.NewRecorder()
		app.Routes().ServeHTTP(w, req)
		if w.Code != 401 || w.Header().Get("Cache-Control") != "no-store" {
			t.Fatal("admin cookie bypass", w.Code)
		}
	}
}
