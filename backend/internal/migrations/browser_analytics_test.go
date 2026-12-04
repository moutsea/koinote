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

func TestBrowserAnalyticsUpgrade(t *testing.T) {
	dsn := strings.TrimSpace(os.Getenv("TEST_DATABASE_URL"))
	if dsn == "" {
		t.Skip("TEST_DATABASE_URL is not set")
	}
	ctx := context.Background()
	pool, err := pgxpool.New(ctx, dsn)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	schema := fmt.Sprintf("browser_upgrade_%d", time.Now().UnixNano())
	quoted := pgx.Identifier{schema}.Sanitize()
	if _, err := pool.Exec(ctx, "CREATE SCHEMA "+quoted); err != nil {
		t.Fatal(err)
	}
	defer pool.Exec(ctx, "DROP SCHEMA "+quoted+" CASCADE")
	cfg := pool.Config().Copy()
	cfg.ConnConfig.RuntimeParams["search_path"] = schema + ",public"
	scoped, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		t.Fatal(err)
	}
	defer scoped.Close()
	baseline := t.TempDir()
	files, err := filepath.Glob("../../migrations/*.sql")
	if err != nil {
		t.Fatal(err)
	}
	for _, file := range files {
		if filepath.Base(file) >= "0131_" {
			continue
		}
		data, err := os.ReadFile(file)
		if err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(baseline, filepath.Base(file)), data, 0600); err != nil {
			t.Fatal(err)
		}
	}
	if err := Apply(ctx, scoped, baseline); err != nil {
		t.Fatal(err)
	}
	if _, err := scoped.Exec(ctx, `INSERT INTO users(auth_user_id,email) VALUES ('browser-upgrade','upgrade@example.test')`); err != nil {
		t.Fatal(err)
	}
	for range 2 {
		if err := Apply(ctx, scoped, "../../migrations"); err != nil {
			t.Fatal(err)
		}
	}
	var users, events int
	if err := scoped.QueryRow(ctx, `SELECT count(*) FROM users WHERE auth_user_id='browser-upgrade'`).Scan(&users); err != nil {
		t.Fatal(err)
	}
	if err := scoped.QueryRow(ctx, `SELECT count(*) FROM browser_pageviews`).Scan(&events); err != nil {
		t.Fatal(err)
	}
	if users != 1 || events != 0 {
		t.Fatalf("upgrade users=%d events=%d", users, events)
	}
	// The new table has no foreign key or trigger on account/business tables.
	var constraints int
	if err := scoped.QueryRow(ctx, `SELECT count(*) FROM pg_constraint WHERE conrelid='browser_pageviews'::regclass AND contype='f'`).Scan(&constraints); err != nil || constraints != 0 {
		t.Fatalf("foreign keys=%d err=%v", constraints, err)
	}
	if _, err := scoped.Exec(ctx, `INSERT INTO browser_pageviews VALUES
        ('01234567-89ab-4cde-8fab-0123456789ab','2026-12-01T16:00:00Z','2026-12-01',NULL,'/','/','','unknown','unknown',now(),1)`); err == nil {
		t.Fatal("inconsistent UTC+8 day accepted")
	}
}
