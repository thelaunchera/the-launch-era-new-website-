import {createPopPeelNeonQuery} from './neon.mjs';
import {handlePlannerMedia} from './planner-engine-media.mjs';
import {handlePlannerRelease} from './planner-engine-release.mjs';
import {handlePlannerDeviceSession} from './planner-device-session.mjs';
const origins=new Set(['https://thelaunchera.com','https://www.thelaunchera.com']);
const editions=new Set(['everyday','wellness','creative','money']);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const version='2027.1',max=550000;
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const exact=(v,keys)=>object(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const revision=v=>Number.isSafeInteger(v)&&v>=0;
async function boundedJSON(request){
 const length=request.headers.get('Content-Length');
 if(length!==null&&(!/^\d+$/.test(length)||Number(length)>max))throw Error('body_size');
 const reader=request.body?.getReader();if(!reader)throw Error('body');
 const chunks=[];let total=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>max){await reader.cancel();throw Error('body_size')}chunks.push(value)}}finally{reader.releaseLock()}
 const bytes=new Uint8Array(total);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength}
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
// Existing registered routes. All access is gated; automatic claim has a separate opt-in.
export async function handlePlannerEngine(request,env,{queryFactory=createPopPeelNeonQuery}={}){
 const deviceSession=await handlePlannerDeviceSession(request,env,{queryFactory});if(deviceSession)return deviceSession;
 const url=new URL(request.url),action=url.pathname==='/commerce/planner-engine/read'?'read':url.pathname==='/commerce/planner-engine/save'?'save':null;
 if(!action){const release=await handlePlannerRelease(request,env,{queryFactory});return release||handlePlannerMedia(request,env,{queryFactory})}
 const headers=new Headers({'Cache-Control':'private, no-store','Vary':'Origin','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});
 const json=(data,status=200)=>Response.json(data,{status,headers}),fail=(error,status)=>json({error},status);
 const origin=request.headers.get('Origin');
 if(!origins.has(origin))return fail('not_found',404);
 headers.set('Access-Control-Allow-Origin',origin);
 headers.set('Access-Control-Allow-Methods','POST, OPTIONS');
 headers.set('Access-Control-Allow-Headers','Authorization, Content-Type');
 if(request.method==='OPTIONS'){
  if(request.headers.get('Access-Control-Request-Method')!=='POST'||!(request.headers.get('Access-Control-Request-Headers')||'').split(',').every(x=>['','authorization','content-type'].includes(x.trim().toLowerCase())))return fail('not_found',404);
  return new Response(null,{status:204,headers});
 }
 if(request.method!=='POST')return fail('method_not_allowed',405);
 if(env.PP_NEON_TARGET!=='production'||env.PP_PLANNER_ENGINE_ENABLED!=='true')return fail('unavailable',503);
 if(url.search)return fail('not_found',404);
 const token=request.headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
 if(!token)return fail('authorization_required',401);
 if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(request.headers.get('Content-Type')||''))return fail('invalid_payload',400);
 let body;
 try{body=await boundedJSON(request)}catch(e){return fail('invalid_payload',e.message==='body_size'?413:400)}
 if(!exact(body,action==='read'?['edition','version']:['edition','version','instance_id','expected_revision','payload'])||!editions.has(body.edition)||body.version!==version)return fail('invalid_payload',400);
 if(action==='save'&&(typeof body.instance_id!=='string'||!uuid.test(body.instance_id)||!revision(body.expected_revision)||body.expected_revision>=Number.MAX_SAFE_INTEGER||!exact(body.payload,['preferences','pages'])||!object(body.payload.preferences)||!object(body.payload.pages)))return fail('invalid_payload',400);
 try{
  const query=queryFactory(env);
  const args=[token,body.edition,version];
  const statement=action==='read'?(env.PP_PLANNER_ENGINE_CLAIM_ENABLED==='true'&&env.PP_PLANNER_INCLUDED_STICKERS_ENABLED==='true'?'select public.pp_planner_engine_claim($1::text,$2::text,$3::text) as result':'select public.pp_planner_engine_read($1::text,$2::text,$3::text) as result'):'select public.pp_planner_engine_save($1::text,$2::text,$3::text,$4::uuid,$5::bigint,$6::jsonb) as result';
  if(action==='save')args.push(body.instance_id,body.expected_revision,JSON.stringify(body.payload));
  const result=await query(statement,args);
  if(result.rows?.length!==1)return fail('unavailable',503);
  const raw=result.rows[0].result,record=typeof raw==='string'?JSON.parse(raw):raw;
  if(record===null)return fail('not_found',404);
  if(action==='read'){
   if(!exact(record,['instance_id','edition','version','revision','payload'])||typeof record.instance_id!=='string'||!uuid.test(record.instance_id)||record.edition!==body.edition||record.version!==version||!revision(record.revision)||(record.revision===0?record.payload!==null:!exact(record.payload,['preferences','pages'])))return fail('unavailable',503);
   return json(record);
  }
  if(exact(record,['status'])&&record.status==='invalid_payload')return fail('invalid_payload',400);
  if(!exact(record,['status','revision'])||!revision(record.revision))return fail('unavailable',503);
  if(record.status==='conflict')return json(record,409);
  if(record.status==='saved'&&record.revision===body.expected_revision+1)return json(record);
  return fail('unavailable',503);
 }catch{return fail('unavailable',503)}
}
