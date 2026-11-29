-- Only this module starts collecting here. Existing snapshots and grants are not backfilled.
UPDATE product_analytics_meta
SET config_tracking_started_at = now()
WHERE singleton = true AND config_tracking_started_at IS NULL;
