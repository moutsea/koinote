package server

import (
	"context"
	"time"

	"github.com/jackc/pgx/v5"
)

// Fixed CTA enum. Producer-side CHECK constraints already reject other values;
// the explicit list keeps the response from growing with future actions.
var metricsGrowthActions = []string{
	"home_register", "template_try", "template_saved", "pricing_upgrade",
	"mcp_setup", "download_installer", "share_copy",
}

var metricsConversionDefinitions = map[string]string{
	"registered":         "Distinct accounts whose registered milestone occurred in the window.",
	"first_document":     "Distinct accounts whose first_document milestone occurred in the window.",
	"checkout_started":   "Distinct accounts whose lifetime-membership checkout_started milestone occurred in the window.",
	"checkout_completed": "Distinct accounts whose lifetime-membership checkout_completed milestone occurred in the window.",
	"pricing_upgrade":    "Browser CTA events with action pricing_upgrade; counts browser actions, not accounts.",
	"home_register":      "Browser CTA events with action home_register; counts browser actions, not accounts.",
	"paid_orders":        "Paid membership and credit-pack orders created in the window; amounts stay on /api/metrics/revenue.",
	"cohort":             "Accounts created in the window, with milestones counted up to the window end; account stages must not be divided by CTA event counts.",
}

type metricsTrafficOverview struct {
	PageViews             int64 `json:"page_views"`
	Visitors              int64 `json:"visitors"`
	UnidentifiedPageViews int64 `json:"unidentified_page_views"`
}

// Daily values are null before the first retained browser pageview. That is an
// observation lower bound, not a claim about when tracking was deployed.
type metricsTrafficDay struct {
	Date      string `json:"date"`
	PageViews *int64 `json:"page_views"`
	Visitors  *int64 `json:"visitors"`
}

type metricsTrafficSource struct {
	SourceGroup string `json:"source_group"`
	SourceName  string `json:"source_name"`
	PageViews   int64  `json:"page_views"`
	Visitors    int64  `json:"visitors"`
}

type metricsTrafficLandingPage struct {
	Path      string `json:"path"`
	PageViews int64  `json:"page_views"`
	Visitors  int64  `json:"visitors"`
}

type metricsTrafficResponse struct {
	metricsWindow
	Overview     metricsTrafficOverview      `json:"overview"`
	Daily        []metricsTrafficDay         `json:"daily"`
	Sources      []metricsTrafficSource      `json:"sources"`
	LandingPages []metricsTrafficLandingPage `json:"landing_pages"`
	CTA          map[string]int64            `json:"cta"`
	Coverage     []metricsSource             `json:"coverage"`
}

func loadMetricsTraffic(ctx context.Context, tx pgx.Tx, window metricsWindow) (metricsTrafficResponse, error) {
	out := metricsTrafficResponse{
		metricsWindow: window,
		Daily:         make([]metricsTrafficDay, 0, window.Days),
		Sources:       make([]metricsTrafficSource, 0),
		LandingPages:  make([]metricsTrafficLandingPage, 0),
		CTA:           make(map[string]int64, len(metricsGrowthActions)),
	}
	for _, action := range metricsGrowthActions {
		out.CTA[action] = 0
	}
	err := tx.QueryRow(ctx, `
		WITH daily AS (
			SELECT (received_at AT TIME ZONE 'UTC')::date AS day,
			       COUNT(*) AS page_views,
			       COUNT(DISTINCT visitor_digest) AS visitors,
			       COUNT(*) FILTER (WHERE visitor_digest IS NULL) AS unidentified
			FROM browser_pageviews
			WHERE received_at >= $1 AND received_at < $2
			GROUP BY 1
		)
		SELECT COALESCE(SUM(page_views),0), COALESCE(SUM(visitors),0), COALESCE(SUM(unidentified),0)
		FROM daily
	`, window.From, window.To).Scan(&out.Overview.PageViews, &out.Overview.Visitors, &out.Overview.UnidentifiedPageViews)
	if err != nil {
		return out, err
	}
	var startedAt *time.Time
	if err := tx.QueryRow(ctx, `SELECT MIN(received_at) FROM browser_pageviews`).Scan(&startedAt); err != nil {
		return out, err
	}
	var startDay time.Time
	if startedAt != nil {
		utc := startedAt.UTC()
		startDay = time.Date(utc.Year(), utc.Month(), utc.Day(), 0, 0, 0, 0, time.UTC)
	}
	rows, err := tx.Query(ctx, `
		WITH days AS (
			SELECT generate_series(($1 AT TIME ZONE 'UTC')::date, (($2 AT TIME ZONE 'UTC')::date - 1), interval '1 day')::date AS day
		), daily AS (
			SELECT (received_at AT TIME ZONE 'UTC')::date AS day,
			       COUNT(*) AS page_views,
			       COUNT(DISTINCT visitor_digest) AS visitors
			FROM browser_pageviews
			WHERE received_at >= $1 AND received_at < $2
			GROUP BY 1
		)
		SELECT days.day, daily.page_views, daily.visitors
		FROM days LEFT JOIN daily ON daily.day = days.day
		ORDER BY days.day
	`, window.From, window.To)
	if err != nil {
		return out, err
	}
	for rows.Next() {
		var day time.Time
		var pageViews, visitors *int64
		if err := rows.Scan(&day, &pageViews, &visitors); err != nil {
			rows.Close()
			return out, err
		}
		item := metricsTrafficDay{Date: day.Format(time.DateOnly)}
		if startedAt != nil && !day.Before(startDay) {
			pageViewValue, visitorValue := int64(0), int64(0)
			if pageViews != nil {
				pageViewValue = *pageViews
			}
			if visitors != nil {
				visitorValue = *visitors
			}
			item.PageViews, item.Visitors = &pageViewValue, &visitorValue
		}
		out.Daily = append(out.Daily, item)
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return out, err
	}
	rows, err = tx.Query(ctx, `
		SELECT source_group, source_name, COUNT(*), COUNT(DISTINCT visitor_digest)
		FROM browser_pageviews
		WHERE received_at >= $1 AND received_at < $2
		GROUP BY source_group, source_name
		ORDER BY COUNT(*) DESC, source_group, source_name
	`, window.From, window.To)
	if err != nil {
		return out, err
	}
	for rows.Next() {
		var item metricsTrafficSource
		if err := rows.Scan(&item.SourceGroup, &item.SourceName, &item.PageViews, &item.Visitors); err != nil {
			rows.Close()
			return out, err
		}
		out.Sources = append(out.Sources, item)
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return out, err
	}
	rows, err = tx.Query(ctx, `
		SELECT landing_path, COUNT(*), COUNT(DISTINCT visitor_digest)
		FROM browser_pageviews
		WHERE received_at >= $1 AND received_at < $2
		GROUP BY landing_path
		ORDER BY COUNT(*) DESC, landing_path
		LIMIT 20
	`, window.From, window.To)
	if err != nil {
		return out, err
	}
	for rows.Next() {
		var item metricsTrafficLandingPage
		if err := rows.Scan(&item.Path, &item.PageViews, &item.Visitors); err != nil {
			rows.Close()
			return out, err
		}
		out.LandingPages = append(out.LandingPages, item)
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return out, err
	}
	ctaFrom, err := metricsActionWindowStart(ctx, tx, window.From)
	if err != nil {
		return out, err
	}
	rows, err = tx.Query(ctx, `
		SELECT action, COUNT(*)
		FROM browser_growth_actions
		WHERE received_at >= $1 AND received_at < $2 AND action = ANY($3::text[])
		GROUP BY action
	`, ctaFrom, window.To, metricsGrowthActions)
	if err != nil {
		return out, err
	}
	for rows.Next() {
		var action string
		var count int64
		if err := rows.Scan(&action, &count); err != nil {
			rows.Close()
			return out, err
		}
		out.CTA[action] = count
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return out, err
	}
	out.Coverage, err = loadMetricsSources(ctx, tx, window, []string{"browser_pageviews", "browser_growth_actions"})
	return out, err
}

func metricsActionWindowStart(ctx context.Context, tx pgx.Tx, from time.Time) (time.Time, error) {
	var startedAt *time.Time
	if err := tx.QueryRow(ctx, `SELECT MAX(browser_action_tracking_started_at) FROM product_analytics_meta`).Scan(&startedAt); err != nil {
		return from, err
	}
	if startedAt != nil && startedAt.After(from) {
		return *startedAt, nil
	}
	return from, nil
}

type metricsConversionsCohort struct {
	Registered        int64 `json:"registered"`
	FirstDocument     int64 `json:"first_document"`
	CheckoutStarted   int64 `json:"checkout_started"`
	CheckoutCompleted int64 `json:"checkout_completed"`
}

type metricsConversionsResponse struct {
	metricsWindow
	Stages      map[string]int64         `json:"stages"`
	CTA         map[string]int64         `json:"cta"`
	Cohort      metricsConversionsCohort `json:"cohort"`
	PaidOrders  int64                    `json:"paid_orders"`
	Definitions map[string]string        `json:"definitions"`
	Coverage    []metricsSource          `json:"coverage"`
}

func loadMetricsConversions(ctx context.Context, tx pgx.Tx, window metricsWindow) (metricsConversionsResponse, error) {
	out := metricsConversionsResponse{
		metricsWindow: window,
		CTA:           map[string]int64{"pricing_upgrade": 0, "home_register": 0},
		Definitions:   metricsConversionDefinitions,
	}
	var err error
	out.Stages, err = loadMetricsMilestones(ctx, tx, window, []string{
		"registered", "first_document", "checkout_started", "checkout_completed",
	})
	if err != nil {
		return out, err
	}
	ctaFrom, err := metricsActionWindowStart(ctx, tx, window.From)
	if err != nil {
		return out, err
	}
	rows, err := tx.Query(ctx, `
		SELECT action, COUNT(*)
		FROM browser_growth_actions
		WHERE received_at >= $1 AND received_at < $2 AND action IN ('pricing_upgrade','home_register')
		GROUP BY action
	`, ctaFrom, window.To)
	if err != nil {
		return out, err
	}
	for rows.Next() {
		var action string
		var count int64
		if err := rows.Scan(&action, &count); err != nil {
			rows.Close()
			return out, err
		}
		out.CTA[action] = count
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return out, err
	}
	err = tx.QueryRow(ctx, `
		WITH cohort AS (
			SELECT u.id,
			       BOOL_OR(m.event_name = 'first_document') AS first_document,
			       BOOL_OR(m.event_name = 'checkout_started') AS checkout_started,
			       BOOL_OR(m.event_name = 'checkout_completed') AS checkout_completed
			FROM users u
			LEFT JOIN product_milestones m ON m.user_id = u.id
				AND m.occurred_at >= u.created_at AND m.occurred_at < $2
			WHERE u.created_at >= $1 AND u.created_at < $2
			GROUP BY u.id
		)
		SELECT COUNT(*),
		       COUNT(*) FILTER (WHERE first_document),
		       COUNT(*) FILTER (WHERE checkout_started),
		       COUNT(*) FILTER (WHERE checkout_completed)
		FROM cohort
	`, window.From, window.To).Scan(&out.Cohort.Registered, &out.Cohort.FirstDocument, &out.Cohort.CheckoutStarted, &out.Cohort.CheckoutCompleted)
	if err != nil {
		return out, err
	}
	err = tx.QueryRow(ctx, `
		SELECT
			(SELECT COUNT(*) FROM stripe_payments
			 WHERE status='paid' AND created_at >= $1 AND created_at < $2)
			+ (SELECT COUNT(*) FROM stripe_credit_payments
			   WHERE status='paid' AND created_at >= $1 AND created_at < $2)
	`, window.From, window.To).Scan(&out.PaidOrders)
	if err != nil {
		return out, err
	}
	out.Coverage, err = loadMetricsSources(ctx, tx, window, []string{
		"milestones", "browser_growth_actions", "membership_payments", "credit_payments",
	})
	return out, err
}
