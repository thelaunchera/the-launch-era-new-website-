import test from "node:test";
import assert from "node:assert/strict";
import {PNG} from "pngjs";
import {handleCardDecorVersionSeed} from "./private-card-decor-seed.mjs";
import {freezeCardDecorations} from "./private-card-decor-snapshot.mjs";
const image=new PNG({width:2,height:2});image.data.fill(0);image.data.set([200,20,30,255],0);
const bytes=PNG.sync.write(image);
const sha=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),v=>v.toString(16).padStart(2,"0")).join("");
const source="originals/catalog/qa.png",destination="originals/card-decor-versions/"+sha+".png";
const manifest={id:"qa",key:source,destination,bytes:bytes.length,mime:"image/png",sha256:sha};
function fixture(){
 const objects=new Map([[source,bytes]]),writes=[],verified=[];
 const meta=k=>objects.has(k)?{etag:"qa-"+k,size:objects.get(k).length,httpMetadata:{contentType:"image/png"}}:null;
 const bucket={head:async k=>meta(k),get:async(k,o)=>{const h=meta(k);assert.equal(o.onlyIf.etagMatches,h.etag);return {...h,body:new ReadableStream(),arrayBuffer:async()=>Uint8Array.from(objects.get(k)).buffer}},put:async(k,b,o)=>{assert.equal(o.onlyIf.etagDoesNotMatch,"*");assert.equal(o.sha256,sha);writes.push(k);if(!objects.has(k))objects.set(k,Uint8Array.from(b));}};
 const query=async(sql,p)=>{if(sql.includes("pp_reserve"))return {rows:[{manifest:[manifest]}]};assert.match(sql,/pp_verify_card_decor_snapshot/);assert.deepEqual(p,["key","ref","qa",sha]);verified.push(p);return {rows:[{ready:true}]}};
 return {objects,writes,verified,bucket,query};
}
test("immutable copy is verified and reused after original is removed",async()=>{const f=fixture();await freezeCardDecorations(f.bucket,f.query,"key","ref",[{id:"qa"}]);assert.deepEqual(f.writes,[destination]);assert.equal(f.verified.length,1);f.objects.delete(source);await freezeCardDecorations(f.bucket,f.query,"key","ref",[{id:"qa"}]);assert.deepEqual(f.writes,[destination]);assert.equal(f.verified.length,2);});
test("corrupt existing version is never overwritten or finalized",async()=>{const f=fixture();const bad=Uint8Array.from(bytes);bad[20]^=1;f.objects.set(destination,bad);await assert.rejects(freezeCardDecorations(f.bucket,f.query,"key","ref",[{id:"qa"}]));assert.equal(f.writes.length,0);assert.equal(f.verified.length,0);});
test("no decoration requires no storage or database work",async()=>{const f=fixture();await freezeCardDecorations(null,null,"key","ref",[]);assert.equal(f.writes.length,0);});

test("protected maintenance copies only approved audit decoration and returns counts only",async()=>{
 const f=fixture(),secret="qa-probe-".repeat(5),env={PP_NEON_TARGET:"production",PP_NEON_READINESS_ENABLED:"true",PP_NEON_PROBE_TOKEN:secret,ASSETS:f.bucket};
 const url="https://downloads.thelaunchera.com/internal/card-decor-version-seed?offset=4";
 let calls=0;
 const queryFactory=()=>async(sql,p)=>{calls++;assert.match(sql,/pp_card_physical_audit_page/);assert.deepEqual(p,[4]);return {rows:[{page:{total:14,items:[{...manifest,kind:"decor",certified:true}]}}]}};
 const make=(method="POST",headers={Authorization:"Bearer "+secret},target=url)=>new Request(target,{method,headers});
 for(const [req,status] of [[make("POST",{}),403],[make("POST",{Authorization:"wrong"}),403],[make("GET"),405],[make("POST",{Authorization:"Bearer "+secret,Origin:"https://thelaunchera.com"}),400],[make("POST",{Authorization:"Bearer "+secret},url+"&key=anything"),400]]){
  assert.equal((await handleCardDecorVersionSeed(req,env,{queryFactory})).status,status);
 }
 assert.equal(calls,0);assert.equal(f.writes.length,0);
 const nonempty=new Request(url,{method:"POST",headers:{Authorization:"Bearer "+secret},body:"x"});
 assert.equal((await handleCardDecorVersionSeed(nonempty,env,{queryFactory})).status,400);
 const misleading=new Request(url,{method:"POST",headers:{Authorization:"Bearer "+secret,"Content-Length":"0"},body:"x"});
 assert.equal((await handleCardDecorVersionSeed(misleading,env,{queryFactory})).status,400);
 assert.equal(calls,0);assert.equal(f.writes.length,0);
 const empty=new Request(url,{method:"POST",headers:{Authorization:"Bearer "+secret,"Content-Length":"0"},body:new ReadableStream({start(c){c.close()}}),duplex:"half"});
 const response=await handleCardDecorVersionSeed(empty,env,{queryFactory});
 assert.equal(response.status,200);assert.deepEqual(await response.json(),{scope:"card-decor-version",offset:4,total:14,verified:1,outcome:"verified"});
 assert.deepEqual(f.writes,[destination]);
 const repeat=await handleCardDecorVersionSeed(make(),env,{queryFactory});
 assert.equal((await repeat.json()).outcome,"reused");assert.equal(f.writes.length,1);
 assert.equal((await handleCardDecorVersionSeed(make(),{...env,PP_NEON_TARGET:"preproduction"},{queryFactory})).status,404);
 const bad=()=>async()=>({rows:[{page:{total:14,items:[{...manifest,kind:"photo",certified:true}]}}]});
 assert.equal((await handleCardDecorVersionSeed(make(),env,{queryFactory:bad})).status,422);
});
