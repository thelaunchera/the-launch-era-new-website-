import {createHash} from "node:crypto";
// Read-only live email visual checks. No customer email, no asset mutation.
import assert from "node:assert/strict";
const root="https://downloads.thelaunchera.com/email-visuals/";
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const magic=(type,body)=>type==="image/png"?body.subarray(0,8).toString("hex")==="89504e470d0a1a0a":type==="image/webp"?body.subarray(8,12).toString()==="WEBP":type==="image/jpeg"?body.subarray(0,3).toString("hex")==="ffd8ff":false;
async function image(path){
 for(let i=0;i<5;i++){
  const r=await fetch(root+path+"?v=20261212",{headers:{Accept:"image/png,image/webp,image/jpeg"},redirect:"error",signal:AbortSignal.timeout(15000)});
  const type=r.headers.get("content-type")?.split(";")[0],body=Buffer.from(await r.arrayBuffer());
  console.log("Public image",path,"HTTP",r.status,"type",type,"bytes",body.length);
  if(r.ok&&magic(type,body)&&body.length>33&&(!process.argv.includes("--require-generated")||type!=="image/webp")){console.log("Public image SHA-256",path,createHash("sha256").update(body).digest("hex"));return;}
  if(!r.ok&&body.length<512)console.log("Safe error code",body.toString().match(/"error"\s*:\s*"([a-z_]+)"/)?.[1]||"not_json");
  if(i<4)await sleep(3000);
 }
 throw Error("Public image not certified: "+path);
}
for(const id of ["card-gift-es","mini-planner-es","purchase-en","creative-notion-es","followup-day1-en"])for(const role of ["logo","hero"])await image(id+"/"+role);
const admin=await fetch(root+"admin",{headers:{Origin:"https://thelaunchera.com"},signal:AbortSignal.timeout(15000)});
assert.equal(admin.status,403,"anonymous admin forbidden");
const unknown=await fetch(root+"file/"+"0".repeat(64)+".png",{signal:AbortSignal.timeout(15000)});
assert.equal(unknown.status,404,"unregistered asset inaccessible");
console.log("Live email assets certified; zero email or upload actions.");
