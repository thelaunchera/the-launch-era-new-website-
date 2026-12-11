import test from "node:test";
import assert from "node:assert/strict";
import {Script} from "node:vm";
import {preparePrivateGame} from "../public/play/shared/private-game-player.mjs";
const token="P".repeat(43);
const star="game-missing-christmas-star",board="game-great-christmas-game",wedding="game-wedding-guest-quest";
const webp=new Uint8Array([82,73,70,70,4,0,0,0,87,69,66,80]);
const doc=(body)=>"<!doctype html><html><head></head><body>"+body+"</body></html>";
function fixture(slug,html,{failAt="",badScene=false}={}){
 const calls=[];
 return {calls,fetcher:async(url,options)=>{
  const u=new URL(url),file=u.searchParams.get("file");calls.push({u,options});
  assert.equal(u.origin,"https://downloads.thelaunchera.com");assert.equal(u.pathname,"/commerce/game-asset");assert.equal(u.searchParams.get("slug"),slug);
  assert.equal(options.headers.Authorization,"Bearer "+token);assert.ok(!url.includes(token));assert.equal(options.redirect,"error");
  if(file===failAt)return Response.json({error:"not_found"},{status:404});
  if(file==="index.html")return Response.json({slug,html});
  return new Response(badScene?new Uint8Array(12):webp,{headers:{"Content-Type":"image/webp"}});
 }};
}
function compileScripts(html){
 for(const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].trim())new Script(m[1]);
}
test("Christmas Star keeps premium gallery and language controls, using six private verified scenes",async()=>{
 const f=fixture(star,doc('<img src="assets/cover.webp"><img src="https://thelaunchera.com/games/missing-christmas-star/assets/mailroom.webp"><script>var progress=1;</script>'));
 const {html}=await preparePrivateGame(star,token,f.fetcher);
 assert.equal(f.calls.length,7);assert.equal(new Set(f.calls.map(x=>x.u.searchParams.get("file"))).size,7);
 assert.match(html,/pp-premium-game-experience/);assert.match(html,/pp-game-language/);assert.match(html,/pp-game-scene-gallery/);
 assert.match(html,/data:image\/webp;base64,/);assert.match(html,/game-feedback\.js/);assert.match(html,/var progress=1/);
 assert.ok(!html.includes(token));assert.ok(!html.includes("supabase.co"));assert.ok(!html.includes("assets/mailroom.webp"));compileScripts(html);
});
test("Christmas board preserves original game code and embedded cover",async()=>{
 const f=fixture(board,doc('<img src="data:image/png;base64,QUJD"><script>var boardState=7;</script>'));
 const {html}=await preparePrivateGame(board,token,f.fetcher);
 assert.equal(f.calls.length,1);assert.match(html,/var isBoard=true/);assert.match(html,/data:image\/png;base64,QUJD/);assert.match(html,/var boardState=7/);compileScripts(html);
});
test("Wedding game preserves original document and feedback, without Christmas overlay",async()=>{
 const f=fixture(wedding,doc('<script>var weddingState=1;</script>'));
 const {html}=await preparePrivateGame(wedding,token,f.fetcher);
 assert.equal(f.calls.length,1);assert.match(html,/var weddingState=1/);assert.match(html,/game-feedback\.js/);assert.ok(!html.includes("pp-premium-game-experience"));compileScripts(html);
});
test("denied order, missing scene, malformed response, unknown path and Quest remain fail closed",async()=>{
 for(const [slug,html,options] of [[star,doc("ok"),{failAt:"index.html"}],[star,doc("ok"),{failAt:"mailroom.webp"}],[star,doc("ok"),{badScene:true}],[star,doc('<img src="assets/unknown.webp">'),{}],[board,doc("no cover"),{}],[wedding,"invalid",{}]]){
  const f=fixture(slug,html,options);await assert.rejects(preparePrivateGame(slug,token,f.fetcher));
 }
 const f=fixture("game-sticker-quest",doc("quest"));await assert.rejects(preparePrivateGame("game-sticker-quest",token,f.fetcher));assert.equal(f.calls.length,0);
});
