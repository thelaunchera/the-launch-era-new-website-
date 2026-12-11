import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {handlePrivateGameAsset} from "./private-game-asset.mjs";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const token="G".repeat(43),origin="https://thelaunchera.com";
const slug="game-missing-christmas-star",file="index.html",key="games/missing-christmas-star/index.html";
const html="<!doctype html><html><head></head><body>fixture</body></html>";
const bytes=new TextEncoder().encode(html);
const hash=async b=>Buffer.from(await crypto.subtle.digest("SHA-256",b)).toString("hex");
const request=(s=slug,f=file,headers={},method="GET")=>new Request("https://downloads.thelaunchera.com/commerce/game-asset?"+new URLSearchParams({slug:s,file:f}),{method,headers:{Origin:origin,Authorization:"Bearer "+token,...headers}});
async function fixture({s=slug,f=file,k=key,mime="text/html; charset=utf-8",data=bytes,actual=data,route="worker",asset,missing=false}={}){
 let queries=0,reads=0;
 const expected=asset??{key:k,bytes:data.length,mime,sha256:await hash(data)};
 const meta={etag:"fixture",size:data.length,httpMetadata:{contentType:mime}};
 const env={PP_NEON_TARGET:"production",PP_GAME_ASSET_DELIVERY_ENABLED:"true",ASSETS:{
  async head(p){reads++;assert.equal(p,k);return missing?null:meta},
  async get(p,opts){reads++;assert.equal(p,k);assert.equal(opts.onlyIf.etagMatches,"fixture");return {...meta,body:new Response(actual).body,arrayBuffer:async()=>actual.buffer.slice(actual.byteOffset,actual.byteOffset+actual.byteLength)}}
 }};
 const deps={queryFactory:()=>async(sql,args)=>{queries++;assert.match(sql,/pp_private_game_asset/);assert.deepEqual(args,[token,s,f]);return {rows:[{dispatch:route==="worker"?{route,asset:expected}:{route}}]}}};
 return {env,deps,counts:()=>[queries,reads]};
}
test("all four purchased HTML games return verified JSON, never executable response",async()=>{
 for(const [s,p] of [["game-missing-christmas-star","missing-christmas-star"],["game-great-christmas-game","navidad"],["game-wedding-guest-quest","wedding-guest-quest"],["game-sticker-quest","sticker-quest"]]){
  const x=await fixture({s,k:"games/"+p+"/index.html"}),res=await handlePrivateGameAsset(request(s),x.env,x.deps);
  assert.equal(res.status,200);assert.match(res.headers.get("Content-Type"),/^application\/json/);
  assert.equal(res.headers.get("Cache-Control"),"private, no-store");
  assert.deepEqual(await res.json(),{slug:s,html});assert.deepEqual(x.counts(),[1,2]);
 }
});
test("verified WebP scene is restricted to its owned game",async()=>{
 const scene="cookie-kitchen.webp",data=new Uint8Array([82,73,70,70,4,0,0,0,87,69,66,80]);
 const x=await fixture({f:scene,k:"games/missing-christmas-star/assets/"+scene,mime:"image/webp",data});
 const res=await handlePrivateGameAsset(request(slug,scene),x.env,x.deps);
 assert.equal(res.status,200);assert.equal(res.headers.get("Content-Type"),"image/webp");assert.deepEqual(new Uint8Array(await res.arrayBuffer()),data);
 assert.equal((await handlePrivateGameAsset(request("game-great-christmas-game",scene),x.env,x.deps)).status,404);
});
test("disabled route, preview, anonymous, foreign origins and invalid paths fail closed",async()=>{
 const x=await fixture();
 assert.equal((await handlePrivateGameAsset(request(),{...x.env,PP_GAME_ASSET_DELIVERY_ENABLED:"false"},x.deps)).status,503);
 assert.equal((await handlePrivateGameAsset(request(),{...x.env,PP_NEON_TARGET:"preproduction"},x.deps)).status,503);
 assert.equal((await handlePrivateGameAsset(request(slug,file,{Authorization:""}),x.env,x.deps)).status,401);
 assert.equal((await handlePrivateGameAsset(request(slug,file,{Origin:"https://invalid.example"}),x.env,x.deps)).status,404);
 assert.equal((await handlePrivateGameAsset(request(slug,"../index.html"),x.env,x.deps)).status,404);
 assert.equal((await handlePrivateGameAsset(request("constructor"),x.env,x.deps)).status,404);
 assert.equal((await handlePrivateGameAsset(new Request(request().url+"&file=index.html",{headers:request().headers}),x.env,x.deps)).status,404);
 assert.deepEqual(x.counts(),[0,0]);
});
test("legacy classification and denied entitlement never read R2",async()=>{
 for(const [route,error,status] of [["legacy","legacy_required",404],["denied","not_found",404],["unexpected","unavailable",503]]){
  const x=await fixture({route}),r=await handlePrivateGameAsset(request(),x.env,x.deps);
  assert.equal(r.status,status);assert.deepEqual(await r.json(),{error});assert.deepEqual(x.counts(),[1,0]);
 }
});
test("missing objects, incorrect hashes, unexpected keys and malformed HTML are rejected",async()=>{
 const corrupt=bytes.slice();corrupt[20]^=1;
 for(const opts of [{missing:true},{actual:corrupt},{asset:{key:"wrong",bytes:bytes.length,mime:"text/html",sha256:await hash(bytes)}},{data:new TextEncoder().encode("not a valid game document")} ]){
  const x=await fixture(opts),r=await handlePrivateGameAsset(request(),x.env,x.deps);assert.equal(r.status,503);
 }
});
test("preflight never accesses Neon or R2",async()=>{
 const x=await fixture(),r=await handlePrivateGameAsset(request(slug,file,{"Access-Control-Request-Method":"GET","Access-Control-Request-Headers":"authorization"},"OPTIONS"),x.env,x.deps);
 assert.equal(r.status,204);assert.equal(r.headers.get("Access-Control-Allow-Origin"),origin);assert.deepEqual(x.counts(),[0,0]);
});
