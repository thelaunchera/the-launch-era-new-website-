import test from "node:test";
import assert from "node:assert/strict";
import {handleStarterPack} from "./starter-pack.mjs";
const base="https://downloads.thelaunchera.com/freebies/starter-pack",origin="https://thelaunchera.com";
const env={PP_NEON_TARGET:"production",PP_MARKETING_CAMPAIGNS_ENABLED:"true",DOWNLOAD_SIGNING_SECRET:"fixture-only-"+'x'.repeat(40)};
const assets=["cardio","lunge","pilates","strength","yoga"].map(x=>({id:"fitness-freebie-"+x,title:x,key:"originals/catalog/fitness-freebie-"+x+".png",size:1024}));
const token="12345678-1234-4234-8234-123456789abc."+"a".repeat(43);
function fixture({ready=true,good=true,valid=true,items=assets}={}){
 let writes=0;
 const q=async(sql,p)=>{if(sql.includes("pp_starter_ready"))return {rows:[{ready}]};if(sql.includes("pp_starter_assets"))return {rows:[{assets:items}]};if(sql.includes("pp_starter_register")){writes++;assert.equal(p[0],"fixture@example.invalid");return {rows:[{data:{ready,subscription_recorded:p[2]}}]}}if(sql.includes("pp_starter_link"))return {rows:[{ok:valid&&p[0]===token}]};throw Error("unexpected query")};
 const bucket={head:async()=>good?{size:1024}:null};
 return {env:{...env,ASSETS:bucket},deps:{queryFactory:()=>q,now:()=>1700000000000},writes:()=>writes};
}
const post=(body,src=origin)=>new Request(base,{method:"POST",headers:{Origin:src,"Content-Type":"application/json"},body:JSON.stringify(body)});
test("readiness verifies five original objects, never exposes signed URLs or writes",async()=>{
 const f=fixture({ready:false});const r=await handleStarterPack(new Request(base+"/status"),f.env,f.deps);assert.equal(r.status,200);assert.deepEqual(await r.json(),{ready:false,assets_ready:true,count:5});assert.equal(f.writes(),0);
});
test("consent remains optional; valid tokens point to only the five approved files",async()=>{
 const f=fixture();const r=await handleStarterPack(post({email:"Fixture@Example.Invalid",language:"es",consent:false}),f.env,f.deps);assert.equal(r.status,200);const d=await r.json();assert.equal(d.subscription_recorded,false);assert.equal(d.stickers.length,5);
 for(const a of d.stickers){const u=new URL(a.url);assert.equal(u.origin,"https://downloads.thelaunchera.com");assert.equal(u.pathname,"/download");const [payload,sig]=u.searchParams.get("token").split(".");const claims=JSON.parse(Buffer.from(payload,"base64url"));assert.equal(claims.key,"originals/catalog/"+a.id+".png");assert.equal(claims.exp,1700000600);const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(f.env.DOWNLOAD_SIGNING_SECRET),{name:"HMAC",hash:"SHA-256"},false,["verify"]);assert.equal(await crypto.subtle.verify("HMAC",key,Buffer.from(sig,"base64url"),new TextEncoder().encode(payload)),true);}
});
test("disabled registration and missing files fail closed without creating subscribers",async()=>{
 const paused=fixture({ready:false});assert.equal((await handleStarterPack(post({email:"fixture@example.invalid",language:"es",consent:true}),{...paused.env,PP_MARKETING_CAMPAIGNS_ENABLED:"false"},paused.deps)).status,503);assert.equal(paused.writes(),0);
 const missing=fixture({good:false});assert.equal((await handleStarterPack(post({email:"fixture@example.invalid",language:"es",consent:true}),missing.env,missing.deps)).status,503);assert.equal(missing.writes(),0);
 const injected=fixture({items:assets.map((x,i)=>i===0?{...x,key:"originals/private.png"}:x)});assert.equal((await handleStarterPack(post({email:"fixture@example.invalid",language:"es",consent:true}),injected.env,injected.deps)).status,503);assert.equal(injected.writes(),0);
 assert.equal((await handleStarterPack(post({email:"fixture@example.invalid",language:"es",consent:true},"https://evil.invalid"),paused.env,paused.deps)).status,403);
});
test("historical email token is validated before returning downloads, with no registration side effects",async()=>{
 const f=fixture({valid:false});assert.equal((await handleStarterPack(post({action:"confirm",token}),f.env,f.deps)).status,403);
 const g=fixture();const r=await handleStarterPack(post({action:"download",token}),g.env,g.deps);assert.equal(r.status,200);assert.equal((await r.json()).stickers.length,5);assert.equal(g.writes(),0);
});
test("independent starter stays available with campaign flag disabled",async()=>{const f=fixture();const r=await handleStarterPack(post({email:"fixture@example.invalid",language:"en",consent:false}),{...f.env,PP_MARKETING_CAMPAIGNS_ENABLED:"false"},f.deps);assert.equal(r.status,200);assert.equal((await r.json()).subscription_recorded,false);});
