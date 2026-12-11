import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {handlePrivatePlannerFile} from "./private-planner-file.mjs";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const token="Q".repeat(43), origin="https://thelaunchera.com";
const name="everyday_planner_en.pdf", key="planner-delivery/v2/"+name;
const data=new TextEncoder().encode("%PDF-1.7\nfixture");
const sha256=Buffer.from(await crypto.subtle.digest("SHA-256",data)).toString("hex");
const request=(file=name,headers={},method="GET")=>new Request("https://downloads.thelaunchera.com/commerce/planner-file?file="+encodeURIComponent(file),{method,headers:{Origin:origin,Authorization:"Bearer "+token,...headers}});
function fixture({asset={key,bytes:data.length,mime:"application/pdf",sha256},bytes=data,head=true,route=asset===null?"denied":"worker"}={}){
 let db=0,reads=0;
 const meta={etag:"fixture",size:data.length,httpMetadata:{contentType:"application/pdf"}};
 const env={PP_NEON_TARGET:"production",PP_PLANNER_FILE_DELIVERY_ENABLED:"true",ASSETS:{
  async head(k){reads++;assert.equal(k,key);return head?meta:null},
  async get(k,options){reads++;assert.equal(k,key);assert.equal(options.onlyIf.etagMatches,"fixture");return {...meta,body:new Response(bytes).body,arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)}}
 }};
 const deps={queryFactory:()=>async(sql,args)=>{db++;assert.match(sql,/pp_private_planner_file_route/);assert.deepEqual(args,[token,name]);return {rows:[{dispatch:route==="worker"?{route,asset}:{route}}]}}};
 return {env,deps,counts:()=>[db,reads]};
}
test("authorized file returns verified attachment with private cache and no storage URL",async()=>{
 const f=fixture(),res=await handlePrivatePlannerFile(request(),f.env,f.deps);
 assert.equal(res.status,200);assert.equal(res.headers.get("content-type"),"application/pdf");
 assert.equal(res.headers.get("cache-control"),"private, no-store");
 assert.equal(res.headers.get("content-disposition"),'attachment; filename="'+name+'"');
 assert.deepEqual(new Uint8Array(await res.arrayBuffer()),data);assert.deepEqual(f.counts(),[1,2]);
});
test("missing, invalid, unowned and revoked credentials do not read R2",async()=>{
 const f=fixture({asset:null});
 assert.equal((await handlePrivatePlannerFile(request(name,{Authorization:""}),f.env,f.deps)).status,401);
 assert.equal((await handlePrivatePlannerFile(request(),f.env,f.deps)).status,404);
 assert.deepEqual(f.counts(),[1,0]);
});
test("wrong path, duplicate parameter, hostile origin and preview are denied",async()=>{
 const f=fixture();
 for(const req of [request("../"+name),request(name,{Origin:"https://other.invalid"}),new Request(request().url+"&file="+name,{headers:request().headers})])
  assert.equal((await handlePrivatePlannerFile(req,f.env,f.deps)).status,404);
 assert.equal((await handlePrivatePlannerFile(request(),{...f.env,PP_NEON_TARGET:"preproduction"},f.deps)).status,503);
 assert.equal((await handlePrivatePlannerFile(request(),{...f.env,PP_PLANNER_FILE_DELIVERY_ENABLED:"false"},f.deps)).status,503);
 assert.deepEqual(f.counts(),[0,0]);
});
test("missing R2 object, corrupt bytes or unexpected key fail closed",async()=>{
 const corrupt=data.slice();corrupt[8]^=1;
 for(const options of [{head:false},{bytes:corrupt},{asset:{key:"wrong",bytes:data.length,mime:"application/pdf",sha256}}]){
  const f=fixture(options),res=await handlePrivatePlannerFile(request(),f.env,f.deps);
  assert.equal(res.status,503);assert.equal((await res.json()).error,"unavailable");
 }
});
test("allowlisted CORS preflight never touches Neon or R2",async()=>{
 const f=fixture(),res=await handlePrivatePlannerFile(request(name,{"Access-Control-Request-Method":"GET","Access-Control-Request-Headers":"authorization"},"OPTIONS"),f.env,f.deps);
 assert.equal(res.status,204);assert.equal(res.headers.get("access-control-allow-origin"),origin);assert.deepEqual(f.counts(),[0,0]);
});

test("only explicitly classified historical credentials may use legacy delivery",async()=>{
 const f=fixture({route:"legacy"}),res=await handlePrivatePlannerFile(request(),f.env,f.deps);
 assert.equal(res.status,404);assert.deepEqual(await res.json(),{error:"legacy_required"});assert.deepEqual(f.counts(),[1,0]);
 const denied=fixture({asset:null}),d=await handlePrivatePlannerFile(request(),denied.env,denied.deps);
 assert.equal(d.status,404);assert.deepEqual(await d.json(),{error:"not_found"});assert.deepEqual(denied.counts(),[1,0]);
 const unexpected=fixture({route:"unexpected"}),u=await handlePrivatePlannerFile(request(),unexpected.env,unexpected.deps);
 assert.equal(u.status,503);assert.deepEqual(unexpected.counts(),[1,0]);
});
