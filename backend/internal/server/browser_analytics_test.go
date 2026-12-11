package server

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"

	"koinote/backend/internal/config"
)

func testPageview() browserPageview {
	return browserPageview{
		EventID: "01234567-89ab-4cde-8fab-0123456789ab", BrowserID: "11234567-89ab-4cde-8fab-0123456789ab",
		Path: "/editor/:docId", LandingPath: "/share/:token", ReferrerHost: "chat.openai.com",
		FirstSeenAt: time.Now().Add(-time.Hour), RuleVersion: 1,
	}
}

func pageviewRequest(app *App, input any, origin, ua string) *httptest.ResponseRecorder {
	data, _ := json.Marshal(input)
	req := httptest.NewRequest("POST", "/api/analytics/pageviews", strings.NewReader(string(data)))
	req.Header.Set("Origin", origin)
	req.Header.Set("User-Agent", ua)
	req.Header.Set("Content-Type", "application/json")
	result := httptest.NewRecorder()
	app.Routes().ServeHTTP(result, req)
	return result
}

func TestBrowserPageviewContract(t *testing.T) {
	app := New(config.Config{AppURL: "https://koinote.app"}, nil)
	for _, origin := range []string{"", "null", "https://evil.test", "https://koinote.app.evil.test", "https://koinote.app/path", "https://user@koinote.app", "https://koinote.app?private=1", "http://koinote.app"} {
		if got := pageviewRequest(app, testPageview(), origin, "Mozilla/5.0").Code; got != 403 {
			t.Fatalf("origin %q status %d", origin, got)
		}
	}
	for _, ua := range []string{"", "Googlebot", "facebookexternalhit/1.1", "HeadlessChrome/143", "python-requests/2"} {
		if got := pageviewRequest(app, testPageview(), "https://koinote.app", ua).Code; got != 204 {
			t.Fatalf("bot status %d", got)
		}
	}
	tests := []struct {
		name   string
		change func(*browserPageview)
	}{
		{"event", func(p *browserPageview) { p.EventID = "private-id" }},
		{"browser", func(p *browserPageview) { p.BrowserID = "person@example.test" }},
		{"raw editor", func(p *browserPageview) { p.Path = "/editor/private-document" }},
		{"raw share", func(p *browserPageview) { p.LandingPath = "/share/0123456789abcdef0123456789abcdef" }},
		{"query", func(p *browserPageview) { p.Path = "/docs?private=secret" }},
		{"empty path", func(p *browserPageview) { p.Path = "" }},
		{"unknown path", func(p *browserPageview) { p.Path = "/private-title" }},
		{"full referrer", func(p *browserPageview) { p.ReferrerHost = "https://chatgpt.com/private" }},
		{"IP", func(p *browserPageview) { p.ReferrerHost = "127.0.0.1" }},
		{"host length", func(p *browserPageview) { p.ReferrerHost = strings.Repeat("a", 255) }},
		{"missing time", func(p *browserPageview) { p.FirstSeenAt = time.Time{} }},
		{"future time", func(p *browserPageview) { p.FirstSeenAt = time.Now().Add(time.Hour) }},
		{"version", func(p *browserPageview) { p.RuleVersion = 2 }},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			input := testPageview()
			tc.change(&input)
			if got := pageviewRequest(app, input, "https://koinote.app", "Mozilla/5.0").Code; got != 400 {
				t.Fatalf("status %d", got)
			}
		})
	}
	for _, body := range []string{`null`, `{}`, `{"eventId":false}`, `{"secret":"private"}`, strings.Repeat(" ", 2049) + `{}`, `{} {}`} {
		r := httptest.NewRequest("POST", "/api/analytics/pageviews", strings.NewReader(body))
		r.Header.Set("Origin", "https://koinote.app")
		r.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		app.Routes().ServeHTTP(w, r)
		if w.Code != 400 {
			t.Fatalf("invalid JSON status %d", w.Code)
		}
	}
	r := httptest.NewRequest("POST", "/api/analytics/pageviews", strings.NewReader(`{}`))
	r.Header.Set("Origin", "https://koinote.app")
	w := httptest.NewRecorder()
	app.Routes().ServeHTTP(w, r)
	if w.Code != 415 {
		t.Fatalf("content type status %d", w.Code)
	}
	response := pageviewRequest(app, testPageview(), "https://koinote.app", "Mozilla/5.0")
	if response.Code != 503 || response.Header().Get("Cache-Control") != "no-store" {
		t.Fatalf("unavailable status %d", response.Code)
	}
	app.limiter = newRateLimiter()
	for i := 0; i < 120; i++ {
		pageviewRequest(app, testPageview(), "https://koinote.app", "Googlebot")
	}
	if got := pageviewRequest(app, testPageview(), "https://koinote.app", "Mozilla/5.0").Code; got != 429 {
		t.Fatalf("rate limit %d", got)
	}
}

func TestBrowserGrowthActionTemplatePaths(t *testing.T) {
	for _, path := range []string{
		"/templates/meeting-notes", "/templates/daily-note", "/templates/weekly-review",
		"/templates/todo-list", "/templates/table",
	} {
		if !validGrowthAction("template_try", path) {
			t.Fatalf("template_try rejected %s", path)
		}
	}
	for _, path := range []string{"/templates", "/templates/okr", "/templates/table/", "/templates/daily-note?ref=1"} {
		if validGrowthAction("template_try", path) {
			t.Fatalf("template_try accepted %s", path)
		}
	}
}

func TestBrowserSourceAndDailyDigest(t *testing.T) {
	tests := map[string]string{
		"": "unknown/unknown", "koinote.app": "internal/internal", "chatgpt.com": "ai/chatgpt", "chat.openai.com": "ai/chatgpt",
		"www.perplexity.ai": "ai/perplexity", "claude.ai": "ai/claude", "gemini.google.com": "ai/gemini", "copilot.microsoft.com": "ai/copilot",
		"chat.deepseek.com": "ai/deepseek", "grok.com": "ai/grok", "www.google.com": "search/google", "bing.com": "search/bing",
		"baidu.com": "search/baidu", "duckduckgo.com": "search/duckduckgo", "chatgpt.com.example.org": "referral/referral",
		"fakeopenai.com": "referral/referral", "notgemini.google.com": "search/google", "koinote.app.evil.test": "referral/referral",
	}
	for host, want := range tests {
		group, name := browserSource(host)
		if group+"/"+name != want {
			t.Errorf("%s -> %s/%s", host, group, name)
		}
	}
	before := time.Date(2026, 12, 1, 15, 59, 59, 0, time.UTC)
	id := testPageview().BrowserID
	if browserVisitorDigest(id, before) != browserVisitorDigest(id, before.Add(-time.Hour)) {
		t.Fatal("same day differs")
	}
	if browserVisitorDigest(id, before) == browserVisitorDigest(id, before.Add(time.Second)) {
		t.Fatal("midnight did not rotate")
	}
	if browserVisitorDigest("", before) != nil {
		t.Fatal("missing identity counted")
	}
	for _, path := range []string{"/docs/mcp/codex", "/docs/mcp/claude-code", "/docs/mcp/opencode", "/docs/mcp/openclaw"} {
		if attributionLandingPath(path) != path {
			t.Fatalf("missing public route %s", path)
		}
	}
}

func TestBrowserGrowthActionsRemainUnlinkedAndExpire(t *testing.T) {
	app := newAdminActivationTestApp(t)
	app.cfg.AppURL = "https://koinote.app"
	const origin = "https://koinote.app"
	const ua = "Mozilla/5.0"
	const id = "01234567-89ab-4cde-8fab-0123456789ab"

	valid := map[string]any{"action": "share_copy", "path": "/share/:token", "eventId": id, "ruleVersion": 1}
	for key, value := range map[string]any{
		"path": "/share/private-secret", "action": "unknown", "secret": "article",
		"browserId": id, "landingPath": "/pricing", "referrerHost": "example.test",
		"firstSeenAt": time.Now().Format(time.RFC3339),
	} {
		input := map[string]any{}
		for k, v := range valid {
			input[k] = v
		}
		input[key] = value
		if got := pageviewRequest(app, input, origin, ua).Code; got != http.StatusBadRequest {
			t.Fatalf("action with invalid %s accepted: %d", key, got)
		}
	}
	if got := pageviewRequest(app, valid, "https://elsewhere.test", ua).Code; got != http.StatusForbidden {
		t.Fatalf("cross-origin status %d", got)
	}
	for range 2 {
		if got := pageviewRequest(app, valid, origin, ua).Code; got != http.StatusNoContent {
			t.Fatalf("action status %d", got)
		}
	}
	ctx := context.Background()
	now := time.Now().UTC()
	var actions, pageviews int
	if err := app.db.QueryRow(ctx, `SELECT
		(SELECT count(*) FROM browser_growth_actions), (SELECT count(*) FROM browser_pageviews)
	`).Scan(&actions, &pageviews); err != nil || actions != 1 || pageviews != 0 {
		t.Fatalf("actions %d, PV %d, err=%v", actions, pageviews, err)
	}
	if _, err := app.db.Exec(ctx, `INSERT INTO browser_growth_actions (event_id, received_at, action)
		VALUES ('11234567-89ab-4cde-8fab-0123456789ab', $1, 'share_copy'),
		       ('21234567-89ab-4cde-8fab-0123456789ab', $2, 'share_copy')
	`, now.Add(-31*24*time.Hour), now.Add(time.Hour)); err != nil {
		t.Fatal(err)
	}
	stats, err := app.loadAdminActivation(ctx, 90, now)
	if err != nil || stats.BrowserActions["share_copy"] != 1 || stats.BrowserTrackingStartedAt == nil {
		t.Fatalf("unexpected browser-action coverage: %+v, %v", stats.BrowserActions, err)
	}
	if err := app.cleanupBrowserPageviews(ctx, now); err != nil {
		t.Fatal(err)
	}
	if err := app.db.QueryRow(ctx, `SELECT count(*) FROM browser_growth_actions WHERE received_at < $1`, now.Add(-30*24*time.Hour)).Scan(&actions); err != nil || actions != 0 {
		t.Fatalf("expired actions %d, err=%v", actions, err)
	}
}

func TestBrowserPageviewDatabase(t *testing.T) {
	app := newAdminActivationTestApp(t)
	app.cfg.AppURL = "https://koinote.app"
	input := testPageview()
	input.ReferrerHost = "CHAT.OPENAI.COM."
	var wait sync.WaitGroup
	for range 12 {
		wait.Add(1)
		go func() {
			defer wait.Done()
			if got := pageviewRequest(app, input, "https://koinote.app", "Mozilla/5.0").Code; got != 204 {
				t.Errorf("concurrent status %d", got)
			}
		}()
	}
	wait.Wait()
	ctx := context.Background()
	var count int
	var host, source, digest string
	if err := app.db.QueryRow(ctx, `SELECT count(*), min(referrer_host), min(source_name), min(visitor_digest) FROM browser_pageviews`).Scan(&count, &host, &source, &digest); err != nil {
		t.Fatal(err)
	}
	if count != 1 || host != "chat.openai.com" || source != "chatgpt" || digest == input.BrowserID || len(digest) != 64 {
		t.Fatal("bad persisted pageview")
	}
	for _, path := range []string{"/health", "/api/docs", "/api/analytics/pageviews"} {
		req := httptest.NewRequest("GET", path, nil)
		app.Routes().ServeHTTP(httptest.NewRecorder(), req)
	}
	if err := app.db.QueryRow(ctx, `SELECT count(*) FROM browser_pageviews`).Scan(&count); err != nil || count != 1 {
		t.Fatalf("API reads created pageviews: count=%d err=%v", count, err)
	}
	if _, err := app.db.Exec(ctx, `TRUNCATE browser_pageviews`); err != nil {
		t.Fatal(err)
	}
	before := time.Date(2026, 12, 1, 15, 59, 59, 0, time.UTC)
	input.ReferrerHost = "chatgpt.com"
	input.FirstSeenAt = before.Add(-time.Hour)
	for i, host := range []string{"chatgpt.com", "www.google.com", "chatgpt.com", ""} {
		input.EventID, _ = randomUUID()
		input.ReferrerHost = host
		at := before
		if i == 3 {
			at = before.Add(time.Second)
		}
		if err := app.insertBrowserPageview(ctx, input, at); err != nil {
			t.Fatal(err)
		}
	}
	input.EventID, _ = randomUUID()
	input.BrowserID = ""
	if err := app.insertBrowserPageview(ctx, input, before); err != nil {
		t.Fatal(err)
	}
	var pv, uv, missing int
	if err := app.db.QueryRow(ctx, `SELECT count(*),count(DISTINCT visitor_digest),count(*) FILTER(WHERE visitor_digest IS NULL) FROM browser_pageviews WHERE traffic_date='2026-12-01'`).Scan(&pv, &uv, &missing); err != nil {
		t.Fatal(err)
	}
	if pv != 4 || uv != 1 || missing != 1 {
		t.Fatalf("pv=%d uv=%d missing=%d", pv, uv, missing)
	}
	if err := app.db.QueryRow(ctx, `SELECT count(DISTINCT visitor_digest) FROM browser_pageviews`).Scan(&uv); err != nil || uv != 2 {
		t.Fatalf("cross day uv %d err %v", uv, err)
	}
	if err := app.db.QueryRow(ctx, `SELECT sum(n) FROM (SELECT count(DISTINCT visitor_digest) n FROM browser_pageviews WHERE traffic_date='2026-12-01' GROUP BY source_group) s`).Scan(&uv); err != nil || uv != 2 {
		t.Fatalf("group overlap %d err %v", uv, err)
	}
	if err := app.cleanupBrowserPageviews(ctx, before.Add(30*24*time.Hour)); err != nil {
		t.Fatal(err)
	}
	if err := app.db.QueryRow(ctx, `SELECT count(*) FROM browser_pageviews`).Scan(&count); err != nil || count != 5 {
		t.Fatalf("boundary deleted %d err %v", count, err)
	}
	if err := app.cleanupBrowserPageviews(ctx, before.Add(30*24*time.Hour+time.Second)); err != nil {
		t.Fatal(err)
	}
	if err := app.db.QueryRow(ctx, `SELECT count(*) FROM browser_pageviews`).Scan(&count); err != nil || count != 1 {
		t.Fatalf("retention %d err %v", count, err)
	}
	if _, err := app.db.Exec(ctx, `ALTER TABLE browser_pageviews RENAME TO browser_pageviews_unavailable`); err != nil {
		t.Fatal(err)
	}
	input = testPageview()
	if got := pageviewRequest(app, input, "https://koinote.app", "Mozilla/5.0").Code; got != 503 {
		t.Fatalf("database failure status %d", got)
	}
}

// Opt-in integration uses the built SPA, an actual Go HTTP server and PostgreSQL.
// The browser runner is supplied explicitly so normal backend CI needs no Chromium.
func TestBrowserPageviewBrowser(t *testing.T) {
	runner := os.Getenv("BROWSER_TRAFFIC_TEST_JS")
	if runner == "" {
		t.Skip("BROWSER_TRAFFIC_TEST_JS is not set")
	}
	app := newAdminActivationTestApp(t)
	root, err := filepath.Abs("../../../spa/dist")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(root, "index.html")); err != nil {
		t.Fatal(err)
	}
	api := app.Routes()
	files := http.FileServer(http.Dir(root))
	srv := httptest.NewUnstartedServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if strings.HasPrefix(r.URL.Path, "/api/") {
			api.ServeHTTP(w, r)
			return
		}
		if strings.HasPrefix(r.URL.Path, "/assets/") {
			files.ServeHTTP(w, r)
			return
		}
		http.ServeFile(w, r, filepath.Join(root, "index.html"))
	}))
	app.cfg.AppURL = "http://" + srv.Listener.Addr().String()
	_, shareToken := attributionShare(t, app.db, app)
	_, repository, _ := hubActivationRepository(t, app)
	editorUser := seedMCPUser(t, app.db, app, membershipTierFree)
	editorCookie := mcpSessionCookie(app, editorUser.AuthUserID)
	srv.Start()
	defer srv.Close()
	cmd := exec.Command("node", runner)
	cmd.Env = append(os.Environ(), "BROWSER_TRAFFIC_ORIGIN="+srv.URL, "BROWSER_TRAFFIC_SHARE="+shareToken,
		"BROWSER_TRAFFIC_REPOSITORY="+strconv.FormatInt(repository.WorkspaceID, 10), "BROWSER_TRAFFIC_SESSION="+editorCookie.Value)
	output, err := cmd.CombinedOutput()
	t.Log(string(output))
	if err != nil {
		t.Fatal(err)
	}
	var saved bool
	if err := app.db.QueryRow(context.Background(), `SELECT EXISTS(SELECT 1 FROM documents WHERE user_id=$1 AND content LIKE '%Analytics outage keeps editing usable%')`, editorUser.ID).Scan(&saved); err != nil || !saved {
		t.Fatalf("editing during analytics outage was not persisted: saved=%v err=%v", saved, err)
	}
	var pv, uv, missing int
	if err := app.db.QueryRow(context.Background(), `SELECT count(*),count(DISTINCT visitor_digest),count(*) FILTER(WHERE visitor_digest IS NULL) FROM browser_pageviews`).Scan(&pv, &uv, &missing); err != nil {
		t.Fatal(err)
	}
	t.Logf("persisted browser PV=%d daily browsers=%d unidentified PV=%d", pv, uv, missing)
	if pv != 34 || uv != 3 || missing != 2 {
		t.Fatal("browser traffic did not reach the real database")
	}
	var bytes int64
	if err := app.db.QueryRow(context.Background(), `SELECT pg_total_relation_size('browser_pageviews')`).Scan(&bytes); err != nil {
		t.Fatal(err)
	}
	t.Logf("%d-event test table including indexes occupies %d bytes (small fixture, not a capacity forecast)", pv, bytes)
	var leaked bool
	if err := app.db.QueryRow(context.Background(), `SELECT EXISTS(SELECT 1 FROM browser_pageviews WHERE path LIKE '%secret%' OR landing_path LIKE '%secret%' OR referrer_host LIKE '%secret%')`).Scan(&leaked); err != nil || leaked {
		t.Fatalf("privacy err=%v leak=%v", err, leaked)
	}
	// Run the checked-in report, including zero AI rows, against the same schema.
	report, _ := filepath.Abs("../../../internal-docs/browser-traffic-report.sql")
	now := time.Now().In(browserDayZone)
	reportCmd := exec.Command("psql", os.Getenv("TEST_DATABASE_URL"), "-X", "-v", "ON_ERROR_STOP=1", "-v", "from="+now.Add(-24*time.Hour).Format("2006-01-02"), "-v", "until="+now.Add(24*time.Hour).Format("2006-01-02"), "-f", report)
	reportCmd.Env = append(os.Environ(), "PGOPTIONS=-c search_path="+app.db.Config().ConnConfig.RuntimeParams["search_path"])
	reportOutput, err := reportCmd.CombinedOutput()
	t.Log(string(reportOutput))
	if err != nil {
		t.Fatal(err)
	}
	for _, source := range []string{"chatgpt", "perplexity", "claude", "gemini", "copilot", "deepseek", "grok", "pv_without_browser_id"} {
		if !strings.Contains(string(reportOutput), source) {
			t.Fatalf("report missing %s", source)
		}
	}

	invalidReport := exec.Command("psql", os.Getenv("TEST_DATABASE_URL"), "-X", "-v", "ON_ERROR_STOP=1", "-v", "from=2000-01-01", "-v", "until=2000-01-02", "-f", report)
	invalidReport.Env = reportCmd.Env
	if output, err := invalidReport.CombinedOutput(); err == nil || !strings.Contains(string(output), "division by zero") {
		t.Fatalf("invalid report range did not fail: %v", err)
	}
	if _, err := app.db.Exec(context.Background(), `ALTER TABLE browser_pageviews RENAME TO unavailable_pageviews`); err != nil {
		t.Fatal(err)
	}
	unavailableReport := exec.Command("psql", reportCmd.Args[1:]...)
	unavailableReport.Env = reportCmd.Env
	if output, err := unavailableReport.CombinedOutput(); err == nil || !strings.Contains(string(output), "does not exist") {
		t.Fatalf("missing analytics table did not fail: %v", err)
	}
	t.Log("read-only report rejects invalid windows and unavailable storage")
}
