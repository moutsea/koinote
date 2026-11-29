-- Keep the legacy writer and its (user_id, event_name) conflict target compatible.
ALTER TABLE product_milestones
    DROP CONSTRAINT product_milestones_event_name_check,
    ADD CONSTRAINT product_milestones_event_name_check CHECK (event_name IN (
        'registered', 'first_document', 'first_upload', 'first_export',
        'mcp_connected', 'checkout_started', 'checkout_completed', 'share_signup',
        'mcp_token_created', 'mcp_first_read', 'mcp_first_write',
        'assistant_first_task', 'assistant_first_change_applied',
        'hub_first_clone', 'hub_first_fork',
        'config_first_snapshot', 'config_first_agent_sync'
    )),
    ADD COLUMN client varchar(16) CHECK (
        client IS NULL OR (
            event_name = 'mcp_connected' AND
            client IN ('codex', 'claude-code', 'opencode', 'openclaw', 'other')
        )
    );
--> statement-breakpoint
-- Only a normalized category survives the stateless initialize request.
ALTER TABLE mcp_tokens
    ADD COLUMN client varchar(16) NOT NULL DEFAULT 'other'
    CHECK (client IN ('codex', 'claude-code', 'opencode', 'openclaw', 'other'));
--> statement-breakpoint
CREATE TABLE product_feature_gate_hits (
    user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    feature varchar(16) NOT NULL CHECK (feature IN (
        'mcp', 'assistant', 'repo', 'config', 'wechat', 'x', 'feishu'
    )),
    occurred_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, feature)
);
--> statement-breakpoint
-- Each producer marks its own collection start in its delivery migration.
ALTER TABLE product_analytics_meta
    ADD COLUMN mcp_tracking_started_at timestamptz,
    ADD COLUMN assistant_tracking_started_at timestamptz,
    ADD COLUMN hub_tracking_started_at timestamptz,
    ADD COLUMN config_tracking_started_at timestamptz,
    ADD COLUMN gate_tracking_started_at timestamptz;
--> statement-breakpoint
UPDATE product_analytics_meta SET mcp_tracking_started_at = now() WHERE singleton = true;
