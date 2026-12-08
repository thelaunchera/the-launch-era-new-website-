-- Administrative-only Metricool schedules, snapshots and creative metadata.
-- Publishing controls, authenticated identities and commercial facts remain outside D1.
CREATE TABLE IF NOT EXISTS studio_metricool_approvals (
 id TEXT PRIMARY KEY, brand_key TEXT NOT NULL DEFAULT 'pop_and_peel',
 source_url TEXT, title TEXT NOT NULL, scheduled_date TEXT,
 format TEXT, language TEXT, caption TEXT, asset_url TEXT,
 status TEXT NOT NULL DEFAULT 'draft', metricool_post_id TEXT,
 notion_sync_status TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS studio_metricool_approvals_schedule ON studio_metricool_approvals(scheduled_date,updated_at DESC);
CREATE INDEX IF NOT EXISTS studio_metricool_approvals_status ON studio_metricool_approvals(status,created_at DESC);
CREATE TABLE IF NOT EXISTS studio_metricool_posts (
 id TEXT PRIMARY KEY, brand_key TEXT NOT NULL DEFAULT 'pop_and_peel',
 metricool_brand_id TEXT, metricool_post_id TEXT,
 metricool_post_uuid TEXT, notion_page_id TEXT,
 title TEXT, caption TEXT, scheduled_at TEXT, timezone TEXT,
 status TEXT, media_urls TEXT CHECK(media_urls IS NULL OR json_valid(media_urls)),
 instagram_url TEXT, is_draft INTEGER NOT NULL DEFAULT 1,
 auto_publish INTEGER NOT NULL DEFAULT 0, synced_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS studio_metricool_posts_schedule ON studio_metricool_posts(scheduled_at,status);
CREATE TABLE IF NOT EXISTS studio_creative_resources (
 id TEXT PRIMARY KEY, product TEXT NOT NULL, language TEXT NOT NULL,
 title TEXT NOT NULL, description TEXT, category TEXT,
 source_url TEXT, cover_url TEXT,
 access_verified INTEGER NOT NULL DEFAULT 0,
 rights_verified INTEGER NOT NULL DEFAULT 0,
 published INTEGER NOT NULL DEFAULT 0,
 archived INTEGER NOT NULL DEFAULT 0,
 updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS studio_creative_resources_product_lang ON studio_creative_resources(product,language,updated_at DESC);
INSERT OR IGNORE INTO studio_schema_migrations VALUES ('002',datetime('now'));
