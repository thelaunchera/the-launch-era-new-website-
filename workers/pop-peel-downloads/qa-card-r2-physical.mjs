// Explicit, noncommercial physical storage QA. No database, deployment, or customer operations.
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createHash,randomUUID} from "node:crypto";
import {PNG} from "pngjs";
import jpeg from "jpeg-js";
const remote=process.argv.includes("--remote");
const dir=mkdtempSync(join(tmpdir(),"pp-card-qa-"));
const prefix="_qa/card-club/"+randomUUID()+"/";
const bucket="pop-peel-assets";
const hash=b=>createHash("sha256").update(b).digest("hex");
const fixtures=[
 ["qa-card-original-en.png","image/png",12345],
 ["qa-card-original-es.jpg","image/jpeg",23456],
 ["qa-card-preview-en.jpg","image/jpeg",34567],
 ["qa-card-preview-es.jpg","image/jpeg",45678]
];
function make(mime,seed){
 const width=256,height=256,data=Buffer.alloc(width*height*4);
 for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;data[i]=i%4===3?255:seed>>>24;}
 return mime==="image/png"?PNG.sync.write({width,height,data}):jpeg.encode({width,height,data},90).data;
}
// Use the documented Cloudflare R2 REST object API with existing authorized credentials.
async function objectRequest(method,key,body,mime){
 if(!/^_qa\/card-club\/[0-9a-f-]{36}\/qa-card-(original|preview)-(en|es)\.(png|jpg)$/.test(key))throw Error("Unexpected QA key");
 const account=process.env.CLOUDFLARE_ACCOUNT_ID;
 if(!/^[0-9a-f]{32}$/i.test(account||""))throw Error("Invalid Cloudflare account configuration");
 const url="https://api.cloudflare.com/client/v4/accounts/"+account+"/r2/buckets/"+bucket+"/objects/"+key.split("/").map(encodeURIComponent).join("/");
 const headers={Authorization:"Bearer "+process.env.CLOUDFLARE_API_TOKEN};
 if(method==="PUT"){headers["Content-Type"]=mime;headers["Cache-Control"]="private, no-store";}
 let response;
 try{response=await fetch(url,{method,headers,body,redirect:"error",signal:AbortSignal.timeout(30000)});}catch{throw Error("R2 "+method+" transport failure");}
 if(method==="DELETE"&&response.status===404)return null;
 if(!response.ok){
  const result=await response.json().catch(()=>null);
  const codes=(Array.isArray(result?.errors)?result.errors:[]).map(e=>e.code).filter(Number.isSafeInteger).slice(0,8);
  throw Error("R2 "+method+" HTTP "+response.status+(codes.length?" Cloudflare codes "+codes.join(","):""));
 }
 if(method==="GET")return Buffer.from(await response.arrayBuffer());
 await response.arrayBuffer();return null;
}
const uploaded=[];
let primaryError=null;
try{
 const hashes=new Set(),manifest=[];
 for(const [name,mime,seed] of fixtures){
  const bytes=make(mime,seed),sha=hash(bytes);
  if(bytes.length<10000||bytes.length>1048576||hashes.has(sha))throw Error("Invalid QA fixture");
  hashes.add(sha);const local=join(dir,name);writeFileSync(local,bytes);
  const decoded=mime==="image/png"?PNG.sync.read(bytes):jpeg.decode(bytes);
  if(decoded.width!==256||decoded.height!==256)throw Error("Image decode mismatch");
  manifest.push({name,mime,bytes:bytes.length,sha256:sha});
 }
 console.log(JSON.stringify({mode:remote?"physical R2":"local fixtures only",fixtures:manifest},null,2));
 if(remote){
  if(process.env.PP_CARD_R2_QA_APPROVED!=="true")throw Error("Explicit QA approval required");
  if(!process.env.CLOUDFLARE_ACCOUNT_ID||!process.env.CLOUDFLARE_API_TOKEN)throw Error("Cloudflare access unavailable");
  for(const f of manifest){
   const key=prefix+f.name;
   if(!/^_qa\/card-club\/[0-9a-f-]{36}\/qa-card-(original|preview)-(en|es)\.(png|jpg)$/.test(key))throw Error("Unexpected QA key");
   // A failed PUT may be ambiguous; track only our unique, reserved QA object.
   uploaded.push(key);
   await objectRequest("PUT",key,readFileSync(join(dir,f.name)),f.mime);
   const actual=await objectRequest("GET",key);
   if(actual.length!==f.bytes||hash(actual)!==f.sha256)throw Error("Physical checksum mismatch: "+f.name);
   console.log("Verified physical R2: "+f.name+" "+f.bytes+" bytes "+f.sha256);
  }
  console.log("PHYSICAL R2 READBACK 4/4 PASSED");
 }else console.log("LOCAL IMAGE GENERATION 4/4 PASSED; no remote operation");
}catch(e){primaryError=e;console.error("QA primary failure: "+e.message);throw e;}
finally{
 let cleanupFailed=false;
 for(const key of uploaded){try{await objectRequest("DELETE",key);console.log("QA object removed: "+key);}catch(e){cleanupFailed=true;console.error("QA cleanup failed: "+key+" — "+e.message);}}
 rmSync(dir,{recursive:true,force:true});
 if(cleanupFailed&&!primaryError)throw Error("QA cleanup incomplete");
}
