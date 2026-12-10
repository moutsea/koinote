package server

import (
	"context"
	"time"
)

type adminFunnelWindow struct {
	Cumulative                bool       `json:"cumulative"`
	Days                      int        `json:"days"`
	TimeZone                  string     `json:"timeZone"`
	From                      *time.Time `json:"from,omitempty"`
	To                        time.Time  `json:"to"`
	TrackingStartedAt         *time.Time `json:"trackingStartedAt"`
	AttributionStartedAt      *time.Time `json:"attributionStartedAt"`
	ShareSignupStartedAt      *time.Time `json:"shareSignupStartedAt"`
	ActionMilestonesStartedAt *time.Time `json:"actionMilestonesStartedAt"`
}

type adminFunnelSource struct {
	Source string `json:"source"`
	Users  int64  `json:"users"`
}

var adminFunnelEvents = []string{
	string(milestoneRegistered), string(milestoneFirstDocument), string(milestoneFirstUpload),
	string(milestoneFirstExport), string(milestoneMCPConnected), string(milestoneCheckoutStarted),
	string(milestoneCheckoutCompleted), string(milestoneShareSignup), string(milestoneFirstShare),
	string(milestoneFirstSyncWechatDraft), string(milestoneFirstPublishZhihu),
	string(milestoneFirstPublishX), string(milestoneFirstSyncXDraft),
}

func (a *App) loadAdminFunnel(ctx context.Context, window adminFunnelWindow) (adminFunnel, error) {
	funnel := adminFunnel{Sources: make(map[string][]adminFunnelSource, len(adminFunnelEvents))}
	funnel.Window = window
	var counts map[string]int64
	err := a.db.QueryRow(ctx, `
		WITH selected AS (
			SELECT m.event_name, m.user_id, COALESCE(NULLIF(a.first_source, ''), 'unknown') AS source
			FROM product_milestones m
			LEFT JOIN user_registration_attribution a ON a.user_id = m.user_id
			WHERE m.event_name = ANY($3::text[])
			  AND ($1::timestamptz IS NULL OR (m.occurred_at >= $1 AND m.occurred_at < $2))
		), event_counts AS (
			SELECT event_name, COUNT(DISTINCT user_id) AS users
			FROM selected GROUP BY event_name
		), source_counts AS (
			SELECT event_name, source, COUNT(DISTINCT user_id) AS users
			FROM selected GROUP BY event_name, source
		), source_arrays AS (
			SELECT event_name,
			       jsonb_agg(jsonb_build_object('source', source, 'users', users) ORDER BY source) AS sources
			FROM source_counts GROUP BY event_name
		)
		SELECT
			COALESCE((SELECT jsonb_object_agg(event_name, users) FROM event_counts), '{}'::jsonb),
			COALESCE((SELECT jsonb_object_agg(event_name, sources) FROM source_arrays), '{}'::jsonb),
			meta.tracking_started_at, meta.attribution_started_at,
			meta.share_signup_started_at, meta.action_milestones_started_at
		FROM product_analytics_meta meta WHERE meta.singleton = true
	`, window.From, window.To, adminFunnelEvents).Scan(
		&counts, &funnel.Sources,
		&funnel.Window.TrackingStartedAt, &funnel.Window.AttributionStartedAt,
		&funnel.Window.ShareSignupStartedAt, &funnel.Window.ActionMilestonesStartedAt,
	)
	if err != nil {
		return adminFunnel{}, err
	}
	for _, event := range adminFunnelEvents {
		if funnel.Sources[event] == nil {
			funnel.Sources[event] = []adminFunnelSource{}
		}
	}
	for event, count := range counts {
		switch productMilestone(event) {
		case milestoneRegistered:
			funnel.Registered = count
		case milestoneShareSignup:
			funnel.ShareSignup = count
		case milestoneFirstDocument:
			funnel.FirstDocument = count
		case milestoneFirstUpload:
			funnel.FirstUpload = count
		case milestoneFirstExport:
			funnel.FirstExport = count
		case milestoneMCPConnected:
			funnel.MCPConnected = count
		case milestoneCheckoutStarted:
			funnel.CheckoutStarted = count
		case milestoneCheckoutCompleted:
			funnel.CheckoutCompleted = count
		case milestoneFirstShare:
			funnel.FirstShare = count
		case milestoneFirstSyncWechatDraft:
			funnel.FirstSyncWechatDraft = count
		case milestoneFirstPublishZhihu:
			funnel.FirstPublishZhihu = count
		case milestoneFirstPublishX:
			funnel.FirstPublishX = count
		case milestoneFirstSyncXDraft:
			funnel.FirstSyncXDraft = count
		}
	}
	return funnel, nil
}
