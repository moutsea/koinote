package server

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"net/url"
	"reflect"
	"testing"
	"time"

	"koinote/backend/internal/model"
)

func TestAdminFunnelDays(t *testing.T) {
	tests := []struct {
		name      string
		query     url.Values
		wantDays  int
		wantValid bool
	}{
		{name: "omitted keeps cumulative compatibility", query: url.Values{}, wantValid: true},
		{name: "7 days", query: url.Values{"funnelDays": {"7"}}, wantDays: 7, wantValid: true},
		{name: "28 days", query: url.Values{"funnelDays": {"28"}}, wantDays: 28, wantValid: true},
		{name: "90 days", query: url.Values{"funnelDays": {"90"}}, wantDays: 90, wantValid: true},
		{name: "empty value", query: url.Values{"funnelDays": {""}}},
		{name: "unsupported value", query: url.Values{"funnelDays": {"14"}}},
		{name: "non integer", query: url.Values{"funnelDays": {"7.0"}}},
		{name: "leading zero", query: url.Values{"funnelDays": {"07"}}},
		{name: "repeated values", query: url.Values{"funnelDays": {"7", "28"}}},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			days, valid := adminWindowDays(test.query, "funnelDays", 0)
			if days != test.wantDays || valid != test.wantValid {
				t.Fatalf("adminWindowDays() = (%d, %t), want (%d, %t)", days, valid, test.wantDays, test.wantValid)
			}
		})
	}
}

func TestAdminFunnelHTTPWindowAndSources(t *testing.T) {
	app := newAdminActivationTestApp(t)
	app.cfg.TimeZone = "America/New_York"
	loc, err := time.LoadLocation(app.cfg.TimeZone)
	if err != nil {
		t.Fatal(err)
	}
	asOf := time.Date(2026, 11, 3, 12, 34, 56, 0, loc)
	today := time.Date(2026, 11, 3, 0, 0, 0, 0, loc)
	from := time.Date(2026, 10, 28, 4, 0, 0, 0, time.UTC) // Midnight EDT before the November clock change.
	if _, err := app.db.Exec(context.Background(), `UPDATE product_analytics_meta
		SET tracking_started_at=$1, attribution_started_at=$2, share_signup_started_at=$3,
		    action_milestones_started_at=$4`, from.AddDate(0, -3, 0), from.AddDate(0, -2, 0), from.AddDate(0, -1, 0), from); err != nil {
		t.Fatal(err)
	}
	admin := seedAdminActivationUser(t, app, from.Add(-365*24*time.Hour), true)
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		app.adminStatsAt(w, r, asOf)
	}))
	defer server.Close()

	insertSource := func(user model.User, source string) {
		t.Helper()
		if _, err := app.db.Exec(context.Background(), `INSERT INTO user_registration_attribution
			(user_id, landing_path, first_source, captured_at) VALUES($1, '/register', $2, $3)`, user.ID, source, from.Add(-time.Hour)); err != nil {
			t.Fatal(err)
		}
	}
	insertEvent := func(user model.User, event productMilestone, at time.Time) {
		t.Helper()
		detail := ""
		switch event {
		case milestoneFirstShare:
			detail = "password"
		case milestoneFirstPublishX:
			detail = "oauth1_thread"
		case milestoneFirstSyncXDraft:
			detail = "oauth2_article"
		}
		if err := app.insertProductMilestone(context.Background(), user.ID, event, productMilestoneDetails{Detail: detail}); err != nil {
			t.Fatal(err)
		}
		if _, err := app.db.Exec(context.Background(), `UPDATE product_milestones SET occurred_at=$3 WHERE user_id=$1 AND event_name=$2`, user.ID, string(event), at); err != nil {
			t.Fatal(err)
		}
	}

	for _, event := range []productMilestone{
		milestoneRegistered, milestoneFirstDocument, milestoneFirstUpload,
		milestoneFirstExport, milestoneMCPConnected, milestoneCheckoutStarted, milestoneCheckoutCompleted,
		milestoneFirstShare, milestoneFirstSyncWechatDraft, milestoneFirstPublishZhihu,
		milestoneFirstPublishX, milestoneFirstSyncXDraft,
	} {
		user := seedAdminActivationUser(t, app, from.Add(-100*24*time.Hour), false)
		insertSource(user, "newsletter")
		at := from.Add(time.Hour)
		if event == milestoneFirstDocument {
			at = from
		}
		insertEvent(user, event, at)
	}
	shareSignupUser := seedAdminActivationUser(t, app, from.Add(-100*24*time.Hour), false)
	insertSource(shareSignupUser, "newsletter")
	if _, err := app.db.Exec(context.Background(), `INSERT INTO product_milestones
		(user_id, event_name, occurred_at, share_source_key) VALUES($1, 'share_signup', $2, repeat('a', 64))`, shareSignupUser.ID, from.Add(time.Hour)); err != nil {
		t.Fatal(err)
	}
	// Registration and checkout sources include explicit direct, campaign, and missing-source groups.
	for _, source := range []string{"direct", "newsletter", "unknown"} {
		user := seedAdminActivationUser(t, app, from.Add(-200*24*time.Hour), false)
		if source != "unknown" {
			insertSource(user, source)
		}
		for _, event := range []productMilestone{milestoneRegistered, milestoneCheckoutStarted, milestoneCheckoutCompleted} {
			insertEvent(user, event, asOf.Add(-time.Hour))
		}
	}
	before := seedAdminActivationUser(t, app, from.Add(-300*24*time.Hour), false)
	insertEvent(before, milestoneFirstExport, from.Add(-time.Microsecond))
	if err := app.insertProductMilestone(context.Background(), before.ID, milestoneFirstExport); err != nil {
		t.Fatal(err)
	}
	atEnd := seedAdminActivationUser(t, app, from.Add(-300*24*time.Hour), false)
	insertEvent(atEnd, milestoneFirstUpload, asOf)

	stats, body := readAdminActivationHTTP(t, server, app, admin, "?funnelDays=7")
	funnel := stats.Funnel
	if funnel.Window.Cumulative || funnel.Window.Days != 7 || funnel.Window.TimeZone != app.cfg.TimeZone || funnel.Window.From == nil || !funnel.Window.From.Equal(from) || !funnel.Window.To.Equal(asOf) {
		t.Fatalf("window metadata = %+v", funnel.Window)
	}
	for index, got := range []*time.Time{funnel.Window.TrackingStartedAt, funnel.Window.AttributionStartedAt, funnel.Window.ShareSignupStartedAt, funnel.Window.ActionMilestonesStartedAt} {
		want := from.AddDate(0, index-3, 0)
		if got == nil || !got.Equal(want) {
			t.Errorf("collection start %d = %v, want %v", index, got, want)
		}
	}
	if funnel.FirstDocument != 1 || funnel.FirstUpload != 1 || funnel.FirstExport != 1 || funnel.FirstShare != 1 || funnel.FirstSyncWechatDraft != 1 || funnel.FirstPublishZhihu != 1 || funnel.FirstPublishX != 1 || funnel.FirstSyncXDraft != 1 || funnel.ShareSignup != 1 || funnel.MCPConnected != 1 {
		t.Fatalf("unexpected first-event counts: %+v", funnel)
	}
	if funnel.CheckoutStarted != 4 || funnel.CheckoutCompleted != 4 || funnel.Registered != 4 {
		t.Fatalf("registration or checkout event counts = registered:%d started:%d completed:%d", funnel.Registered, funnel.CheckoutStarted, funnel.CheckoutCompleted)
	}
	for event, total := range map[string]int64{
		"registered": funnel.Registered, "share_signup": funnel.ShareSignup,
		"first_document": funnel.FirstDocument, "first_upload": funnel.FirstUpload, "first_export": funnel.FirstExport,
		"mcp_connected": funnel.MCPConnected, "checkout_started": funnel.CheckoutStarted, "checkout_completed": funnel.CheckoutCompleted,
		"first_share": funnel.FirstShare, "first_sync_wechat_draft": funnel.FirstSyncWechatDraft,
		"first_publish_zhihu": funnel.FirstPublishZhihu, "first_publish_x": funnel.FirstPublishX, "first_sync_x_draft": funnel.FirstSyncXDraft,
	} {
		var sourceTotal int64
		for _, source := range funnel.Sources[event] {
			sourceTotal += source.Users
		}
		if sourceTotal != total {
			t.Errorf("%s source total=%d, event total=%d", event, sourceTotal, total)
		}
	}
	for _, event := range []string{"registered", "checkout_started", "checkout_completed"} {
		sources := funnel.Sources[event]
		got := map[string]int64{}
		for _, source := range sources {
			got[source.Source] = source.Users
		}
		if !reflect.DeepEqual(got, map[string]int64{"direct": 1, "newsletter": 2, "unknown": 1}) {
			t.Errorf("%s source counts=%v", event, got)
		}
	}
	var decoded map[string]json.RawMessage
	if err := json.Unmarshal(body, &decoded); err != nil {
		t.Fatal(err)
	}
	var rawFunnel map[string]json.RawMessage
	if err := json.Unmarshal(decoded["funnel"], &rawFunnel); err != nil {
		t.Fatal(err)
	}
	var rawSources map[string][]map[string]json.RawMessage
	if err := json.Unmarshal(rawFunnel["sources"], &rawSources); err != nil {
		t.Fatal(err)
	}
	for _, rows := range rawSources {
		for _, row := range rows {
			if len(row) != 2 || row["source"] == nil || row["users"] == nil {
				t.Errorf("source response contains extra fields: %v", row)
			}
		}
	}
	for _, days := range []int{28, 90} {
		windowFrom := today.AddDate(0, 0, -(days - 1)).UTC()
		lowerBoundary := seedAdminActivationUser(t, app, from.Add(-400*24*time.Hour), false)
		insertEvent(lowerBoundary, milestoneFirstDocument, windowFrom)
		beforeBoundary := seedAdminActivationUser(t, app, from.Add(-400*24*time.Hour), false)
		insertEvent(beforeBoundary, milestoneFirstExport, windowFrom.Add(-time.Microsecond))
		wider, _ := readAdminActivationHTTP(t, server, app, admin, fmt.Sprintf("?funnelDays=%d", days))
		if wider.Funnel.Window.Days != days || wider.Funnel.Window.From == nil || !wider.Funnel.Window.From.Equal(windowFrom) || !wider.Funnel.Window.To.Equal(asOf) {
			t.Errorf("%d-day window metadata=%+v", days, wider.Funnel.Window)
		}
		wantDocuments := int64(2)
		if days == 90 {
			wantDocuments = 3
		}
		if wider.Funnel.FirstDocument != wantDocuments || wider.Funnel.FirstExport != wantDocuments {
			t.Errorf("%d-day boundary counts: firstDocument=%d firstExport=%d", days, wider.Funnel.FirstDocument, wider.Funnel.FirstExport)
		}
	}
	if _, err := app.db.Exec(context.Background(), `DROP TABLE product_milestones CASCADE`); err != nil {
		t.Fatal(err)
	}
	failed := adminRequestPath(app, admin.AuthUserID, "/api/admin/stats?funnelDays=7")
	if failed.Code != http.StatusInternalServerError || failed.Header().Get("Cache-Control") != "no-store" {
		t.Fatalf("funnel storage failure status=%d cache=%q body=%s", failed.Code, failed.Header().Get("Cache-Control"), failed.Body.String())
	}
}
