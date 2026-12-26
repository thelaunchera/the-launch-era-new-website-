import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const studio = await readFile(new URL('../public/pop-peel-studio/index.html', import.meta.url), 'utf8');
const splitter = await readFile(new URL('../public/pop-peel-studio/sticker-sheet-splitter.js', import.meta.url), 'utf8');
for (const value of [
  'sticker-sheet-splitter.js?v=20261207-r2',
  'window.ppStickerSheetSplitter.mount',
  'container: splitterHost, requireToken: requirePricingToken',
  'if(!legacyAdmin&&!['
]) assert.ok(studio.includes(value), 'Missing Studio integration: ' + value);
const gate=studio.match(/if\(!legacyAdmin&&!\[([^\]]+)\]\.includes\(current\)\)/)?.[1]||'';
for(const id of ['catalog','quality','packs','products','stickers','notifications','card-envelopes','card-papers','card-gifts','card-catalog','card-designs','marketing','bonuses','launches'])assert.ok(gate.includes("'"+id+"'"),'Migrated module must not require secondary login: '+id);
assert.ok(gate.includes("'inquiries'")&&studio.includes("inquiryAdmin('list')")&&studio.includes("inquiryAdmin('state'")&&!studio.includes("sb.from('inquiries').update"),'Migrated inquiry module must use restricted Neon routes');
for(const id of ['dashboard','activity','analytics','roadmap','finance','discounts','recovery','collections','settings','instagram','games'])assert.ok(gate.includes("'"+id+"'"),'Neon-backed module must not require secondary login: '+id);
for(const id of ['email-marketing','planners','agent','integrations'])assert.ok(!gate.includes("'"+id+"'"),'Unmigrated module must keep secondary authorization: '+id);
assert.ok(studio.includes("migratedStudioRead('inquiry_counts')")&&studio.includes("migratedStudioRead('remaining_settings')")&&studio.includes("https://downloads.thelaunchera.com/commerce/status"),'Dashboard and settings must use Neon-backed Worker routes');
assert.ok(studio.includes("migratedStudioResult('analytics_events')")&&studio.includes("migratedStudioResult('analytics_archive')")&&studio.includes("kind:'analytics_exclusion'"),'Analytics must use Neon-backed reads and exclusions');
for (const value of [
  'getImageData',
  'pixels[start * 4 + 3]',
  'Importar stickers aprobados',
  'await options.requireToken()',
  'window.ppImportSticker(null, null, null, form)',
  "canvas.toBlob(resolve, 'image/png')",
  'collection_id',
  'category',
  'items.filter(x => x.selected)',
  'isJpegSignature',
  'image/jpeg',
  'removeJpegBackground',
  'const maxSide = 2400',
  'const outputCanvas=document.createElement',
  'fondo claro y uniforme',
  'backgroundRemoved',
  'sheet.url = processed.url',
  'const validPng',
  'const validJpeg'
]) assert.ok(splitter.includes(value), 'Missing splitter behavior: ' + value);

for (const value of ['scope:\'all\'', "libraryState.scope='all'", "libraryState.collection=zipCollection.value || '__none'"]) assert.ok(studio.includes(value), 'Missing library visibility behavior: ' + value);
for (const value of ['w > 4096', 'w * h > 12000000', 'MAX_OUTPUT_BYTES', 'file.size > 6000000']) assert.ok(!splitter.includes(value), 'Unexpected splitter size/dimension cap: ' + value);
const importer = await readFile(new URL('../supabase/functions/pop-peel-sticker-import/index.ts', import.meta.url), 'utf8');
for (const value of ['file.size > 6_000_000', 'width < 1024', 'width > 4096', '12_000_000']) assert.ok(!importer.includes(value), 'Unexpected server import restriction: ' + value);
console.log('Pop & Peel unrestricted sticker import and library visibility checks passed.');

const helper = await readFile(new URL('../public/pop-peel-studio/sticker-r2-import.js', import.meta.url), 'utf8');
const sharedUploadScript=studio.match(/<script\s+src="[^"]*\/sticker-r2-import\.js\?v=[a-z0-9-]+"\s*><\/script>/i)?.index;
const splitterScript=studio.match(/<script\s+src="[^"]*\/sticker-sheet-splitter\.js\?v=[a-z0-9-]+"\s*><\/script>/i)?.index;
assert.ok(Number.isInteger(sharedUploadScript)&&Number.isInteger(splitterScript)&&sharedUploadScript<splitterScript,'Shared uploader must load before splitter (regardless of cache-bust version)');
assert.equal((studio.match(/window\.ppImportSticker\(/g)||[]).length,2,'PNG and ZIP must both use shared uploader');
for(const source of [studio,splitter]) assert.ok(!source.includes('/functions/v1/pop-peel-sticker-import'),'No direct multipart import from Studio');
for(const value of ['crypto.subtle.digest("SHA-256"', '/studio/api/v1/sticker-upload', 'method:"POST"', 'Authorization:"Bearer "+token', 'r2_verified!==true', 'commercial=false', 'credentials:"omit"']) assert.ok(helper.includes(value),'Missing Neon upload behavior: '+value);
assert.ok(helper.indexOf('await getToken()')<helper.indexOf('await fetch(url'),'Authenticate before upload');
const uploadWorker=await readFile(new URL('../workers/pop-peel-downloads/worker.mjs',import.meta.url),'utf8');
const uploadRoute=uploadWorker.slice(uploadWorker.indexOf('export async function handleStudioStickerUpload'),uploadWorker.indexOf('export async function verifyStudioReviewOriginal'));
for(const value of ['await authorize(request,undefined,env)', 'PP_NEON_TARGET!=="production"', 'etagDoesNotMatch:"*"', 'crypto.subtle.digest("SHA-256",bytes)', 'await verify({uid:subject,slug,sha256,size}', 'await register(env,subject,details,receipt)']) assert.ok(uploadRoute.includes(value),'Missing server upload safeguard: '+value);
assert.ok(uploadRoute.indexOf('await authorize(')<uploadRoute.indexOf('await env.ASSETS.put(')&&uploadRoute.indexOf('await verify(')<uploadRoute.indexOf('await register('),'Authorization and verified storage must precede registration');
console.log('Shared R2 import wiring checks passed.');

assert.ok(!splitter.includes('options.sb.auth.getSession')&&!splitter.includes('session.access_token'),'Splitter must not require Supabase session');
assert.ok(splitter.indexOf('await options.requireToken()')<splitter.indexOf('window.ppImportSticker(null, null, null, form)'),'Neon authorization must precede import');

assert.ok(studio.includes("kind:'metricool_approve'")&&!studio.includes("sb.from('pp_metricool_approval_queue')"),'Instagram approval must use restricted Neon route');

assert.ok(studio.includes("kind:'card_prices_write',expected:expectedCardPrices,prices")&&!studio.includes("saveStudioSetting('pop_peel_card_pricing'"),'Card prices must use restricted Neon compare-and-save route');

assert.ok(studio.includes('function renderLegacyConnection(')&&studio.includes('shouldCreateUser:false')&&studio.includes("sb.auth.verifyOtp({email,token,type:'email'})")&&studio.includes('renderLegacyConnection(panel,')&&studio.includes('renderLegacyConnection(connection,'),'Hybrid legacy access must be recoverable without creating new accounts');

const business=await readFile(new URL('../public/pop-peel-studio/business-tools.js',import.meta.url),'utf8');
assert.ok(business.includes("kind:'planner_prices_repair',expected:cfg,edit:next")&&!business.includes('await saveStudioSetting(key,next);const verified=await studioSettingFresh(key);'),'Live planner prices must not write to the legacy database');
