// Real editor JS/HTML with isolated local network fixtures; no real orders or uploads.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium,webkit}=createRequire(process.env.PP_PLAYWRIGHT_PACKAGE_JSON)('playwright');
const origin='http://127.0.0.1:8768',base='https://downloads.thelaunchera.com/commerce/card-stage';
const key='11111111-1111-4111-8111-111111111111',ref='22222222-2222-4222-8222-222222222222';
const jpg=Buffer.alloc(128);jpg[0]=255;jpg[1]=216;jpg[126]=255;jpg[127]=217;
const cover='data:image/jpeg;base64,'+jpg.toString('base64');
for(const [label,engine] of [['Chromium',chromium],['WebKit',webkit]]){
 const browser=await engine.launch();
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  let mode='worker',legacy=0,legacyCover=0,stage=0,load=0,saved=null,coverReady=false;
  await page.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(url.origin===origin)return route.continue();
   const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type'};
   const reply=(data,status=200)=>route.fulfill({status,headers,contentType:'application/json',body:JSON.stringify(data)});
   const old=url.hostname.endsWith('.supabase.co')&&url.pathname.endsWith('/pop-peel-card-extras');
   const oldCover=url.hostname.endsWith('.supabase.co')&&url.pathname.endsWith('/pop-peel-card-cover');
   if(url.hostname==='downloads.thelaunchera.com'&&url.pathname==='/commerce/card-prices')return reply({currency:'usd',prices:{digital:149,print:249,animated:499},checkout_enabled:true,vintage_ready:true,new_cards_ready:[],catalog:[],custom_cover_ready:coverReady});
   if(req.url()!==base&&!old&&!oldCover)return route.abort();
   if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
   const d=req.postDataJSON();assert.equal(d.card_key,key);
   if(oldCover){legacyCover++;assert.equal(d.action,'load');assert.equal(d.ref,ref);assert.equal(d.delivery,'signed-link');return reply({coverData:cover});}
   if(old){legacy++;assert.equal(d.action,'load');assert.equal(d.ref,ref);return reply({settings:saved});}
   if(d.action==='stage'){
    stage++;
    if(d.coverData){assert.equal(d.coverData,cover);return reply({ref,coverData:cover});}
    assert.equal(d.settings.frontOnly,true);assert.equal(d.frontOnly,undefined);assert.equal(d.audioData,'');saved=d.settings;
    return reply({ref,frontText:saved.frontText});
   }
   assert.equal(d.action,'load');assert.equal(d.ref,ref);load++;
      if(mode==='legacy')return reply({error:'legacy_required'},404);
   if(mode==='denied')return reply({error:'not_found'},404);
   if(mode==='unavailable')return reply({error:'private_storage_unavailable'},503);
   if(d.coverOnly)return reply({coverData:cover});
   return reply({settings:saved,coverData:'',audioData:''});
  });
  await page.goto(origin+'/pop-and-peel/cards/?lang=en');
  await page.waitForFunction(()=>!!window.PopPeelExtras?.stage&&!!window.PopPeelCards?.normalizeFront);
  const out=await page.evaluate(async key=>{window.PopPeelExtras.setFront({text:'QA private cover text',color:'#703447'});return window.PopPeelExtras.stage(key,[],'digital');},key);
  assert.equal(out,ref);assert.equal(saved.frontText.text,'QA private cover text');assert.equal(stage,1);
  await page.evaluate(async ({key,ref})=>{window.PopPeelExtras.reset();await window.PopPeelExtras.restore(key,ref,[]);},{key,ref});
  assert.equal(await page.evaluate(()=>window.PopPeelExtras.getFront().text),'QA private cover text');
  for(const rejected of ['denied','unavailable']){mode=rejected;await assert.rejects(page.evaluate(async({key,ref})=>window.PopPeelExtras.restore(key,ref,[]),{key,ref}));assert.equal(legacy,0);}
  mode='legacy';await page.evaluate(async({key,ref})=>window.PopPeelExtras.restore(key,ref,[]),{key,ref});assert.equal(legacy,1);
  mode='worker';
  const result=await page.evaluate(async({key,cover})=>{const saved=await privateCoverRequest({action:'stage',card_key:key,coverData:cover});return privateCoverRequest({action:'load',card_key:key,ref:saved.ref});},{key,cover});
  assert.equal(result.coverData,cover);assert.equal(stage,2);assert.equal(load,5);
  for(const rejected of ['denied','unavailable']){mode=rejected;await assert.rejects(page.evaluate(async({key,ref})=>privateCoverRequest({action:'load',card_key:key,ref}),{key,ref}));assert.equal(legacyCover,0);}
  mode='legacy';const oldCoverResult=await page.evaluate(async({key,ref})=>privateCoverRequest({action:'load',card_key:key,ref}),{key,ref});
  assert.equal(oldCoverResult.coverData,cover);assert.equal(oldCoverResult.legacy,true);assert.equal(legacyCover,1);assert.equal(stage,2);
  await page.evaluate(async cover=>{restoreOwnCover(cover);await refreshCardPrices();drawFormats()},cover);
  assert.equal(await page.locator('#add').isDisabled(),true);assert.equal(await page.locator('#buyNow').isDisabled(),true);assert.match(await page.locator('#ppPurchaseAvailability').textContent(),/personal cover/);
  coverReady=true;await page.locator('#ppRetryPurchaseAvailability').click();await page.waitForFunction(()=>!document.getElementById('add').disabled&&!document.getElementById('buyNow').disabled);assert.equal(await page.locator('#ppPurchaseAvailability').isHidden(),true);assert.equal(await page.evaluate(()=>ownCoverActive()),true);
  console.log(label+': actual editor stage/restore, cover readback, explicit legacy and denied paths passed');
  await page.close();
 }finally{await browser.close();}
}
