package server

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"reflect"
	"testing"
	"time"
)

func TestPublicHomeStats(t *testing.T) {
	app := newAdminActivationTestApp(t)
	handler := app.Routes()
	get := func() *httptest.ResponseRecorder {
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/api/public/home-stats", nil))
		return w
	}
	checkCounts := func(users, documents int64) {
		t.Helper()
		w := get()
		var counts map[string]int64
		want := map[string]int64{"verifiedUsers": users, "documents": documents}
		if err := json.Unmarshal(w.Body.Bytes(), &counts); err != nil {
			t.Fatal(err)
		}
		if w.Code != http.StatusOK || !reflect.DeepEqual(counts, want) {
			t.Fatalf("status %d, counts %v, want %v", w.Code, counts, want)
		}
	}
	checkCounts(0, 0)

	ctx := context.Background()
	verified := seedMCPUser(t, app.db, app, membershipTierFree)
	pending := seedMCPUser(t, app.db, app, membershipTierFree)
	if _, err := app.db.Exec(ctx, "UPDATE users SET is_verified = false WHERE id = $1", pending.ID); err != nil {
		t.Fatal(err)
	}
	if _, err := app.db.Exec(ctx, `
		INSERT INTO documents (doc_id, user_id, title, content, trashed_at)
		VALUES ('active', $1, 'Document', '', NULL), ('trashed', $1, 'Document', '', now())
	`, verified.ID); err != nil {
		t.Fatal(err)
	}
	checkCounts(0, 0)
	app.homeStats.expires = time.Time{}
	checkCounts(1, 1)

	if _, err := app.db.Exec(ctx, "ALTER TABLE documents RENAME TO unavailable_documents"); err != nil {
		t.Fatal(err)
	}
	app.homeStats.expires = time.Time{}
	w := get()
	if w.Code != http.StatusServiceUnavailable || w.Header().Get("Cache-Control") != "no-store" {
		t.Fatalf("unexpected failure response: %d %s", w.Code, w.Body.String())
	}
	var failure map[string]any
	if err := json.Unmarshal(w.Body.Bytes(), &failure); err != nil {
		t.Fatal(err)
	}
	for _, field := range []string{"verifiedUsers", "documents"} {
		if _, present := failure[field]; present {
			t.Fatalf("failure response included %s: %s", field, w.Body.String())
		}
	}
}
