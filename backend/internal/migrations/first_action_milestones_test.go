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

func TestFirstActionMilestonesUpgradePreservesHistory(t *testing.T) {
	const migrationDir = "../../migrations"
	const firstActionMigration = "0130_first_action_milestones.sql"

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
	schema := fmt.Sprintf("action_upgrade_%d", time.Now().UnixNano())
	identifier := pgx.Identifier{schema}.Sanitize()
	if _, err := admin.Exec(ctx, "CREATE SCHEMA "+identifier); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if _, err := admin.Exec(ctx, "DROP SCHEMA "+identifier+" CASCADE"); err != nil {
			t.Error(err)
		}
	})
	config, err := pgxpool.ParseConfig(dsn)
	if err != nil {
		t.Fatal(err)
	}
	config.ConnConfig.RuntimeParams["search_path"] = schema + ",public"
	pool, err := pgxpool.NewWithConfig(ctx, config)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)
	baseline := t.TempDir()
	files, err := filepath.Glob(filepath.Join(migrationDir, "*.sql"))
	if err != nil {
		t.Fatal(err)
	}
	for _, file := range files {
		if filepath.Base(file) >= firstActionMigration {
			continue
		}
		content, err := os.ReadFile(file)
		if err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(baseline, filepath.Base(file)), content, 0600); err != nil {
			t.Fatal(err)
		}
	}
	if err := Apply(ctx, pool, baseline); err != nil {
		t.Fatal(err)
	}
	var userID int
	if err := pool.QueryRow(ctx, `INSERT INTO users(auth_user_id,email) VALUES('legacy-registration','legacy@example.test') RETURNING id`).Scan(&userID); err != nil {
		t.Fatal(err)
	}
	previousEvents := []string{
		"registered", "first_document", "first_upload", "first_export", "mcp_connected",
		"checkout_started", "checkout_completed",
		"mcp_token_created", "mcp_first_read", "mcp_first_write",
		"assistant_first_task", "assistant_first_change_applied",
		"hub_first_clone", "hub_first_fork", "config_first_snapshot", "config_first_agent_sync",
	}
	if _, err := pool.Exec(ctx, `
		INSERT INTO product_milestones (user_id, event_name, occurred_at, client)
		SELECT $1, event, '2026-01-01T00:00:00Z'::timestamptz,
			CASE WHEN event = 'mcp_connected' THEN 'codex' END
		FROM unnest($2::text[]) AS events(event)
	`, userID, previousEvents); err != nil {
		t.Fatal(err)
	}
	shareKey := strings.Repeat("b", 64)
	if _, err := pool.Exec(ctx, `INSERT INTO product_milestones(user_id,event_name,share_source_key,occurred_at)
		VALUES($1,'share_signup',$2,'2026-01-01T00:00:00Z')`, userID, shareKey); err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, `INSERT INTO documents(doc_id,user_id,title,content,share_token,shared_at)
		VALUES('legacy-share', $1, 'Private title', 'Private body', $2, '2026-01-01T00:00:00Z')`, userID, strings.Repeat("a", 32)); err != nil {
		t.Fatal(err)
	}
	for range 2 {
		if err := Apply(ctx, pool, migrationDir); err != nil {
			t.Fatal(err)
		}
	}
	var events, attributions int
	var timesPreserved, notStarted bool
	if err := pool.QueryRow(ctx, `SELECT count(*),bool_and(occurred_at='2026-01-01T00:00:00Z'::timestamptz) FROM product_milestones WHERE user_id=$1`, userID).Scan(&events, &timesPreserved); err != nil {
		t.Fatal(err)
	}
	if err := pool.QueryRow(ctx, `SELECT count(*) FROM user_registration_attribution`).Scan(&attributions); err != nil {
		t.Fatal(err)
	}
	if err := pool.QueryRow(ctx, `SELECT action_milestones_started_at IS NULL FROM product_analytics_meta`).Scan(&notStarted); err != nil {
		t.Fatal(err)
	}
	if events != len(previousEvents)+1 || !timesPreserved || attributions != 0 || !notStarted {
		t.Fatalf("history changed: events=%d times=%v attributions=%d notStarted=%v", events, timesPreserved, attributions, notStarted)
	}
	var source string
	if err := pool.QueryRow(ctx, `SELECT share_source_key FROM product_milestones WHERE user_id=$1 AND event_name='share_signup'`, userID).Scan(&source); err != nil || source != shareKey {
		t.Fatalf("share signup source changed: %q %v", source, err)
	}
	var client string
	if err := pool.QueryRow(ctx, `SELECT client FROM product_milestones WHERE user_id=$1 AND event_name='mcp_connected'`, userID).Scan(&client); err != nil || client != "codex" {
		t.Fatalf("MCP client changed: %q %v", client, err)
	}
	if _, err := pool.Exec(ctx, `
		INSERT INTO product_milestones (user_id, event_name)
		SELECT $1, event FROM unnest($2::text[]) AS events(event)
		ON CONFLICT (user_id, event_name) DO NOTHING
	`, userID, previousEvents); err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, `
		INSERT INTO product_milestones (user_id, event_name, detail) VALUES
			($1, 'first_share', 'link'),
			($1, 'first_sync_wechat_draft', NULL),
			($1, 'first_publish_zhihu', NULL),
			($1, 'first_publish_x', 'oauth2_article'),
			($1, 'first_sync_x_draft', 'oauth2_article')
	`, userID); err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, `DELETE FROM users WHERE id=$1`, userID); err != nil {
		t.Fatal(err)
	}
	if err := pool.QueryRow(ctx, `SELECT count(*) FROM product_milestones WHERE user_id=$1`, userID).Scan(&events); err != nil || events != 0 {
		t.Fatalf("cascade events=%d err=%v", events, err)
	}
}
