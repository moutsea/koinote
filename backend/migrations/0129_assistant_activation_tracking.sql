-- Start observing assistant actions without inferring facts from historical tasks.
UPDATE product_analytics_meta
SET assistant_tracking_started_at = now()
WHERE singleton = true AND assistant_tracking_started_at IS NULL;
