import { createPopPeelNeonQuery } from '../workers/pop-peel-downloads/neon.mjs';

const base = process.env.PP_PUBLIC_PREVIEW_BASE || 'https://downloads.thelaunchera.com/public/preview/';
const configuredLimit = Number(process.env.PP_PUBLIC_PREVIEW_AUDIT_LIMIT || '0');
const limit = Number.isSafeInteger(configuredLimit) && configuredLimit >= 0 ? configuredLimit : 0;
const concurrency = 6;
const allowedSources = new Set(['cloudflare-r2-preview-cache', 'cloudflare-r2-legacy-preview']);

if (process.env.PP_NEON_TARGET !== 'production') throw new Error('Public preview certification requires production Neon');
if (!process.env.PP_NEON_DATABASE_URL) throw new Error('PP_NEON_DATABASE_URL is required');

const query = createPopPeelNeonQuery(process.env);
const inventory = await query('SELECT public.pp_public_preview_audit_inventory() AS inventory');
const counts = inventory.rows?.[0]?.inventory;
if (!Number.isSafeInteger(counts?.verified_originals) || !Number.isSafeInteger(counts?.public_authorized) ||
    !Number.isSafeInteger(counts?.private_blocked) || counts.verified_originals !== counts.public_authorized + counts.private_blocked) {
  throw new Error('Neon preview inventory classification is invalid');
}
const { public_ids: publicIds, private_ids: privateIds } = counts;
if (!Array.isArray(publicIds) || publicIds.length !== counts.public_authorized || publicIds.some(id => typeof id !== 'string')) {
  throw new Error('Neon public preview identifiers do not match the classified total');
}
if (!Array.isArray(privateIds) || !privateIds.length || privateIds.length > 10 || privateIds.some(id => typeof id !== 'string')) {
  throw new Error('No valid private catalog sample is available for fail-closed verification');
}

function evenlySpaced(values, wanted) {
  if (!wanted || wanted >= values.length) return values;
  if (wanted === 1) return [values[0]];
  return Array.from({ length: wanted }, (_, index) => values[Math.round(index * (values.length - 1) / (wanted - 1))]);
}

async function fetchJson(id) {
  const response = await fetch(base + encodeURIComponent(id) + '?check=1', {
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
    headers: { 'User-Agent': 'PopPeelStudio-PublicPreview-Certification/2026-12-10' },
  });
  const body = await response.json().catch(() => null);
  return { id, response, body };
}

const selected = evenlySpaced(publicIds, limit);
const results = new Array(selected.length);
let cursor = 0;
async function runner() {
  for (;;) {
    const index = cursor++;
    if (index >= selected.length) return;
    try {
      results[index] = await fetchJson(selected[index]);
    } catch (error) {
      results[index] = { id: selected[index], error: error?.name || 'transport_failure' };
    }
  }
}
await Promise.all(Array.from({ length: Math.min(concurrency, selected.length) }, runner));

const sources = {};
const failures = [];
for (const result of results) {
  const { response, body } = result;
  if (response?.status === 403 && body?.error === 'authorization_required') {
    throw new Error('Public preview route is not deployed; request reached the protected fallback');
  }
  if (!response?.ok || body?.ready !== true || body?.format !== 'jpeg' || body?.width !== 640 ||
      body?.height !== 640 || body?.version !== 5 || !allowedSources.has(body?.source)) {
    failures.push({ id: result.id, status: response?.status || 0, error: body?.error || result.error || 'invalid_response' });
    continue;
  }
  sources[body.source] = (sources[body.source] || 0) + 1;
}
if (failures.length) {
  console.log(JSON.stringify({ checked: selected.length, failed: failures.length, failures: failures.slice(0, 20) }, null, 2));
  throw new Error('One or more authorized public previews are unavailable');
}

for (const id of privateIds) {
  const { response, body } = await fetchJson(id);
  if (response.status !== 404 || body?.error !== 'not_found') throw new Error('Private preview did not fail closed: ' + id);
}
const missing = await fetchJson('does-not-exist-certification');
if (missing.response.status !== 404 || missing.body?.error !== 'not_found') throw new Error('Unknown preview did not return not_found');

for (const id of evenlySpaced(selected, Math.min(3, selected.length))) {
  const response = await fetch(base + encodeURIComponent(id), {
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
    headers: { 'User-Agent': 'PopPeelStudio-PublicPreview-Certification/2026-12-10' },
  });
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (!response.ok || response.headers.get('content-type') !== 'image/jpeg' ||
      !allowedSources.has(response.headers.get('x-asset-source')) || bytes.length < 4 || bytes.length > 5 * 1024 * 1024 ||
      bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes.at(-2) !== 0xff || bytes.at(-1) !== 0xd9) {
    throw new Error('Public preview JPEG delivery failed validation: ' + id);
  }
}

console.log(JSON.stringify({
  verified_originals: counts.verified_originals,
  public_authorized: counts.public_authorized,
  private_blocked: counts.private_blocked,
  checked: selected.length,
  scope: selected.length === publicIds.length ? 'full' : 'sample',
  sources,
  private_samples_blocked: privateIds.length,
  jpeg_samples_verified: Math.min(3, selected.length),
}, null, 2));
