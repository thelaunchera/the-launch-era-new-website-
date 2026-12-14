import {createPopPeelNeonQuery} from './neon.mjs';
import {authenticatedAdmin} from './studio-neon-admin-auth.mjs';

const origins=new Set(['https://thelaunchera.com','https://www.thelaunchera.com']);
const editions=new Set(['everyday','wellness','creative','money']);
const version='2027.1';
const tokenPattern=/^[A-Za-z0-9_-]{43}$/;
const hashPattern=/^[a-f0-9]{64}$/;
const encoder=new TextEncoder();

const exact=(value,keys)=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key));
const base64url=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const hex=bytes=>Array.from(new Uint8Array(bytes),byte=>byte.toString(16).padStart(2,'0')).join('');
const cookieName=edition=>'__Host-pp_planner_'+edition;
const cookieValue=(request,edition)=>{
 const name=cookieName(edition)+'=';
 for(const part of (request.headers.get('Cookie')||'').split(';')){
  const value=part.trim();
  if(value.startsWith(name))return value.slice(name.length);
 }
 return '';
};
const setCookie=(edition,value,maxAge=15552000)=>`${cookieName(edition)}=${value}; Path=/; Max-Age=${maxAge}; Secure; HttpOnly; SameSite=Strict; Priority=High`;

async function sha256(value){return hex(await crypto.subtle.digest('SHA-256',encoder.encode(value)))}
async function accessToken(secret,deviceToken){
 const key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return base64url(new Uint8Array(await crypto.subtle.sign('HMAC',key,encoder.encode('pp-planner-device-v1:'+deviceToken))));
}
async function boundedJSON(request){
 const length=request.headers.get('Content-Length');
 if(length!==null&&(!/^\d+$/.test(length)||Number(length)>512))throw Error();
 const reader=request.body?.getReader();if(!reader)throw Error();
 const chunks=[];let total=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>512){await reader.cancel();throw Error()}chunks.push(value)}}finally{reader.releaseLock()}
 const bytes=new Uint8Array(total);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength}
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}

export async function handlePlannerDeviceSession(request,env,{queryFactory=createPopPeelNeonQuery,authorize=authenticatedAdmin}={}){
 const url=new URL(request.url);
 const admin=url.pathname==='/commerce/planner-engine/admin-session';
 if(!admin&&url.pathname!=='/commerce/planner-engine/session')return null;
 const headers=new Headers({'Cache-Control':'private, no-store','Vary':'Origin','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});
 const json=(body,status=200)=>Response.json(body,{status,headers});
 const origin=request.headers.get('Origin');
 if(!origins.has(origin)||url.search)return json({error:'not_found'},404);
 headers.set('Access-Control-Allow-Origin',origin);
 headers.set('Access-Control-Allow-Credentials','true');
 headers.set('Access-Control-Allow-Methods',admin?'POST, OPTIONS':'POST, DELETE, OPTIONS');
 headers.set('Access-Control-Allow-Headers','Authorization, Content-Type');
 if(request.method==='OPTIONS'){
  const method=request.headers.get('Access-Control-Request-Method');
  const requested=(request.headers.get('Access-Control-Request-Headers')||'').split(',').map(value=>value.trim().toLowerCase());
  if(!(admin?['POST']:['POST','DELETE']).includes(method)||!requested.every(value=>['','authorization','content-type'].includes(value)))return json({error:'not_found'},404);
  return new Response(null,{status:204,headers});
 }
 if(!(admin?['POST']:['POST','DELETE']).includes(request.method))return json({error:'method_not_allowed'},405);
 if(env.PP_NEON_TARGET!=='production'||env.PP_PLANNER_ENGINE_ENABLED!=='true'||env.PP_PLANNER_ENGINE_CLAIM_ENABLED!=='true'||env.PP_PLANNER_DEVICE_SESSION_ENABLED!=='true'||typeof env.DOWNLOAD_SIGNING_SECRET!=='string'||env.DOWNLOAD_SIGNING_SECRET.length<32)return json({error:'unavailable'},503);
 if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(request.headers.get('Content-Type')||''))return json({error:'invalid_payload'},400);
 let body;
 try{body=await boundedJSON(request)}catch{return json({error:'invalid_payload'},400)}
 if(!exact(body,['edition','version'])||!editions.has(body.edition)||body.version!==version)return json({error:'invalid_payload'},400);
 const purchase=request.headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1]||'';
 try{
  if(admin){
   if(env.PP_STUDIO_PRICING_ENABLED!=='true'||env.PP_PLANNER_ADMIN_ENABLED!=='true')return json({error:'unavailable'},503);
   if(!await authorize(request,undefined,env,queryFactory))return json({error:'forbidden'},403);
   const part=request.headers.get('Authorization')?.match(/^Bearer [-_A-Za-z0-9]+\.([-_A-Za-z0-9]+)\.[-_A-Za-z0-9]+$/)?.[1];
   let subject;try{subject=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(part.length/4)*4,'=')),c=>c.charCodeAt(0)))).sub}catch{return json({error:'forbidden'},403)}
   if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(subject||''))return json({error:'forbidden'},403);
   const access=base64url(crypto.getRandomValues(new Uint8Array(32)));
   const result=await queryFactory(env)('select public.pp_planner_admin_session_issue($1::uuid,$2::text,$3::text,$4::text) as result',[subject,body.edition,version,await sha256(access)]);
   const raw=result.rows?.[0]?.result,record=typeof raw==='string'?JSON.parse(raw):raw;
   if(!exact(record,['edition','version','expires_at'])||record.edition!==body.edition||record.version!==version||typeof record.expires_at!=='string')return json({error:'forbidden'},403);
   return json({edition:body.edition,version,access_token:access,expires_at:record.expires_at});
  }
  const query=queryFactory(env);
  if(request.method==='DELETE'){
   const device=cookieValue(request,body.edition);
   if(tokenPattern.test(device))await query('select public.pp_planner_device_session_revoke($1::text,$2::text,$3::text) as result',[await sha256(device),body.edition,version]);
   headers.append('Set-Cookie',setCookie(body.edition,'',0));
   return new Response(null,{status:204,headers});
  }
  let device=cookieValue(request,body.edition),access;
  if(purchase){
   device=base64url(crypto.getRandomValues(new Uint8Array(32)));
   access=await accessToken(env.DOWNLOAD_SIGNING_SECRET,device);
   const sessionHash=await sha256(device),accessHash=await sha256(access);
   if(!hashPattern.test(sessionHash)||!hashPattern.test(accessHash))throw Error();
   const result=await query('select public.pp_planner_device_session_issue($1::text,$2::text,$3::text,$4::text,$5::text) as result',[purchase,body.edition,version,sessionHash,accessHash]);
   const raw=result.rows?.[0]?.result,record=typeof raw==='string'?JSON.parse(raw):raw;
   if(!exact(record,['edition','version','expires_at'])||record.edition!==body.edition||record.version!==version||typeof record.expires_at!=='string')return json({error:'not_found'},404);
   headers.append('Set-Cookie',setCookie(body.edition,device));
   return json({edition:body.edition,version,access_token:access,expires_at:record.expires_at});
  }
  if(!tokenPattern.test(device))return json({error:'authorization_required'},401);
  access=await accessToken(env.DOWNLOAD_SIGNING_SECRET,device);
  const result=await query('select public.pp_planner_device_session_resume($1::text,$2::text,$3::text,$4::text) as result',[await sha256(device),await sha256(access),body.edition,version]);
  const raw=result.rows?.[0]?.result,record=typeof raw==='string'?JSON.parse(raw):raw;
  if(!exact(record,['edition','version','expires_at'])||record.edition!==body.edition||record.version!==version||typeof record.expires_at!=='string'){
   headers.append('Set-Cookie',setCookie(body.edition,'',0));
   return json({error:'authorization_required'},401);
  }
  headers.append('Set-Cookie',setCookie(body.edition,device));
  return json({edition:body.edition,version,access_token:access,expires_at:record.expires_at});
 }catch{return json({error:'unavailable'},503)}
}
