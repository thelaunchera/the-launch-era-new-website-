// Read-only Cloudflare metadata certification. Never print provider payloads or values.
const requiredNames=['ASSETS','PP_NEON_DATABASE_URL','PP_NEON_PROBE_TOKEN','STRIPE_LIVE_SECRET_KEY','STRIPE_WEBHOOK_SECRET','RESEND_API_KEY','DOWNLOAD_SIGNING_SECRET'];
export const requiredProductionBindings=Object.freeze(requiredNames);
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const validBinding=x=>x&&typeof x.name==='string'&&typeof x.type==='string';
export async function readCertifiedMetadata({url,headers,kind,baseline=[],version,fetcher=fetch,sleep=delay,log=console.log,attempts=9}){
 if(!['settings','version'].includes(kind))throw Error('Invalid metadata kind');
 for(let i=0;i<attempts;i++){
  let reason='request unavailable';
  try{
   const response=await fetcher(url,{headers,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
   reason='HTTP '+response.status;
   if(response.ok){
    const payload=await response.json().catch(()=>null),result=payload?.result;
    const bindings=kind==='settings'?result?.bindings:result?.resources?.bindings;
    if(payload?.success!==true)reason='API result not certified';
    else if(kind==='version'&&result?.id!==version)reason='version identity mismatch';
    else if(!Array.isArray(bindings)||!bindings.every(validBinding))reason='binding inventory unavailable';
    else{
     const missing=requiredNames.filter(n=>!bindings.some(x=>x.name===n));
     const absent=baseline.filter(x=>!bindings.some(y=>y.name===x.name&&y.type===x.type));
     if(!missing.length&&!absent.length&&new Set(bindings.map(x=>x.name)).size===bindings.length){
      log(kind+' metadata certified on attempt '+(i+1)+'; '+bindings.length+' binding names/types verified');
      return {result,bindings};
     }
     reason='required bindings missing '+(missing.join(', ')||'none')+'; prior binding names/types missing '+absent.length;
    }
   }
   if(response.status===401||response.status===403){log(kind+' metadata authorization rejected: HTTP '+response.status);return null}
  }catch{}
  log(kind+' metadata attempt '+(i+1)+'/'+attempts+': '+reason);
  if(i+1<attempts)await sleep(Math.min(15000,2000*2**i));
 }
 return null;
}

// The existing owner preview recipient may be a dashboard-managed text binding.
// Keep its value out of source and logs; upload uses --keep-vars and verifies prior name/type.
export function unrecognizedProductionBindings(bindings,declared){
 return bindings.filter(x=>x.type!=='secret_text'&&x.name!=='ASSETS'&&!(x.type==='plain_text'&&(x.name==='PP_MARKETING_PREVIEW_EMAIL'||(typeof declared[x.name]==='string'&&Object.hasOwn(declared,x.name)))));
}
