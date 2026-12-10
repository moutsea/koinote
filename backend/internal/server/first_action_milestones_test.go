package server

import (
	"bytes"
	"context"
	"fmt"
	"log"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"testing"
	"time"

	"koinote/backend/internal/config"
)

type actionMilestoneObservation struct {
	Detail string
	At     time.Time
}

func assertActionMilestones(t *testing.T, app *App, userID int, want map[productMilestone]string) map[productMilestone]actionMilestoneObservation {
	t.Helper()
	rows, err := app.db.Query(context.Background(), `SELECT event_name, COALESCE(detail,''), occurred_at
		FROM product_milestones WHERE user_id=$1 AND event_name IN
		('first_share','first_sync_wechat_draft','first_publish_zhihu','first_publish_x','first_sync_x_draft')`, userID)
	if err != nil {
		t.Fatal(err)
	}
	defer rows.Close()
	got := make(map[productMilestone]actionMilestoneObservation)
	for rows.Next() {
		var event productMilestone
		var observation actionMilestoneObservation
		if err := rows.Scan(&event, &observation.Detail, &observation.At); err != nil {
			t.Fatal(err)
		}
		if _, exists := got[event]; exists {
			t.Fatalf("duplicate action milestone %s for user %d", event, userID)
		}
		got[event] = observation
	}
	if err := rows.Err(); err != nil {
		t.Fatal(err)
	}
	if len(got) != len(want) {
		t.Fatalf("action milestones=%v want=%v", got, want)
	}
	for event, detail := range want {
		if value, ok := got[event]; !ok || value.Detail != detail || value.At.IsZero() {
			t.Fatalf("action milestones=%v want=%v", got, want)
		}
	}
	return got
}

// Real CHECK violations exercise rollback and best-effort behavior, scoped to this user.
func rejectActionWrites(t *testing.T, app *App, userID int, creditCommit bool) {
	t.Helper()
	table, predicate := "product_milestones", "false"
	if creditCommit {
		table, predicate = "credit_transactions", "kind <> 'agent_usage'"
	}
	name := fmt.Sprintf("action_test_failure_%d", userID)
	query := fmt.Sprintf("ALTER TABLE %s ADD CONSTRAINT %s CHECK (user_id <> %d OR %s) NOT VALID", table, name, userID, predicate)
	if _, err := app.db.Exec(context.Background(), query); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if _, err := app.db.Exec(context.Background(), "ALTER TABLE "+table+" DROP CONSTRAINT "+name); err != nil {
			t.Error(err)
		}
	})
}

func TestFirstActionMilestonesConcurrentPersistence(t *testing.T) {
	pool := newGCTestPool(t)
	app := New(config.Config{SessionSecret: "action-milestones"}, pool)
	user := seedMCPUser(t, pool, app, membershipTierFree)
	ctx := context.Background()
	var previousStart *time.Time
	if err := pool.QueryRow(ctx, `SELECT action_milestones_started_at FROM product_analytics_meta`).Scan(&previousStart); err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, `UPDATE product_analytics_meta SET action_milestones_started_at=NULL`); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_, err := pool.Exec(ctx, `UPDATE product_analytics_meta SET action_milestones_started_at=$1`, previousStart)
		if err != nil {
			t.Error(err)
		}
	})
	if err := app.insertProductMilestone(ctx, user.ID, milestoneRegistered); err != nil {
		t.Fatal(err)
	}
	if err := app.insertProductMilestone(ctx, user.ID, milestoneFirstShare); err == nil {
		t.Fatal("missing share detail accepted")
	}
	var unstarted bool
	if err := pool.QueryRow(ctx, `SELECT action_milestones_started_at IS NULL FROM product_analytics_meta`).Scan(&unstarted); err != nil || !unstarted {
		t.Fatalf("legacy or failed write started action collection: %v %v", unstarted, err)
	}
	want := map[productMilestone]string{
		milestoneFirstShare: "password", milestoneFirstSyncWechatDraft: "", milestoneFirstPublishZhihu: "",
		milestoneFirstPublishX: "oauth1_thread", milestoneFirstSyncXDraft: "oauth2_article",
	}
	for event, detail := range want {
		t.Run(string(event), func(t *testing.T) {
			start, results := make(chan struct{}), make(chan error, 12)
			for range 12 {
				go func() {
					<-start
					results <- app.insertProductMilestone(ctx, user.ID, event, productMilestoneDetails{Detail: detail})
				}()
			}
			close(start)
			for range 12 {
				if err := <-results; err != nil {
					t.Fatal(err)
				}
			}
		})
	}
	first := assertActionMilestones(t, app, user.ID, want)
	var started time.Time
	if err := pool.QueryRow(ctx, `SELECT action_milestones_started_at FROM product_analytics_meta`).Scan(&started); err != nil {
		t.Fatal(err)
	}
	var hasStartEvent bool
	for _, observation := range first {
		if observation.At.Equal(started) {
			hasStartEvent = true
		}
	}
	if !hasStartEvent {
		t.Fatal("collection start does not match a recorded action")
	}
	for event, detail := range want {
		if event == milestoneFirstShare {
			detail = "link"
		}
		if event == milestoneFirstPublishX {
			detail = "oauth2_article"
		}
		if err := app.insertProductMilestone(ctx, user.ID, event, productMilestoneDetails{Detail: detail}); err != nil {
			t.Fatal(err)
		}
	}
	if after := assertActionMilestones(t, app, user.ID, want); !reflect.DeepEqual(first, after) {
		t.Fatalf("first observation overwritten: before=%v after=%v", first, after)
	}
	for _, invalid := range []struct {
		event  productMilestone
		detail string
	}{
		{milestoneFirstShare, ""}, {milestoneFirstShare, "raw-token-or-title"},
		{milestoneFirstPublishX, ""}, {milestoneFirstSyncXDraft, "oauth1_thread"},
		{milestoneFirstSyncWechatDraft, "private"}, {milestoneFirstPublishZhihu, "private"},
		{milestoneFirstExport, "private"},
	} {
		if err := app.insertProductMilestone(ctx, user.ID, invalid.event, productMilestoneDetails{Detail: invalid.detail}); err == nil {
			t.Fatalf("invalid detail accepted: %+v", invalid)
		}
	}
	var finalStart time.Time
	if err := pool.QueryRow(ctx, `SELECT action_milestones_started_at FROM product_analytics_meta`).Scan(&finalStart); err != nil || !finalStart.Equal(started) {
		t.Fatalf("collection start overwritten: %v %v", finalStart, err)
	}
	if _, err := pool.Exec(ctx, `DELETE FROM users WHERE id=$1`, user.ID); err != nil {
		t.Fatal(err)
	}
	assertActionMilestones(t, app, user.ID, nil)
}

func TestFirstShareMilestoneHTTP(t *testing.T) {
	pool := newGCTestPool(t)
	for _, access := range []string{"link", "password", "public"} {
		t.Run(access, func(t *testing.T) {
			app := New(config.Config{SessionSecret: "first-share"}, pool)
			user := seedMCPUser(t, pool, app, membershipTierFree)
			doc, err := app.createDocument(context.Background(), createDocumentParams{User: user, Title: "Private title", Content: "Private body"})
			if err != nil {
				t.Fatal(err)
			}
			path := "/api/documents/" + doc.DocID + "/share"
			want := map[productMilestone]string{milestoneFirstShare: normalizeShareAccess(access)}
			for range 2 {
				w := writingTestRequest(t, app, user, "POST", path, map[string]string{"access": access, "password": "correct horse"})
				if w.Code != 200 {
					t.Fatal(w.Code, w.Body.String())
				}
			}
			first := assertActionMilestones(t, app, user.ID, want)
			for _, mode := range []string{"password", "link"} {
				w := writingTestRequest(t, app, user, "POST", path, map[string]string{"access": mode, "password": "correct horse"})
				if w.Code != 200 || (mode == "link" && !strings.Contains(w.Body.String(), `"tokenRotated":true`)) {
					t.Fatal(w.Code, w.Body.String())
				}
			}
			if w := writingTestRequest(t, app, user, "DELETE", path, nil); w.Code != 200 {
				t.Fatal(w.Code, w.Body.String())
			}
			if w := writingTestRequest(t, app, user, "POST", path, map[string]string{"access": "link"}); w.Code != 200 {
				t.Fatal(w.Code, w.Body.String())
			}
			if after := assertActionMilestones(t, app, user.ID, want); !reflect.DeepEqual(first, after) {
				t.Fatal("share recreation changed first observation")
			}
		})
	}
}

func TestFirstShareMilestoneFailureBoundaries(t *testing.T) {
	pool := newGCTestPool(t)
	app := New(config.Config{SessionSecret: "share-failures"}, pool)
	user := seedMCPUser(t, pool, app, membershipTierFree)
	other := seedMCPUser(t, pool, app, membershipTierFree)
	doc, err := app.createDocument(context.Background(), createDocumentParams{User: user, Title: "Private", Content: "Private body"})
	if err != nil {
		t.Fatal(err)
	}
	path := "/api/documents/" + doc.DocID + "/share"
	if w := attributionRequest(t, app, "POST", path, map[string]string{"access": "link"}); w.Code != 401 {
		t.Fatal(w.Code, w.Body.String())
	}
	if w := writingTestRequest(t, app, other, "POST", path, map[string]string{"access": "link"}); w.Code != 404 {
		t.Fatal(w.Code, w.Body.String())
	}
	if w := writingTestRequest(t, app, user, "POST", "/api/documents/missing/share", map[string]string{"access": "link"}); w.Code != 404 {
		t.Fatal(w.Code, w.Body.String())
	}
	for _, body := range []map[string]string{{"access": "invalid"}, {"access": "password", "password": "short"}} {
		if w := writingTestRequest(t, app, user, "POST", path, body); w.Code != 400 {
			t.Fatal(w.Code, w.Body.String())
		}
	}
	assertActionMilestones(t, app, user.ID, nil)
	assertActionMilestones(t, app, other.ID, nil)

	// Share settings wait for the row lock. When trash commits first,
	// the locked lookup must recheck visibility and record no milestone.
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	tx, err := pool.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer tx.Rollback(context.Background())
	if _, err = tx.Exec(ctx, `UPDATE documents SET trashed_at=now() WHERE doc_id=$1`, doc.DocID); err != nil {
		t.Fatal(err)
	}
	req := httptest.NewRequest("POST", path, strings.NewReader(`{"access":"link"}`)).WithContext(ctx)
	req.AddCookie(sessionCookieFor(t, app, user.AuthUserID, user.SessionVersion))
	done := make(chan *httptest.ResponseRecorder, 1)
	go func() { w := httptest.NewRecorder(); app.Routes().ServeHTTP(w, req); done <- w }()
	for {
		var waiting bool
		err = pool.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM pg_stat_activity WHERE datname=current_database()
			AND wait_event_type='Lock' AND query LIKE '%share_allow_copy%' AND query LIKE '%FOR UPDATE%')`).Scan(&waiting)
		if err != nil {
			t.Fatal(err)
		}
		if waiting {
			break
		}
		time.Sleep(10 * time.Millisecond)
	}
	if err = tx.Commit(ctx); err != nil {
		t.Fatal(err)
	}
	select {
	case w := <-done:
		if w.Code != 404 {
			t.Fatal(w.Code, w.Body.String())
		}
	case <-ctx.Done():
		t.Fatal(ctx.Err())
	}
	assertActionMilestones(t, app, user.ID, nil)
}

func TestFirstShareMilestoneFailureDoesNotChangeShare(t *testing.T) {
	pool := newGCTestPool(t)
	app := New(config.Config{SessionSecret: "share-best-effort"}, pool)
	user := seedMCPUser(t, pool, app, membershipTierFree)
	doc, err := app.createDocument(context.Background(), createDocumentParams{User: user, Title: "Private title", Content: "Private body"})
	if err != nil {
		t.Fatal(err)
	}
	rejectActionWrites(t, app, user.ID, false)
	var logs bytes.Buffer
	previous := log.Writer()
	log.SetOutput(&logs)
	defer log.SetOutput(previous)
	w := writingTestRequest(t, app, user, "POST", "/api/documents/"+doc.DocID+"/share", map[string]string{"access": "password", "password": "correct horse"})
	if w.Code != http.StatusOK {
		t.Fatal(w.Code, w.Body.String())
	}
	var token string
	if err := pool.QueryRow(context.Background(), `SELECT share_token FROM documents WHERE doc_id=$1`, doc.DocID).Scan(&token); err != nil || len(token) != 32 {
		t.Fatal(token, err)
	}
	assertActionMilestones(t, app, user.ID, nil)
	if !strings.Contains(logs.String(), "product milestone first_share failed") {
		t.Fatal("missing safe diagnostic")
	}
	for _, secret := range []string{token, "Private title", "Private body", "correct horse"} {
		if strings.Contains(logs.String(), secret) {
			t.Fatal("private data in diagnostic")
		}
	}
}
