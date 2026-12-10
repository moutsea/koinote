CREATE TABLE IF NOT EXISTS browser_growth_actions (
    event_id uuid PRIMARY KEY,
    received_at timestamptz NOT NULL,
    action text NOT NULL CHECK (action IN (
        'home_register', 'template_try', 'template_saved', 'pricing_upgrade',
        'mcp_setup', 'download_installer', 'share_copy'
    ))
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS browser_growth_actions_retention ON browser_growth_actions (received_at);
--> statement-breakpoint
ALTER TABLE product_analytics_meta
    ADD COLUMN IF NOT EXISTS browser_action_tracking_started_at timestamptz DEFAULT now();
