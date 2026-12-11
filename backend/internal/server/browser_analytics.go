package server

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"io"
	"log"
	"mime"
	"net"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"time"

	"koinote/backend/internal/httpx"
)

var browserEventID = regexp.MustCompile(`^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$`)
var browserBot = regexp.MustCompile(`(?i)bot|crawler|spider|slurp|headless|lighthouse|pagespeed|pingdom|uptimerobot|facebookexternalhit|curl/|wget/|python-requests|go-http-client`)
var browserDayZone = time.FixedZone("Asia/Shanghai", 8*60*60)

type browserPageview struct {
	EventID      string    `json:"eventId"`
	BrowserID    string    `json:"browserId"`
	Path         string    `json:"path"`
	LandingPath  string    `json:"landingPath"`
	ReferrerHost string    `json:"referrerHost"`
	FirstSeenAt  time.Time `json:"firstSeenAt"`
	RuleVersion  int       `json:"ruleVersion"`
	Action       string    `json:"action,omitempty"`
}

func browserSource(host string) (group, name string) {
	if host == "" {
		return "unknown", "unknown"
	}
	if host == "koinote.app" {
		return "internal", "internal"
	}
	for _, source := range []struct{ domain, group, name string }{
		{"chatgpt.com", "ai", "chatgpt"}, {"openai.com", "ai", "chatgpt"},
		{"perplexity.ai", "ai", "perplexity"}, {"claude.ai", "ai", "claude"},
		{"gemini.google.com", "ai", "gemini"}, {"copilot.microsoft.com", "ai", "copilot"},
		{"deepseek.com", "ai", "deepseek"}, {"grok.com", "ai", "grok"},
		{"google.com", "search", "google"}, {"bing.com", "search", "bing"},
		{"baidu.com", "search", "baidu"}, {"duckduckgo.com", "search", "duckduckgo"},
	} {
		if host == source.domain || strings.HasSuffix(host, "."+source.domain) {
			return source.group, source.name
		}
	}
	return "referral", "referral"
}

func browserVisitorDigest(browserID string, now time.Time) any {
	if browserID == "" {
		return nil
	}
	digest := sha256.Sum256([]byte(now.In(browserDayZone).Format("2006-01-02") + ":" + browserID))
	return hex.EncodeToString(digest[:])
}

func validGrowthAction(action, path string) bool {
	switch action {
	case "home_register":
		return path == "/"
	case "template_try":
		return path == "/templates/meeting-notes" || path == "/templates/daily-note" ||
			path == "/templates/weekly-review" || path == "/templates/todo-list" || path == "/templates/table"
	case "template_saved":
		return path == "/editor"
	case "pricing_upgrade":
		return path == "/pricing"
	case "mcp_setup":
		return path == "/docs/mcp" || strings.HasPrefix(path, "/docs/mcp/")
	case "download_installer":
		return path == "/download"
	case "share_copy":
		return path == "/share/:token"
	default:
		return false
	}
}

func (a *App) browserPageview(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	// Require a browser Origin, including on direct requests to the backend.
	origin, err := url.Parse(r.Header.Get("Origin"))
	if err != nil || origin == nil || origin.Host == "" || origin.Path != "" || origin.RawQuery != "" || origin.Fragment != "" || !a.validMCPOrigin(r) {
		httpx.ErrorCode(w, http.StatusForbidden, "forbidden_origin", "Forbidden origin")
		return
	}
	if !a.rateLimit().allowWithGlobal("browser-pageview:"+a.publicRepositoryRequestIP(r), 120, "browser-pageview", 3000, time.Minute) {
		w.Header().Set("Retry-After", "60")
		httpx.ErrorCode(w, http.StatusTooManyRequests, "too_many_requests", "Too many requests")
		return
	}
	contentType, _, err := mime.ParseMediaType(r.Header.Get("Content-Type"))
	if err != nil || contentType != "application/json" {
		httpx.ErrorCode(w, http.StatusUnsupportedMediaType, "bad_request", "Expected JSON")
		return
	}
	var input browserPageview
	r.Body = http.MaxBytesReader(w, r.Body, 2048)
	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&input); err != nil {
		httpx.ErrorCode(w, http.StatusBadRequest, "bad_request", "Invalid pageview")
		return
	}
	now := time.Now()
	input.ReferrerHost = strings.ToLower(strings.TrimSuffix(input.ReferrerHost, "."))
	validHost := input.ReferrerHost == "" || (len(input.ReferrerHost) <= 253 && attributionHostPattern.MatchString(input.ReferrerHost) && net.ParseIP(input.ReferrerHost) == nil)
	valid := decoder.Decode(new(any)) == io.EOF && browserEventID.MatchString(input.EventID) &&
		input.Path != "" && attributionLandingPath(input.Path) == input.Path && input.RuleVersion == 1
	if input.Action != "" {
		valid = valid && validGrowthAction(input.Action, input.Path) && input.BrowserID == "" &&
			input.LandingPath == "" && input.ReferrerHost == "" && input.FirstSeenAt.IsZero()
	} else {
		valid = valid && (input.BrowserID == "" || browserEventID.MatchString(input.BrowserID)) &&
			input.LandingPath != "" && attributionLandingPath(input.LandingPath) == input.LandingPath &&
			validHost && !input.FirstSeenAt.Before(time.Date(2020, 1, 1, 0, 0, 0, 0, time.UTC)) &&
			!input.FirstSeenAt.After(now.Add(5*time.Minute))
	}
	if !valid {
		httpx.ErrorCode(w, http.StatusBadRequest, "bad_request", "Invalid pageview")
		return
	}
	if r.UserAgent() == "" || browserBot.MatchString(r.UserAgent()) {
		w.WriteHeader(http.StatusNoContent)
		return
	}
	if a.db == nil {
		httpx.ErrorCode(w, http.StatusServiceUnavailable, "analytics_unavailable", "Analytics unavailable")
		return
	}
	if err := a.insertBrowserEvent(r.Context(), input, now); err != nil {
		// PostgreSQL errors may include values from rejected rows.
		log.Printf("browser pageview failed (%T)", err)
		httpx.ErrorCode(w, http.StatusServiceUnavailable, "analytics_unavailable", "Analytics unavailable")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (a *App) insertBrowserEvent(ctx context.Context, input browserPageview, now time.Time) error {
	if input.Action == "" {
		return a.insertBrowserPageview(ctx, input, now)
	}
	ctx, cancel := context.WithTimeout(ctx, 2*time.Second)
	defer cancel()
	_, err := a.db.Exec(ctx, `
		INSERT INTO browser_growth_actions (event_id, received_at, action)
		VALUES ($1, $2, $3) ON CONFLICT (event_id) DO NOTHING
	`, input.EventID, now, input.Action)
	return err
}

func (a *App) insertBrowserPageview(ctx context.Context, input browserPageview, now time.Time) error {
	ctx, cancel := context.WithTimeout(ctx, 2*time.Second)
	defer cancel()
	group, source := browserSource(input.ReferrerHost)
	_, err := a.db.Exec(ctx, `INSERT INTO browser_pageviews
        (event_id, received_at, traffic_date, visitor_digest, path, landing_path, referrer_host, source_group, source_name, first_seen_at, rule_version)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT (event_id) DO NOTHING`,
		input.EventID, now, now.In(browserDayZone).Format("2006-01-02"), browserVisitorDigest(input.BrowserID, now),
		input.Path, input.LandingPath, input.ReferrerHost, group, source, input.FirstSeenAt, input.RuleVersion)
	return err
}

func (a *App) cleanupBrowserPageviews(ctx context.Context, now time.Time) error {
	ctx, cancel := context.WithTimeout(ctx, 30*time.Second)
	defer cancel()
	_, err := a.db.Exec(ctx, `
		WITH expired_pageviews AS (DELETE FROM browser_pageviews WHERE received_at < $1)
		DELETE FROM browser_growth_actions WHERE received_at < $1
	`, now.Add(-30*24*time.Hour))
	return err
}

func (a *App) StartBrowserPageviewCleanup(ctx context.Context) {
	go func() {
		ticker := time.NewTicker(time.Hour)
		defer ticker.Stop()
		for {
			if err := a.cleanupBrowserPageviews(ctx, time.Now()); err != nil && ctx.Err() == nil {
				log.Printf("browser pageview cleanup failed (%T)", err)
			}
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
			}
		}
	}()
}
