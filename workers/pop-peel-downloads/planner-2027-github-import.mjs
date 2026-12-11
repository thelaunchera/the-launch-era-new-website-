// Single-batch service authorization for the owner-approved private archive.
// Separate from browser admin sessions. No broad GitHub or Cloudflare credentials copied.
import {createPopPeelNeonQuery,registerStudioSticker} from './neon.mjs';
export const MANIFEST_SHA='d21df0b8243a032dca7ff7873ca313167f391282843d1a8b58386c9cb24d3504';
const AUD='pp-planner-2027-private-artwork-import',REPO='thelaunchera/business-infrastructure-backup',REF='refs/heads/pp-planner-2027-private-original-transfer';
const WORKFLOW=REPO+'/.github/workflows/pp-planner-2027-worker-import.yml@'+REF;
const CUTOFF=Date.parse('2026-12-12T05:00:00Z');
const counts=Object.freeze({everyday:30,wellness:35,creative:30,money:32}),uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i,sha=/^[a-f0-9]{64}$/;
const enc=new TextEncoder();
const hex=bytes=>Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
const digest=async bytes=>hex(await crypto.subtle.digest('SHA-256',bytes));
function from64(s){return Uint8Array.from(atob(s),c=>c.charCodeAt(0))}
const jwt64=s=>from64(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'='));
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const exact=(v,keys)=>object(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export async function verifyPlannerGitHubIdentity(token,{http=fetch,now=Date.now()}={}){
 if(now>=CUTOFF||typeof token!=='string'||token.length>8192||!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token))return false;
 try{
  const [a,b,sig]=token.split('.'),h=JSON.parse(new TextDecoder().decode(jwt64(a))),c=JSON.parse(new TextDecoder().decode(jwt64(b))),seconds=Math.floor(now/1000);
  if(h.alg!=='RS256'||typeof h.kid!=='string'||h.kid.length>128||c.iss!=='https://token.actions.githubusercontent.com'||c.aud!==AUD||
    c.repository!==REPO||String(c.repository_id)!=='1487047276'||String(c.repository_owner_id)!=='307695564'||c.repository_visibility!=='private'||
    c.ref!==REF||c.ref_type!=='branch'||c.workflow_ref!==WORKFLOW||c.event_name!=='push'||c.runner_environment!=='github-hosted'||
    !/^[a-f0-9]{40}$/.test(c.sha||'')||!/^[a-f0-9]{40}$/.test(c.workflow_sha||'')||c.workflow_sha!==c.sha||
    !Number.isInteger(c.iat)||!Number.isInteger(c.exp)||c.exp<=seconds||c.iat>seconds+5||seconds-c.iat>300||c.exp-c.iat>600||
    (c.nbf!==undefined&&(!Number.isInteger(c.nbf)||c.nbf>seconds+5)))return false;
  // The signed immutable repository IDs and exact workflow/ref are the authority, not an email or caller-supplied identity.
  const res=await http('https://token.actions.githubusercontent.com/.well-known/jwks',{redirect:'error',headers:{Accept:'application/json'}});
  if(!res.ok)return false;
  const keys=(await res.json()).keys;
  const matches=Array.isArray(keys)?keys.filter(k=>k.kid===h.kid&&k.kty==='RSA'&&(!k.alg||k.alg==='RS256')):[];
  if(matches.length!==1)return false;
  const key=await crypto.subtle.importKey('jwk',matches[0],{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
  return await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,jwt64(sig),enc.encode(a+'.'+b));
 }catch{return false}
}
export async function validatePlannerManifest(raw,expected=MANIFEST_SHA){
 if(typeof raw!=='string'||raw.length>65536||await digest(enc.encode(raw))!==expected)throw Error('manifest');
 const list=JSON.parse(raw);if(!Array.isArray(list)||list.length!==127)throw Error('manifest');
 const ids=new Set(),hashes=new Set(),byEdition={everyday:0,wellness:0,creative:0,money:0};
 const entries=new Map();
 for(const x of list){
  if(!exact(x,['edition','id','title','file','width','height','sha256'])||!Object.hasOwn(counts,x.edition)||!Number.isInteger(x.id)||x.id<1||x.id>counts[x.edition]||typeof x.title!=='string'||!x.title.trim()||x.title.trim().length>180||!sha.test(x.sha256||'')||!Number.isInteger(x.width)||!Number.isInteger(x.height)||x.width<1||x.height<1||x.width>2048||x.height>2048)throw Error('manifest');
  const id=x.edition+'-'+String(x.id).padStart(2,'0');
  if(x.file!==id+'.png'||ids.has(id)||hashes.has(x.sha256))throw Error('manifest');
  ids.add(id);hashes.add(x.sha256);byEdition[x.edition]++;
  entries.set(id,Object.freeze({slug:'planner-2027-'+id,title:x.title.trim(),category:'planner-2027-'+x.edition,collection_id:null,commercial:false,sha256:x.sha256,width:x.width,height:x.height}));
 }
 if(Object.keys(counts).some(e=>byEdition[e]!==counts[e]))throw Error('manifest');
 return entries;
}
async function body(req){
 if(!req.body)throw Error('body');const max=1500000,reader=req.body.getReader(),chunks=[];let n=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>max){await reader.cancel();throw Error('body')}chunks.push(value)}}finally{reader.releaseLock()}
 const bytes=new Uint8Array(n);let at=0;for(const c of chunks){bytes.set(c,at);at+=c.byteLength}
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
export async function handlePlanner2027GitHubImport(request,env,{verify,authorize=verifyPlannerGitHubIdentity,queryFactory=createPopPeelNeonQuery,register=registerStudioSticker,manifestSha=MANIFEST_SHA,now=Date.now()}={}){
 const url=new URL(request.url);if(url.pathname!=='/internal/planner-2027-github-import')return null;
 const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
 const json=(v,status=200)=>Response.json(v,{status,headers}),fail=(error,status)=>json({error},status);
 if(env.PP_NEON_TARGET!=='production'||env.PP_STUDIO_PRICING_ENABLED!=='true'||env.PP_PLANNER_2027_GITHUB_IMPORT_ENABLED!=='true'||now>=CUTOFF||!env.ASSETS||typeof verify!=='function')return fail('not_found',404);
 if(url.search||request.method!=='POST')return fail('not_found',404);
 const token=request.headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/)?.[1];
 if(!token||!await authorize(token,{now}))return fail('forbidden',403);
 if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(request.headers.get('Content-Type')||''))return fail('invalid_payload',415);
 let payload,entry,bytes;
 try{
  payload=await body(request);
  if(!exact(payload,['subject','manifest','asset_id','png_base64'])||!uuid.test(payload.subject||'')||typeof payload.asset_id!=='string'||typeof payload.png_base64!=='string'||payload.png_base64.length>1398104||! /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(payload.png_base64))throw Error('payload');
  entry=(await validatePlannerManifest(payload.manifest,manifestSha)).get(payload.asset_id);if(!entry)throw Error('entry');
  bytes=from64(payload.png_base64);if(bytes.length<33||bytes.length>1048576||await digest(bytes)!==entry.sha256)throw Error('checksum');
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(v.getUint32(0)!==0x89504e47||v.getUint32(4)!==0x0d0a1a0a||v.getUint32(8)!==13||v.getUint32(12)!==0x49484452||v.getUint32(16)!==entry.width||v.getUint32(20)!==entry.height||v.getUint8(25)!==6)throw Error('png');
 }catch{return fail('invalid_or_unapproved_original',422)}
 try{
  // GitHub is the service actor; the existing verified canonical admin must still be allowed.
  const q=await queryFactory(env)('SELECT public.pp_studio_neon_admin_allowed($1::uuid) AS allowed',[payload.subject]);
  if(q.rows?.length!==1||q.rows[0].allowed!==true)return fail('forbidden',403);
  const {slug,title,category,collection_id,commercial,sha256}=entry,size=bytes.length;
  const staging='_incoming/'+payload.subject+'/'+sha256+'.png';
  await env.ASSETS.put(staging,bytes,{onlyIf:{etagDoesNotMatch:'*'},sha256,httpMetadata:{contentType:'image/png'}});
  const checked=await verify({uid:payload.subject,slug,sha256,size},env,json);
  if(!checked.ok)return checked;
  const receipt=await checked.json();
  if(receipt?.ok!==true||receipt.sha256!==sha256||receipt.r2_key!=='originals/catalog/'+slug+'.png'||receipt.size!==size||receipt.width!==entry.width||receipt.height!==entry.height)return fail('verification_failed',503);
  const saved=await register(env,payload.subject,{slug,title,category,collection_id,commercial,sha256,size},receipt);
  if(saved?.ok!==true||saved.public_id!==null||saved.storage_path!=='catalog/'+slug+'.png'||saved.r2_verified!==true||saved.r2_status!=='verified'||saved.bytes!==size||saved.width!==entry.width||saved.height!==entry.height||!uuid.test(saved.sticker_id||''))return fail('registration_failed',503);
  return json(saved);
 }catch(e){const status=e?.code==='23505'?409:e?.code==='42501'?403:503;return fail(status===409?'conflict':status===403?'forbidden':'import_unavailable',status)}
}
