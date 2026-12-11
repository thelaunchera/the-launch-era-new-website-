import {createPopPeelNeonQuery} from './neon.mjs';
const origins=new Set(['https://thelaunchera.com','https://www.thelaunchera.com']);
const editions=new Set(['everyday','wellness','creative','money']);
const includedCounts={everyday:30,wellness:35,creative:30,money:32};
const includedId=(edition,id)=>typeof id==='string'&&new RegExp('^planner-2027-'+edition+'-[0-9]{2}
const tokenPattern=/^[A-Za-z0-9_-]{43}$/,idPattern=/^[A-Za-z0-9][A-Za-z0-9_-]{0,199}$/;
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const exact=(v,keys)=>object(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const isToken=v=>typeof v==='string'&&tokenPattern.test(v);
const isId=v=>typeof v==='string'&&idPattern.test(v);
const keyPattern=/^(?:originals\/catalog\/[a-z0-9][a-z0-9_./-]{0,200}|originals\/recovered-lab\/[0-9a-f]{64})\.png$/;
async function readBody(req){
 const reader=req.body?.getReader();if(!reader)throw Error('body');let total=0;const chunks=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>4096){await reader.cancel();throw Error('large')}chunks.push(value)}}finally{reader.releaseLock()}
 const bytes=new Uint8Array(total);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.byteLength}
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
// Isolated candidate: registration and activation are separate reviewed changes.
export async function handlePlannerOwnedStickers(req,env,{queryFactory=createPopPeelNeonQuery}={}){
 const url=new URL(req.url),mode=({'/commerce/planner-engine/my-stickers':'list','/commerce/planner-engine/sticker-image':'image','/commerce/planner-engine/included-stickers':'included-list','/commerce/planner-engine/included-sticker-image':'included-image'})[url.pathname];
 const included=mode==='included-list'||mode==='included-image';
 if(!mode)return null;
 const headers=new Headers({'Cache-Control':'private, no-store','Vary':'Origin','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});
 const json=(data,status=200)=>Response.json(data,{status,headers}),fail=(error,status)=>json({error},status);
 const origin=req.headers.get('Origin');if(!origins.has(origin))return fail('not_found',404);
 headers.set('Access-Control-Allow-Origin',origin);headers.set('Access-Control-Allow-Methods','POST, OPTIONS');headers.set('Access-Control-Allow-Headers','Authorization, Content-Type');
 if(req.method==='OPTIONS'){
  if(req.headers.get('Access-Control-Request-Method')!=='POST'||!(req.headers.get('Access-Control-Request-Headers')||'').split(',').every(x=>['','authorization','content-type'].includes(x.trim().toLowerCase())))return fail('not_found',404);
  return new Response(null,{status:204,headers});
 }
 if(req.method!=='POST')return fail('method_not_allowed',405);
 if(url.search)return fail('not_found',404);
 if(env.PP_NEON_TARGET!=='production'||env.PP_PLANNER_ENGINE_ENABLED!=='true'||(included?env.PP_PLANNER_INCLUDED_STICKERS_ENABLED!=='true':env.PP_PLANNER_OWNED_STICKERS_ENABLED!=='true')||!env.ASSETS)return fail('unavailable',503);
 const token=req.headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];if(!token)return fail('authorization_required',401);
 if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers.get('Content-Type')||''))return fail('invalid_payload',400);
 let body;try{body=await readBody(req)}catch(e){return fail('invalid_payload',e.message==='large'?413:400)}
 if(!exact(body,included?(mode==='included-list'?['edition','version']:['edition','version','asset_id']):(mode==='list'?['edition','version','source_token','after','limit']:['edition','version','source_token','asset_id']))||!editions.has(body.edition)||body.version!=='2027.1'||(!included&&!isToken(body.source_token)))return fail('invalid_payload',400);
 if(mode==='list'&&(!(body.after===''||isId(body.after))||!Number.isInteger(body.limit)||body.limit<1||body.limit>50))return fail('invalid_payload',400);
 if((mode==='image'&&!isId(body.asset_id))||(mode==='included-image'&&!includedId(body.edition,body.asset_id)))return fail('invalid_payload',400);
 try{
  const args=[token,body.edition,body.version],query=queryFactory(env);
  let statement;
  if(included){
   statement=mode==='included-list'?'select public.pp_planner_included_stickers($1::text,$2::text,$3::text) as result':'select public.pp_planner_included_sticker_asset($1::text,$2::text,$3::text,$4::text) as result';
   if(mode==='included-image')args.push(body.asset_id);
  }else{
   args.push(body.source_token);
   statement=mode==='list'?'select public.pp_planner_owned_stickers($1::text,$2::text,$3::text,$4::text,$5::text,$6::integer) as result':'select public.pp_planner_owned_sticker_asset($1::text,$2::text,$3::text,$4::text,$5::text) as result';
   args.push(...(mode==='list'?[body.after,body.limit]:[body.asset_id]));
  }
  const result=await query(statement,args);if(result.rows?.length!==1)return fail('unavailable',503);
  const raw=result.rows[0].result,record=typeof raw==='string'?JSON.parse(raw):raw;
  if(record===null)return fail('not_found',404);
  if(mode==='included-list'){
   if(!exact(record,['items'])||!Array.isArray(record.items)||record.items.length!==includedCounts[body.edition]||!record.items.every((i,n)=>exact(i,['id','title'])&&i.id==='planner-2027-'+body.edition+'-'+String(n+1).padStart(2,'0')&&typeof i.title==='string'&&i.title.length>=1&&i.title.length<=180))return fail('unavailable',503);
   return json(record);
  }
  if(mode==='list'){
   if(!exact(record,['items','next'])||!Array.isArray(record.items)||record.items.length>body.limit||!record.items.every(i=>exact(i,['id','title'])&&isId(i.id)&&typeof i.title==='string'&&i.title.length<=500)||new Set(record.items.map(i=>i.id)).size!==record.items.length||!(record.next===null||(record.items.length===body.limit&&record.next===record.items.at(-1)?.id)))return fail('unavailable',503);
   return json(record);
  }
  if(!exact(record,['key','bytes','sha256','mime'])||typeof record.key!=='string'||!keyPattern.test(record.key)||record.key.includes('..')||record.mime!=='image/png'||!(/^[a-f0-9]{64}$/).test(record.sha256||''))return fail('unavailable',503);
  if(included&&record.key!=='originals/catalog/'+body.asset_id+'.png')return fail('unavailable',503);
  const size=Number(record.bytes);if(!Number.isSafeInteger(size)||size<(included?33:8)||size>(included?1048576:26214400))return fail('unavailable',503);
  const head=await env.ASSETS.head(record.key);
  if(!head?.etag||head.size!==size||head.httpMetadata?.contentType!=='image/png')return fail('unavailable',503);
  const file=await env.ASSETS.get(record.key,{onlyIf:{etagMatches:head.etag}});
  if(!file?.body||file.etag!==head.etag||file.size!==size||file.httpMetadata?.contentType!=='image/png'){await file?.body?.cancel();return fail('unavailable',503)}
  const bytes=await file.arrayBuffer();if(bytes.byteLength!==size)return fail('unavailable',503);
  const sig=[137,80,78,71,13,10,26,10];if(!sig.every((v,i)=>new Uint8Array(bytes)[i]===v))return fail('unavailable',503);
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  if(hash!==record.sha256)return fail('unavailable',503);
  headers.set('Content-Type','image/png');headers.set('Content-Length',String(size));
  return new Response(bytes,{status:200,headers});
 }catch{return fail('unavailable',503)}
}
).test(id)&&Number(id.slice(-2))>=1&&Number(id.slice(-2))<=includedCounts[edition];
const tokenPattern=/^[A-Za-z0-9_-]{43}$/,idPattern=/^[A-Za-z0-9][A-Za-z0-9_-]{0,199}$/;
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const exact=(v,keys)=>object(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const isToken=v=>typeof v==='string'&&tokenPattern.test(v);
const isId=v=>typeof v==='string'&&idPattern.test(v);
const keyPattern=/^(?:originals\/catalog\/[a-z0-9][a-z0-9_./-]{0,200}|originals\/recovered-lab\/[0-9a-f]{64})\.png$/;
async function readBody(req){
 const reader=req.body?.getReader();if(!reader)throw Error('body');let total=0;const chunks=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>4096){await reader.cancel();throw Error('large')}chunks.push(value)}}finally{reader.releaseLock()}
 const bytes=new Uint8Array(total);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.byteLength}
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
// Isolated candidate: registration and activation are separate reviewed changes.
export async function handlePlannerOwnedStickers(req,env,{queryFactory=createPopPeelNeonQuery}={}){
 const url=new URL(req.url),mode=url.pathname==='/commerce/planner-engine/my-stickers'?'list':url.pathname==='/commerce/planner-engine/sticker-image'?'image':null;
 if(!mode)return null;
 const headers=new Headers({'Cache-Control':'private, no-store','Vary':'Origin','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});
 const json=(data,status=200)=>Response.json(data,{status,headers}),fail=(error,status)=>json({error},status);
 const origin=req.headers.get('Origin');if(!origins.has(origin))return fail('not_found',404);
 headers.set('Access-Control-Allow-Origin',origin);headers.set('Access-Control-Allow-Methods','POST, OPTIONS');headers.set('Access-Control-Allow-Headers','Authorization, Content-Type');
 if(req.method==='OPTIONS'){
  if(req.headers.get('Access-Control-Request-Method')!=='POST'||!(req.headers.get('Access-Control-Request-Headers')||'').split(',').every(x=>['','authorization','content-type'].includes(x.trim().toLowerCase())))return fail('not_found',404);
  return new Response(null,{status:204,headers});
 }
 if(req.method!=='POST')return fail('method_not_allowed',405);
 if(url.search)return fail('not_found',404);
 if(env.PP_NEON_TARGET!=='production'||env.PP_PLANNER_ENGINE_ENABLED!=='true'||env.PP_PLANNER_OWNED_STICKERS_ENABLED!=='true'||!env.ASSETS)return fail('unavailable',503);
 const token=req.headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];if(!token)return fail('authorization_required',401);
 if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers.get('Content-Type')||''))return fail('invalid_payload',400);
 let body;try{body=await readBody(req)}catch(e){return fail('invalid_payload',e.message==='large'?413:400)}
 if(!exact(body,mode==='list'?['edition','version','source_token','after','limit']:['edition','version','source_token','asset_id'])||!editions.has(body.edition)||body.version!=='2027.1'||!isToken(body.source_token))return fail('invalid_payload',400);
 if(mode==='list'&&(!(body.after===''||isId(body.after))||!Number.isInteger(body.limit)||body.limit<1||body.limit>50))return fail('invalid_payload',400);
 if(mode==='image'&&!isId(body.asset_id))return fail('invalid_payload',400);
 try{
  const args=[token,body.edition,body.version,body.source_token],query=queryFactory(env);
  const statement=mode==='list'?'select public.pp_planner_owned_stickers($1::text,$2::text,$3::text,$4::text,$5::text,$6::integer) as result':'select public.pp_planner_owned_sticker_asset($1::text,$2::text,$3::text,$4::text,$5::text) as result';
  args.push(...(mode==='list'?[body.after,body.limit]:[body.asset_id]));
  const result=await query(statement,args);if(result.rows?.length!==1)return fail('unavailable',503);
  const raw=result.rows[0].result,record=typeof raw==='string'?JSON.parse(raw):raw;
  if(record===null)return fail('not_found',404);
  if(mode==='list'){
   if(!exact(record,['items','next'])||!Array.isArray(record.items)||record.items.length>body.limit||!record.items.every(i=>exact(i,['id','title'])&&isId(i.id)&&typeof i.title==='string'&&i.title.length<=500)||new Set(record.items.map(i=>i.id)).size!==record.items.length||!(record.next===null||(record.items.length===body.limit&&record.next===record.items.at(-1)?.id)))return fail('unavailable',503);
   return json(record);
  }
  if(!exact(record,['key','bytes','sha256','mime'])||typeof record.key!=='string'||!keyPattern.test(record.key)||record.key.includes('..')||record.mime!=='image/png'||!(/^[a-f0-9]{64}$/).test(record.sha256||''))return fail('unavailable',503);
  const size=Number(record.bytes);if(!Number.isSafeInteger(size)||size<8||size>26214400)return fail('unavailable',503);
  const head=await env.ASSETS.head(record.key);
  if(!head?.etag||head.size!==size||head.httpMetadata?.contentType!=='image/png')return fail('unavailable',503);
  const file=await env.ASSETS.get(record.key,{onlyIf:{etagMatches:head.etag}});
  if(!file?.body||file.etag!==head.etag||file.size!==size||file.httpMetadata?.contentType!=='image/png'){await file?.body?.cancel();return fail('unavailable',503)}
  const bytes=await file.arrayBuffer();if(bytes.byteLength!==size)return fail('unavailable',503);
  const sig=[137,80,78,71,13,10,26,10];if(!sig.every((v,i)=>new Uint8Array(bytes)[i]===v))return fail('unavailable',503);
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  if(hash!==record.sha256)return fail('unavailable',503);
  headers.set('Content-Type','image/png');headers.set('Content-Length',String(size));
  return new Response(bytes,{status:200,headers});
 }catch{return fail('unavailable',503)}
}
