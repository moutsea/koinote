package server

import (
	"context"
	"time"

	"github.com/jackc/pgx/v5"
)

type metricsRevenueDay struct {
	Date        string `json:"date"`
	AmountMinor int64  `json:"amount_minor"`
	OrderCount  int64  `json:"order_count"`
}

type metricsRevenueCurrency struct {
	Currency    string              `json:"currency"`
	AmountMinor int64               `json:"amount_minor"`
	OrderCount  int64               `json:"order_count"`
	Daily       []metricsRevenueDay `json:"daily"`
}

type metricsRevenueResponse struct {
	metricsWindow
	Basis      string                   `json:"basis"`
	OrderCount int64                    `json:"order_count"`
	Currencies []metricsRevenueCurrency `json:"currencies"`
	Sources    []metricsSource          `json:"sources"`
}

func loadMetricsRevenue(ctx context.Context, tx pgx.Tx, window metricsWindow) (metricsRevenueResponse, error) {
	out := metricsRevenueResponse{
		metricsWindow: window, Basis: "paid_gross_by_created_at",
		Currencies: make([]metricsRevenueCurrency, 0),
	}
	// Both levels are computed in SQL, including overflow checking by the
	// bigint cast. UNION ALL preserves distinct orders with identical amounts.
	rows, err := tx.Query(ctx, `
		WITH payments AS (
			SELECT lower(currency) AS currency, (created_at AT TIME ZONE 'UTC')::date AS day, amount
			FROM stripe_payments WHERE status='paid' AND created_at >= $1 AND created_at < $2
			UNION ALL
			SELECT lower(currency), (created_at AT TIME ZONE 'UTC')::date, amount
			FROM stripe_credit_payments WHERE status='paid' AND created_at >= $1 AND created_at < $2
		)
		SELECT currency, day, SUM(amount)::bigint, COUNT(*)
		FROM payments GROUP BY GROUPING SETS ((currency), (currency,day))
		ORDER BY currency, day NULLS FIRST
	`, window.From, window.To)
	if err != nil {
		return out, err
	}
	defer rows.Close()
	for rows.Next() {
		var currency string
		var day *time.Time
		var amount, count int64
		if err := rows.Scan(&currency, &day, &amount, &count); err != nil {
			return out, err
		}
		if day == nil {
			item := metricsRevenueCurrency{Currency: currency, AmountMinor: amount, OrderCount: count, Daily: make([]metricsRevenueDay, window.Days)}
			for i := range item.Daily {
				item.Daily[i].Date = window.From.AddDate(0, 0, i).Format(time.DateOnly)
			}
			out.Currencies = append(out.Currencies, item)
			out.OrderCount += count
			continue
		}
		index := int(day.Sub(window.From) / (24 * time.Hour))
		item := &out.Currencies[len(out.Currencies)-1]
		item.Daily[index].AmountMinor = amount
		item.Daily[index].OrderCount = count
	}
	if err := rows.Err(); err != nil {
		return out, err
	}
	out.Sources, err = loadMetricsSources(ctx, tx, window.From, []string{"membership_payments", "credit_payments"})
	return out, err
}

type metricsFunnelResponse struct {
	metricsWindow
	Basis         string           `json:"basis"`
	CheckoutScope string           `json:"checkout_scope"`
	Stages        map[string]int64 `json:"stages"`
	Sources       []metricsSource  `json:"sources"`
}

func loadMetricsFunnel(ctx context.Context, tx pgx.Tx, window metricsWindow) (metricsFunnelResponse, error) {
	out := metricsFunnelResponse{metricsWindow: window, Basis: "independent_first_milestones", CheckoutScope: "lifetime_membership_only"}
	var err error
	out.Stages, err = loadMetricsMilestones(ctx, tx, window, []string{
		"registered", "first_document", "first_share", "first_sync_wechat_draft", "first_publish_zhihu",
		"first_publish_x", "first_sync_x_draft", "checkout_started", "checkout_completed",
	})
	if err != nil {
		return out, err
	}
	out.Sources, err = loadMetricsSources(ctx, tx, window.From, []string{"milestones", "action_milestones"})
	return out, err
}

// Callers supply fixed event lists so future producer events cannot silently
// expand the public response or leak producer-controlled attributes.
func loadMetricsMilestones(ctx context.Context, tx pgx.Tx, window metricsWindow, events []string) (map[string]int64, error) {
	counts := make(map[string]int64, len(events))
	for _, event := range events {
		counts[event] = 0
	}
	rows, err := tx.Query(ctx, `SELECT event_name, COUNT(DISTINCT user_id)
		FROM product_milestones WHERE occurred_at >= $1 AND occurred_at < $2 AND event_name=ANY($3::text[])
		GROUP BY event_name`, window.From, window.To, events)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	for rows.Next() {
		var event string
		var count int64
		if err := rows.Scan(&event, &count); err != nil {
			return nil, err
		}
		counts[event] = count
	}
	return counts, rows.Err()
}

type metricsAgentResponse struct {
	metricsWindow
	Counts         map[string]int64 `json:"counts"`
	AssistantScope string           `json:"assistant_scope"`
	GateBasis      string           `json:"gate_basis"`
	Sources        []metricsSource  `json:"sources"`
}

func loadMetricsAgentUsage(ctx context.Context, tx pgx.Tx, window metricsWindow) (metricsAgentResponse, error) {
	out := metricsAgentResponse{
		metricsWindow: window, Counts: make(map[string]int64),
		AssistantScope: "writing_agent_tasks_created_all_statuses", GateBasis: "first_hit_per_account_and_feature",
	}
	var mcp, assistant, active, gates int64
	err := tx.QueryRow(ctx, `WITH mcp AS (
		SELECT DISTINCT user_id FROM mcp_audit_logs WHERE result='success' AND created_at >= $1 AND created_at < $2
	), assistant AS (
		SELECT DISTINCT user_id FROM writing_agent_tasks WHERE created_at >= $1 AND created_at < $2
	), active AS (
		SELECT user_id FROM mcp UNION SELECT user_id FROM assistant
	)
	SELECT (SELECT COUNT(*) FROM mcp), (SELECT COUNT(*) FROM assistant), (SELECT COUNT(*) FROM active),
		(SELECT COUNT(DISTINCT user_id) FROM product_feature_gate_hits WHERE occurred_at >= $1 AND occurred_at < $2)
	`, window.From, window.To).Scan(&mcp, &assistant, &active, &gates)
	if err != nil {
		return out, err
	}
	out.Counts["mcp_success_users"] = mcp
	out.Counts["assistant_task_users"] = assistant
	out.Counts["active_agent_users"] = active
	out.Counts["feature_gate_hit_users"] = gates
	first, err := loadMetricsMilestones(ctx, tx, window, []string{
		"mcp_first_write", "assistant_first_task", "assistant_first_change_applied", "hub_first_clone", "hub_first_fork",
	})
	if err != nil {
		return out, err
	}
	for event, count := range first {
		out.Counts[event+"_users"] = count
	}
	out.Sources, err = loadMetricsSources(ctx, tx, window.From, []string{
		"mcp_activity", "assistant_tasks", "mcp_activation", "assistant_activation", "hub_activation", "feature_gates",
	})
	return out, err
}
