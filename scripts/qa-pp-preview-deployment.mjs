import {writeFileSync,appendFileSync} from "node:fs";
const account=process.env.CF_ACCOUNT,token=process.env.CF_TOKEN;
if(!/^[a-f0-9]{32}$/i.test(account||"")||!token)throw Error("Missing Cloudflare credentials");
const stable="https://qa-pp-d1-inventory-20261208-pop-peel-downloads.thelaunchera.workers.dev";
const api="https://api.cloudflare.com/client/v4/accounts/"+account+"/workers/workers/pop-peel-downloads/previews/qa-pp-d1-inventory-20261208/deployments/latest";
const origin="https://qa-pp-d1-inventory-20261208-the-launch-era-new-website.thelaunchera.workers.dev";
const approved=v=>{try{const u=new URL(v.startsWith("https://")?v:"https://"+v);return u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&!u.search&&!u.hash&&u.pathname==="/"&&/^[a-z0-9-]+-pop-peel-downloads\.thelaunchera\.workers\.dev$/.test(u.hostname)?u.origin:null;}catch{return null;}};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const report=[];
async function probe(base,path,opts={}){try{const res=await fetch(base+path,{...opts,redirect:"manual",signal:AbortSignal.timeout(10000)});const data=await res.json().catch(()=>null);return {status:res.status,data,cors:res.headers.get("access-control-allow-origin")};}catch{return {status:0,data:null};}}
function inspect(obj){
 const urls=new Set([stable]),urlFields=[],bindings=[],urlHints=[];
 const allowedNames=["PP_NEON_AUTH_ISSUER","PP_NEON_AUTH_AUDIENCE","PP_NEON_AUTH_JWKS_URL","PP_NEON_DATABASE_URL","PP_NEON_TARGET","PP_STUDIO_D1_PREVIEW_ENABLED","PP_NEON_READINESS_ENABLED","STUDIO_DB","ASSETS"];
 const env=obj?.env||{};
 for(const name of allowedNames)if(Object.hasOwn(env,name))bindings.push(name);
 const walk=(v,path="urls",depth=0)=>{
  if(depth>8)return;
  if(typeof v==="string"){
   const u=approved(v.trim());
   if(u)urls.add(u);
   let host=null;try{const q=new URL(v.startsWith("https://")?v:"https://"+v);if(q.hostname.endsWith(".workers.dev")&&!q.username&&!q.password&&!q.search&&!q.hash&&/^[a-z0-9.-]+$/.test(q.hostname))host=q.hostname;}catch{}
   urlHints.push({field:path,recognized:!!u,hostname:host});
  }else if(Array.isArray(v)){v.forEach((x,i)=>walk(x,path+"["+i+"]",depth+1));}
  else if(v&&typeof v==="object"){for(const [k,x] of Object.entries(v)){const safeKey=/^[a-zA-Z_][a-zA-Z0-9_-]{0,60}$/.test(k)?k:"field";urlFields.push(path+"."+safeKey);walk(x,path+"."+safeKey,depth+1);}}
 };
 walk(obj?.urls);
 const id=typeof obj?.id==="string"&&/^[a-z0-9-]{1,40}$/i.test(obj.id)?obj.id.toLowerCase():null;
 if(id){const u=approved(id+"-pop-peel-downloads.thelaunchera.workers.dev");if(u)urls.add(u);}
 return {urls:[...urls],urlFields,urlHints,bindings,deploymentId:id,d1Matches:env.STUDIO_DB?.database_id==="122690ab-c5c1-4c2e-8838-2898979ccbc5"||env.STUDIO_DB?.id==="122690ab-c5c1-4c2e-8838-2898979ccbc5",mainModule:typeof obj.main_module==="string"&&/^[a-zA-Z0-9_.-]{1,100}$/.test(obj.main_module)?obj.main_module:null};
}
let chosen=null;
for(let attempt=1;attempt<=24;attempt++){
 const res=await fetch(api,{headers:{Authorization:"Bearer "+token},redirect:"error",signal:AbortSignal.timeout(15000)});
 const raw=await res.json().catch(()=>null);
 const meta=inspect(raw?.result||{});
 const row={attempt,metadataHTTP:res.status,metadataSuccess:raw?.success===true,urlFields:meta.urlFields,urlHints:meta.urlHints,deploymentId:meta.deploymentId,mainModule:meta.mainModule,d1Matches:meta.d1Matches,bindingNames:meta.bindings,candidates:[]};
 for(const base of meta.urls){
  const version=await probe(base,"/__pp_d1_preview_version");
  const binding=await probe(base,"/__pp_d1_binding_probe");
  const jwks=await probe(base,"/__pp_d1_jwks_probe");
  const denied=await probe(base,"/studio/api/v1/capacity");
  const cors=await probe(base,"/studio/api/v1/capacity",{method:"OPTIONS",headers:{Origin:origin,"Access-Control-Request-Method":"GET","Access-Control-Request-Headers":"Authorization"}});
  const evidence={base,versionHTTP:version.status,revision:version.data?.service==="pop-peel-downloads-studio-d1-preview"&&version.data?.revision==="pp-d1-preview-20261208-r6"?"r6":"unverified",bindingHTTP:binding.status,bindings:binding.data?.service==="pp-studio-preview-bindings"?binding.data.bindings:null,jwksHTTP:jwks.status,jwksUpstream:jwks.data?.upstreamStatus??null,ed25519:jwks.data?.ed25519Count??null,denialHTTP:denied.status,corsHTTP:cors.status};
  row.candidates.push(evidence);
  if(meta.d1Matches&&evidence.revision==="r6"&&binding.status===200&&binding.data?.ready===true&&jwks.status===200&&jwks.data?.upstreamStatus===200&&jwks.data?.redirect===false&&jwks.data?.ed25519Count>0&&denied.status===403&&denied.data?.error==="admin_authorization_required"&&cors.status===204&&cors.cors===origin)chosen??=base;
 }
 report.push(row);console.log(JSON.stringify(row));
 if(chosen)break;
 if(attempt<24)await wait(10000);
}
writeFileSync("pp-preview-evidence.json",JSON.stringify({chosen,report},null,2));
if(chosen){appendFileSync(process.env.GITHUB_ENV,"PP_VERIFIED_PREVIEW_URL="+chosen+"\n");console.log("Verified Preview URL: "+chosen);}else{console.error("No Preview URL passed all runtime gates");process.exitCode=1;}
