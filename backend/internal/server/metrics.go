package server

import (
	"context"
	"crypto/sha256"
	"crypto/subtle"
	"log"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"

	"koinote/backend/internal/httpx"
)

const metricsQueryTimeout = 5 * time.Second

// These responses deliberately have no fields from the admin or user DTOs.
type metricsWindow struct {
	Days        int       `json:"window_days"`
	Timezone    string    `json:"timezone"`
	From        time.Time `json:"from"`
	To          time.Time `json:"to"`
	GeneratedAt time.Time `json:"generated_at"`
}

type metricsSource struct {
	Source            string     `json:"source"`
	TrackingStartedAt *time.Time `json:"tracking_started_at"`
	FirstObservedAt   *time.Time `json:"first_observed_at"`
	LastObservedAt    *time.Time `json:"last_observed_at"`
	RetentionDays     *int       `json:"retention_days"`
	Coverage          string     `json:"coverage"`
}

type metricsHealthResponse struct {
	Status      string          `json:"status"`
	GeneratedAt time.Time       `json:"generated_at"`
	Sources     []metricsSource `json:"sources"`
}

func (a *App) metrics(w http.ResponseWriter, r *http.Request) {
	a.metricsAt(w, r, time.Now())
}

func (a *App) metricsAt(w http.ResponseWriter, r *http.Request, now time.Time) {
	w.Header().Set("Cache-Control", "no-store")
	values := r.Header.Values("Authorization")
	parts := strings.Fields(r.Header.Get("Authorization"))
	if a.cfg.MetricsReadToken == "" || len(values) != 1 || len(parts) != 2 || !strings.EqualFold(parts[0], "Bearer") {
		httpx.ErrorCode(w, http.StatusUnauthorized, "unauthorized", "Unauthorized")
		return
	}
	expected := sha256.Sum256([]byte(a.cfg.MetricsReadToken))
	provided := sha256.Sum256([]byte(parts[1]))
	if subtle.ConstantTimeCompare(expected[:], provided[:]) != 1 {
		httpx.ErrorCode(w, http.StatusUnauthorized, "unauthorized", "Unauthorized")
		return
	}
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		w.Header().Set("Allow", "GET, HEAD")
		httpx.ErrorCode(w, http.StatusMethodNotAllowed, "method_not_allowed", "Method not allowed")
		return
	}
	path := r.URL.Path
	switch path {
	case "/api/metrics/health", "/api/metrics/revenue", "/api/metrics/funnel", "/api/metrics/agent-usage",
		"/api/metrics/traffic", "/api/metrics/conversions":
	default:
		httpx.ErrorCode(w, http.StatusNotFound, "not_found", "Not found")
		return
	}
	window, ok := parseMetricsWindow(r.URL.RawQuery, now)
	if !ok && path != "/api/metrics/health" {
		httpx.ErrorCode(w, http.StatusBadRequest, "invalid_window", "Window must be 7, 28 or 90")
		return
	}
	if delay := a.rateLimit().allowBudgets(rateBudget{key: "metrics:read", limit: 60, window: time.Minute}); delay > 0 {
		w.Header().Set("Retry-After", strconv.Itoa(int(delay.Seconds())+1))
		httpx.ErrorCode(w, http.StatusTooManyRequests, "rate_limited", "Too many requests")
		return
	}
	if a.db == nil {
		httpx.ErrorCode(w, http.StatusServiceUnavailable, "metrics_unavailable", "Metrics unavailable")
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), metricsQueryTimeout)
	defer cancel()
	// Coverage and counts share one snapshot. Read-only mode also prevents a
	// later query change from accidentally recording activity on this path.
	tx, err := a.db.BeginTx(ctx, pgx.TxOptions{IsoLevel: pgx.RepeatableRead, AccessMode: pgx.ReadOnly})
	if err != nil {
		httpx.ErrorCode(w, http.StatusServiceUnavailable, "metrics_unavailable", "Metrics unavailable")
		return
	}
	defer tx.Rollback(ctx)
	var payload any
	switch path {
	case "/api/metrics/health":
		var sources []metricsSource
		sources, err = loadMetricsSources(ctx, tx, metricsWindow{}, nil)
		payload = metricsHealthResponse{Status: "ok", GeneratedAt: now.UTC(), Sources: sources}
	case "/api/metrics/revenue":
		payload, err = loadMetricsRevenue(ctx, tx, window)
	case "/api/metrics/funnel":
		payload, err = loadMetricsFunnel(ctx, tx, window)
	case "/api/metrics/agent-usage":
		payload, err = loadMetricsAgentUsage(ctx, tx, window)
	case "/api/metrics/traffic":
		payload, err = loadMetricsTraffic(ctx, tx, window)
	case "/api/metrics/conversions":
		payload, err = loadMetricsConversions(ctx, tx, window)
	}
	if err == nil {
		err = tx.Commit(ctx)
	}
	if err != nil {
		log.Print("metrics: read_failed")
		httpx.ErrorCode(w, http.StatusServiceUnavailable, "metrics_unavailable", "Metrics unavailable")
		return
	}
	httpx.JSON(w, http.StatusOK, payload)
}

func parseMetricsWindow(rawQuery string, now time.Time) (metricsWindow, bool) {
	now = now.UTC()
	end := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, time.UTC)
	out := metricsWindow{Days: 28, Timezone: "UTC", To: end, GeneratedAt: now}
	query, err := url.ParseQuery(rawQuery)
	if err != nil {
		return out, false
	}
	if values, present := query["window"]; present {
		if len(values) != 1 {
			return out, false
		}
		switch values[0] {
		case "7", "28", "90":
			out.Days, _ = strconv.Atoi(values[0])
		default:
			return out, false
		}
	}
	out.From = end.AddDate(0, 0, -out.Days)
	return out, true
}

// Collection starts come from explicit metadata when a migration provides one.
// browser_pageviews has no start column, so its lower bound is the earliest
// retained observation; that is disclosed as observation, not launch history.
func loadMetricsSources(ctx context.Context, tx pgx.Tx, window metricsWindow, names []string) ([]metricsSource, error) {
	rows, err := tx.Query(ctx, `
		SELECT * FROM (
		SELECT 'membership_payments'::text AS source, NULL::timestamptz, MIN(created_at), MAX(created_at), NULL::integer
		FROM stripe_payments WHERE status='paid'
		UNION ALL
		SELECT 'credit_payments', NULL::timestamptz, MIN(created_at), MAX(created_at), NULL::integer
		FROM stripe_credit_payments WHERE status='paid'
		UNION ALL
		SELECT 'mcp_activity', NULL::timestamptz, MIN(created_at), MAX(created_at), 180
		FROM mcp_audit_logs WHERE result='success'
		UNION ALL
		SELECT 'assistant_tasks', NULL::timestamptz, MIN(created_at), MAX(created_at), NULL::integer
		FROM writing_agent_tasks
		UNION ALL
		SELECT 'browser_pageviews', NULL::timestamptz, MIN(received_at), MAX(received_at), 30
		FROM browser_pageviews
		UNION ALL
		SELECT 'browser_growth_actions', (SELECT browser_action_tracking_started_at FROM product_analytics_meta WHERE singleton),
		       MIN(received_at), MAX(received_at), 30 FROM browser_growth_actions
		UNION ALL
		SELECT 'daily_activity', (SELECT tracking_started_at FROM product_analytics_meta WHERE singleton),
		       MIN(first_seen_at), MAX(first_seen_at), NULL::integer FROM user_daily_activity
		UNION ALL
		SELECT 'milestones', (SELECT tracking_started_at FROM product_analytics_meta WHERE singleton),
		       MIN(occurred_at), MAX(occurred_at), NULL::integer FROM product_milestones
		UNION ALL
		SELECT 'action_milestones', (SELECT action_milestones_started_at FROM product_analytics_meta WHERE singleton),
		       MIN(occurred_at), MAX(occurred_at), NULL::integer FROM product_milestones
		WHERE event_name IN ('first_share','first_sync_wechat_draft','first_publish_zhihu','first_publish_x','first_sync_x_draft')
		UNION ALL
		SELECT 'mcp_activation', (SELECT mcp_tracking_started_at FROM product_analytics_meta WHERE singleton),
		       MIN(occurred_at), MAX(occurred_at), NULL::integer FROM product_milestones WHERE event_name='mcp_first_write'
		UNION ALL
		SELECT 'assistant_activation', (SELECT assistant_tracking_started_at FROM product_analytics_meta WHERE singleton),
		       MIN(occurred_at), MAX(occurred_at), NULL::integer FROM product_milestones
		WHERE event_name IN ('assistant_first_task','assistant_first_change_applied')
		UNION ALL
		SELECT 'hub_activation', (SELECT hub_tracking_started_at FROM product_analytics_meta WHERE singleton),
		       MIN(occurred_at), MAX(occurred_at), NULL::integer FROM product_milestones
		WHERE event_name IN ('hub_first_clone','hub_first_fork')
		UNION ALL
		SELECT 'feature_gates', (SELECT gate_tracking_started_at FROM product_analytics_meta WHERE singleton),
		       MIN(occurred_at), MAX(occurred_at), NULL::integer FROM product_feature_gate_hits
		) sources WHERE $1::text[] IS NULL OR source=ANY($1::text[])
		ORDER BY source
	`, names)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	sources := make([]metricsSource, 0, 13)
	for rows.Next() {
		var source metricsSource
		if err := rows.Scan(&source.Source, &source.TrackingStartedAt, &source.FirstObservedAt, &source.LastObservedAt, &source.RetentionDays); err != nil {
			return nil, err
		}
		for _, stamp := range []*time.Time{source.TrackingStartedAt, source.FirstObservedAt, source.LastObservedAt} {
			if stamp != nil {
				*stamp = stamp.UTC()
			}
		}
		source.Coverage = "unknown"
		if source.TrackingStartedAt != nil {
			source.Coverage = "available"
			if !window.From.IsZero() && source.TrackingStartedAt.After(window.From) {
				source.Coverage = "partial"
			}
		}
		if source.Source == "browser_pageviews" && source.FirstObservedAt != nil {
			source.Coverage = "available"
			if !window.From.IsZero() && source.FirstObservedAt.After(window.From) {
				source.Coverage = "partial"
			}
		}
		// Retention shorter than the requested window cannot be complete.
		if source.RetentionDays != nil && window.Days > *source.RetentionDays {
			source.Coverage = "partial"
		}
		sources = append(sources, source)
	}
	return sources, rows.Err()
}
