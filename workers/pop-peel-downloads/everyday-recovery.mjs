import {createPopPeelNeonQuery} from './neon.mjs';
import {renderEverydayRecovery} from './email-visuals.mjs';
const origins=new Set(['https://thelaunchera.com','https://www.thelaunchera.com']);
const route='/commerce/everyday/recover';
const enc=new TextEncoder(),token=/^[A-Za-z0-9_-]{43}$/,uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const generic={received:true};
async function fingerprint(secret,scope,value){
 const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode('pp-everyday-recovery:v1:'+scope+':'+value))),b=>b.toString(16).padStart(2,'0')).join('');
}
async function boundedJSON(request){
 const reader=request.body?.getReader();if(!reader)throw Error();
 let length=0;const chunks=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>1024){await reader.cancel();throw Error()}chunks.push(value)}}finally{reader.releaseLock()}
 const bytes=new Uint8Array(length);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length}
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
const asObject=x=>typeof x==='string'?JSON.parse(x):x;
export async function handleEverydayRecovery(request,env,{queryFactory=createPopPeelNeonQuery,http=fetch,waitUntil}={}){
 const u=new URL(request.url);if(u.pathname!==route)return null;
 const headers={'Cache-Control':'private, no-store','Vary':'Origin','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
 const reply=(data,status=200)=>Response.json(data,{status,headers}),origin=request.headers.get('Origin');
 if(!origins.has(origin)||u.search)return reply({error:'not_found'},404);
 Object.assign(headers,{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type'});
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(request.method!=='POST')return reply({error:'method_not_allowed'},405);
 if(env.PP_NEON_TARGET!=='production'||env.PP_EVERYDAY_RECOVERY_ENABLED!=='true'||!env.PP_NEON_DATABASE_URL||!/^re_/.test(env.RESEND_API_KEY||'')||typeof env.DOWNLOAD_SIGNING_SECRET!=='string'||env.DOWNLOAD_SIGNING_SECRET.length<32)return reply({error:'unavailable'},503);
 if(request.headers.get('Content-Type')?.split(';')[0]!=='application/json')return reply({error:'invalid_request'},400);
 let b;try{b=await boundedJSON(request)}catch{return reply({error:'invalid_request'},400)}
 if(!b||Object.keys(b).length!==2||typeof b.email!=='string'||!['en','es'].includes(b.locale))return reply({error:'invalid_request'},400);
 const email=b.email.trim().toLowerCase();
 if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return reply({error:'invalid_request'},400);
 const ip=request.headers.get('CF-Connecting-IP');if(!ip||ip.length>64)return reply(generic);
 async function deliver(){
  let q,attempt=null,provider=null,status='unknown';
  try{
   q=queryFactory(env);
   const record=asObject((await q('select public.pp_everyday_recovery_request($1::text,$2::text,$3::text) as data',[email,await fingerprint(env.DOWNLOAD_SIGNING_SECRET,'email',email),await fingerprint(env.DOWNLOAD_SIGNING_SECRET,'ip',ip)])).rows?.[0]?.data);
   if(!record||!uuid.test(record.attempt_id||'')||!Array.isArray(record.links)||!record.links.length||record.links.length>10||record.links.some(x=>!token.test(x.proof||'')||!/^\d{4}-\d{2}-\d{2}$/.test(x.date||'')))return;
   attempt=record.attempt_id;
   const links=record.links.map(x=>({date:x.date,url:'https://thelaunchera.com/pop-and-peel/planners/everyday/#'+x.proof}));
   const {subject,html,text}=await renderEverydayRecovery(q,b.locale,links);
   const result=await http('https://api.resend.com/emails',{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'pp-everyday-recovery/'+attempt},body:JSON.stringify({from:'Pop & Peel Studio <hello@thelaunchera.com>',to:[email],reply_to:'hello@thelaunchera.com',subject,html,text})});
   if(!result.ok){status=result.status>=400&&result.status<500?'failed':'unknown';return;}
   provider=(await result.json()).id;
   if(/^[A-Za-z0-9_-]{8,128}$/.test(provider||''))status='accepted';else provider=null;
  }catch{}finally{if(attempt&&q)try{await q('select public.pp_everyday_recovery_mark($1::uuid,$2::text,$3::text) as ok',[attempt,status,status==='accepted'?provider:null])}catch{}}
 }
 // Never expose match, count, credentials or provider status to the caller.
 if(typeof waitUntil==='function')waitUntil(deliver());else await deliver();
 return reply(generic);
}
