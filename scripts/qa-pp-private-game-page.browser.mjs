// Offline browser fixture: no real order, request or credential leaves the runner.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
import {rewardIds} from "../public/play/shared/private-game-client.mjs";
const {chromium,webkit}=createRequire(process.env.PP_PLAYWRIGHT_PACKAGE_JSON)("playwright");
const root=new URL("../",import.meta.url),read=p=>readFileSync(new URL(p,root),"utf8");
const origin="https://thelaunchera.com",token="T".repeat(43),key="ppStickerQuestProgressV2";
const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a/f8AAAAASUVORK5CYII=","base64");
const webp=Buffer.from([82,73,70,70,4,0,0,0,87,69,66,80]);
const doc=body=>"<!doctype html><html><head></head><body>"+body+"</body></html>";
const games={
 "missing-christmas-star":["game-missing-christmas-star",doc('<div id="setupOverlay"><div><img src="assets/cover.webp"><button id="original">Original</button></div></div>')],
 "great-christmas-game":["game-great-christmas-game",doc('<div id="setupOverlay"><div><img src="data:image/png;base64,'+png.toString("base64")+'"><button id="original">Original</button></div></div>')],
 "wedding-guest-quest":["game-wedding-guest-quest",doc('<button id="original">Original</button>')],
 "sticker-studio-challenge":["game-sticker-quest",read("private-games/sticker-quest/index.html")]
};
for(const [name,engine] of [["Chromium",chromium],["WebKit",webkit]]){
 const browser=await engine.launch();
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true});
  const page=await context.newPage();let denied=false,legacyCalls=0;const calls=[];
  await page.route("**/*",async route=>{
   const request=route.request(),u=new URL(request.url());
   if(u.origin===origin){
    if(u.pathname==="/qa-seed/"||u.pathname==="/pop-and-peel/download/")return route.fulfill({contentType:"text/html",body:doc("fixture")});
    const game=Object.keys(games).find(k=>u.pathname==="/play/"+k+"/");
    if(game)return route.fulfill({contentType:"text/html",body:read("public/play/"+game+"/index.html")});
    if(/^\/play\/shared\/private-game-(client|premium|page)\.mjs$/.test(u.pathname))return route.fulfill({contentType:"text/javascript",body:read("public"+u.pathname)});
    if(u.pathname.endsWith("analytics.js")||u.pathname.endsWith("game-feedback.js"))return route.fulfill({contentType:"text/javascript",body:""});
    return route.abort();
   }
   if(u.origin==="https://downloads.thelaunchera.com"){
    const headers={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"GET, OPTIONS","Access-Control-Allow-Headers":"Authorization"};
    if(request.method()==="OPTIONS")return route.fulfill({status:204,headers});
    assert.equal(request.headers().authorization,"Bearer "+token);assert.ok(!u.href.includes(token));calls.push(u.pathname);
    if(denied)return route.fulfill({status:404,headers,contentType:"application/json",body:'{"error":"not_found"}'});
    if(u.pathname==="/commerce/game-asset"){
     const slug=u.searchParams.get("slug"),entry=Object.values(games).find(v=>v[0]===slug);assert.ok(entry);
     if(u.searchParams.get("file")==="index.html")return route.fulfill({headers,contentType:"application/json",body:JSON.stringify({slug,html:entry[1]})});
     return route.fulfill({headers,contentType:"image/webp",body:webp});
    }
    if(u.pathname==="/commerce/game-rewards"){
     if(u.searchParams.get("list")==="1")return route.fulfill({headers,contentType:"application/json",body:JSON.stringify({stickers:rewardIds.map(id=>({id,title:id,category:"creator",source_bytes:png.length}))})});
     assert.ok(rewardIds.includes(u.searchParams.get("sticker")));return route.fulfill({headers,contentType:"image/png",body:png});
    }
    return route.abort();
   }
   if(u.hostname==="ulmjngflopipcradglno.supabase.co"&&u.pathname.endsWith("/game-launch")){
    const headers={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"Content-Type, Accept"};
    if(request.method()==="OPTIONS")return route.fulfill({status:204,headers});
    legacyCalls++;assert.equal(request.postDataJSON().ticket,"historic.signed");
    return route.fulfill({headers,contentType:"application/json",body:JSON.stringify({html:doc('<button id="legacy">Legacy</button>')})});
   }
   return route.abort();
  });
  await page.goto(origin+"/qa-seed/");
  const saved=JSON.stringify({position:1,stars:2,tokens:1,stickerBook:[rewardIds[0]]});
  await page.evaluate(({key,saved,token})=>{localStorage.setItem(key,saved);localStorage.setItem("ppPurchase",token);},{key,saved,token});
  for(const route of Object.keys(games)){
   await page.goto(origin+"/play/"+route+"/#purchase="+token);
   await page.locator("#state").waitFor({state:"hidden",timeout:25000});
   const frame=page.frameLocator("#game");
   assert.equal(await page.locator("#game").getAttribute("sandbox"),"allow-scripts allow-downloads");
   assert.ok(!page.url().includes(token));assert.ok(!(await page.locator("#game").getAttribute("srcdoc")).includes(token));
   if(route==="sticker-studio-challenge"){
    await frame.locator("#collection .collect-chip:not(.empty)").first().waitFor({state:"attached",timeout:15000});
    const child=page.frames().find(f=>f.parentFrame());
    assert.equal(await child.evaluate(key=>window.PP_GAME_STORAGE.getItem(key),key),saved);
    assert.equal(await child.evaluate(()=>{try{void parent.localStorage;return true}catch{return false}}),false);
    assert.equal(await child.evaluate(()=>window.PP_GAME_STORAGE.getItem("ppPurchase")),null);
    const next=JSON.stringify({position:2,stars:3,tokens:2,stickerBook:rewardIds.slice(0,2)});
    await child.evaluate(({key,next})=>window.PP_GAME_STORAGE.setItem(key,next),{key,next});
    await page.waitForFunction(({key,next})=>localStorage.getItem(key)===next,{key,next});
    await page.reload();await page.locator("#state").waitFor({state:"hidden",timeout:25000});
    assert.equal(await page.frames().find(f=>f.parentFrame()).evaluate(key=>window.PP_GAME_STORAGE.getItem(key),key),next);
    await page.frames().find(f=>f.parentFrame()).evaluate(()=>parent.postMessage({type:"pp-private-game-library"},"*"));
    await page.waitForURL(origin+"/pop-and-peel/download/#"+token);
   }else await frame.locator("#original").waitFor({state:"visible"});
  }
  assert.ok(calls.length>=22);
  denied=true;await page.goto(origin+"/play/wedding-guest-quest/#purchase="+token);
  await page.waitForFunction(()=>document.querySelector("#state").textContent.includes("could not open"));
  assert.equal(legacyCalls,0);
  await page.goto(origin+"/play/wedding-guest-quest/#ticket=historic.signed");await page.reload();
  await page.frameLocator("#game").locator("#legacy").waitFor({state:"visible"});
  assert.equal(legacyCalls,1);
  console.log(name+": four private routes, isolated Quest progress, library return, denial and legacy ticket passed");
  await context.close();
 }finally{await browser.close();}
}
