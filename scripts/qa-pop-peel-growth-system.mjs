import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const email = readFileSync('supabase/functions/pop-peel-email/index.ts', 'utf8');
const commerce = readFileSync('supabase/functions/pop-peel-commerce/index.ts', 'utf8');
const migration = readFileSync('supabase/migrations/20261203115511_pop_peel_growth_system_20261203.sql', 'utf8');
const storefront = readFileSync('public/pop-and-peel/index.html', 'utf8');

for (const value of [
  'creative_email_draft_',
  's.source==="creative-freebie"',
  '["starter-freebie","creative-freebie","buyer-opt-in"].includes(s.source)',
  'opted in to Pop & Peel Studio updates at checkout',
  'requested a free resource and opted in to Pop & Peel Studio updates',
  'UN DETALLE CREATIVO'
]) assert.ok(email.includes(value), 'Missing creative-freebie email support: ' + value);

for (const value of [
  'ADD COLUMN IF NOT EXISTS marketing_consent boolean NOT NULL DEFAULT false',
  'a.marketing_consent',
  "a.status='accepted'",
  'IF NOT v_current_consent THEN',
  'AFTER UPDATE OF delivery_status',
  'SECURITY INVOKER',
  'GRANT USAGE ON SCHEMA pop_peel_private TO service_role',
  'request_id,request_fingerprint,status,marketing_consent',
  'marketing_consent=coalesce(req.marketing_consent,false) or coalesce(p_consent,false)',
  "interval '24 hours')>=6",
  "ON CONFLICT (order_id) WHERE event_name='purchase'",
  'o.is_test=false',
  'purchase:backfill:',
  'pp_analytics_events_one_purchase_per_order_uidx'
]) assert.ok(migration.includes(value), 'Missing migration invariant: ' + value);

assert.equal((migration.match(/pop_peel_creative_email_draft_/g) || []).length, 10, 'Expected 10 bilingual creative email templates');
assert.ok(!migration.includes('SECURITY DEFINER'), 'Trigger function must not bypass RLS');
assert.ok(commerce.includes('event_name:"purchase"'));
assert.ok(commerce.includes('entity_type:"order"'));
assert.ok(commerce.includes('pp_analytics_events?on_conflict=source_event_id'));
assert.ok(email.includes('scheduled_owner_preview'), 'Preserve existing owner email preview action');
assert.ok(commerce.includes('["visitor","internal","bot"]'));

assert.ok(storefront.includes('rel="canonical" href="https://thelaunchera.com/pop-and-peel/"'));
assert.ok(storefront.includes('hreflang="en" href="https://thelaunchera.com/pop-and-peel/"'));
assert.ok(storefront.includes('hreflang="es" href="https://thelaunchera.com/es/"'));
assert.ok(storefront.includes('hreflang="x-default" href="https://thelaunchera.com/pop-and-peel/"'));

console.log('Pop & Peel growth-system source QA passed.');
