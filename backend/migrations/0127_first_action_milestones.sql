-- 新动作仅从本版本采集，不使用可撤销的 shared_at 或不完整的发布账本回填。
ALTER TABLE product_milestones
    DROP CONSTRAINT product_milestones_event_name_check,
    ADD CONSTRAINT product_milestones_event_name_check CHECK (event_name IN (
        'registered', 'first_document', 'first_upload', 'first_export',
        'mcp_connected', 'checkout_started', 'checkout_completed', 'share_signup',
        'first_share', 'first_sync_wechat_draft', 'first_publish_zhihu',
        'first_publish_x', 'first_sync_x_draft'
    )),
    ADD COLUMN detail varchar(16),
    ADD CONSTRAINT product_milestones_detail_check CHECK (CASE event_name
        WHEN 'first_share' THEN detail IS NOT NULL AND detail IN ('link', 'password')
        WHEN 'first_publish_x' THEN detail IS NOT NULL AND detail IN ('oauth1_thread', 'oauth2_thread', 'oauth2_article')
        WHEN 'first_sync_x_draft' THEN detail IS NOT NULL AND detail = 'oauth2_article'
        ELSE detail IS NULL
    END);
--> statement-breakpoint
-- 第一次成功写入新动作时设置，迁移执行本身不会伪造采集开始时间。
ALTER TABLE product_analytics_meta ADD COLUMN action_milestones_started_at timestamptz;
