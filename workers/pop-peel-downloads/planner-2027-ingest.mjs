// One owner-approved, byte-exact migration from private GitHub Actions.
// No browser auth changes, no generic upload privilege, no public image response.
export const PATH='/internal/planner-2027-approved-ingest';
export const ROOT='fcb199fba6b9e1aea56b9d673e8c4970c73fdf2e8a98f9d311aaf4d9caae09d3';
export const AUD='pop-peel-planner-2027-exact-import';
// Fingerprint of the configured subject observed in the private GitHub run 48830463527.
export const SUBJECT_SHA='180846515a56860813bbb6e7c0981ec8cc73a92f09c74382a6a7df8354829199';
export const DEADLINE=Date.parse('2026-12-12T00:00:00Z');
const REPO='thelaunchera/business-infrastructure-backup';
const REF='refs/heads/pp-planner-2027-private-original-transfer';
const WORKFLOW=REPO+'/.github/workflows/pp-planner-2027-private-r2-worker.yml@'+REF;
const enc=new TextEncoder(),dec=new TextDecoder();
const hex=b=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('');
const fromHex=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16));
const sha=async b=>new Uint8Array(await crypto.subtle.digest('SHA-256',b));
const b64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0));
export const AUTH_REVISION='20261211-identity-v4';
// Public GitHub issuer key fetched over HTTPS and independently verified in private run 48835214257.
// Only this expiring one-off import trusts this exact key; unknown/rotated keys fail closed.
export const PINNED_ISSUER_KEY=Object.freeze({"kid":"38826b17-6a30-5f9b-b169-8beb8202f723","kty":"RSA","n":"5Manmy-zwsk3wEftXNdKFZec4rSWENW4jTGevlvAcU9z3bgLBogQVvqYLtu9baVm2B3rfe5onadobq8po5UakJ0YsTiiEfXWdST7YI2Sdkvv-hOYMcZKYZ4dFvuSO1vQ2DgEkw_OZNiYI1S518MWEcNxnPU5u67zkawAGsLlmXNbOylgVfBRJrG8gj6scr-sBs4LaCa3kg5IuaCHe1pB-nSYHovGV_z0egE83C098FfwO1dNZBWeo4Obhb5Z-ZYFLJcZfngMY0zJnCVNmpHQWOgxfGikh3cwi4MYrFrbB4NTlxbrQ3bL-rGKR5X318veyDlo8Dyz2KWMobT4wB9U1Q","e":"AQAB"});
export async function verifyImportIdentity(token,{issuerKey=PINNED_ISSUER_KEY,now=Date.now(),subjectSha=SUBJECT_SHA,report=()=>{}}={}){
 let stage='format';
 const deny=()=>{report(stage);return false};
 try{
  if(now>=DEADLINE||typeof token!=='string'||token.length>12000||!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token))return deny();
  const [a,b,s]=token.split('.'),h=JSON.parse(dec.decode(b64(a))),c=JSON.parse(dec.decode(b64(b))),t=Math.floor(now/1000);
  stage='claims';
  if(h.alg!=='RS256'||typeof h.kid!=='string'||h.kid.length>200||c.iss!=='https://token.actions.githubusercontent.com'||c.aud!==AUD||c.repository!==REPO||String(c.repository_id)!=='1487047276'||String(c.repository_owner_id)!=='307695564'||c.repository_visibility!=='private'||c.ref!==REF||c.ref_type!=='branch'||c.workflow_ref!==WORKFLOW||c.event_name!=='push'||typeof c.sub!=='string'||c.sub.length<1||c.sub.length>1024||hex(await sha(enc.encode(c.sub)))!==subjectSha||![c.exp,c.iat,c.nbf].every(Number.isSafeInteger)||c.exp<=t||c.iat>t+30||c.nbf>t+30||c.exp-c.iat>600||c.iat<t-600)return deny();
  stage='key';
  const k=issuerKey;
  if(!k||k.kid!==h.kid||k.kty!=='RSA')return deny();
  if(!k||typeof k.n!=='string'||typeof k.e!=='string'||! /^[A-Za-z0-9_-]+$/.test(k.n)||! /^[A-Za-z0-9_-]+$/.test(k.e))return deny();
  // Import only the verified issuer's RSA public parameters, avoiding provider-specific optional JWK attributes.
  const key=await crypto.subtle.importKey('jwk',{kty:'RSA',n:k.n,e:k.e,alg:'RS256',ext:true,key_ops:['verify']},{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
  stage='signature';
  if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,b64(s),enc.encode(a+'.'+b)))return deny();
  report('verified');return true;
 }catch{return deny()}
}
export async function verifyManifestProof(x,root=ROOT){
 const counts={everyday:30,wellness:35,creative:30,money:32};
 const m=/^planner-2027-(everyday|wellness|creative|money)-([0-9]{2})$/.exec(x.slug||'');
 if(!m||+m[2]<1||+m[2]>counts[m[1]]||!(/^[a-f0-9]{64}$/).test(x.sha||'')||!Number.isSafeInteger(x.size)||x.size<33||x.size>1048576||!Number.isSafeInteger(x.width)||!Number.isSafeInteger(x.height)||x.width<1||x.height<1||x.width>2048||x.height>2048||!Number.isInteger(x.index)||x.index<0||x.index>=127||!Array.isArray(x.proof)||x.proof.length!==7||x.proof.some(p=>!(/^[a-f0-9]{64}$/).test(p)))return false;
 let digest=await sha(enc.encode('pp-planner-2027-v1\n'+x.slug+'\n'+x.sha+'\n'+x.size+'\n'+x.width+'\n'+x.height+'\n')),i=x.index;
 for(const p of x.proof){const other=fromHex(p),combined=new Uint8Array(65);combined[0]=1;combined.set(i%2?other:digest,1);combined.set(i%2?digest:other,33);digest=await sha(combined);i=Math.floor(i/2)}
 return hex(digest)===root;
}
export async function handleApprovedPlannerIngest(req,env,{authorize=verifyImportIdentity,prove=verifyManifestProof,now=Date.now()}={}){
 const u=new URL(req.url);if(u.pathname!==PATH)return null;
 const json=(d,status=200)=>Response.json(d,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
 if(req.method!=='POST'||u.search)return json({error:'method_or_query_denied'},405);
 if(env.PP_NEON_TARGET!=='production'||!env.ASSETS||now>=DEADLINE)return json({error:'unavailable'},503);
 try{
  const token=req.headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9_.-]+)$/)?.[1];
  let stage='format';
  if(!token||!await authorize(token,{now,report:value=>{stage=value}})){
   // Fixed coarse diagnostic codes only; no JWT, claims, key material, or provider response.
   const denied=json({error:'forbidden'},403);
   denied.headers.set('X-PP-Import-Revision',AUTH_REVISION);
   if(token)denied.headers.set('X-PP-Import-Stage',stage);
   return denied;
  }
  const h=n=>req.headers.get(n),number=n=>/^(0|[1-9][0-9]{0,7})$/.test(h(n)||'')?Number(h(n)):NaN;
  const x={slug:h('X-PP-Slug'),sha:h('X-PP-Sha256'),size:number('X-PP-Size'),width:number('X-PP-Width'),height:number('X-PP-Height'),index:number('X-PP-Index'),proof:(h('X-PP-Proof')||'').split('.')};
  if(!await prove(x))return json({error:'not_approved'},403);
  if(h('Content-Type')!=='image/png'||!req.body||(h('Content-Length')!==null&&number('Content-Length')!==x.size))return json({error:'invalid_body'},422);
  const bytes=new Uint8Array(x.size),reader=req.body.getReader();let offset=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;if(offset+value.byteLength>x.size){await reader.cancel();return json({error:'size_mismatch'},422)}bytes.set(value,offset);offset+=value.byteLength}}finally{reader.releaseLock()}
  const v=new DataView(bytes.buffer);if(offset!==x.size||hex(await sha(bytes))!==x.sha||v.getUint32(0)!==0x89504e47||v.getUint32(4)!==0x0d0a1a0a||v.getUint32(8)!==13||v.getUint32(12)!==0x49484452||v.getUint32(16)!==x.width||v.getUint32(20)!==x.height||v.getUint8(25)!==6)return json({error:'byte_mismatch'},422);
  const key='originals/catalog/'+x.slug+'.png';
  const saved=await env.ASSETS.put(key,bytes,{onlyIf:{etagDoesNotMatch:'*'},sha256:x.sha,httpMetadata:{contentType:'image/png'}});
  const object=await env.ASSETS.get(key);
  if(!object||object.size!==x.size||object.httpMetadata?.contentType!=='image/png'){await object?.body?.cancel();return json({error:'destination_conflict'},409)}
  if(hex(await sha(await object.arrayBuffer()))!==x.sha)return json({error:'destination_conflict'},409);
  return json({ok:true,slug:x.slug,r2_key:key,sha256:x.sha,size:x.size,width:x.width,height:x.height,uploaded:!!saved,preview_qa:'pending'});
 }catch{return json({error:'private_import_unavailable'},503)}
}
