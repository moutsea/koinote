-- Run with psql -X -v ON_ERROR_STOP=1 -v from=2026-12-01 -v until=2026-12-04 -f ...
-- Dates are Asia/Shanghai. 'until' is exclusive. Uses read-only credentials.
\set ON_ERROR_STOP on
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '15s';
SET LOCAL TIME ZONE 'Asia/Shanghai';

-- Reject malformed, reversed, future and oversized ranges instead of printing zeros.
SELECT 1 / CASE WHEN start_date < end_date AND end_date - start_date <= 30
    AND end_date <= current_date + 1 AND start_date >= current_date - 29
    THEN 1 ELSE 0 END AS valid_window FROM (SELECT :'from'::date AS start_date, :'until'::date AS end_date) w;

SELECT min(received_at) AS earliest_retained_event, max(received_at) AS latest_retained_event,
    now() AS queried_at, 'Asia/Shanghai' AS timezone,
    'First-party browser PV; daily identified browsers; 30-day retention' AS metric
FROM browser_pageviews;

-- Daily totals and source totals. AI child rows and the AI total always appear.
-- UV across sources overlaps. Missing identifiers are excluded from UV and counted separately.
WITH browser_report_window AS (SELECT :'from'::date AS start_date, :'until'::date AS end_date), days AS (
    SELECT generate_series(start_date, end_date - 1, interval '1 day')::date AS day
    FROM browser_report_window
), sources(kind, label) AS (
    VALUES ('all','all'), ('group','ai'), ('group','internal'), ('group','search'),
        ('group','referral'), ('group','unknown'), ('ai','chatgpt'), ('ai','perplexity'),
        ('ai','claude'), ('ai','gemini'), ('ai','copilot'), ('ai','deepseek'), ('ai','grok')
), events AS (
    SELECT p.* FROM browser_pageviews p, browser_report_window w
    WHERE p.traffic_date >= w.start_date AND p.traffic_date < w.end_date
)
SELECT d.day, s.kind, s.label, count(e.event_id) AS pv,
    count(DISTINCT e.visitor_digest) AS daily_browsers,
    count(e.event_id) FILTER (WHERE e.visitor_digest IS NULL) AS pv_without_browser_id,
    CASE WHEN d.day = current_date THEN 'partial_day'
         WHEN count(e.event_id) = 0 THEN 'no_recorded_events' ELSE 'recorded' END AS observation
FROM days d CROSS JOIN sources s LEFT JOIN events e ON e.traffic_date = d.day
    AND (s.kind = 'all' OR (s.kind = 'group' AND e.source_group = s.label)
         OR (s.kind = 'ai' AND e.source_group = 'ai' AND e.source_name = s.label))
GROUP BY d.day, s.kind, s.label ORDER BY d.day, s.kind, s.label;

-- Detailed first-touch host + landing template + viewed template, by day.
WITH browser_report_window AS (SELECT :'from'::date AS start_date, :'until'::date AS end_date)
SELECT p.traffic_date, p.source_group, p.source_name, p.referrer_host, p.landing_path, p.path,
    count(*) AS pv, count(DISTINCT p.visitor_digest) AS daily_browsers,
    count(*) FILTER (WHERE p.visitor_digest IS NULL) AS pv_without_browser_id
FROM browser_pageviews p, browser_report_window w
WHERE p.traffic_date >= w.start_date AND p.traffic_date < w.end_date
GROUP BY p.traffic_date, p.source_group, p.source_name, p.referrer_host, p.landing_path, p.path
ORDER BY p.traffic_date, pv DESC, p.source_group, p.source_name, p.referrer_host, p.landing_path, p.path;
COMMIT;
