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

func TestHubActivationTrackingMigration(t *testing.T) {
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
	schema := fmt.Sprintf("hub_activation_%d", time.Now().UnixNano())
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
		if err := os.WriteFile(filepath.Join(baseline, filepath.Base(file)), content, 0600); err != nil {
			t.Fatal(err)
		}
	}
	if err := Apply(ctx, pool, baseline); err != nil {
		t.Fatal(err)
	}
	var before time.Time
	var oldMeta string
	if err := pool.QueryRow(ctx, `SELECT clock_timestamp(),(to_jsonb(m)-'hub_tracking_started_at')::text FROM product_analytics_meta m WHERE hub_tracking_started_at IS NULL`).Scan(&before, &oldMeta); err != nil {
		t.Fatal(err)
	}
	// An existing business record must not become inferred historical analytics.
	if _, err := pool.Exec(ctx, `INSERT INTO users(auth_user_id,email,nickname,password_hash) VALUES('hub-migration','hub@example.test','Hub','x');
		INSERT INTO agent_workspaces(user_id,name) SELECT id,'Old repository' FROM users WHERE auth_user_id='hub-migration';
		INSERT INTO agent_repository_clones(request_id,workspace_id,user_id,revision,method,created_at)
		SELECT gen_random_uuid(),id,user_id,0,'agent',now()-interval '10 days' FROM agent_workspaces`); err != nil {
		t.Fatal(err)
	}
	var configBefore time.Time
	var configUnset bool
	if err := pool.QueryRow(ctx, `SELECT config_tracking_started_at, config_tracking_started_at IS NULL FROM product_analytics_meta`).Scan(&configBefore, &configUnset); err != nil || configUnset || !configBefore.Before(before) {
		t.Fatalf("baseline should already start config tracking: unset=%v started=%v err=%v", configUnset, configBefore, err)
	}
	const name = "0129_hub_activation_tracking.sql"
	content, err := os.ReadFile(filepath.Join("../../migrations", name))
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(baseline, name), content, 0600); err != nil {
		t.Fatal(err)
	}
	var first time.Time
	for attempt := range 2 {
		if err := Apply(ctx, pool, baseline); err != nil {
			t.Fatal(err)
		}
		var started, configStarted, now time.Time
		var otherMeta string
		if err := pool.QueryRow(ctx, `SELECT hub_tracking_started_at,config_tracking_started_at,clock_timestamp(),(to_jsonb(m)-'hub_tracking_started_at')::text FROM product_analytics_meta m`).Scan(&started, &configStarted, &now, &otherMeta); err != nil {
			t.Fatal(err)
		}
		if started.Before(before) || started.After(now) || otherMeta != oldMeta || !configStarted.Equal(configBefore) {
			t.Fatalf("migration changed another marker or set a wrong start: hub=%v config=%v %s", started, configStarted, otherMeta)
		}
		if attempt == 0 {
			first = started
		} else if !first.Equal(started) {
			t.Fatal("rerun changed the Hub start")
		}
	}
	var facts, clones int
	if err := pool.QueryRow(ctx, `SELECT (SELECT count(*) FROM product_milestones WHERE event_name LIKE 'hub_%'),(SELECT count(*) FROM agent_repository_clones)`).Scan(&facts, &clones); err != nil || facts != 0 || clones != 1 {
		t.Fatalf("migration backfilled or changed business records: facts=%d clones=%d err=%v", facts, clones, err)
	}
}
