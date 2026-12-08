-- Administrative data only. No orders, payment, auth, customer records or binary assets.
CREATE TABLE IF NOT EXISTS studio_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL CHECK(json_valid(value)));
CREATE TABLE IF NOT EXISTS pp_analytics_daily_archive (day TEXT PRIMARY KEY, page_views INTEGER NOT NULL DEFAULT 0, sessions INTEGER NOT NULL DEFAULT 0, product_views INTEGER NOT NULL DEFAULT 0, add_to_cart INTEGER NOT NULL DEFAULT 0, checkouts INTEGER NOT NULL DEFAULT 0, freebies INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS pp_instagram_snapshot (account TEXT NOT NULL, period_start TEXT NOT NULL, period_end TEXT NOT NULL, synced_at TEXT NOT NULL, metrics TEXT NOT NULL CHECK(json_valid(metrics)), PRIMARY KEY(account,period_start,period_end));
CREATE TABLE IF NOT EXISTS email_analytics_snapshot (id INTEGER PRIMARY KEY, synced_at TEXT NOT NULL, metrics TEXT NOT NULL CHECK(json_valid(metrics)));
CREATE TABLE IF NOT EXISTS studio_drafts (id TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK(kind IN ('calendar','campaign','creative')), title TEXT NOT NULL, payload TEXT NOT NULL CHECK(json_valid(payload)), updated_at TEXT NOT NULL, archived_at TEXT);
CREATE INDEX IF NOT EXISTS studio_drafts_kind_updated ON studio_drafts(kind,updated_at DESC,id);
CREATE TABLE IF NOT EXISTS studio_admin_notifications (id TEXT PRIMARY KEY, title TEXT NOT NULL, message TEXT NOT NULL, created_at TEXT NOT NULL, read_at TEXT);
CREATE INDEX IF NOT EXISTS studio_admin_notifications_created ON studio_admin_notifications(created_at DESC,id);
CREATE TABLE IF NOT EXISTS studio_capacity_daily (day TEXT PRIMARY KEY, bytes INTEGER NOT NULL CHECK(bytes>=0), reads INTEGER, writes INTEGER, alert_level INTEGER NOT NULL CHECK(alert_level IN (0,60,80,90)));
CREATE TABLE IF NOT EXISTS studio_schema_migrations (version TEXT PRIMARY KEY, applied_at TEXT NOT NULL);
INSERT OR IGNORE INTO studio_schema_migrations VALUES ('001',datetime('now'));
