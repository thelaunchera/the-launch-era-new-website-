// Immutable comparison baseline from production Neon inventory, 2026-12-11.
// Metadata only; no buyer token, original contents or signed URL in source.
// Update this baseline deliberately when the current delivery versions change.
export const plannerAuditManifest=Object.freeze([
  {
    "file": "v1/creative_stickers_en.png",
    "bytes": 97644,
    "mime": "image/png",
    "sha256": "50e882e5459850c0949ebfaaf3fc7a1c0fa1288b63bf61d5d5c1f14e6e6b425c"
  },
  {
    "file": "v1/creative_stickers_es.png",
    "bytes": 100594,
    "mime": "image/png",
    "sha256": "7dee1caca88e230ba2566a7409e58f79cfaa75013f2e625b0ed4b0754d9e10ef"
  },
  {
    "file": "v1/everyday_stickers_en.png",
    "bytes": 98891,
    "mime": "image/png",
    "sha256": "74ab5f8ebdb325d6a5fe74780f538cab195f5821de370feff98decbaf0fd6d9b"
  },
  {
    "file": "v1/everyday_stickers_es.png",
    "bytes": 103092,
    "mime": "image/png",
    "sha256": "221592964dd7d945b3a21b558304d420e68b1f319c13be49970e5458c26e2918"
  },
  {
    "file": "v1/money_stickers_en.png",
    "bytes": 101464,
    "mime": "image/png",
    "sha256": "cc85b525f23382f7a3a43f015f590488b2b30329b1a14fc4ece4dea0bb928852"
  },
  {
    "file": "v1/money_stickers_es.png",
    "bytes": 108503,
    "mime": "image/png",
    "sha256": "571c147a12d535e73545bc0a6ede778d7c4bd250907517f464b192a0166c63d9"
  },
  {
    "file": "v1/wellness_stickers_en.png",
    "bytes": 101624,
    "mime": "image/png",
    "sha256": "183d6d6e2da88d27c7d43f44fc5795d69bd75918e6e5bc56893682095a660d94"
  },
  {
    "file": "v1/wellness_stickers_es.png",
    "bytes": 104385,
    "mime": "image/png",
    "sha256": "c2582c3986860f13e84088c6e5c475889a517dd5f5ed3677f46dfcf110f103f9"
  },
  {
    "file": "v2/creative_planner_en.pdf",
    "bytes": 687287,
    "mime": "application/pdf",
    "sha256": "c6408e64e6ebe5f8506429838404109c393a3a966aa427ff6c91f8afaf30a725"
  },
  {
    "file": "v2/creative_planner_es.pdf",
    "bytes": 758734,
    "mime": "application/pdf",
    "sha256": "7138d0605fc14e12c161c3d567295b268bb851e93610ba63a5aa4338a985939a"
  },
  {
    "file": "v2/everyday_planner_en.pdf",
    "bytes": 1551082,
    "mime": "application/pdf",
    "sha256": "c88f4cddd5e0618c57e32bede8488fae550a5bd02e2571d8cea01158f2adc1a8"
  },
  {
    "file": "v2/everyday_planner_es.pdf",
    "bytes": 1606982,
    "mime": "application/pdf",
    "sha256": "9a1d4a59b1b1a696148bacc38313aca1b150a305fbae8eb5e38aa658c86ee9d3"
  },
  {
    "file": "v2/money_planner_en.pdf",
    "bytes": 566216,
    "mime": "application/pdf",
    "sha256": "d4d158e40b630e7cb4482ecbf193d568f8caf9ea65f7907a92ba31cbae15039c"
  },
  {
    "file": "v2/money_planner_es.pdf",
    "bytes": 638803,
    "mime": "application/pdf",
    "sha256": "e24c7527555ee71b2436cdb402fab0ae9fd7bf1c7c0ec0d0169712d76abb5b3f"
  },
  {
    "file": "v2/wellness_planner_en.pdf",
    "bytes": 940567,
    "mime": "application/pdf",
    "sha256": "44b43998b8edcd27a0b34467d8fac0e1b5ee95fda87e06d6b7bd2003ea7a1105"
  },
  {
    "file": "v2/wellness_planner_es.pdf",
    "bytes": 1012582,
    "mime": "application/pdf",
    "sha256": "f90f72310d97fda8bfa15fc6a8ade512dfa6f1d2972c5f0665a70a121fadda6b"
  },
  {
    "file": "wedding-party-planner/v1/wedding-party-planner-digital.pdf",
    "bytes": 565640,
    "mime": "application/pdf",
    "sha256": "0bfc466b4d299dbf4f0b59d71dbbb8b69290a9c4d94759feb080510645d48df1"
  },
  {
    "file": "wedding-party-planner/v1/wedding-party-planner-printable.pdf",
    "bytes": 553619,
    "mime": "application/pdf",
    "sha256": "038438165db7127a74fdc1e0cce6d6079fe7dfffeacf8a1cf7b806f706d0236b"
  }
].map(Object.freeze));
export async function auditPlannerFiles(env,offset){
 if(![0,6,12].includes(offset)||!env.ASSETS)throw Error("invalid_audit");
 const files=plannerAuditManifest.slice(offset,offset+6), results=[];
 for(const item of files){
  let status="audit_error";
  try{
   const key="planner-delivery/"+item.file;
   const head=await env.ASSETS.head(key);
   if(!head)status="missing_object";
   else if(typeof head.etag!=="string"||!head.etag||head.size!==item.bytes||head.httpMetadata?.contentType!==item.mime)status="integrity_mismatch";
   else{
    const object=await env.ASSETS.get(key,{onlyIf:{etagMatches:head.etag}});
    if(!object?.body||object.etag!==head.etag||object.size!==item.bytes||object.httpMetadata?.contentType!==item.mime){
     await object?.body?.cancel();status="integrity_mismatch";
    }else{
     const bytes=await object.arrayBuffer(),prefix=new Uint8Array(bytes);
     const magic=item.mime==="application/pdf"?[37,80,68,70,45]:[137,80,78,71,13,10,26,10];
     const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
     status=bytes.byteLength===item.bytes&&magic.every((v,i)=>prefix[i]===v)&&digest===item.sha256?"verified_physical":"integrity_mismatch";
    }
   }
  }catch{}
  results.push({index:offset+results.length,status});
 }
 const verified=results.filter(x=>x.status==="verified_physical").length;
 return {scope:"planner-files",total:18,offset,checked:results.length,verified,failed:results.length-verified,results,next:offset+6<18?offset+6:null};
}
