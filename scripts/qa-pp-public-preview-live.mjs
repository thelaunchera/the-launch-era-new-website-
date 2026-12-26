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
async function verifyImage(label,url,expectedBytes=null){
 try{
  const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(20000)});
  const type=response.headers.get('content-type')?.split(';')[0]||'';
  const bytes=new Uint8Array(await response.arrayBuffer());
  const head=new TextDecoder().decode(bytes.slice(0,1024));
  const valid=(type==='image/png'&&bytes[0]===137&&head.slice(1,4)==='PNG')||(type==='image/jpeg'&&bytes[0]===255&&bytes[1]===216&&bytes.at(-2)===255&&bytes.at(-1)===217)||(type==='image/webp'&&bytes.length>=20&&Buffer.from(bytes.subarray(0,4)).toString('ascii')==='RIFF'&&Buffer.from(bytes.subarray(8,12)).toString('ascii')==='WEBP'&&new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(4,true)+8===bytes.length)||(type==='image/svg+xml'&&/<svg\b/.test(head)&&!/<html\b/i.test(head));
  if(!response.ok||bytes.length<64||!valid||(expectedBytes&&!Buffer.from(bytes).equals(expectedBytes))){console.log(label+' FAIL '+response.status+' '+type);return false;}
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


// Card Club extras: certify the same live public assets used in the editor and Studio.
const extrasFailures=[];
const paperSource=readFileSync(new URL('../public/pop-and-peel/cards/paper-catalog.js',import.meta.url),'utf8');
const paperCatalog=JSON.parse(paperSource.slice(paperSource.indexOf('['),paperSource.lastIndexOf(']')+1));
if(!Array.isArray(paperCatalog)||!paperCatalog.length)throw Error('Missing paper catalog');
let papersChecked=0;
for(let i=0;i<paperCatalog.length;i+=5)await Promise.all(paperCatalog.slice(i,i+5).map(async p=>{
 if(!/^\/pop-and-peel\/cards\/assets\/papers\/[a-z0-9-]+\.webp$/.test(p.url)||!await verifyImage('Card paper '+p.id,new URL(p.url,root).href,readFileSync(new URL('../public'+p.url,import.meta.url))))extrasFailures.push('paper '+p.id);else papersChecked++;
}));
function webpData(src){
 if(typeof src!=='string'||!/^data:image\/webp;base64,[A-Za-z0-9+/]+={0,2}$/.test(src))return null;
 const bytes=Buffer.from(src.slice('data:image/webp;base64,'.length),'base64');
 return bytes.length>=20&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP'&&bytes.readUInt32LE(4)+8===bytes.length?bytes:null;
}
const envelopeCatalog=await cardJson('envelopes/atelier/catalog.json');
if(envelopeCatalog?.version!==1||!Array.isArray(envelopeCatalog.envelopes)||!envelopeCatalog.envelopes.length)throw Error('Invalid live envelope catalog');
const uniqueEnvelopes=new Set();
let envelopesChecked=0,layersChecked=0;
for(let i=0;i<envelopeCatalog.envelopes.length;i+=3)await Promise.all(envelopeCatalog.envelopes.slice(i,i+3).map(async p=>{
 try{
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.id)||uniqueEnvelopes.has(p.id))throw Error('Invalid envelope id');
  uniqueEnvelopes.add(p.id);
  const full=await cardJson('envelopes/atelier/'+p.id+'.json');
  if(full.id!==p.id)throw Error('Wrong envelope');
  const layers=['closed','back','pocket','flap','seal'].map(k=>webpData(full[k]));
  if(layers.some(b=>!b))throw Error('Missing envelope layers');
  const res=await fetch(cardRoot+'envelopes/atelier/thumbs/'+p.id+'.webp',{redirect:'error',signal:AbortSignal.timeout(20000)});
  const actual=Buffer.from(await res.arrayBuffer());
  if(!res.ok||res.headers.get('content-type')?.split(';')[0]!=='image/webp'||!actual.equals(layers[0]))throw Error('Thumbnail differs from closed original');
  layersChecked+=layers.length;envelopesChecked++;console.log('Envelope '+p.id+' PASS (5 layers + matching thumbnail)');
 }catch{extrasFailures.push('envelope '+p.id);}
}));
let classicChecked=0;
try{
 const [rose,seals]=await Promise.all([cardJson('envelopes/rose.json?v=1'),cardJson('envelopes/seals.json?v=1')]);
 if([rose.back,rose.pocket,rose.flap,seals.rose].every(x=>webpData(x)))classicChecked=4;else throw Error('Missing classic layers');
}catch{extrasFailures.push('classic envelope');}
const bonusCovers=['carousel-sticker-bundle','editorial-carousel-covers','matcha-carousels'];
let bonusChecked=0;
for(const id of bonusCovers){if(await verifyImage('Bonus Vault '+id,root+'assets/pp-bonus-'+id+'.png'))bonusChecked++;else extrasFailures.push('bonus '+id);}
const giftApi='https://ulmjngflopipcradglno.supabase.co/functions/v1/pop-peel-card-bonus';
const giftCatalogResponse=await fetch(giftApi,{redirect:'error',signal:AbortSignal.timeout(20000)});
const giftCatalog=await giftCatalogResponse.json();
if(!giftCatalogResponse.ok||!Array.isArray(giftCatalog.stickers)||giftCatalog.stickers.length!==10||new Set(giftCatalog.stickers.map(x=>x.id)).size!==10)throw Error('Gift catalog does not contain ten distinct stickers');
let giftsChecked=0;
for(const item of giftCatalog.stickers){
 try{
  const expected=new URL(giftApi);expected.searchParams.set('decor',item.id);
  if(typeof item.id!=='string'||!item.id||typeof item.preview!=='string'||new URL(item.preview).href!==expected.href)throw Error('Gift preview mismatch');
  expected.searchParams.set('v','3');
  const preview=await fetch(expected,{redirect:'manual',signal:AbortSignal.timeout(20000)});
  if(preview.status!==302)throw Error('Gift redirect unavailable');
  const signed=new URL(preview.headers.get('location'));
  if(signed.protocol!=='https:'||!(/^[a-f0-9]{32}(?:\.(?:eu|us|fedramp))?\.r2\.cloudflarestorage\.com$/i.test(signed.hostname))||!/^\/pop-peel-assets\/card-decor\/v1\/[a-f0-9]{64}\.png$/.test(signed.pathname))throw Error('Unsafe gift preview redirect');
  const image=await fetch(signed,{redirect:'error',signal:AbortSignal.timeout(20000)});
  const bytes=Buffer.from(await image.arrayBuffer());
  if(!image.ok||image.headers.get('content-type')?.split(';')[0]!=='image/png'||bytes.length<33||bytes.readUInt32BE(0)!==0x89504e47||bytes.toString('ascii',12,16)!=='IHDR'||bytes.readUInt32BE(16)<1||bytes.readUInt32BE(20)<1||bytes.readUInt32BE(16)>320||bytes.readUInt32BE(20)>320)throw Error('Invalid reduced gift PNG');
  giftsChecked++;console.log('Card gift '+item.id+' PASS');
 }catch{extrasFailures.push('card gift '+item.id);}
}
console.log('Card extras: '+papersChecked+'/'+paperCatalog.length+' paper previews; '+envelopesChecked+'/'+envelopeCatalog.envelopes.length+' envelope thumbnails; '+layersChecked+' original envelope layers; classic '+classicChecked+'/4 layers; '+giftsChecked+'/10 gift previews; '+bonusChecked+'/3 Bonus Vault covers');
console.log('Public gift IDs: '+giftCatalog.stickers.map(x=>x.id).sort().join(', '));
if(extrasFailures.length){console.log(JSON.stringify({extrasFailures}));throw Error('One or more Card Club extras are unavailable');}


// Freebie previews and readiness: public GET requests only; never submit a claim or send email.
const freebieApi='https://downloads.thelaunchera.com/freebies/creative-starter-kit';
const expectedFreebies=(await query('SELECT public.pp_creative_starter_catalog() AS catalog')).rows?.[0]?.catalog;
const publicFreebies=await fetch(freebieApi,{redirect:'error',signal:AbortSignal.timeout(20000)});
const freebieCatalog=await publicFreebies.json();
if(!publicFreebies.ok||!Array.isArray(freebieCatalog.resources)||!Array.isArray(expectedFreebies)||!expectedFreebies.length||
 freebieCatalog.resources.length!==expectedFreebies.length)throw Error('Live creative freebies catalog unavailable');
const freebieFailures=[];
const canCover=url=>typeof url==='string'&&(
 /^https:\/\/(?:www\.)?thelaunchera\.com\/pop-and-peel\/assets\/[A-Za-z0-9][A-Za-z0-9._-]{0,180}\.(?:png|jpe?g|webp)$/.test(url)||
 /^https:\/\/raw\.githubusercontent\.com\/thelaunchera\/the-launch-era-new-website-\/[0-9a-f]{40}\/public\/pop-and-peel\/assets\/[a-z0-9-]+\.png$/.test(url)||
 /^https:\/\/pop-peel-previews\.thelaunchera\.workers\.dev\/marketing\/email\/[a-f0-9]{64}\.png$/.test(url));
let freebieCovers=0;
for(const r of freebieCatalog.resources){
 const key=r.product+' '+r.language;
 const expected=expectedFreebies.find(e=>e.product===r.product&&e.language===r.language);
 if(!expected||r.title!==expected.title||r.cover_url!==expected.cover_url||!canCover(r.cover_url)||Object.keys(r).some(k=>!['product','title','description','category','language','cover_url'].includes(k))){
  freebieFailures.push('catalog '+key);continue;
 }
 const url=new URL(r.cover_url);
 let localBytes=null;
 if(['thelaunchera.com','www.thelaunchera.com'].includes(url.hostname))localBytes=readFileSync(new URL('../public'+url.pathname,import.meta.url));
 if(await verifyImage('Freebie '+key,r.cover_url,localBytes))freebieCovers++;else freebieFailures.push('cover '+key);
}
const starterStatus=await fetch('https://downloads.thelaunchera.com/freebies/starter-pack/status',{redirect:'error',signal:AbortSignal.timeout(20000)});
const starterReady=await starterStatus.json();
if(!starterStatus.ok||starterReady.ready!==true||starterReady.assets_ready!==true||starterReady.count!==5)freebieFailures.push('fitness starter pack readiness');
const starterIds=['fitness-freebie-yoga','fitness-freebie-strength','fitness-freebie-pilates','fitness-freebie-cardio','fitness-freebie-lunge'];
const {assets:surpriseAssets}=await import('../workers/pop-peel-downloads/business-surprise-assets.mjs');
const surpriseIds=surpriseAssets.map(x=>x.id);
const studioFreebiesSource=readFileSync(new URL('../public/pop-peel-studio/creative-freebies.js',import.meta.url),'utf8');
if(!studioFreebiesSource.includes('addStickerPreviews(giftPreviews,'+JSON.stringify(surpriseIds)+')'))freebieFailures.push('Studio surprise preview manifest');
let starterPreviews=0,surprisePreviews=0;
for(const [group,ids] of [['fitness',starterIds],['surprise',surpriseIds]]){
 for(let i=0;i<ids.length;i+=5)await Promise.all(ids.slice(i,i+5).map(async id=>{
  if(await verifyImage(group+' '+id,base+encodeURIComponent(id)+'?v=5')){if(group==='fitness')starterPreviews++;else surprisePreviews++}else freebieFailures.push(group+' '+id);
 }));
}
const miniImage=await verifyImage('Mini Planner illustration',base+'creator-pink-checklist?v=5');
if(!miniImage)freebieFailures.push('Mini Planner illustration');
const miniPage=await fetch(root+'planners/mini/',{redirect:'error',signal:AbortSignal.timeout(20000)});
const miniHtml=await miniPage.text();
if(!miniPage.ok||!miniHtml.includes('id="signupForm"')||!miniHtml.includes('id="plannerApp"')||!/id="plannerApp"\s+hidden/.test(miniHtml))freebieFailures.push('Mini Planner public signup');
const surprisePage=await fetch(root+'surprise/',{redirect:'error',signal:AbortSignal.timeout(20000)});
const surpriseHtml=await surprisePage.text();
if(!surprisePage.ok||!surpriseHtml.includes('id="peel"')||!surpriseHtml.includes('gift=business-surprise'))freebieFailures.push('Business Surprise presentation');
let surpriseArt=0;
for(const id of ['gingham','heart','laptop','smiley','stars','washi']){
 if(await verifyImage('Surprise decoration '+id,root+'surprise/stickers/'+id+'.svg'))surpriseArt++;else freebieFailures.push('surprise decoration '+id);
}
console.log('Freebies: '+freebieCovers+'/'+expectedFreebies.length+' creative cover images; fitness '+starterPreviews+'/5 previews and '+(starterReady.assets_ready===true?'5/5 private assets ready':'private assets unavailable')+'; Mini Planner '+(miniImage?'art PASS':'art FAIL')+'; Business Surprise '+surprisePreviews+'/10 gift previews and '+surpriseArt+'/6 decorations');
if(freebieFailures.length){console.log(JSON.stringify({freebieFailures}));throw Error('One or more public freebie assets are unavailable');}
