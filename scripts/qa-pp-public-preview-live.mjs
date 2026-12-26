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

// Check the actual public image bytes, not a game HTML path or a redirect to a login.
const catalogResponse=await query('SELECT public.pp_public_checkout_catalog() AS catalog');
const gameProducts=catalogResponse.rows?.[0]?.catalog?.game_prices?.products;
if(!Array.isArray(gameProducts)||!gameProducts.length)throw Error('Game catalog unavailable');
const gameCoverRoutes=Object.fromEntries(gameProducts.map(p=>[p.sku,p.cover_url]));
const root='https://thelaunchera.com/pop-and-peel/';
const legacy='https://ulmjngflopipcradglno.supabase.co/functions/v1/pop-peel-commerce/game-cover?slug=';
const expectedGameCovers={
 'game-missing-christmas-star':legacy+'game-missing-christmas-star&v=20261201-3',
 'game-great-christmas-game':root+'assets/great-christmas-game-cover.svg?v=20261201-3',
 'game-sticker-quest':legacy+'game-sticker-quest',
 'game-wedding-guest-quest':legacy+'game-wedding-guest-quest'
};
for(const [sku,url] of Object.entries(gameCoverRoutes))if(expectedGameCovers[sku]!==url)throw Error('Invalid public game cover mapping: '+sku);
async function verifyImage(label,url){
 try{
  const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(20000)});
  const type=response.headers.get('content-type')?.split(';')[0]||'';
  const bytes=new Uint8Array(await response.arrayBuffer());
  const head=new TextDecoder().decode(bytes.slice(0,1024));
  const valid=(type==='image/png'&&bytes[0]===137&&head.slice(1,4)==='PNG')||(type==='image/jpeg'&&bytes[0]===255&&bytes[1]===216&&bytes.at(-2)===255&&bytes.at(-1)===217)||(type==='image/webp'&&head.slice(0,4)==='RIFF'&&head.slice(8,12)==='WEBP')||(type==='image/svg+xml'&&/<svg\b/.test(head)&&!/<html\b/i.test(head));
  if(!response.ok||bytes.length<64||!valid){console.log(label+' FAIL '+response.status+' '+type);return false;}
  console.log(label+' PASS '+type+' '+bytes.length+' bytes');return true;
 }catch(e){console.log(label+' FAIL '+(e?.name||'transport'));return false;}
}
const coverResults=await Promise.all(Object.entries(expectedGameCovers).map(([sku,url])=>verifyImage('Game cover '+sku,url)));
const plannerNames=['everyday','wellness','creative','money','wedding'];
const plannerResults=await Promise.all(plannerNames.map(id=>verifyImage('Planner fallback '+id,root+'planners/previews/'+id+'-preview-approved.jpg')));
const heroResult=await verifyImage('Storefront hero',root+'assets/pop-peel-hero.png');
console.log('Game covers '+coverResults.filter(Boolean).length+'/'+coverResults.length+'; planner preview photos '+plannerResults.filter(Boolean).length+'/'+plannerResults.length+'; hero '+(heroResult?'PASS':'FAIL'));
if([...coverResults,...plannerResults,heroResult].some(x=>!x))throw Error('One or more public product images are unavailable');


// Audit reduced Card Club previews only. Read the approved manifest from the checkout and test the live files.
const {readFileSync}=await import('node:fs');
const cardRoot=root+'cards/';
const manifestSource=readFileSync(new URL('../public/pop-and-peel/cards/approved-preview-catalog.js',import.meta.url),'utf8');
const manifest=JSON.parse(manifestSource.slice(manifestSource.indexOf('['),manifestSource.lastIndexOf(']')+1));
if(!Array.isArray(manifest)||!manifest.length)throw Error('Missing Card Club approved manifest');
const cardJsonCache=new Map();
async function cardJson(path){
 if(!cardJsonCache.has(path))cardJsonCache.set(path,fetch(cardRoot+path,{redirect:'error',signal:AbortSignal.timeout(30000)}).then(async res=>{if(!res.ok)throw Error('HTTP '+res.status);return res.json()}));
 return cardJsonCache.get(path);
}
function checkJpegData(src){
 if(typeof src!=='string'||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(src))return false;
 const b=Buffer.from(src.slice('data:image/jpeg;base64,'.length),'base64');
 return b.length>64&&b[0]===255&&b[1]===216&&b.at(-2)===255&&b.at(-1)===217;
}
const cardFailures=[];
let approvedChecked=0,legacyChecked=0;
for(const lang of ['en','es']){
 try{
  const baseCards=await cardJson('previews-vintage-'+lang+'.json?v=1');
  for(const [id,src] of Object.entries(baseCards)){if(checkJpegData(src))legacyChecked++;else cardFailures.push('legacy '+lang+' '+id);}
 }catch{cardFailures.push('legacy bundle '+lang)}
}
for(let i=0;i<manifest.length;i+=5){
 await Promise.all(manifest.slice(i,i+5).map(async d=>{
  try{
   const data=await cardJson(d.previewBundle||'new-previews/'+d.previewFile);
   if(!checkJpegData(d.previewBundle?data[d.previewKey]:data.preview))throw Error('Invalid JPEG');
   approvedChecked++;
  }catch{cardFailures.push('approved '+d.id)}
 }));
}
const liveCards=await query('SELECT public.pp_public_card_club_catalog() AS catalog');
const publishedCards=liveCards.rows?.[0]?.catalog?.catalog;
if(!Array.isArray(publishedCards))throw Error('Published card catalog unavailable');
let dynamicChecked=0;
for(const d of publishedCards)for(const lang of ['en','es']){
 const url='https://downloads.thelaunchera.com/commerce/card-preview?'+new URLSearchParams({design_id:d.id,lang});
 if(await verifyImage('Published card '+d.id+' '+lang,url))dynamicChecked++;else cardFailures.push('published '+d.id+' '+lang);
}
console.log('Card Club reduced previews: '+approvedChecked+'/'+manifest.length+' approved; '+legacyChecked+' legacy language variants; '+dynamicChecked+'/'+(publishedCards.length*2)+' published Studio variants');
if(cardFailures.length){console.log(JSON.stringify({card_preview_failures:cardFailures}));throw Error('One or more public Card Club previews are unavailable');}
