import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {handlePrivateQuestRewards,questRewardIds} from "./private-quest-rewards.mjs";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const token="J".repeat(43),origin="https://thelaunchera.com",id=questRewardIds[0];
const key="originals/catalog/fixture.png",bytes=new Uint8Array([137,80,78,71,13,10,26,10,1,2,3,4]);
const digest=Buffer.from(await crypto.subtle.digest("SHA-256",bytes)).toString("hex");
const request=(qs="list=1",headers={},method="GET")=>new Request("https://downloads.thelaunchera.com/commerce/game-rewards?"+qs,{method,headers:{Origin:origin,Authorization:"Bearer "+token,...headers}});
const stickers=questRewardIds.map(id=>({id,title:id,category:"creator",source_bytes:bytes.length,key:"not exposed"}));
function fixture({route="worker",list=true,items=stickers,asset={key,bytes:bytes.length,mime:"image/png",sha256:digest},actual=bytes}={}){
 let db=0,reads=0;
 const meta={etag:"fixture",size:bytes.length,httpMetadata:{contentType:"image/png"}};
 const env={PP_NEON_TARGET:"production",PP_GAME_ASSET_DELIVERY_ENABLED:"true",ASSETS:{head:async k=>{reads++;assert.equal(k,key);return meta;},get:async(k,o)=>{reads++;assert.equal(k,key);assert.equal(o.onlyIf.etagMatches,"fixture");return {...meta,body:new Response(actual).body,arrayBuffer:async()=>actual.buffer.slice(actual.byteOffset,actual.byteOffset+actual.byteLength)};}}};
 const deps={queryFactory:()=>async(sql,args)=>{db++;assert.match(sql,/pp_private_quest_rewards/);assert.deepEqual(args,[token,list?null:id]);return {rows:[{dispatch:route!=="worker"?{route}:list?{route,stickers:items}:{route,asset}}]};}};
 return {env,deps,counts:()=>[db,reads]};
}
test("reward list contains exactly the original twelve stickers and no storage keys",async()=>{
 const f=fixture(),res=await handlePrivateQuestRewards(request(),f.env,f.deps),out=await res.json();
 assert.equal(res.status,200);assert.deepEqual(out.stickers.map(x=>x.id),questRewardIds);assert.ok(out.stickers.every(x=>!Object.hasOwn(x,"key")));assert.deepEqual(f.counts(),[1,0]);
});
test("private reward returns verified PNG with private no-store",async()=>{
 const f=fixture({list:false}),res=await handlePrivateQuestRewards(request("sticker="+id),f.env,f.deps);
 assert.equal(res.status,200);assert.equal(res.headers.get("Content-Type"),"image/png");assert.equal(res.headers.get("Cache-Control"),"private, no-store");assert.deepEqual(new Uint8Array(await res.arrayBuffer()),bytes);assert.deepEqual(f.counts(),[1,2]);
});
test("disabled, preview, foreign origin, anonymous and invalid query cannot read Neon or R2",async()=>{
 const f=fixture();
 assert.equal((await handlePrivateQuestRewards(request(),{...f.env,PP_GAME_ASSET_DELIVERY_ENABLED:"false"},f.deps)).status,503);
 assert.equal((await handlePrivateQuestRewards(request(),{...f.env,PP_NEON_TARGET:"preproduction"},f.deps)).status,503);
 assert.equal((await handlePrivateQuestRewards(request("list=1",{Origin:"https://invalid.example"}),f.env,f.deps)).status,404);
 assert.equal((await handlePrivateQuestRewards(request("list=1",{Authorization:""}),f.env,f.deps)).status,401);
 for(const qs of ["sticker=outside","list=1&sticker="+id,"list=1&list=1","sticker=../outside.png"])assert.equal((await handlePrivateQuestRewards(request(qs),f.env,f.deps)).status,404);
 assert.deepEqual(f.counts(),[0,0]);
});
test("legacy classification and denied order do not disclose assets",async()=>{
 for(const [route,error] of [["legacy","legacy_required"],["denied","not_found"]]){
  const f=fixture({route}),res=await handlePrivateQuestRewards(request(),f.env,f.deps);
  assert.equal(res.status,404);assert.deepEqual(await res.json(),{error});assert.deepEqual(f.counts(),[1,0]);
 }
});
test("incomplete reward catalogue and corrupt file fail closed",async()=>{
 const f=fixture({items:stickers.slice(1)});assert.equal((await handlePrivateQuestRewards(request(),f.env,f.deps)).status,503);
 const corrupt=bytes.slice();corrupt[10]^=1;
 const g=fixture({list:false,actual:corrupt});assert.equal((await handlePrivateQuestRewards(request("sticker="+id),g.env,g.deps)).status,503);
 const h=fixture({list:false,asset:{key:"originals/catalog/../other.png",bytes:bytes.length,mime:"image/png",sha256:digest}});assert.equal((await handlePrivateQuestRewards(request("sticker="+id),h.env,h.deps)).status,503);assert.deepEqual(h.counts(),[1,0]);
});
test("allowlisted preflight performs no data access",async()=>{
 const f=fixture(),res=await handlePrivateQuestRewards(request("list=1",{"Access-Control-Request-Method":"GET","Access-Control-Request-Headers":"authorization"},"OPTIONS"),f.env,f.deps);
 assert.equal(res.status,204);assert.equal(res.headers.get("Access-Control-Allow-Origin"),origin);assert.deepEqual(f.counts(),[0,0]);
});
