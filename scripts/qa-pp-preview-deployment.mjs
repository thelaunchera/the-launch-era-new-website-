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
function inspect(obj){const urls=new Set([stable]),structure=[],bindings=new Set();function walk(v,p="result",depth=0){if(depth>10)return;if(Array.isArray(v)){for(const item of v)walk(item,p+"[]",depth+1);return;}if(v&&typeof v==="object"){if(typeof v.name==="string"&&/^(PP_NEON_AUTH_ISSUER|PP_NEON_AUTH_AUDIENCE|PP_NEON_AUTH_JWKS_URL|PP_NEON_DATABASE_URL|PP_NEON_TARGET|PP_STUDIO_D1_PREVIEW_ENABLED|STUDIO_DB|ASSETS)$/.test(v.name))bindings.add(v.name);for(const [k,x] of Object.entries(v)){if(/secret|password|token|credential|environment_variables/i.test(k))continue;if(/^[A-Za-z_][A-Za-z0-9_-]{0,60}$/.test(k))structure.push(p+"."+k);if(typeof x==="string"&&/url|hostname|alias|domain/i.test(k)){const u=approved(x);if(u)urls.add(u);}else if(typeof x==="object")walk(x,p+"."+k,depth+1);}}else if(typeof v==="string"&&/url|hostname|alias|domain/i.test(p)){const u=approved(v);if(u)urls.add(u);}}walk(obj);return {urls:[...urls],structure:[...new Set(structure)].slice(0,100),bindings:[...bindings]};}
let chosen=null;
for(let attempt=1;attempt<=24;attempt++){
 const res=await fetch(api,{headers:{Authorization:"Bearer "+token},redirect:"error",signal:AbortSignal.timeout(15000)});
 const raw=await res.json().catch(()=>null);
 const meta=inspect(raw?.result||{});
 const row={attempt,metadataHTTP:res.status,metadataSuccess:raw?.success===true,structure:meta.structure,bindingNames:meta.bindings,candidates:[]};
 for(const base of meta.urls){
  const version=await probe(base,"/__pp_d1_preview_version");
  const binding=await probe(base,"/__pp_d1_binding_probe");
  const jwks=await probe(base,"/__pp_d1_jwks_probe");
  const denied=await probe(base,"/studio/api/v1/capacity");
  const cors=await probe(base,"/studio/api/v1/capacity",{method:"OPTIONS",headers:{Origin:origin,"Access-Control-Request-Method":"GET","Access-Control-Request-Headers":"Authorization"}});
  const evidence={base,versionHTTP:version.status,revision:version.data?.service==="pop-peel-downloads-studio-d1-preview"&&version.data?.revision==="pp-d1-preview-20261208-r6"?"r6":"unverified",bindingHTTP:binding.status,bindings:binding.data?.service==="pp-studio-preview-bindings"?binding.data.bindings:null,jwksHTTP:jwks.status,jwksUpstream:jwks.data?.upstreamStatus??null,ed25519:jwks.data?.ed25519Count??null,denialHTTP:denied.status,corsHTTP:cors.status};
  row.candidates.push(evidence);
  if(evidence.revision==="r6"&&binding.status===200&&binding.data?.ready===true&&jwks.status===200&&jwks.data?.upstreamStatus===200&&jwks.data?.redirect===false&&jwks.data?.ed25519Count>0&&denied.status===403&&denied.data?.error==="admin_authorization_required"&&cors.status===204&&cors.cors===origin)chosen??=base;
 }
 report.push(row);console.log(JSON.stringify(row));
 if(chosen)break;
 if(attempt<24)await wait(10000);
}
writeFileSync("pp-preview-evidence.json",JSON.stringify({chosen,report},null,2));
if(chosen){appendFileSync(process.env.GITHUB_ENV,"PP_VERIFIED_PREVIEW_URL="+chosen+"\n");console.log("Verified Preview URL: "+chosen);}else{console.error("No Preview URL passed all runtime gates");process.exitCode=1;}
