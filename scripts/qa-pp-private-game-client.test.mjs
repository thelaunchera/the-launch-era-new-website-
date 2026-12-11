import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {Script} from "node:vm";
import {preparePrivateGame,rewardIds} from "../public/play/shared/private-game-client.mjs";
const token="T".repeat(43);
const webp=new Uint8Array([82,73,70,70,4,0,0,0,87,69,66,80]);
const png=new Uint8Array([137,80,78,71,13,10,26,10,1,2,3,4]);
const doc=body=>"<!doctype html><html><head></head><body>"+body+"</body></html>";
const quest=readFileSync(new URL("../private-games/sticker-quest/index.html",import.meta.url),"utf8");
function fake(slug,html,{denial=false,badReward=false}={}){
 const calls=[];
 return {calls,fetcher:async(url,opts)=>{
  calls.push(url);assert.equal(opts.headers.Authorization,"Bearer "+token);assert.equal(opts.credentials,"omit");assert.equal(opts.redirect,"error");
  assert.ok(!url.includes(token));const u=new URL(url);assert.equal(u.origin,"https://downloads.thelaunchera.com");
  if(denial)return Response.json({error:"not_found"},{status:404});
  if(u.pathname==="/commerce/game-asset"){
   assert.equal(u.searchParams.get("slug"),slug);
   return u.searchParams.get("file")==="index.html"?Response.json({slug,html}):new Response(webp,{headers:{"Content-Type":"image/webp"}});
  }
  assert.equal(u.pathname,"/commerce/game-rewards");
  if(u.searchParams.get("list")==="1")return Response.json({stickers:rewardIds.slice(badReward?1:0).map(id=>({id,title:id,category:"creator",source_bytes:png.length}))});
  assert.ok(rewardIds.includes(u.searchParams.get("sticker")));return new Response(png,{headers:{"Content-Type":"image/png"}});
 }};
}
function scripts(html){
 for(const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi))if(!/\bsrc\s*=/.test(match[1]))new Script(match[2]);
}
test("Christmas Star retains premium controls and preloads six verified scenes",async()=>{
 const slug="game-missing-christmas-star",f=fake(slug,doc('<img src="assets/cover.webp"><div id="setupOverlay"></div>'));
 const result=await preparePrivateGame(slug,token,f.fetcher);
 assert.equal(f.calls.length,7);assert.match(result.html,/data:image\/webp;base64/);assert.match(result.html,/pp-premium-game-interactions/);assert.match(result.html,/pp-game-language/);assert.ok(!result.html.includes(token));assert.ok(!result.html.includes("supabase.co"));scripts(result.html);
});
test("Christmas board preserves premium layer and original embedded cover",async()=>{
 const slug="game-great-christmas-game",f=fake(slug,doc('<img src="data:image/png;base64,iVBORw0KGgo=">'));
 const result=await preparePrivateGame(slug,token,f.fetcher);
 assert.equal(f.calls.length,1);assert.match(result.html,/pp-game-start-guide/);assert.match(result.html,/var isBoard=true/);scripts(result.html);
});
test("Wedding retains original HTML and feedback without Christmas overlays",async()=>{
 const slug="game-wedding-guest-quest",f=fake(slug,doc('<button>Original game</button>'));
 const result=await preparePrivateGame(slug,token,f.fetcher);
 assert.equal(f.calls.length,1);assert.match(result.html,/Original game/);assert.match(result.html,/game-feedback\.js/);assert.ok(!result.html.includes("pp-premium-game-experience"));
});
test("actual private Sticker Quest source retains progress keys, twelve rewards and library event",async()=>{
 const slug="game-sticker-quest",f=fake(slug,quest);
 const result=await preparePrivateGame(slug,token,f.fetcher);
 assert.equal(f.calls.length,14);assert.match(result.html,/ppStickerQuestProgressV2/);assert.match(result.html,/ppStickerQuestProgressV1/);
 assert.match(result.html,/pp-private-game-library/);assert.match(result.html,/window\.PP_PRIVATE_REWARDS/);assert.match(result.html,/Download PNG/);
 assert.ok(!result.html.includes(token));assert.ok(!result.html.includes("/pop-peel-commerce/game-stickers"));scripts(result.html);
});
test("denied access and incomplete catalogue never produce a playable document",async()=>{
 const slug="game-sticker-quest",f=fake(slug,quest,{denial:true});
 await assert.rejects(preparePrivateGame(slug,token,f.fetcher));assert.equal(f.calls.length,1);
 const g=fake(slug,quest,{badReward:true});await assert.rejects(preparePrivateGame(slug,token,g.fetcher));assert.equal(g.calls.length,2);
 await assert.rejects(preparePrivateGame("constructor",token,f.fetcher));assert.equal(f.calls.length,1);
});
