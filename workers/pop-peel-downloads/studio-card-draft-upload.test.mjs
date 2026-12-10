import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {PNG} from "pngjs";
import jpeg from "jpeg-js";
import {handleStudioCardDraftUpload,handleStudioCardPublish,handleStudioCardReplacement} from "./studio-card-draft-upload.mjs";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const subject="12345678-1234-4234-8234-123456789abc";
const jwt="x."+Buffer.from(JSON.stringify({sub:subject})).toString("base64url")+".x";
const pixels=Buffer.alloc(256*256*4);let seed=123456789;for(let i=0;i<pixels.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;pixels[i]=i%4===3?255:seed>>>24;}
const png=PNG.sync.write({width:256,height:256,data:pixels}),jpg=jpeg.encode({width:256,height:256,data:pixels},90).data;
function request(bad=false){const form=new FormData();for(const [k,v] of Object.entries({design_id:"qa-card",title_en:"QA card",title_es:"Tarjeta QA",category:"birthday",collection:"QA cards",bg:"#ffffff",ink:"#191919"}))form.append(k,v);for(const lang of ["en","es"]){form.append("art_"+lang,new Blob([lang==="en"?png:jpg],{type:lang==="en"?"image/png":"image/jpeg"}),"original");form.append("preview_"+lang,new Blob([bad&&lang==="es"?new Uint8Array(10000):jpg],{type:"image/jpeg"}),"preview.jpg");}return new Request("https://downloads.thelaunchera.com/studio/api/v1/card-draft-upload",{method:"POST",headers:{Origin:"https://thelaunchera.com",Authorization:"Bearer "+jwt},body:form});}
function fixture(){const objects=new Map(),calls=[];const env={PP_NEON_TARGET:"production",PP_STUDIO_CARD_UPLOAD_ENABLED:"true",ASSETS:{async put(k,v,o){if(!objects.has(k))objects.set(k,{bytes:v.slice(0),meta:o.httpMetadata});return {};},async get(k){const o=objects.get(k);return o?{size:o.bytes.byteLength,httpMetadata:o.meta,arrayBuffer:async()=>o.bytes.slice(0)}:null;}}};const deps={authorize:async()=>true,queryFactory:()=>async(sql,params)=>{calls.push({sql,params});return {rows:[{data:sql.includes("register_verified_file")?{registered:true}:{design_id:"vintage-new-studio-qa-card",status:"draft",verified:true,file_count:4}}]};}};return {env,deps,objects,calls};}
test("card draft upload: four actual encoded PNG/JPEG images, verified immutable R2 reads and draft RPC",async()=>{const f=fixture();assert.ok(png.length>=10000&&jpg.length>=10000);const res=await handleStudioCardDraftUpload(request(),f.env,f.deps);assert.equal(res.status,200);assert.equal((await res.json()).file_count,4);assert.equal(f.objects.size,4);assert.equal(f.calls.length,5);assert.ok(f.calls.slice(0,4).every(x=>x.sql.includes("register_verified_file")));assert.match(f.calls[4].sql,/create_draft/);const receipts=JSON.parse(f.calls[4].params[2]);for(const x of receipts){const obj=f.objects.get(x.r2_key);assert.equal(x.size,obj.bytes.byteLength);assert.equal(x.sha256,Buffer.from(await crypto.subtle.digest("SHA-256",obj.bytes)).toString("hex"));}});
test("card upload rejects invalid fourth image before storage or SQL",async()=>{const f=fixture();assert.equal((await handleStudioCardDraftUpload(request(true),f.env,f.deps)).status,422);assert.equal(f.objects.size,0);assert.equal(f.calls.length,0);});
test("card upload rejects corrupt readback, non-admin, preview and disabled flag",async()=>{const f=fixture();f.env.ASSETS.get=async()=>({size:1});assert.equal((await handleStudioCardDraftUpload(request(),f.env,f.deps)).status,409);assert.equal(f.calls.length,0);const a=fixture();assert.equal((await handleStudioCardDraftUpload(request(),a.env,{...a.deps,authorize:async()=>false})).status,403);assert.equal((await handleStudioCardDraftUpload(request(),{...a.env,PP_NEON_TARGET:"preproduction"},a.deps)).status,503);assert.equal((await handleStudioCardDraftUpload(request(),{...a.env,PP_STUDIO_CARD_UPLOAD_ENABLED:"false"},a.deps)).status,503);assert.equal(a.objects.size,0);});

test("existing binding: repeat immutable upload reads existing bytes without replacing originals",async()=>{
 const f=fixture();
 assert.equal((await handleStudioCardDraftUpload(request(),f.env,f.deps)).status,200);
 const snapshot=Array.from(f.objects,([k,v])=>[k,Buffer.from(v.bytes).toString("hex")]);
 assert.equal((await handleStudioCardDraftUpload(request(),f.env,f.deps)).status,200);
 assert.equal(f.objects.size,4);
 assert.deepEqual(Array.from(f.objects,([k,v])=>[k,Buffer.from(v.bytes).toString("hex")]),snapshot);
});

async function publicationFixture(){
 const f=fixture();assert.equal((await handleStudioCardDraftUpload(request(),f.env,f.deps)).status,200);
 const files=JSON.parse(f.calls[4].params[2]);f.calls.length=0;
 f.env.PP_STUDIO_CARD_PUBLISH_ENABLED="true";
 f.deps.queryFactory=()=>async(sql,params)=>{f.calls.push({sql,params});return {rows:[{data:sql.includes("publish_source")?files:{design_id:"vintage-new-studio-qa-card",status:"published"}}]};};
 return {...f,files};
}
function publicationRequest(){return new Request("https://downloads.thelaunchera.com/studio/api/v1/card-publish",{method:"POST",headers:{Origin:"https://thelaunchera.com",Authorization:"Bearer "+jwt,"Content-Type":"application/json"},body:JSON.stringify({design_id:"vintage-new-studio-qa-card"})});}
test("publication verifies all four stored bytes before Neon mutation",async()=>{const f=await publicationFixture();const reads=[];const get=f.env.ASSETS.get;f.env.ASSETS.get=async k=>{reads.push(k);return get(k)};const res=await handleStudioCardPublish(publicationRequest(),f.env,f.deps);assert.equal(res.status,200);assert.equal((await res.json()).file_count,4);assert.equal(reads.length,4);assert.equal(f.calls.length,2);assert.match(f.calls[1].sql,/pp_studio_card_publish\(/);});
test("publication rejects missing or corrupted fourth file before mutation",async()=>{for(const corrupt of [false,true]){const f=await publicationFixture();const k=f.files[3].r2_key;if(corrupt)new Uint8Array(f.objects.get(k).bytes)[50]^=255;else f.objects.delete(k);assert.equal((await handleStudioCardPublish(publicationRequest(),f.env,f.deps)).status,409);assert.equal(f.calls.length,1);}});
test("publication rejects cross-card key, duplicate slot, disabled and non-admin",async()=>{for(const mode of ["key","duplicate","disabled","auth"]){const f=await publicationFixture();if(mode==="key")f.files[0].r2_key="private/other";if(mode==="duplicate")f.files[1]=f.files[0];if(mode==="disabled")delete f.env.PP_STUDIO_CARD_PUBLISH_ENABLED;if(mode==="auth")f.deps.authorize=async()=>false;const res=await handleStudioCardPublish(publicationRequest(),f.env,f.deps);assert.equal(res.status,mode==="disabled"?503:mode==="auth"?403:409);assert.ok(f.calls.length<=1);}});

const replacementId="vintage-new-qa-card",replacementUrl="https://downloads.thelaunchera.com/studio/api/v1/card-artwork-replacement";
function replacementRequest(version=1,mime="image/png"){
 const form=new FormData();form.append("design_id",replacementId);form.append("language","en");form.append("expected_version",String(version));form.append("file",new Blob([mime==="image/png"?png:jpg],{type:mime}),"original");
 return new Request(replacementUrl,{method:"POST",headers:{Origin:"https://thelaunchera.com",Authorization:"Bearer "+jwt},body:form});
}
function replacementFixture(){
 const f=fixture();f.env.PP_STUDIO_CARD_REPLACEMENT_ENABLED="true";
 f.deps.queryFactory=()=>async(sql,params)=>{f.calls.push({sql,params});return {rows:[{data:sql.includes("replacement_state")?{design_id:replacementId,language:"en",latest_version:1,active_version:1,mime_type:"image/png"}:{registered:true,design_id:replacementId,language:"en",version_no:2,active:false,reused:false}}]};};
 return f;
}
test("replacement reads back private immutable bytes and stages new version",async()=>{const f=replacementFixture();const res=await handleStudioCardReplacement(replacementRequest(),f.env,f.deps);assert.equal(res.status,200);assert.equal((await res.json()).active,false);assert.equal(f.objects.size,1);assert.equal(f.calls.length,2);const receipt=JSON.parse(f.calls[1].params[4]);assert.equal(receipt.sha256,Buffer.from(await crypto.subtle.digest("SHA-256",f.objects.get(receipt.r2_key).bytes)).toString("hex"));});
test("replacement rejects stale version, mismatched format and corrupt storage",async()=>{for(const mode of ["stale","format","corrupt","disabled","auth"]){const f=replacementFixture();if(mode==="corrupt")f.env.ASSETS.get=async()=>null;if(mode==="disabled")delete f.env.PP_STUDIO_CARD_REPLACEMENT_ENABLED;if(mode==="auth")f.deps.authorize=async()=>false;const res=await handleStudioCardReplacement(replacementRequest(mode==="stale"?2:1,mode==="format"?"image/jpeg":"image/png"),f.env,f.deps);assert.equal(res.status,mode==="format"?422:mode==="disabled"?503:mode==="auth"?403:409);assert.ok(f.calls.length<=1);}});
