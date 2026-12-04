import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
const root='http://127.0.0.1:4187';
const expected={
 en:['hero-jaramillo.svg','automated-crm-en-sharp.png','process-choose-en.png','process-brand-en.png','process-build-en.png','process-launch-en.png'],
 es:['hero-jaramillo.svg','automated-crm-original.jpg','process-choose-original.jpg','process-brand-original.jpg','process-build-original.jpg','process-launch-original.jpg']
};
const browser=await chromium.launch({headless:true});
mkdirSync('qa-screenshots',{recursive:true});
try{
 for(const language of ['en','es']){
  const context=await browser.newContext({
   viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:3,
   userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
  });
  const page=await context.newPage();
  await page.route('**/tle_website_demo_visibility?**',route=>route.fulfill({
   status:200,contentType:'application/json',body:'[]'
  }));
  const route=language==='en'?'/website-for-your-business/':'/es/website-for-your-business/';
  const response=await page.goto(root+route,{waitUntil:'load',timeout:30000});
  assert.equal(response?.status(),200,'Website route did not load: '+language);
  await page.waitForFunction(()=>document.documentElement.dataset.tleDemoStatus==='ready',null,{timeout:12000});
  const gallery=page.locator('section.hero.hero-gallery');
  assert.equal(await gallery.count(),1,'Hero section missing: '+language);
  assert.equal(await gallery.locator('.hero-gallery-card').count(),0,'Retired public demo cards must remain hidden: '+language);
  assert.equal(await gallery.locator('a[href="#paquetes"]').count(),1,'Primary package CTA missing: '+language);
  const cta=await gallery.locator('a[href="#paquetes"]').evaluate(el=>{
   const r=el.getBoundingClientRect();return {top:r.top,bottom:r.bottom,width:r.width};
  });
  assert(cta.width>=120&&cta.top>=0&&cta.bottom<=844,'Primary action not in first iPhone screen: '+JSON.stringify(cta));
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
  assert(overflow<=3,'Page causes horizontal overflow on iPhone: '+language+' '+overflow);
  await gallery.screenshot({path:'qa-screenshots/website-gallery-'+language+'-iphone.png',timeout:15000});
  const photos=page.locator('.plan-photo,.step-photo');
  assert.equal(await photos.count(),6,'Expected six individual section photos in '+language);
  for(let i=0;i<6;i++){
   const pic=photos.nth(i),src=await pic.getAttribute('src');
   assert(src?.endsWith('/'+expected[language][i]),'Wrong picture '+(i+1)+' on '+language+': '+src);
   await pic.scrollIntoViewIfNeeded();
   await pic.evaluate(async img=>{if(!img.complete)await new Promise((ok,fail)=>{img.addEventListener('load',ok,{once:true});img.addEventListener('error',fail,{once:true})})});
   const state=await pic.evaluate(img=>{const r=img.getBoundingClientRect();return {naturalWidth:img.naturalWidth,naturalHeight:img.naturalHeight,right:r.right,left:r.left,viewport:document.documentElement.clientWidth}});
   assert(state.naturalWidth>=300&&state.naturalHeight>=190,'Broken or low-resolution image '+src+' '+JSON.stringify(state));
   assert(state.right<=state.viewport+3&&state.left>=-3,'Photo cropped horizontally '+src+' '+JSON.stringify(state));
   console.log('PASS',language,'photo',i+1,expected[language][i],state.naturalWidth+'x'+state.naturalHeight);
  }
  await page.locator('.process').screenshot({path:'qa-screenshots/website-process-'+language+'-iphone.png',timeout:15000});
  console.log('PASS',language,'iPhone viewport, six section photos, no retired demo cards and package CTA visible');
  await context.close();
 }
 for(const language of ['en','es']){
  const context=await browser.newContext({viewport:{width:1024,height:768},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  const page=await context.newPage();
  await page.route('**/tle_website_demo_visibility?**',route=>route.fulfill({status:200,contentType:'application/json',body:'[]'}));
  await page.goto(root+(language==='en'?'/website-for-your-business/':'/es/website-for-your-business/'),{waitUntil:'load',timeout:30000});
  await page.waitForFunction(()=>document.documentElement.dataset.tleDemoStatus==='ready',null,{timeout:12000});
  assert.equal(await page.locator('.hero-gallery-card').count(),0,'Retired demo cards must stay hidden on tablet: '+language);
  const cta=await page.locator('.hero-gallery a[href="#paquetes"]').evaluate(el=>{const r=el.getBoundingClientRect();return {top:r.top,bottom:r.bottom,width:r.width}});
  assert(cta.width>=120&&cta.top>=0&&cta.bottom<=768,'Package CTA clipped on tablet: '+JSON.stringify(cta));
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
  assert(overflow<=3,'Page causes horizontal overflow on tablet: '+language+' '+overflow);
  await page.screenshot({path:'qa-screenshots/website-gallery-'+language+'-tablet.png',fullPage:false});
  console.log('PASS',language,'tablet viewport, retired demo cards hidden, CTA visible and no horizontal overflow');
  await context.close();
 }
}finally{await browser.close()}
