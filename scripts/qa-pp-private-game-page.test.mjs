import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {Script} from "node:vm";
import {readPurchaseFragment,validGameStorage,readGameStorage,bridgeGameDocument,handleGameMessage} from "../public/play/shared/private-game-page.mjs";
const slug="game-sticker-quest",token="T".repeat(43),key="ppStickerQuestProgressV2",value=JSON.stringify({position:1,stars:2,tokens:1,stickerBook:["creator-blue-pencil-girl"]});
test("modern fragment and same game history only; legacy ticket unchanged",()=>{
 assert.deepEqual(readPurchaseFragment("#purchase="+token,null,slug),{mode:"private",token});
 assert.deepEqual(readPurchaseFragment("",{ppGamePurchase:{slug,token}},slug),{mode:"private",token});
 assert.deepEqual(readPurchaseFragment("",{ppGamePurchase:{slug:"game-wedding-guest-quest",token}},slug),{mode:"legacy"});
 assert.deepEqual(readPurchaseFragment("#ticket=old.signed",null,slug),{mode:"legacy"});
 for(const hash of ["#purchase=bad","#purchase="+token+"&ticket=old","#purchase="+token+"&purchase="+token])assert.deepEqual(readPurchaseFragment(hash,null,slug),{mode:"invalid"});
});
test("only original game progress and language keys are copied to isolated frame",()=>{
 const data=new Map([[key,value],["ppGameLanguage","es"],["ppPurchase",token],["ppStickerQuestProgressV1","bad"]]);
 const initial=readGameStorage(slug,{getItem:k=>data.get(k)});
 assert.deepEqual(initial,{[key]:value,ppGameLanguage:"es"});
 const html=bridgeGameDocument("<!doctype html><html><head></head><body><script>window.localStorage.getItem('x');localStorage.getItem('x');</script></body></html>",slug,initial);
 assert.ok(!html.includes(token));assert.match(html,/window\.PP_GAME_STORAGE\.getItem/);
 for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new Script(m[1]);
 assert.equal(validGameStorage(slug,key,JSON.stringify({position:99})),false);
 assert.equal(validGameStorage(slug,key,JSON.stringify({position:1,stickerBook:["outside"]})),false);
 assert.equal(validGameStorage("game-wedding-guest-quest",key,value),false);
});
test("frame source, opaque origin, schema and key allowlist restrict persistence and library navigation",()=>{
 const frame={contentWindow:{}},data=new Map();let navigated=0;
 const storage={setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 const msg=(d,source=frame.contentWindow,origin="null")=>handleGameMessage({data:d,source,origin},frame,slug,storage,()=>navigated++);
 assert.equal(msg({type:"pp-private-game-storage",key,value},{}),false);
 assert.equal(msg({type:"pp-private-game-storage",key,value},frame.contentWindow,"https://thelaunchera.com"),false);
 assert.equal(msg({type:"pp-private-game-storage",key:"ppPurchase",value:token}),false);
 assert.equal(msg({type:"pp-private-game-storage",key,value}),true);assert.equal(data.get(key),value);
 assert.equal(msg({type:"pp-private-game-storage",key,value:null}),true);assert.equal(data.has(key),false);
 assert.equal(msg({type:"pp-private-game-library",url:"https://invalid.example"}),false);
 assert.equal(msg({type:"pp-private-game-library"}),true);assert.equal(navigated,1);
});
test("all four existing player shells choose new route only for modern purchase and preserve legacy POST",()=>{
 for(const [route,slug] of [["missing-christmas-star","game-missing-christmas-star"],["great-christmas-game","game-great-christmas-game"],["wedding-guest-quest","game-wedding-guest-quest"],["sticker-studio-challenge","game-sticker-quest"]]){
  const html=readFileSync(new URL("../public/play/"+route+"/index.html",import.meta.url),"utf8");
  assert.ok(html.includes("const slug='"+slug+"'"));assert.ok(html.includes("private-game-page.mjs"));assert.ok(html.includes("body:JSON.stringify({ticket})"));
  for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi))if(!/\bsrc\s*=/.test(m[1]))new Script(m[2]);
 }
});
