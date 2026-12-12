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

var metricsTestPaths = []string{"health", "revenue", "funnel", "agent-usage", "traffic", "conversions"}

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
	for i := range 60 {
		metricsRequest(t, app.Routes(), metricsTestPaths[i%len(metricsTestPaths)], "GET", "Bearer "+metricsTestToken, 503)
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
				action_milestones_started_at=$2,browser_action_tracking_started_at=$1`,
				window.From.Add(-time.Hour), window.From.Add(time.Hour))
			const sentinel = "private-metrics-sentinel"
			inside := seedMCPUser(t, app.db, app, membershipTierLifetime)
			other := seedMCPUser(t, app.db, app, membershipTierFree)
			outside := seedMCPUser(t, app.db, app, membershipTierFree)
			atEnd := seedMCPUser(t, app.db, app, membershipTierFree)
			deleted := seedMCPUser(t, app.db, app, membershipTierFree)
			exec(`UPDATE users SET created_at=$2 WHERE id=$1`, inside.ID, window.From)
			exec(`UPDATE users SET created_at=$2 WHERE id=$1`, other.ID, window.From)
			exec(`UPDATE users SET created_at=$2 WHERE id=$1`, outside.ID, window.From.Add(-time.Microsecond))
			exec(`UPDATE users SET created_at=$2 WHERE id=$1`, atEnd.ID, window.To)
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
			digestA, digestB := strings.Repeat("a", 64), strings.Repeat("b", 64)
			digestC, digestD := strings.Repeat("c", 64), strings.Repeat("d", 64)
			digestE, digestF := strings.Repeat("e", 64), strings.Repeat("f", 64)
			pageview := func(at time.Time, digest any, group, name, path, landing string) {
				t.Helper()
				id, err := randomUUID()
				if err != nil {
					t.Fatal(err)
				}
				exec(`INSERT INTO browser_pageviews
					(event_id,received_at,traffic_date,visitor_digest,path,landing_path,referrer_host,source_group,source_name,first_seen_at,rule_version)
					VALUES($1,$2,($2 AT TIME ZONE 'Asia/Shanghai')::date,$3,$4,$5,'',$6,$7,$2,1)`,
					id, at, digest, path, landing, group, name)
			}
			growthAction := func(at time.Time, name string) {
				t.Helper()
				id, err := randomUUID()
				if err != nil {
					t.Fatal(err)
				}
				exec(`INSERT INTO browser_growth_actions(event_id,received_at,action) VALUES($1,$2,$3)`, id, at, name)
			}
			day2, day3 := window.From.AddDate(0, 0, 2), window.From.AddDate(0, 0, 3)
			pageview(window.From.Add(-time.Microsecond), digestE, "search", "google", "/before", "/before")
			pageview(window.From, digestC, "search", "bing", "/about", "/about")
			pageview(day2.Add(time.Hour), digestA, "ai", "chatgpt", "/", "/")
			pageview(day2.Add(2*time.Hour), digestA, "ai", "chatgpt", "/pricing", "/")
			pageview(day2.Add(3*time.Hour), nil, "unknown", "unknown", "/docs", "/docs")
			pageview(day3.Add(time.Hour), digestB, "search", "google", "/", "/pricing")
			pageview(window.To.Add(-time.Microsecond), digestD, "referral", "referral", "/from-end", "/from-end")
			pageview(window.To, digestF, "search", "google", "/at-end", "/at-end")
			growthAction(window.From.Add(-30*time.Minute), "share_copy")
			growthAction(window.From, "home_register")
			growthAction(window.From, "pricing_upgrade")
			growthAction(day2, "template_try")
			growthAction(window.To.Add(-time.Microsecond), "home_register")
			growthAction(window.To, "pricing_upgrade")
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
				for _, private := range []string{sentinel, inside.AuthUserID, metricsTestToken, digestA, digestB, digestC, digestD, digestE, digestF} {
					if bytes.Contains(body, []byte(private)) {
						t.Fatal("private value in response", path)
					}
				}
				switch path {
				case "health":
					var got metricsHealthResponse
					mustMetricsJSON(t, body, &got)
					if got.Status != "ok" || len(got.Sources) != 13 {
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
				case "traffic":
					var got metricsTrafficResponse
					mustMetricsJSON(t, body, &got)
					if got.Overview.PageViews != 6 || got.Overview.Visitors != 4 || got.Overview.UnidentifiedPageViews != 1 {
						t.Fatal("overview", got.Overview)
					}
					if len(got.Daily) != days || got.Daily[0].Date != window.From.Format(time.DateOnly) ||
						got.Daily[days-1].Date != window.To.AddDate(0, 0, -1).Format(time.DateOnly) {
						t.Fatal("daily window", got.Daily)
					}
					wantDaily := map[int][2]int64{0: {1, 1}, 2: {3, 1}, 3: {1, 1}, days - 1: {1, 1}}
					for i, day := range got.Daily {
						if day.PageViews == nil || day.Visitors == nil {
							t.Fatal("daily null", i, day)
						}
						want := wantDaily[i]
						if *day.PageViews != want[0] || *day.Visitors != want[1] {
							t.Fatal("daily", i, *day.PageViews, *day.Visitors)
						}
					}
					wantSources := map[string][2]int64{
						"ai/chatgpt": {2, 1}, "search/google": {1, 1}, "unknown/unknown": {1, 0},
						"search/bing": {1, 1}, "referral/referral": {1, 1},
					}
					if len(got.Sources) != len(wantSources) {
						t.Fatal("sources", got.Sources)
					}
					for _, source := range got.Sources {
						key := source.SourceGroup + "/" + source.SourceName
						want, ok := wantSources[key]
						if !ok || source.PageViews != want[0] || source.Visitors != want[1] {
							t.Fatal("source", key, source)
						}
					}
					wantLanding := map[string][2]int64{
						"/": {2, 1}, "/pricing": {1, 1}, "/docs": {1, 0}, "/about": {1, 1}, "/from-end": {1, 1},
					}
					if len(got.LandingPages) != len(wantLanding) || got.LandingPages[0].Path != "/" {
						t.Fatal("landing pages", got.LandingPages)
					}
					for _, page := range got.LandingPages {
						want, ok := wantLanding[page.Path]
						if !ok || page.PageViews != want[0] || page.Visitors != want[1] {
							t.Fatal("landing", page)
						}
					}
					wantCTA := map[string]int64{
						"home_register": 2, "template_try": 1, "template_saved": 0,
						"pricing_upgrade": 1, "mcp_setup": 0, "download_installer": 0, "share_copy": 0,
					}
					if !reflect.DeepEqual(got.CTA, wantCTA) {
						t.Fatal("cta", got.CTA)
					}
					wantCoverage := "available"
					if days == 90 {
						wantCoverage = "partial"
					}
					if len(got.Coverage) != 2 {
						t.Fatal("coverage", got.Coverage)
					}
					for _, source := range got.Coverage {
						if source.Coverage != wantCoverage || source.RetentionDays == nil || *source.RetentionDays != 30 {
							t.Fatal("traffic coverage", source)
						}
					}
				case "conversions":
					var got metricsConversionsResponse
					mustMetricsJSON(t, body, &got)
					wantStages := map[string]int64{
						"registered": 2, "first_document": 2, "checkout_started": 2, "checkout_completed": 2,
					}
					if !reflect.DeepEqual(got.Stages, wantStages) {
						t.Fatal("stages", got.Stages)
					}
					if !reflect.DeepEqual(got.CTA, map[string]int64{"pricing_upgrade": 1, "home_register": 2}) {
						t.Fatal("cta", got.CTA)
					}
					if got.Cohort != (metricsConversionsCohort{Registered: 2, FirstDocument: 2, CheckoutStarted: 2, CheckoutCompleted: 2}) {
						t.Fatal("cohort", got.Cohort)
					}
					if got.PaidOrders != 4 {
						t.Fatal("paid orders", got.PaidOrders)
					}
					for _, key := range []string{
						"registered", "first_document", "checkout_started", "checkout_completed",
						"pricing_upgrade", "home_register", "paid_orders", "cohort",
					} {
						if got.Definitions[key] == "" {
							t.Fatal("definition", key)
						}
					}
					if len(got.Coverage) != 4 {
						t.Fatal("coverage", got.Coverage)
					}
					wantCoverage := "available"
					if days == 90 {
						wantCoverage = "partial"
					}
					for _, source := range got.Coverage {
						if source.Source == "browser_growth_actions" && source.Coverage != wantCoverage {
							t.Fatal("conversion coverage", source)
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

func TestMetricsTrafficCollectionStart(t *testing.T) {
	app := newAdminActivationTestApp(t)
	app.cfg.MetricsReadToken = metricsTestToken
	now := time.Date(2026, 12, 1, 1, 30, 0, 0, time.FixedZone("SGT", 8*60*60))
	window, _ := parseMetricsWindow("window=7", now)
	handler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { app.metricsAt(w, r, now) })
	ctx := context.Background()
	if _, err := app.db.Exec(ctx, `UPDATE product_analytics_meta SET browser_action_tracking_started_at=$1`, window.From.Add(time.Hour)); err != nil {
		t.Fatal(err)
	}
	insertPageview := func(at time.Time, digest, path string) {
		t.Helper()
		id, err := randomUUID()
		if err != nil {
			t.Fatal(err)
		}
		if _, err := app.db.Exec(ctx, `INSERT INTO browser_pageviews
			(event_id,received_at,traffic_date,visitor_digest,path,landing_path,referrer_host,source_group,source_name,first_seen_at,rule_version)
			VALUES($1,$2,($2 AT TIME ZONE 'Asia/Shanghai')::date,$3,$4,$4,'','ai','chatgpt',$2,1)`,
			id, at, digest, path); err != nil {
			t.Fatal(err)
		}
	}
	insertAction := func(at time.Time, action string) {
		t.Helper()
		id, err := randomUUID()
		if err != nil {
			t.Fatal(err)
		}
		if _, err := app.db.Exec(ctx, `INSERT INTO browser_growth_actions(event_id,received_at,action) VALUES($1,$2,$3)`, id, at, action); err != nil {
			t.Fatal(err)
		}
	}
	insertPageview(window.From.AddDate(0, 0, 2).Add(time.Hour), strings.Repeat("a", 64), "/")
	insertAction(window.From, "home_register")
	insertAction(window.From.Add(2*time.Hour), "home_register")
	body := metricsRequest(t, handler, "traffic?window=7", "GET", "Bearer "+metricsTestToken, 200)
	var got metricsTrafficResponse
	mustMetricsJSON(t, body, &got)
	if got.Overview.PageViews != 1 || got.Overview.Visitors != 1 || got.Overview.UnidentifiedPageViews != 0 {
		t.Fatal("overview", got.Overview)
	}
	for _, index := range []int{0, 1} {
		if got.Daily[index].PageViews != nil || got.Daily[index].Visitors != nil {
			t.Fatal("null before first pageview", got.Daily[index])
		}
	}
	for _, index := range []int{3, 6} {
		if got.Daily[index].PageViews == nil || *got.Daily[index].PageViews != 0 ||
			got.Daily[index].Visitors == nil || *got.Daily[index].Visitors != 0 {
			t.Fatal("zero-filled day", got.Daily[index])
		}
	}
	if got.Daily[2].PageViews == nil || *got.Daily[2].PageViews != 1 ||
		got.Daily[2].Visitors == nil || *got.Daily[2].Visitors != 1 {
		t.Fatal("first observed day", got.Daily[2])
	}
	if got.CTA["home_register"] != 1 {
		t.Fatal("CTA must start at browser_action_tracking_started_at", got.CTA)
	}
}

func TestMetricsTrafficLandingPageLimit(t *testing.T) {
	app := newAdminActivationTestApp(t)
	app.cfg.MetricsReadToken = metricsTestToken
	now := time.Date(2026, 12, 1, 1, 30, 0, 0, time.FixedZone("SGT", 8*60*60))
	window, _ := parseMetricsWindow("window=7", now)
	handler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { app.metricsAt(w, r, now) })
	digest := strings.Repeat("a", 64)
	for i := 1; i <= 21; i++ {
		id, err := randomUUID()
		if err != nil {
			t.Fatal(err)
		}
		path := fmt.Sprintf("/templates/%d", i)
		if _, err := app.db.Exec(context.Background(), `INSERT INTO browser_pageviews
			(event_id,received_at,traffic_date,visitor_digest,path,landing_path,referrer_host,source_group,source_name,first_seen_at,rule_version)
			VALUES($1,$2,($2 AT TIME ZONE 'Asia/Shanghai')::date,$3,$4,$4,'','ai','chatgpt',$2,1)`,
			id, window.From.Add(time.Hour), digest, path); err != nil {
			t.Fatal(err)
		}
	}
	body := metricsRequest(t, handler, "traffic?window=7", "GET", "Bearer "+metricsTestToken, 200)
	var got metricsTrafficResponse
	mustMetricsJSON(t, body, &got)
	if len(got.LandingPages) != 20 {
		t.Fatal("landing page limit", len(got.LandingPages))
	}
	for _, page := range got.LandingPages {
		if !strings.HasPrefix(page.Path, "/templates/") {
			t.Fatal(page)
		}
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
		"traffic":     "window_days timezone from to generated_at overview daily sources landing_pages cta coverage",
		"conversions": "window_days timezone from to generated_at stages cta cohort paid_orders definitions coverage",
	}
	coverageFields := "source tracking_started_at first_observed_at last_observed_at retention_days coverage"
	children := map[string]string{
		"sources":    coverageFields,
		"currencies": "currency amount_minor order_count daily", "daily": "date amount_minor order_count",
		"stages": "registered first_document first_share first_sync_wechat_draft first_publish_zhihu first_publish_x first_sync_x_draft checkout_started checkout_completed",
		"counts": "mcp_success_users assistant_task_users active_agent_users feature_gate_hit_users mcp_first_write_users assistant_first_task_users assistant_first_change_applied_users hub_first_clone_users hub_first_fork_users",
	}
	switch path {
	case "traffic":
		children["sources"] = "source_group source_name page_views visitors"
		children["coverage"] = coverageFields
		children["overview"] = "page_views visitors unidentified_page_views"
		children["daily"] = "date page_views visitors"
		children["landing_pages"] = "path page_views visitors"
		children["cta"] = "home_register template_try template_saved pricing_upgrade mcp_setup download_installer share_copy"
	case "conversions":
		children["stages"] = "registered first_document checkout_started checkout_completed"
		children["cta"] = "pricing_upgrade home_register"
		children["cohort"] = "registered first_document checkout_started checkout_completed"
		children["definitions"] = "registered first_document checkout_started checkout_completed pricing_upgrade home_register paid_orders cohort"
		children["coverage"] = coverageFields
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
			if path == "traffic" {
				var got metricsTrafficResponse
				mustMetricsJSON(t, body, &got)
				if got.Overview != (metricsTrafficOverview{}) || len(got.Daily) != 28 || got.Daily[0].PageViews != nil ||
					len(got.Sources) != 0 || len(got.LandingPages) != 0 || len(got.Coverage) != 2 || len(got.CTA) != 7 {
					t.Fatal("empty traffic", got)
				}
				for action, count := range got.CTA {
					if count != 0 {
						t.Fatal(action, count)
					}
				}
			}
			if path == "conversions" {
				var got metricsConversionsResponse
				mustMetricsJSON(t, body, &got)
				if len(got.Stages) != 4 || len(got.CTA) != 2 || got.Cohort != (metricsConversionsCohort{}) ||
					got.PaidOrders != 0 || len(got.Coverage) != 4 {
					t.Fatal("empty conversions", got)
				}
				for key, count := range got.Stages {
					if count != 0 {
						t.Fatal(key, count)
					}
				}
				for key, count := range got.CTA {
					if count != 0 {
						t.Fatal(key, count)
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
	metricsRequest(t, app.Routes(), "conversions", "GET", "Bearer "+metricsTestToken, 503)
	if _, err := app.db.Exec(context.Background(), `ALTER TABLE browser_pageviews RENAME TO private_metrics_browser_failure`); err != nil {
		t.Fatal(err)
	}
	metricsRequest(t, app.Routes(), "traffic", "GET", "Bearer "+metricsTestToken, 503)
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
