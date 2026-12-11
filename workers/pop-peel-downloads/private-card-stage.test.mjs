import test from "node:test";
import assert from "node:assert/strict";
import {PNG} from "pngjs";
import {stageCardPersonalization} from "./private-card-stage.mjs";
const card="11111111-1111-4111-8111-111111111111",ref="22222222-2222-4222-8222-222222222222";
const jpeg=new Uint8Array(128);jpeg.set([255,216]);jpeg.set([255,217],126);
const wav=new Uint8Array(32);wav.set(new TextEncoder().encode("RIFF"));wav.set(new TextEncoder().encode("WAVE"),8);
const photo="data:image/jpeg;base64,"+Buffer.from(jpeg).toString("base64"),audio="data:audio/wav;base64,"+Buffer.from(wav).toString("base64");
const req=(body,origin="https://thelaunchera.com",path="")=>new Request("https://downloads.thelaunchera.com/commerce/card-stage"+path,{method:"POST",headers:{Origin:origin,"Content-Type":"application/json"},body:JSON.stringify(body)});
function fixture(){
 const writes=[],calls=[],objects=new Map();
 const env={PP_NEON_TARGET:"production",PP_CARD_STAGE_ENABLED:"true",ASSETS:{put:async(k,b,o)=>{writes.push(k);assert.deepEqual(o.onlyIf,{etagDoesNotMatch:"*"});if(!objects.has(k))objects.set(k,{b:new Uint8Array(b),mime:o.httpMetadata.contentType});return {}},head:async k=>{const x=objects.get(k);return x&&{etag:"fixture",size:x.b.length,httpMetadata:{contentType:x.mime}}},get:async(k,o)=>{assert.deepEqual(o,{onlyIf:{etagMatches:"fixture"}});const x=objects.get(k);return x&&{etag:"fixture",size:x.b.length,httpMetadata:{contentType:x.mime},body:new ReadableStream(),arrayBuffer:async()=>x.b.slice().buffer}}}};
 const query=async(sql,p)=>{calls.push({sql,p});if(sql.includes("decor_allowed"))return {rows:[{allowed:true}]};if(sql.includes("pp_stage_card_personalization"))return {rows:[{ref}]};if(sql.includes("pp_finalize_card_personalization"))return {rows:[{ready:true}]};throw Error("Unexpected SQL")};
 return {env,query,writes,calls,objects};
}
test("photo and audio saved only under reserved immutable ref, verified before finalization",async()=>{const f=fixture(),r=await stageCardPersonalization(req({action:"stage",card_key:card,settings:{frontText:{text:"QA"},back:{photo,panX:40}},audioData:audio}),f.env,f.query);assert.equal(r.status,200);assert.deepEqual(await r.json(),{ref,frontText:{text:"QA"}});assert.deepEqual(f.writes,["card-delivery/photo/"+ref,"card-delivery/audio/"+ref]);assert.equal(f.calls.length,2);const p=f.calls[0].p;assert.equal(p[0],card);assert.equal(JSON.parse(p[1]).back.photo,undefined);assert.deepEqual(p.slice(2),["audio/wav",32,"image/jpeg",128,false]);assert.match(f.calls[1].p[2],/^[a-f0-9]{64}$/);assert.match(f.calls[1].p[3],/^[a-f0-9]{64}$/);});
test("cover reserves a separate reference and returns matching bytes",async()=>{const f=fixture(),r=await stageCardPersonalization(req({action:"stage",card_key:card,coverData:photo}),f.env,f.query);assert.equal(r.status,200);assert.deepEqual(await r.json(),{ref,coverData:photo});assert.equal(f.calls[0].p[6],true);assert.deepEqual(f.writes,["card-delivery/photo/"+ref]);});
test("disabled feature, invalid origin, malformed media and unapproved decoration cannot write",async()=>{for(const mode of ["disabled","origin","media","decor","query"]){const f=fixture();let body={action:"stage",card_key:card,settings:{}};if(mode==="disabled")f.env.PP_CARD_STAGE_ENABLED="false";if(mode==="media")body.audioData="data:text/html;base64,AAAA";if(mode==="decor"){body.settings.stickers=[{id:"unknown",x:20,y:30,size:20,rotation:0}];f.query=async()=>({rows:[{allowed:false}]});}const r=await stageCardPersonalization(req(body,mode==="origin"?"https://example.com":"https://thelaunchera.com",mode==="query"?"?ref=invalid":""),f.env,f.query);assert.ok(r.status>=400);assert.equal(f.writes.length,0);}});
test("conflicting bytes cannot finalize or overwrite a reserved object",async()=>{const f=fixture();const wrong=jpeg.slice();wrong[10]=1;f.objects.set("card-delivery/photo/"+ref,{b:wrong,mime:"image/jpeg"});const r=await stageCardPersonalization(req({action:"stage",card_key:card,coverData:photo}),f.env,f.query);assert.equal(r.status,503);assert.equal(f.calls.length,1);assert.deepEqual(f.objects.get("card-delivery/photo/"+ref).b,wrong);});
test("failed finalization never reports success",async()=>{const f=fixture(),query=async(sql,p)=>sql.includes("finalize")?{rows:[{ready:false}]}:f.query(sql,p);const r=await stageCardPersonalization(req({action:"stage",card_key:card,settings:{frontText:{text:"QA"}}}),f.env,query);assert.equal(r.status,503);assert.equal((await r.json()).ref,undefined);});

test("draft recovery returns verified bytes, preserves settings and never exposes storage references",async()=>{const f=fixture();const key="card-delivery/photo/"+ref;f.objects.set(key,{b:jpeg,mime:"image/jpeg"});const sha=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",jpeg)),n=>n.toString(16).padStart(2,"0")).join("");const query=async(sql,p)=>{assert.match(sql,/pp_card_draft_manifest/);assert.deepEqual(p,[card,ref,false]);return {rows:[{manifest:{route:"worker",settings:{frontText:{text:"QA"},back:{panX:40}},media:{photo:{key,bytes:128,mime:"image/jpeg",sha256:sha}}}}]}};const r=await stageCardPersonalization(req({action:"load",card_key:card,ref,coverOnly:false}),f.env,query);assert.equal(r.status,200);const d=await r.json();assert.equal(d.settings.back.photo,photo);assert.equal(d.settings.back.panX,40);assert.equal(d.settings.frontText.text,"QA");assert.doesNotMatch(JSON.stringify(d),/card-delivery|sha256/);assert.equal(f.writes.length,0);});
test("draft recovery distinguishes legacy reference, known denial and service failure",async()=>{for(const [route,status,error] of [["legacy",404,"legacy_required"],["denied",404,"not_found"],["broken",503,"private_storage_unavailable"]]){const f=fixture(),query=async()=>{if(route==="broken")throw Error("backend");return {rows:[{manifest:{route}}]}};const r=await stageCardPersonalization(req({action:"load",card_key:card,ref,coverOnly:false}),f.env,query);assert.equal(r.status,status);assert.equal((await r.json()).error,error);assert.equal(f.writes.length,0);}});
test("iPhone M4A alias normalized to verified audio/mp4",async()=>{const f=fixture(),b=new Uint8Array(32);b.set(new TextEncoder().encode("ftyp"),4);const r=await stageCardPersonalization(req({action:"stage",card_key:card,settings:{audioKind:"voice"},audioData:"data:audio/x-m4a;base64,"+Buffer.from(b).toString("base64")}),f.env,f.query);assert.equal(r.status,200);assert.equal(f.calls[0].p[2],"audio/mp4");assert.equal(f.objects.get("card-delivery/audio/"+ref).mime,"audio/mp4");});

test("decorated multimedia stage verifies frozen PNG before finalizing the exact reserved draft",async()=>{
 const f=fixture(),img=new PNG({width:2,height:2});img.data.fill(0);img.data.set([12,34,56,255],0);
 const b=Uint8Array.from(PNG.sync.write(img)),sha=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),n=>n.toString(16).padStart(2,"0")).join("");
 const source="originals/catalog/qa.png",dest="originals/card-decor-versions/"+sha+".png",placement={id:"qa",x:20,y:30,size:25,rotation:-5};
 f.objects.set(source,{b,mime:"image/png"});
 const events=[];
 const q=async(sql,p)=>{
  if(sql.includes("decor_allowed")){events.push("allowed");return {rows:[{allowed:true}]};}
  if(sql.includes("pp_reserve_card_decor_snapshots")){events.push("reserve");assert.deepEqual(p,[card,ref]);return {rows:[{manifest:[{id:"qa",key:source,destination:dest,bytes:b.length,mime:"image/png",sha256:sha}]}]};}
  if(sql.includes("pp_verify_card_decor_snapshot")){events.push("verify");assert.deepEqual(p,[card,ref,"qa",sha]);assert.deepEqual(f.objects.get(dest).b,b);return {rows:[{ready:true}]};}
  if(sql.includes("pp_stage_card_personalization")){events.push("stage");assert.deepEqual(JSON.parse(p[1]).stickers,[placement]);}
  if(sql.includes("pp_finalize_card_personalization")){events.push("finalize");assert.deepEqual(f.writes,[dest,"card-delivery/photo/"+ref,"card-delivery/audio/"+ref]);}
  return f.query(sql,p);
 };
 const r=await stageCardPersonalization(req({action:"stage",card_key:card,settings:{stickers:[placement],back:{photo}},audioData:audio}),f.env,q);
 assert.equal(r.status,200);assert.deepEqual(await r.json(),{ref});assert.deepEqual(events,["allowed","stage","reserve","verify","finalize"]);
});
test("invalid immutable PNG receipt prevents all media uploads and finalization",async()=>{
 const f=fixture(),events=[];
 const q=async(sql,p)=>{
  events.push(sql);
  if(sql.includes("pp_reserve_card_decor_snapshots"))return {rows:[{manifest:[{id:"qa",key:"originals/catalog/qa.png",destination:"originals/card-decor-versions/"+"a".repeat(64)+".png",bytes:128,mime:"image/png",sha256:"a".repeat(64)}]}]};
  return f.query(sql,p);
 };
 const r=await stageCardPersonalization(req({action:"stage",card_key:card,settings:{stickers:[{id:"qa",x:20,y:30,size:25,rotation:0}],back:{photo}},audioData:audio}),f.env,q);
 assert.equal(r.status,503);assert.equal((await r.json()).ref,undefined);assert.equal(f.writes.length,0);assert.equal(events.some(sql=>sql.includes("pp_finalize_card_personalization")),false);
});
