import {authenticatedAdmin} from './studio-neon-admin-auth.mjs';
import {createPopPeelNeonQuery} from './neon.mjs';
const origins=new Set(['https://thelaunchera.com','https://www.thelaunchera.com']);
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
export function createWeddingVerification({authorize=authenticatedAdmin,queryFactory=createPopPeelNeonQuery}={}){
 return async(request,env)=>{
  if(new URL(request.url).pathname!=='/studio/api/v1/wedding-bundle/verify')return null;
  const origin=request.headers.get('Origin');
  const headers={'Cache-Control':'private, no-store','Vary':'Origin','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
  const json=(data,status=200)=>Response.json(data,{status,headers});
  if(!origins.has(origin))return json({error:'origin_denied'},403);
  Object.assign(headers,{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type'});
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(request.method!=='POST')return json({error:'method_not_allowed'},405);
  if(env.PP_NEON_TARGET!=='production'||env.PP_STUDIO_PRICING_ENABLED!=='true')return json({error:'unavailable'},503);
  try{
   if(!await authorize(request,undefined,env,queryFactory))return json({error:'forbidden'},403);
   const q=queryFactory(env);
   const result=await q('select public.pp_studio_wedding_inventory() as data',[]);
   const raw=result.rows?.[0]?.data,rows=typeof raw==='string'?JSON.parse(raw):raw;
   if(!Array.isArray(rows)||rows.length!==23||new Set(rows.map(r=>r.key)).size!==23)return json({error:'bundle_inventory_incomplete'},409);
   const stickers=rows.filter(r=>/^originals\/catalog\/wedding-party-planner-[a-z-]+\.png$/.test(r.key));
   const pdfs=['digital','printable'].map(e=>rows.find(r=>r.key==='planner-delivery/wedding-party-planner/v1/wedding-party-planner-'+e+'.pdf'));
   const game=rows.find(r=>r.key==='games/wedding-guest-quest/index.html');
   if(stickers.length!==20||pdfs.some(x=>!x)||!game)return json({error:'bundle_inventory_incomplete'},409);
   for(const row of rows){
    const n=Number(row.bytes);if(!Number.isSafeInteger(n)||n<1||n>10000000||!(/^[a-f0-9]{64}$/).test(row.sha256))return json({error:'bundle_inventory_invalid'},409);
    const obj=await env.ASSETS.get(row.key);if(!obj||obj.size!==n){await obj?.body?.cancel();return json({error:'bundle_asset_unavailable'},409)}
    const bytes=await obj.arrayBuffer();
    if(bytes.byteLength!==n||hex(await crypto.subtle.digest('SHA-256',bytes))!==row.sha256)return json({error:'bundle_asset_integrity_failed'},409);
   }
   return json({ok:true,sticker_count:20,planner_files:[{edition:'digital',verified:true},{edition:'printable',verified:true}],game_verified:true,asset_count:23,sales_changed:false});
  }catch{return json({error:'bundle_verification_unavailable'},503)}
 };
}
export const handleWeddingVerification=createWeddingVerification();
