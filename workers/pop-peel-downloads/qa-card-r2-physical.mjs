// Explicit, noncommercial physical storage QA. No database, deployment, or customer operations.
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createHash,randomUUID} from "node:crypto";
import {spawnSync} from "node:child_process";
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
function wrangler(args){
 const p=spawnSync("npx",["--no-install","wrangler","r2","object",...args,"--remote"],{encoding:"utf8",timeout:60000});
 if(p.status!==0)throw Error("R2 operation failed: "+args[0]+" (exit "+p.status+")");
}
const uploaded=[];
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
   const key=prefix+f.name,target=bucket+"/"+key,download=join(dir,"readback-"+f.name);
   if(!/^_qa\/card-club\/[0-9a-f-]{36}\/qa-card-(original|preview)-(en|es)\.(png|jpg)$/.test(key))throw Error("Unexpected QA key");
   // Random run prefix isolates every object from commercial paths and previous runs.
   uploaded.push(target);
   wrangler(["put",target,"--file",join(dir,f.name),"--content-type",f.mime,"--cache-control","private, no-store"]);
   wrangler(["get",target,"--file",download]);
   const actual=readFileSync(download);
   if(actual.length!==f.bytes||hash(actual)!==f.sha256)throw Error("Physical checksum mismatch: "+f.name);
   console.log("Verified physical R2: "+f.name+" "+f.bytes+" bytes "+f.sha256);
  }
  console.log("PHYSICAL R2 READBACK 4/4 PASSED");
 }else console.log("LOCAL IMAGE GENERATION 4/4 PASSED; no remote operation");
}finally{
 let cleanupFailed=false;
 for(const target of uploaded){try{wrangler(["delete",target]);}catch{cleanupFailed=true;console.error("QA cleanup failed: "+target);}}
 rmSync(dir,{recursive:true,force:true});
 if(cleanupFailed)throw Error("QA cleanup incomplete");
}
