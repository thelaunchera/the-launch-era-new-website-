import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const {chromium,webkit}=createRequire(process.env.PP_PLAYWRIGHT_PACKAGE_JSON)('playwright');
const source=readFileSync('public/pop-and-peel/assets/order-feedback.js','utf8');
for(const engine of [chromium,webkit]){
 const browser=await engine.launch();
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
  await page.setContent('<!doctype html><html><body><dialog id="cart"><button>Checkout</button></dialog></body></html>');
  await page.addScriptTag({content:source});
  await page.evaluate(()=>document.querySelector('#cart').showModal());
  for(const [kind,lang,title] of [['confirmed','en','Order confirmed!'],['emailPending','es','¡Pedido confirmado!'],['pending','en',"We're confirming your order."],['promo','es','Este código no se pudo aplicar.'],['payment','en',"We couldn't open checkout."],['uncertain','es','Aún no pudimos confirmar tu pedido.'],['library','en','Your order is ready!'],['libraryError','es','No pudimos abrir tu pedido.']]){
   await page.evaluate(([k,l])=>{window.PPOrderFeedback.show(k,l) },[kind,lang]);
   const dialog=page.locator('#pp-order-feedback');await dialog.waitFor({state:'visible'});
   assert.equal(await dialog.locator('h2').textContent(),title);
   assert.equal(await dialog.getAttribute('lang'),lang);
   const box=await dialog.boundingBox();assert.ok(box.x>=0&&box.x+box.width<=390&&box.y>=0&&box.y+box.height<=844);
   assert.ok(!/Stripe|Neon|Supabase|Worker|API|CARDTEST100/i.test(await dialog.innerText()));
   await dialog.getByRole('button').click();await dialog.waitFor({state:'hidden'});
   assert.equal(await page.locator('#cart').evaluate(x=>x.open),true);
  }
 }finally{await browser.close()}
}
const shop=readFileSync('public/pop-and-peel/index.html','utf8'),lib=readFileSync('public/pop-and-peel/download/index.html','utf8'),thanks=readFileSync('public/pop-and-peel/thank-you/index.html','utf8');
assert.ok(shop.indexOf("d?.status!=='ready'")<shop.indexOf("await window.PPOrderFeedback.show(d.email_sent"));
assert.ok(shop.includes("link.searchParams.set('notice','shown')"));
assert.ok(!shop.includes('throw Error(d?.message||'));
assert.ok(lib.includes("if(state==='ready'&&!orderNoticeSeen)"));
assert.ok(thanks.includes("PPOrderFeedback.show('pending',lang)"));
console.log('Purchase outcome modal: Chromium/WebKit, bilingual, mobile, safe confirmed/pending/error, no provider information.');