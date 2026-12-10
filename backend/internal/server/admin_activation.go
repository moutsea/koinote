package server

import (
	"context"
	"time"
)

type adminActivationTracking struct {
	Legacy    *time.Time `json:"legacy"`
	MCP       *time.Time `json:"mcp"`
	Assistant *time.Time `json:"assistant"`
	Hub       *time.Time `json:"hub"`
	Config    *time.Time `json:"config"`
	Gates     *time.Time `json:"gates"`
}

type adminActivationCohort struct {
	Registered        int64 `json:"registered"`
	FirstDocument     int64 `json:"firstDocument"`
	Activated         int64 `json:"activated"`
	CheckoutStarted   int64 `json:"checkoutStarted"`
	CheckoutCompleted int64 `json:"checkoutCompleted"`
}

type adminActivationStats struct {
	Days                     int                     `json:"days"`
	From                     time.Time               `json:"from"`
	AsOf                     time.Time               `json:"asOf"`
	TrackingStartedAt        adminActivationTracking `json:"trackingStartedAt"`
	Events                   map[string]int64        `json:"events"`
	Features                 map[string]int64        `json:"features"`
	ActivatedUsers           int64                   `json:"activatedUsers"`
	FeatureUsers             int64                   `json:"featureUsers"`
	Clients                  map[string]int64        `json:"clients"`
	Cohort                   adminActivationCohort   `json:"cohort"`
	BrowserActions           map[string]int64        `json:"browserActions"`
	BrowserTrackingStartedAt *time.Time              `json:"browserTrackingStartedAt"`
	Error                    string                  `json:"error,omitempty"`
}

func (a *App) loadAdminActivation(ctx context.Context, days int, asOf time.Time) (adminActivationStats, error) {
	out := adminActivationStats{
		Days: days,
		From: asOf.UTC().AddDate(0, 0, -days),
		AsOf: asOf.UTC(),
		Events: map[string]int64{
			"mcp_token_created": 0, "mcp_connected": 0, "mcp_first_read": 0, "mcp_first_write": 0,
			"assistant_first_task": 0, "assistant_first_change_applied": 0,
			"hub_first_clone": 0, "hub_first_fork": 0,
			"config_first_snapshot": 0, "config_first_agent_sync": 0,
		},
		Features: map[string]int64{"mcp": 0, "assistant": 0, "repo": 0, "config": 0, "wechat": 0, "x": 0, "feishu": 0},
		Clients:  map[string]int64{"codex": 0, "claude-code": 0, "opencode": 0, "openclaw": 0, "other": 0},
	}
	events := make([]string, 0, len(out.Events))
	for event := range out.Events {
		events = append(events, event)
	}
	var eventCounts, featureCounts, clientCounts map[string]int64
	// One statement gives all activation aggregates the same database snapshot.
	// Existing unique keys preserve lifetime first occurrences, including repeats
	// in this window whose first occurrence predates it.
	err := a.db.QueryRow(ctx, `
		WITH window_events AS (
			SELECT user_id, event_name, client FROM product_milestones
			WHERE occurred_at >= $1 AND occurred_at < $2
			  AND event_name = ANY($3::text[])
		), window_gates AS (
			SELECT user_id, feature FROM product_feature_gate_hits
			WHERE occurred_at >= $1 AND occurred_at < $2
		), cohort AS (
			SELECT u.id,
				BOOL_OR(m.event_name = 'first_document') AS first_document,
				BOOL_OR(m.event_name IN ('mcp_connected', 'assistant_first_task')) AS activated,
				BOOL_OR(m.event_name = 'checkout_started') AS checkout_started,
				BOOL_OR(m.event_name = 'checkout_completed') AS checkout_completed
			FROM users u
			LEFT JOIN product_milestones m ON m.user_id = u.id
				AND m.occurred_at >= u.created_at AND m.occurred_at < $2
			WHERE u.created_at >= $1 AND u.created_at < $2
			GROUP BY u.id
		)
		SELECT
			meta.tracking_started_at, meta.mcp_tracking_started_at,
			meta.assistant_tracking_started_at, meta.hub_tracking_started_at,
			meta.config_tracking_started_at, meta.gate_tracking_started_at,
			meta.browser_action_tracking_started_at,
			COALESCE((SELECT jsonb_object_agg(action, total) FROM (
				SELECT action, COUNT(*) AS total FROM browser_growth_actions
				WHERE received_at >= GREATEST($1, $4, meta.browser_action_tracking_started_at) AND received_at < $2
				GROUP BY action
			) action_counts), '{}'::jsonb),
			COALESCE((SELECT jsonb_object_agg(event_name, users) FROM (
				SELECT event_name, COUNT(*) AS users FROM window_events GROUP BY event_name
			) counts), '{}'::jsonb),
			COALESCE((SELECT jsonb_object_agg(feature, users) FROM (
				SELECT feature, COUNT(*) AS users FROM window_gates GROUP BY feature
			) counts), '{}'::jsonb),
			(SELECT COUNT(DISTINCT user_id) FROM window_gates),
			(SELECT COUNT(DISTINCT user_id) FROM window_events WHERE event_name IN ('mcp_connected', 'assistant_first_task')),
			COALESCE((SELECT jsonb_object_agg(client, users) FROM (
				SELECT COALESCE(client, 'other') AS client, COUNT(*) AS users
				FROM window_events WHERE event_name = 'mcp_connected'
				GROUP BY COALESCE(client, 'other')
			) counts), '{}'::jsonb),
			(SELECT COUNT(*) FROM cohort),
			(SELECT COUNT(*) FROM cohort WHERE first_document),
			(SELECT COUNT(*) FROM cohort WHERE activated),
			(SELECT COUNT(*) FROM cohort WHERE checkout_started),
			(SELECT COUNT(*) FROM cohort WHERE checkout_completed)
		FROM product_analytics_meta meta WHERE singleton = true
	`, out.From, out.AsOf, events, out.AsOf.Add(-30*24*time.Hour)).Scan(
		&out.TrackingStartedAt.Legacy, &out.TrackingStartedAt.MCP,
		&out.TrackingStartedAt.Assistant, &out.TrackingStartedAt.Hub,
		&out.TrackingStartedAt.Config, &out.TrackingStartedAt.Gates,
		&out.BrowserTrackingStartedAt, &out.BrowserActions,
		&eventCounts, &featureCounts, &out.FeatureUsers, &out.ActivatedUsers, &clientCounts,
		&out.Cohort.Registered, &out.Cohort.FirstDocument, &out.Cohort.Activated,
		&out.Cohort.CheckoutStarted, &out.Cohort.CheckoutCompleted,
	)
	for event := range out.Events {
		out.Events[event] = eventCounts[event]
	}
	for feature := range out.Features {
		out.Features[feature] = featureCounts[feature]
	}
	for client := range out.Clients {
		out.Clients[client] = clientCounts[client]
	}
	return out, err
}
