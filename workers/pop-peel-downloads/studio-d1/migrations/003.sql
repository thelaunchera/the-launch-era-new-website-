-- Add the Resend template reference used by the Creative Freebies editor.
-- This is administrative metadata only; it does not send or schedule email.
ALTER TABLE studio_creative_resources ADD COLUMN email_template_id TEXT;
INSERT OR IGNORE INTO studio_schema_migrations VALUES ('003',datetime('now'));
