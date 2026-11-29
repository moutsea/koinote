-- Start this module only. Historical membership intent cannot be reconstructed.
UPDATE product_analytics_meta
SET gate_tracking_started_at = now()
WHERE singleton = true AND gate_tracking_started_at IS NULL;
