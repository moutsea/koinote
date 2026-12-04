CREATE TABLE browser_pageviews (
    event_id uuid PRIMARY KEY,
    received_at timestamptz NOT NULL,
    traffic_date date NOT NULL,
    visitor_digest text CHECK (visitor_digest ~ '^[a-f0-9]{64}$'),
    path text NOT NULL CHECK (length(path) BETWEEN 1 AND 128),
    landing_path text NOT NULL CHECK (length(landing_path) BETWEEN 1 AND 128),
    referrer_host text NOT NULL CHECK (length(referrer_host) <= 253),
    source_group text NOT NULL CHECK (source_group IN ('internal', 'ai', 'search', 'referral', 'unknown')),
    source_name text NOT NULL CHECK (length(source_name) BETWEEN 1 AND 32),
    first_seen_at timestamptz NOT NULL,
    rule_version smallint NOT NULL CHECK (rule_version = 1),
    CHECK (traffic_date = (received_at AT TIME ZONE 'Asia/Shanghai')::date)
);
--> statement-breakpoint
CREATE INDEX browser_pageviews_day_visitor ON browser_pageviews (traffic_date, visitor_digest);
--> statement-breakpoint
CREATE INDEX browser_pageviews_retention ON browser_pageviews (received_at);
