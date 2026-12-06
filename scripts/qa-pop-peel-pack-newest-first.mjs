import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const shop = readFileSync('public/pop-and-peel/index.html', 'utf8');
const studio = readFileSync('public/pop-peel-studio/index.html', 'utf8');
const db = readFileSync('supabase/migrations/20261206225523_pop_peel_pack_live_publication_transition.sql', 'utf8');

// The public API must order actual live packs before the old undated catalog.
assert.match(shop, /catalogRead\('shop_packs','select=[^']*published_at&published=eq\.true&order=published_at\.desc\.nullslast,slug\.asc'\)/);
assert.match(shop, /PACK_ORDER\.splice\(0,PACK_ORDER\.length,\.\.\.packRows\.map\(p=>p\.slug\)\.filter\(slug=>livePackKeys\.has\(slug\)\)\)/);
assert.match(studio, /const all=packs\.map\([\s\S]*?\)\.sort\(\(a,b\)=>Number\(b\.published\)-Number\(a\.published\)/);
assert.match(studio, /Date\.parse\(b\.published_at\|\|''\)/);
assert.match(db, /old\.sale_enabled is distinct from true/);
assert.match(db, /update of published, sale_enabled, published_at/);

// A new published pack precedes older packs even when its slug sorts last.
// Historical packs with no reliable dates keep their former alphabetical order.
const newestFirst = (a, b) =>
  (Date.parse(b.published_at || '') || 0) - (Date.parse(a.published_at || '') || 0) ||
  a.slug.localeCompare(b.slug);
const packs = [
  { slug: 'a-old', published_at: null },
  { slug: 'z-new', published_at: '2026-12-06T22:55:00Z' },
  { slug: 'b-old', published_at: null },
  { slug: 'm-medium', published_at: '2026-12-05T10:00:00Z' },
];
assert.deepEqual(packs.sort(newestFirst).map(p => p.slug), ['z-new', 'm-medium', 'a-old', 'b-old']);

console.log('Pop & Peel newest-pack-first regression checks passed.');
