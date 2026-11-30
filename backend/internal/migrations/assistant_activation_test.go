package migrations

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

func TestAssistantActivationTrackingMigration(t *testing.T) {
	dsn := strings.TrimSpace(os.Getenv("TEST_DATABASE_URL"))
	if dsn == "" {
		t.Skip("TEST_DATABASE_URL is not set")
	}
	ctx := context.Background()
	admin, err := pgxpool.New(ctx, dsn)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(admin.Close)
	schema := fmt.Sprintf("assistant_activation_%d", time.Now().UnixNano())
	identifier := pgx.Identifier{schema}.Sanitize()
	if _, err := admin.Exec(ctx, "CREATE SCHEMA "+identifier); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if _, err := admin.Exec(ctx, "DROP SCHEMA "+identifier+" CASCADE"); err != nil {
			t.Error(err)
		}
	})
	cfg, err := pgxpool.ParseConfig(dsn)
	if err != nil {
		t.Fatal(err)
	}
	cfg.ConnConfig.RuntimeParams["search_path"] = schema + ",public"
	pool, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)
	dir := t.TempDir()
	files, err := filepath.Glob("../../migrations/*.sql")
	if err != nil {
		t.Fatal(err)
	}
	for _, file := range files {
		if filepath.Base(file) >= "0129_" {
			continue
		}
		content, err := os.ReadFile(file)
		if err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(dir, filepath.Base(file)), content, 0600); err != nil {
			t.Fatal(err)
		}
	}
	if err := Apply(ctx, pool, dir); err != nil {
		t.Fatal(err)
	}
	// Upgrade an installation with a historical assistant run and an existing fact.
	var userID int
	if err := pool.QueryRow(ctx, `INSERT INTO users(auth_user_id,email,nickname,password_hash) VALUES('assistant-history','assistant@example.test','private','x') RETURNING id`).Scan(&userID); err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, `INSERT INTO document_organizations(organization_id,user_id,status,data,created_at) VALUES('f42f0e61-3e40-4b83-a671-0c7e648449bb',$1,'applied','{}','2020-01-01')`, userID); err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, `INSERT INTO product_milestones(user_id,event_name,occurred_at) VALUES($1,'registered','2020-01-01')`, userID); err != nil {
		t.Fatal(err)
	}
	var previousMeta string
	var unset bool
	if err := pool.QueryRow(ctx, `SELECT (to_jsonb(m)-'assistant_tracking_started_at')::text,assistant_tracking_started_at IS NULL FROM product_analytics_meta m`).Scan(&previousMeta, &unset); err != nil || !unset {
		t.Fatalf("assistant tracking already started: %v %v", unset, err)
	}
	const filename = "0129_assistant_activation_tracking.sql"
	content, err := os.ReadFile(filepath.Join("../../migrations", filename))
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, filename), content, 0600); err != nil {
		t.Fatal(err)
	}
	before := time.Now()
	var first time.Time
	for attempt := range 2 {
		if err := Apply(ctx, pool, dir); err != nil {
			t.Fatal(err)
		}
		var started time.Time
		var meta string
		if err := pool.QueryRow(ctx, `SELECT assistant_tracking_started_at,(to_jsonb(m)-'assistant_tracking_started_at')::text FROM product_analytics_meta m`).Scan(&started, &meta); err != nil {
			t.Fatal(err)
		}
		if meta != previousMeta || started.Before(before) || started.After(time.Now()) {
			t.Fatal("migration changed another marker or set an invalid start time")
		}
		if attempt == 0 {
			first = started
		} else if !started.Equal(first) {
			t.Fatal("reapplying migrations changed collection start")
		}
		var facts, runs int
		if err := pool.QueryRow(ctx, `SELECT (SELECT count(*) FROM product_milestones WHERE user_id=$1),(SELECT count(*) FROM document_organizations WHERE user_id=$1 AND status='applied' AND created_at='2020-01-01'::timestamptz)`, userID).Scan(&facts, &runs); err != nil || facts != 1 || runs != 1 {
			t.Fatalf("history changed or backfilled: facts=%d runs=%d err=%v", facts, runs, err)
		}
		var original bool
		if err := pool.QueryRow(ctx, `SELECT event_name='registered' AND occurred_at='2020-01-01'::timestamptz FROM product_milestones WHERE user_id=$1`, userID).Scan(&original); err != nil || !original {
			t.Fatalf("historical milestone changed: %v %v", original, err)
		}
	}
}
