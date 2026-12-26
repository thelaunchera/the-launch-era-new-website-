import test from "node:test";
import assert from "node:assert/strict";
import {cleanPeel,isPeelDesign} from "./private-card-peel.mjs";
import {stageCardPersonalization} from "./private-card-stage.mjs";
import {readCardPersonalization} from "./private-card-personalization.mjs";
const card="11111111-1111-4111-8111-111111111111",ref="22222222-2222-4222-8222-222222222222",share="33333333-3333-4333-8333-333333333333";
const jpeg=new Uint8Array(128);jpeg.set([255,216]);jpeg.set([255,217],126);
const photo="data:image/jpeg;base64,"+Buffer.from(jpeg).toString("base64");
const sha=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",jpeg)),n=>n.toString(16).padStart(2,"0")).join("");
const peel=(p={})=>({v:1,occ:"cumple",kick:"Feliz día",title:"Cumpleaños",plate:"fiesta",paper:"",font:"script",song:"cumple",baby:"nina",date:"",time:"",place:"",phone:"",crop:{z:1,x:50,y:50},slots:Array.from({length:6},(_,i)=>({st:"jstar",note:"Nota "+i})),spots:Array.from({length:6},()=>[10,20]),...p});
const req=body=>new Request("https://downloads.thelaunchera.com/commerce/card-stage",{method:"POST",headers:{Origin:"https://thelaunchera.com","Content-Type":"application/json"},body:JSON.stringify(body)});
function fixture(manifest){
 const objects=new Map(),calls=[];
 const env={PP_NEON_TARGET:"production",PP_CARD_STAGE_ENABLED:"true",PP_CARD_PERSONALIZATION_ENABLED:"true",ASSETS:{put:async(k,b,o)=>{objects.set(k,{b:new Uint8Array(b),mime:o.httpMetadata.contentType})},head:async k=>{const x=objects.get(k);return x&&{etag:"e",size:x.b.length,httpMetadata:{contentType:x.mime}}},get:async k=>{const x=objects.get(k);return x&&{etag:"e",size:x.b.length,httpMetadata:{contentType:x.mime},body:new ReadableStream(),arrayBuffer:async()=>x.b.slice().buffer}}}};
 const query=async(sql,p)=>{calls.push({sql,p});if(sql.includes("pp_stage_card"))return {rows:[{ref}]};if(sql.includes("pp_finalize"))return {rows:[{ready:true}]};if(sql.includes("personalization_manifest"))return {rows:[{manifest}]};throw Error("Unexpected SQL "+sql)};
 return {env,query,calls,objects};
}
test("a peel card is stored with its private sheet and comes back unchanged",async()=>{
 const state=peel({photo:[720,900],slots:peel().slots.map((s,i)=>i?s:{...s,size:[360,300],cut:true})});
 const f=fixture({kind:"personalized",settings:{peel:state,back:{}},media:{photo:{key:"card-delivery/photo/"+ref,bytes:128,mime:"image/jpeg",sha256:sha}}});
 const r=await stageCardPersonalization(req({action:"stage",card_key:card,settings:{peel:state,back:{photo}}}),f.env,f.query);
 assert.equal(r.status,200);assert.equal((await r.json()).ref,ref);
 assert.deepEqual(JSON.parse(f.calls[0].p[1]),{peel:state,back:{}});
 const got=await readCardPersonalization({env:f.env,query:f.query,params:[share,null,null],card:{id:"peel-cumple"}});
 assert.deepEqual(got,{extras:{peel:state,sheet:photo,audioData:""}});
});
test("the wrong occasion, a missing sheet or a non-peel design cannot open a peel card",async()=>{
 for(const [id,state] of [["peel-boda",peel()],["birthday",peel()],["peel-cumple",peel({photo:[10,10]})],["peel-cumple",undefined]]){
  const f=fixture({kind:"personalized",settings:state?{peel:state}:{},media:{}});
  await assert.rejects(readCardPersonalization({env:f.env,query:f.query,params:[share,null,null],card:{id}}));
 }
});
test("unknown fields, markup carriers, bad values and mixed settings are refused before any write",async()=>{
 const bad=[{peel:peel({occ:"x"})},{peel:peel({html:"<b>"})},{peel:peel({font:"url(x)"})},{peel:peel({phone:"javascript:1"})},{peel:peel({date:"2026-1-1"})},{peel:peel({slots:[]})},{peel:peel({title:"x".repeat(35)})},{peel:peel({slots:peel().slots.map(s=>({...s,st:"../x"}))})},{peel:peel({spots:[[1,"2"]]})},{peel:peel({photo:[1,1]})},{peel:peel(),back:{photo}},{peel:peel(),reveal:"velvet"},{peel:peel(),stickers:[]}];
 for(const settings of bad){const f=fixture();const r=await stageCardPersonalization(req({action:"stage",card_key:card,settings}),f.env,f.query);assert.equal(r.status,422,JSON.stringify(settings).slice(0,90));assert.equal(f.calls.length,0);assert.equal(f.objects.size,0);}
});
test("only the eight published occasions are peel designs",()=>{assert.equal(isPeelDesign("peel-cumple"),true);for(const x of ["peel-","peel-x","cumple","vintage-new-peel",null])assert.equal(isPeelDesign(x),false);assert.throws(()=>cleanPeel(null));});
