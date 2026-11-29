package migrations

import (
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

func TestProductActivationUpgradeAndConstraints(t *testing.T) {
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
	schema := fmt.Sprintf("activation_upgrade_%d", time.Now().UnixNano())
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
		if filepath.Base(file) >= "0127_" {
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
	if err := pool.QueryRow(ctx, `INSERT INTO users(auth_user_id,email,nickname,password_hash) VALUES('activation-upgrade','upgrade@example.test','private nickname','x') RETURNING id`).Scan(&userID); err != nil {
		t.Fatal(err)
	}
	oldTime := time.Date(2020, 1, 2, 3, 4, 5, 0, time.UTC)
	oldEvents := []string{"registered", "first_document", "first_upload", "first_export", "mcp_connected", "checkout_started", "checkout_completed"}
	for _, event := range oldEvents {
		if _, err := pool.Exec(ctx, `INSERT INTO product_milestones(user_id,event_name,occurred_at) VALUES($1,$2,$3)`, userID, event, oldTime); err != nil {
			t.Fatal(err)
		}
	}
	// Registration attribution landed before this migration. Preserve its facts
	// and source constraint while extending the shared event CHECK.
	shareKey := strings.Repeat("a", 64)
	if _, err := pool.Exec(ctx, `INSERT INTO product_milestones(user_id,event_name,occurred_at,share_source_key) VALUES($1,'share_signup',$2,$3)`, userID, oldTime, shareKey); err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, `INSERT INTO mcp_tokens(token_id,user_id,name,token_hash,token_hint,scope) VALUES('legacy',$1,'private label',decode('abcd','hex'),'hint','read')`, userID); err != nil {
		t.Fatal(err)
	}
	content, err := os.ReadFile("../../migrations/0127_product_activation.sql")
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(baseline, "0127_product_activation.sql"), content, 0600); err != nil {
		t.Fatal(err)
	}
	var started time.Time
	for attempt := range 2 {
		if err := Apply(ctx, pool, baseline); err != nil {
			t.Fatal(err)
		}
		var count int
		if err := pool.QueryRow(ctx, `SELECT count(*) FROM product_milestones WHERE user_id=$1 AND occurred_at=$2 AND client IS NULL`, userID, oldTime).Scan(&count); err != nil || count != len(oldEvents)+1 {
			t.Fatalf("legacy facts changed: %d %v", count, err)
		}
		var category string
		if err := pool.QueryRow(ctx, `SELECT client FROM mcp_tokens WHERE token_id='legacy'`).Scan(&category); err != nil || category != "other" {
			t.Fatalf("legacy token client=%q, err=%v", category, err)
		}
		var current time.Time
		var inactive bool
		if err := pool.QueryRow(ctx, `SELECT mcp_tracking_started_at, assistant_tracking_started_at IS NULL AND hub_tracking_started_at IS NULL AND config_tracking_started_at IS NULL AND gate_tracking_started_at IS NULL FROM product_analytics_meta`).Scan(&current, &inactive); err != nil || !inactive {
			t.Fatalf("module start markers changed: %v %v", inactive, err)
		}
		if attempt == 0 {
			started = current
		} else if !started.Equal(current) {
			t.Fatal("rerun changed collection start")
		}
	}
	var storedShareKey string
	if err := pool.QueryRow(ctx, `SELECT share_source_key FROM product_milestones WHERE user_id=$1 AND event_name='share_signup' AND occurred_at=$2`, userID, oldTime).Scan(&storedShareKey); err != nil || storedShareKey != shareKey {
		t.Fatalf("share signup source changed: %q %v", storedShareKey, err)
	}
	newEvents := []string{"mcp_token_created", "mcp_first_read", "mcp_first_write", "assistant_first_task", "assistant_first_change_applied", "hub_first_clone", "hub_first_fork", "config_first_snapshot", "config_first_agent_sync"}
	// The exact legacy INSERT remains valid after upgrading, including on conflict.
	for _, event := range append(oldEvents, newEvents...) {
		for range 2 {
			if _, err := pool.Exec(ctx, `INSERT INTO product_milestones (user_id,event_name,occurred_at) SELECT id,$2,now() FROM users WHERE id=$1 FOR KEY SHARE ON CONFLICT(user_id,event_name) DO NOTHING`, userID, event); err != nil {
				t.Fatalf("legacy writer %s: %v", event, err)
			}
		}
	}
	for _, client := range []string{"codex", "claude-code", "opencode", "openclaw", "other"} {
		if _, err := pool.Exec(ctx, `UPDATE product_milestones SET client=$2 WHERE user_id=$1 AND event_name='mcp_connected'`, userID, client); err != nil {
			t.Fatal(err)
		}
		if _, err := pool.Exec(ctx, `UPDATE mcp_tokens SET client=$1 WHERE token_id='legacy'`, client); err != nil {
			t.Fatal(err)
		}
	}
	features := []string{"mcp", "assistant", "repo", "config", "wechat", "x", "feishu"}
	for _, feature := range features {
		for range 2 {
			if _, err := pool.Exec(ctx, `INSERT INTO product_feature_gate_hits(user_id,feature,occurred_at) VALUES($1,$2,$3) ON CONFLICT(user_id,feature) DO NOTHING`, userID, feature, oldTime); err != nil {
				t.Fatal(err)
			}
		}
	}
	for _, tc := range []struct{ name, sql, code string }{
		{"unknown event", `INSERT INTO product_milestones(user_id,event_name) VALUES($1,'private-content')`, "23514"},
		{"gate in milestone", `INSERT INTO product_milestones(user_id,event_name) VALUES($1,'feature_gate_hit')`, "23514"},
		{"unknown milestone client", `UPDATE product_milestones SET client='private-content' WHERE user_id=$1 AND event_name='mcp_connected'`, "23514"},
		{"client on wrong event", `UPDATE product_milestones SET client='codex' WHERE user_id=$1 AND event_name='mcp_first_read'`, "23514"},
		{"unknown token client", `UPDATE mcp_tokens SET client='private-content' WHERE user_id=$1`, "23514"},
		{"null token client", `UPDATE mcp_tokens SET client=NULL WHERE user_id=$1`, "23502"},
		{"unknown feature", `INSERT INTO product_feature_gate_hits(user_id,feature) VALUES($1,'private-content')`, "23514"},
		{"milestone extra property", `INSERT INTO product_milestones(user_id,event_name,content) VALUES($1,'mcp_first_read','private-content')`, "42703"},
		{"gate extra property", `INSERT INTO product_feature_gate_hits(user_id,feature,filename) VALUES($1,'mcp','private-content')`, "42703"},
		{"duplicate milestone", `INSERT INTO product_milestones(user_id,event_name) VALUES($1,'mcp_connected')`, "23505"},
		{"duplicate gate", `INSERT INTO product_feature_gate_hits(user_id,feature) VALUES($1,'mcp')`, "23505"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			_, err := pool.Exec(ctx, tc.sql, userID)
			var pgErr *pgconn.PgError
			if !errors.As(err, &pgErr) || pgErr.Code != tc.code {
				t.Fatalf("expected SQLSTATE %s, got %v", tc.code, err)
			}
		})
	}
	var milestoneCount, gateCount int
	if err := pool.QueryRow(ctx, `SELECT (SELECT count(*) FROM product_milestones WHERE user_id=$1), (SELECT count(*) FROM product_feature_gate_hits WHERE user_id=$1 AND occurred_at=$2)`, userID, oldTime).Scan(&milestoneCount, &gateCount); err != nil || milestoneCount != len(oldEvents)+len(newEvents)+1 || gateCount != 7 {
		t.Fatalf("facts count=%d/%d err=%v", milestoneCount, gateCount, err)
	}
	if _, err := pool.Exec(ctx, `DELETE FROM users WHERE id=$1`, userID); err != nil {
		t.Fatal(err)
	}
	var count int
	if err := pool.QueryRow(ctx, `SELECT (SELECT count(*) FROM product_milestones)+(SELECT count(*) FROM product_feature_gate_hits)+(SELECT count(*) FROM mcp_tokens)`).Scan(&count); err != nil || count != 0 {
		t.Fatalf("cascade left %d facts: %v", count, err)
	}
}
