import {createPopPeelNeonQuery} from './neon.mjs';
const origins=new Set(['https://thelaunchera.com','https://www.thelaunchera.com']);
const editions=new Set(['everyday','wellness','creative','money']);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const hashRE=/^[0-9a-f]{64}$/;
const signature=[137,80,78,71,13,10,26,10];
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
async function boundedJson(req){
 const reader=req.body?.getReader();if(!reader)throw Error('body');
 const chunks=[];let size=0;try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>5600000){await reader.cancel();throw Error('large')}chunks.push(value)}}finally{reader.releaseLock()}
 const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length}
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
async function digest(bytes){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')}
function png(bytes){
 if(bytes.length<45||bytes.length>4194304||!signature.every((b,i)=>bytes[i]===b))return false;
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(v.getUint32(8)!==13||v.getUint32(12)!==0x49484452)return false;
 const w=v.getUint32(16),h=v.getUint32(20);if(!w||!h||w>2048||h>2048)return false;
 let i=8,hasData=false;while(i+12<=bytes.length){const n=v.getUint32(i),type=v.getUint32(i+4);if(n>bytes.length-i-12)return false;if(type===0x49444154)hasData=true;if(type===0x49454e44)return n===0&&hasData&&i+12===bytes.length;i+=12+n}return false;
}
function assetRecord(v){return v&&uuid.test(v.grant_id||'')&&uuid.test(v.asset_id||'')&&hashRE.test(v.sha256||'')&&Number.isInteger(v.bytes)&&v.bytes>=45&&v.bytes<=4194304}
const keyOf=v=>'private/planner-personal/'+v.grant_id+'/'+v.asset_id+'.png';
async function readVerified(bucket,v){
 const o=await bucket.get(keyOf(v));if(!o?.body||o.size!==v.bytes||o.httpMetadata?.contentType!=='image/png'){await o?.body?.cancel();throw Error('asset')}
 const bytes=new Uint8Array(await o.arrayBuffer());if(bytes.length!==v.bytes||!png(bytes)||await digest(bytes)!==v.sha256)throw Error('integrity');return bytes;
}
export async function handlePlannerPersonalStickers(req,env,{queryFactory=createPopPeelNeonQuery}={}){
 const url=new URL(req.url),mode=({'/commerce/planner-engine/personal-stickers':'list','/commerce/planner-engine/personal-sticker-upload':'upload','/commerce/planner-engine/personal-sticker-image':'image'})[url.pathname];if(!mode)return null;
 const h=new Headers({'Cache-Control':'private, no-store','Vary':'Origin','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});
 const json=(v,status=200)=>Response.json(v,{status,headers:h}),fail=(error,status)=>json({error},status);
 const origin=req.headers.get('Origin');if(!origins.has(origin))return fail('not_found',404);
 h.set('Access-Control-Allow-Origin',origin);h.set('Access-Control-Allow-Methods','POST, OPTIONS');h.set('Access-Control-Allow-Headers','Authorization, Content-Type');
 if(req.method==='OPTIONS'){if(req.headers.get('Access-Control-Request-Method')!=='POST'||!(req.headers.get('Access-Control-Request-Headers')||'').split(',').every(x=>['','authorization','content-type'].includes(x.trim().toLowerCase())))return fail('not_found',404);return new Response(null,{status:204,headers:h})}
 if(req.method!=='POST')return fail('method_not_allowed',405);
 if(url.search)return fail('not_found',404);
 if(env.PP_NEON_TARGET!=='production'||env.PP_PLANNER_ENGINE_ENABLED!=='true'||env.PP_PLANNER_PERSONAL_STICKERS_ENABLED!=='true'||!env.ASSETS)return fail('unavailable',503);
 const token=req.headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];if(!token)return fail('authorization_required',401);
 if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers.get('Content-Type')||''))return fail('invalid_payload',400);
 let b;try{b=await boundedJson(req)}catch(e){return fail('invalid_payload',e.message==='large'?413:400)}
 if(!exact(b,mode==='upload'?['edition','version','title','data']:mode==='image'?['edition','version','asset_id']:['edition','version'])||!editions.has(b.edition)||b.version!=='2027.1')return fail('invalid_payload',400);
 const args=[token,b.edition,b.version];
 try{
 const q=queryFactory(env);const call=async(name,types,extra=[])=>{const values=[...args,...extra];const result=await q('select public.'+name+'('+types.map((t,i)=>'$'+(i+1)+'::'+t).join(',')+') as result',values);if(result.rows?.length!==1)throw Error('query');return result.rows[0].result};
 const base=['text','text','text'];
 if(mode==='list'){const v=await call('pp_planner_personal_list',base);if(v===null)return fail('not_found',404);if(!exact(v,['items'])||!Array.isArray(v.items)||v.items.length>1000||!v.items.every(i=>exact(i,['id','title'])&&typeof i.id==='string'&&i.id.startsWith('personal-')&&uuid.test(i.id.slice(9))&&typeof i.title==='string'&&i.title.length>=1&&i.title.length<=120))throw Error('list');return json(v)}
 if(mode==='image'){if(typeof b.asset_id!=='string'||!b.asset_id.startsWith('personal-')||!uuid.test(b.asset_id.slice(9)))return fail('invalid_payload',400);const v=await call('pp_planner_personal_asset',[...base,'uuid'],[b.asset_id.slice(9)]);if(v===null)return fail('not_found',404);if(!assetRecord(v)||v.asset_id!==b.asset_id.slice(9))throw Error('record');const bytes=await readVerified(env.ASSETS,v);h.set('Content-Type','image/png');h.set('Content-Length',String(bytes.length));return new Response(bytes,{headers:h})}
 if(typeof b.title!=='string'||b.title.trim().length<1||b.title.trim().length>120||typeof b.data!=='string'||b.data.length>5592408||!/^([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(b.data))return fail('invalid_payload',400);
 const bytes=Uint8Array.from(atob(b.data),c=>c.charCodeAt(0));if(!png(bytes))return fail('invalid_png',422);
 const sha=await digest(bytes),v=await call('pp_planner_personal_reserve',[...base,'text','text','integer'],[sha,b.title.trim(),bytes.length]);
 if(v===null)return fail('not_found',404);if(v.status==='limit')return fail('library_limit',409);if(v.status==='invalid_payload')return fail('invalid_payload',400);
 if(!assetRecord(v)||v.sha256!==sha||v.bytes!==bytes.length||typeof v.ready!=='boolean')throw Error('record');
 if(!v.ready)await env.ASSETS.put(keyOf(v),bytes,{onlyIf:{etagDoesNotMatch:'*'},sha256:sha,httpMetadata:{contentType:'image/png',cacheControl:'private, no-store'}});
 await readVerified(env.ASSETS,v);
 if(await call('pp_planner_personal_finalize',[...base,'uuid','text'],[v.asset_id,sha])!==true)throw Error('finalize');
 return json({id:'personal-'+v.asset_id});
 }catch{return fail('unavailable',503)}
}
