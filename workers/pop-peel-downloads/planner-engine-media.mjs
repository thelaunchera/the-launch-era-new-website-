// Private buyer media. No public object keys, no new storage binding or grant creation.
import {createPopPeelNeonQuery} from './neon.mjs';
const origins=new Set(['https://thelaunchera.com','https://www.thelaunchera.com']),editions=new Set(['everyday','wellness','creative','money']);
const base='/commerce/planner-engine/',actions=new Set(['media-read','media-save','photo-upload','photo-read']),uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,sha=/^[a-f0-9]{64}$/;
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v),exact=(v,keys)=>object(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const range=(n,a,b)=>Number.isFinite(n)&&n>=a&&n<=b;
const mime=v=>v==='image/png'||v==='image/jpeg';
const page=v=>typeof v==='string'&&v.length<=86&&v!=='notes:review-cover-settings'&&/^(?:year:2027|month:2027-(?:0[1-9]|1[0-2])|(?:day|week):\d{4}-\d{2}-\d{2}|notes:[A-Za-z0-9][A-Za-z0-9_-]{0,79})$/.test(v);
const revision=v=>Number.isSafeInteger(v)&&v>=0;
const colors=new Set(['#382b2c','#91475a','#486a9b','#53734d','#a36b29','#e8acbb','#f0e1cf','#ffffff']);
function validStrokes(v){if(!Array.isArray(v)||v.length>60)return false;let n=0;return v.every(s=>exact(s,['tool','color','width','points'])&&['pen','marker'].includes(s.tool)&&colors.has(s.color)&&[2,4,8,16,28].includes(s.width)&&Array.isArray(s.points)&&s.points.length>=1&&s.points.length<=400&&(n+=s.points.length)<=6000&&s.points.every(p=>Array.isArray(p)&&p.length===2&&range(p[0],0,1000)&&range(p[1],0,500)))}
function validPhoto(v){return v===null||exact(v,['asset_id','ratio','x','y','w'])&&uuid.test(v.asset_id)&&range(v.ratio,.0001,12000)&&range(v.x,0,1)&&range(v.y,0,1)&&range(v.w,.03,1)}
async function boundedJSON(req,limit){const length=req.headers.get('Content-Length');if(length!==null&&(!/^\d+$/.test(length)||Number(length)>limit))throw Error('large');const reader=req.body?.getReader();if(!reader)throw Error('body');const chunks=[];let n=0;try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>limit){await reader.cancel();throw Error('large')}chunks.push(value)}}finally{reader.releaseLock()}const bytes=new Uint8Array(n);let i=0;for(const c of chunks){bytes.set(c,i);i+=c.byteLength}return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))}
function imageBytes(s){if(typeof s!=='string'||s.length>800000||s.length%4||!(/^[A-Za-z0-9+/]+={0,2}$/).test(s))throw Error('Invalid image');const str=atob(s);if(str.length<33||str.length>600000||btoa(str)!==s)throw Error('Invalid image');return Uint8Array.from(str,x=>x.charCodeAt(0))}
function validImage(b,type){
 if(b.length<33||b.length>600000)return false;
 if(type==='image/png'){
  if(![137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82].every((x,i)=>b[i]===x))return false;const d=new DataView(b.buffer,b.byteOffset,b.byteLength);
  return range(d.getUint32(16),1,900)&&range(d.getUint32(20),1,900)&&[0,0,0,0,73,69,78,68,174,66,96,130].every((x,i)=>b[b.length-12+i]===x);
 }
 if(type!=='image/jpeg'||b[0]!==255||b[1]!==216||b[b.length-2]!==255||b[b.length-1]!==217)return false;
 let i=2,w=0,h=0;while(i<b.length-2){if(b[i++]!==255)return false;while(b[i]===255)i++;const marker=b[i++];if(marker===218)return w>0&&h>0;if(marker===217||marker===0||i+2>b.length)return false;const len=b[i]*256+b[i+1];if(len<2||i+len>b.length)return false;if([192,193,194].includes(marker)){if(len<8)return false;h=b[i+3]*256+b[i+4];w=b[i+5]*256+b[i+6];if(!range(w,1,900)||!range(h,1,900))return false}i+=len}
 return false;
}
const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
function receipt(v){return exact(v,['grant_id','asset_id','sha256','mime','bytes','ready'])&&uuid.test(v.grant_id)&&uuid.test(v.asset_id)&&sha.test(v.sha256)&&mime(v.mime)&&Number.isInteger(v.bytes)&&range(v.bytes,33,600000)&&typeof v.ready==='boolean'}
const key=r=>'private/planner-media/'+r.grant_id+'/'+r.asset_id+(r.mime==='image/png'?'.png':'.jpg');
async function verifiedObject(bucket,r){
 const k=key(r),head=await bucket.head(k);if(!head?.etag||head.size!==r.bytes||head.httpMetadata?.contentType!==r.mime)throw Error('Missing photo');
 const file=await bucket.get(k,{onlyIf:{etagMatches:head.etag}});if(!file?.body||file.etag!==head.etag||file.size!==r.bytes||file.httpMetadata?.contentType!==r.mime){await file?.body?.cancel();throw Error('Invalid photo')}
 const b=new Uint8Array(await file.arrayBuffer());if(b.length!==r.bytes||!validImage(b,r.mime)||await hash(b)!==r.sha256)throw Error('Corrupt photo');return b;
}
export async function handlePlannerMedia(req,env,{queryFactory=createPopPeelNeonQuery}={}){
 const url=new URL(req.url),action=url.pathname.startsWith(base)?url.pathname.slice(base.length):'';
 if(!actions.has(action))return null;
 const headers=new Headers({'Cache-Control':'private, no-store','Vary':'Origin','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});
 const json=(v,s=200)=>Response.json(v,{status:s,headers}),fail=(e,s)=>json({error:e},s);
 const origin=req.headers.get('Origin');if(!origins.has(origin))return fail('not_found',404);
 headers.set('Access-Control-Allow-Origin',origin);headers.set('Access-Control-Allow-Methods','POST, OPTIONS');headers.set('Access-Control-Allow-Headers','Authorization, Content-Type');
 if(req.method==='OPTIONS'){if(req.headers.get('Access-Control-Request-Method')!=='POST'||!(req.headers.get('Access-Control-Request-Headers')||'').split(',').every(x=>['','authorization','content-type'].includes(x.trim().toLowerCase())))return fail('not_found',404);return new Response(null,{status:204,headers})}
 if(req.method!=='POST')return fail('method_not_allowed',405);
 if(url.search)return fail('not_found',404);
 if(env.PP_NEON_TARGET!=='production'||env.PP_PLANNER_ENGINE_ENABLED!=='true'||env.PP_PLANNER_MEDIA_ENABLED!=='true'||!env.ASSETS)return fail('unavailable',503);
 const token=req.headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];if(!token)return fail('authorization_required',401);
 if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers.get('Content-Type')||''))return fail('invalid_payload',400);
 const extra={'media-read':[],'media-save':['expected_revision','strokes','photo'],'photo-upload':['mime','data'],'photo-read':['asset_id']}[action];
 let b;try{b=await boundedJSON(req,action==='photo-upload'?810000:210000)}catch(e){return fail('invalid_payload',e.message==='large'?413:400)}
 if(!exact(b,['edition','version','page',...extra])||!editions.has(b.edition)||b.version!=='2027.1'||!page(b.page))return fail('invalid_payload',400);
 if(action==='media-save'&&(!revision(b.expected_revision)||b.expected_revision>=Number.MAX_SAFE_INTEGER||!validStrokes(b.strokes)||!validPhoto(b.photo)))return fail('invalid_payload',400);
 if(action==='photo-read'&&(typeof b.asset_id!=='string'||!uuid.test(b.asset_id)))return fail('invalid_payload',400);
 let bytes,digest;if(action==='photo-upload'){try{if(!mime(b.mime))throw Error();bytes=imageBytes(b.data);if(!validImage(bytes,b.mime))throw Error();digest=await hash(bytes)}catch{return fail('invalid_payload',400)}}
 try{
  const query=queryFactory(env),args=[token,b.edition,b.version,b.page];
  async function rpc(name,tail=[],params=[]){const result=await query('select public.'+name+'($1::text,$2::text,$3::text,$4::text'+tail.join('')+') as result',[...args,...params]);if(result.rows?.length!==1)throw Error('Unavailable');const raw=result.rows[0].result;return typeof raw==='string'?JSON.parse(raw):raw}
  if(action==='media-read'){const r=await rpc('pp_planner_media_read');if(r===null)return fail('not_found',404);if(!exact(r,['page','revision','strokes','photo'])||r.page!==b.page||!revision(r.revision)||!validStrokes(r.strokes)||!validPhoto(r.photo))throw Error('Invalid record');return json(r)}
  if(action==='media-save'){const r=await rpc('pp_planner_media_save',[',$5::bigint',',$6::jsonb',',$7::jsonb'],[b.expected_revision,JSON.stringify(b.strokes),JSON.stringify(b.photo)]);if(r===null)return fail('not_found',404);if(exact(r,['status'])&&r.status==='invalid_payload')return fail('invalid_payload',400);if(exact(r,['status'])&&r.status==='limit')return fail('limit',409);if(!exact(r,['status','revision'])||!revision(r.revision))throw Error('Invalid result');if(r.status==='conflict')return json(r,409);if(r.status!=='saved'||r.revision!==b.expected_revision+1)throw Error('Unconfirmed save');return json(r)}
  if(action==='photo-read'){const r=await rpc('pp_planner_media_asset',[',$5::uuid'],[b.asset_id]);if(r===null)return fail('not_found',404);if(!receipt(r)||!r.ready||r.asset_id!==b.asset_id)throw Error('Invalid receipt');const data=await verifiedObject(env.ASSETS,r);headers.set('Content-Type',r.mime);headers.set('Content-Length',String(data.length));return new Response(data,{status:200,headers})}
  const r=await rpc('pp_planner_media_reserve',[',$5::text',',$6::text',',$7::integer'],[digest,b.mime,bytes.length]);
  if(r===null)return fail('not_found',404);if(exact(r,['status'])&&r.status==='limit')return fail('limit',409);if(!receipt(r)||r.sha256!==digest||r.mime!==b.mime||r.bytes!==bytes.length)throw Error('Invalid receipt');
  if(!r.ready)await env.ASSETS.put(key(r),bytes,{httpMetadata:{contentType:r.mime,cacheControl:'private, no-store'}});
  await verifiedObject(env.ASSETS,r);
  if(!r.ready){const done=await rpc('pp_planner_media_finalize',[',$5::uuid',',$6::text'],[r.asset_id,r.sha256]);if(!exact(done,['asset_id'])||done.asset_id!==r.asset_id)throw Error('Unconfirmed upload')}
  return json({asset_id:r.asset_id});
 }catch{return fail('unavailable',503)}
}
