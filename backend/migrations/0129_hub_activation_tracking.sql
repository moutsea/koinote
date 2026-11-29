-- The migration time is the observation lower bound for Hub initiation events.
UPDATE product_analytics_meta
SET hub_tracking_started_at = now()
WHERE singleton = true AND hub_tracking_started_at IS NULL;
