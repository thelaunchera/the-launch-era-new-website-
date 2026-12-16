import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
const require=createRequire(process.env.PP_PLAYWRIGHT_PACKAGE_JSON);
const {chromium,webkit}=require('playwright');
const mime={html:'text/html',mjs:'text/javascript',css:'text/css',webp:'image/webp',png:'image/png',svg:'image/svg+xml'};
const allowed=/^\/(?:[a-z][a-z0-9-]*\.(?:mjs|css)|(?:everyday|wellness|creative|money)-review\/[a-z][a-z0-9-]*\.(?:html|mjs|css)|cover-previews\/[a-z0-9-]+\.webp|notebook-art\/[a-z0-9-]+\.(?:png|svg))$/;
const server=createServer(async(req,res)=>{try{const p=new URL(req.url,'http://localhost').pathname;if(!allowed.test(p)||p.endsWith('.test.mjs')){res.writeHead(404);res.end();return}const bytes=await readFile(new URL('.'+p,import.meta.url));res.writeHead(200,{'Content-Type':mime[p.split('.').pop()]});res.end(bytes)}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
// PNG fixture uses valid chunk CRCs for strict WebKit decoding.
const proof='Q'.repeat(43),access='A'.repeat(43),instance='11111111-1111-4111-8111-111111111111',png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=','base64');
try{for(const [browserName,engine] of [['chromium',chromium],['webkit',webkit]]){
 if(browserName==='webkit'&&process.env.PP_BROWSER_ONLY==='chromium')continue;
 const browser=await engine.launch({headless:true,...(browserName==='chromium'&&process.env.PP_CHROMIUM_EXECUTABLE?{executablePath:process.env.PP_CHROMIUM_EXECUTABLE}:{})});
 try{for(const [edition,count] of Object.entries({everyday:30,wellness:35,creative:30,money:32})){
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   let payload=null,revision=0,allow=false,deviceSession=false,temporary=false,exchangeTemporary=false,exchangeAttempts=0,personalUploaded=false;let adminAllowed=false,adminCalls=0,adminPayload=null,adminRevision=0;const adminToken='Z'.repeat(43),adminInstance='44444444-4444-4444-8444-444444444444';const personalId='personal-33333333-3333-4333-8333-333333333333';const media=new Map(),asset='22222222-2222-4222-8222-222222222222';
   await page.route('https://downloads.thelaunchera.com/studio/pricing-auth/get-session',async route=>route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Credentials':'true','Access-Control-Expose-Headers':'set-auth-jwt','set-auth-jwt':'fixture.admin.jwt'},contentType:'application/json',body:JSON.stringify(adminAllowed?{user:{emailVerified:true},session:{}}:{user:null,session:null})}));
   await page.route('https://downloads.thelaunchera.com/commerce/planner-engine/**',async route=>{
    const req=route.request(),headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Methods':'POST, DELETE, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type'};
    if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
    assert.ok(!req.url().includes(proof));const b=req.postDataJSON();assert.equal(b.edition,edition);
    const json=(data,status=200)=>route.fulfill({status,headers,contentType:'application/json',body:JSON.stringify(data)});
    if(req.url().endsWith('/admin-session')){
     assert.equal(req.headers().authorization,'Bearer fixture.admin.jwt');adminCalls++;if(!adminAllowed)return json({},403);
     return json({edition,version:'2027.1',access_token:adminToken,expires_at:'2027-01-01T00:00:00Z'});
    }
    if(req.headers().authorization==='Bearer '+adminToken){
     assert.equal(adminAllowed,true);
     if(req.url().endsWith('/read'))return json({edition,version:'2027.1',instance_id:adminInstance,revision:adminRevision,payload:adminPayload});
     if(req.url().endsWith('/save')){assert.equal(b.instance_id,adminInstance);assert.equal(b.expected_revision,adminRevision);adminPayload=b.payload;return json({status:'saved',revision:++adminRevision})}
     if(req.url().endsWith('/media-read'))return json({page:b.page,revision:0,strokes:[],photo:null});
     if(req.url().endsWith('/personal-stickers'))return json({items:[]});
     if(req.url().endsWith('/included-stickers'))return json({items:Array.from({length:count},(_,i)=>({id:'planner-2027-'+edition+'-'+String(i+1).padStart(2,'0'),title:'Included fixture '+(i+1)}))});
     if(req.url().endsWith('/included-sticker-image'))return route.fulfill({status:200,headers,contentType:'image/png',body:png});
     return json({},404);
    }
    if(req.url().endsWith('/session')){
     const purchase=req.headers().authorization;
     if(purchase){assert.equal(purchase,'Bearer '+proof);exchangeAttempts++;if(exchangeTemporary)return json({},503);if(!allow)return json({},404);deviceSession=true;return route.fulfill({status:200,headers:{...headers,'Set-Cookie':'__Host-pp_planner_'+edition+'='+('D'.repeat(43))+'; Path=/; Max-Age=15552000; Secure; HttpOnly; SameSite=Strict'},contentType:'application/json',body:JSON.stringify({edition,version:'2027.1',access_token:access,expires_at:'2027-06-12T00:00:00Z'})})}
     if(!deviceSession)return route.fulfill({status:401,headers:{...headers,'Set-Cookie':'__Host-pp_planner_'+edition+'=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Strict'},contentType:'application/json',body:'{}'});
     return json({edition,version:'2027.1',access_token:access,expires_at:'2027-06-12T00:00:00Z'});
    }
    assert.equal(req.headers().authorization,'Bearer '+access);
    if(temporary&&req.url().endsWith('/read'))return json({},503);
    if(!allow)return json({},404);
    if(req.url().endsWith('/media-read'))return json(media.get(b.page)||{page:b.page,revision:0,strokes:[],photo:null});
    if(req.url().endsWith('/media-save')){const old=media.get(b.page);assert.equal(b.expected_revision,old?.revision||0);const v={page:b.page,revision:b.expected_revision+1,strokes:b.strokes,photo:b.photo};media.set(b.page,v);return json({status:'saved',revision:v.revision})}
    if(req.url().endsWith('/photo-upload')){assert.equal(b.mime,'image/jpeg');assert.ok(b.data.length>40);return json({asset_id:asset})}
    if(req.url().endsWith('/photo-read')){assert.equal(b.asset_id,asset);return route.fulfill({status:200,headers,contentType:'image/png',body:png})}
    if(req.url().endsWith('/read'))return json({edition,version:'2027.1',instance_id:instance,revision,payload});
    if(req.url().endsWith('/personal-stickers'))return json({items:personalUploaded?[{id:personalId,title:'Personal fixture'}]:[]});
    if(req.url().endsWith('/personal-sticker-upload')){assert.ok(b.data.length>40);personalUploaded=true;return json({id:personalId})}
    if(req.url().endsWith('/personal-sticker-image')){assert.equal(b.asset_id,personalId);return route.fulfill({status:200,headers,contentType:'image/png',body:png})}
    if(req.url().endsWith('/included-stickers'))return json({items:Array.from({length:count},(_,i)=>({id:'planner-2027-'+edition+'-'+String(i+1).padStart(2,'0'),title:'Included fixture '+(i+1)}))});
    if(req.url().endsWith('/included-sticker-image'))return route.fulfill({status:200,headers,contentType:'image/png',body:png});
    if(req.url().endsWith('/save')){assert.equal(b.expected_revision,revision);payload=b.payload;return json({status:'saved',revision:++revision})}
    return json({},404);
   });
   let recoveryRequests=0;
   await page.route('https://downloads.thelaunchera.com/commerce/everyday/recover',async route=>{
    const req=route.request(),headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type'};
    if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
    assert.equal(edition,'everyday');assert.equal(req.method(),'POST');assert.equal(req.headers().authorization,undefined);assert.equal(req.postDataJSON().email,'buyer@example.invalid');assert.ok(['en','es'].includes(req.postDataJSON().locale));recoveryRequests++;
    return route.fulfill({status:200,headers,contentType:'application/json',body:'{"received":true}'});
   });
   const url=origin+'/'+edition+'-review/index.html?buyer=2027.1';
   await page.goto(url+'#purchase='+proof);await page.getByRole('button',{name:'Use private access link / Usar enlace privado',exact:true}).waitFor();assert.equal(await page.locator('#ppPrivateGate > form').isVisible(),false);assert.equal(await page.locator('main').isVisible(),false);assert.equal(await page.locator('#stickerChoices img').count(),0);assert.ok(!page.url().includes(proof));assert.equal(await page.evaluate(()=>history.state?.ppPlanner2027??null),null);
   if(edition==='everyday'){
    const recovery=page.locator('#ppPrivateGate details');assert.equal(await recovery.isVisible(),true);
    await recovery.locator('summary').click();await recovery.locator('input[type=email]').fill('buyer@example.invalid');await recovery.locator('button[type=submit]').click();await recovery.getByRole('status').filter({hasText:'If this email has an eligible purchase'}).waitFor();
    assert.equal(recoveryRequests,1);assert.equal(await recovery.locator('input').inputValue(),'');assert.equal(await page.locator('main').isVisible(),false);assert.equal(await page.locator('#ppPrivateGate > form').isVisible(),false);
   }else assert.equal(await page.locator('#ppPrivateGate details').count(),0);
   allow=true;exchangeTemporary=true;
   // Use the same recovery form a buyer can use on a reopened device.
   await page.getByRole('button',{name:'Use private access link / Usar enlace privado',exact:true}).click();await page.locator('#ppPrivateGate > form input').fill(proof);await page.locator('#ppPrivateGate > form button[type=submit]').click();await page.getByRole('button',{name:'Try again / Reintentar',exact:true}).waitFor();assert.equal(exchangeAttempts,2);assert.ok(!page.url().includes(proof));assert.equal(await page.evaluate(()=>history.state?.ppPlanner2027??null),null);assert.equal(await page.evaluate(()=>JSON.stringify(localStorage).includes('Q'.repeat(43))||JSON.stringify(sessionStorage).includes('Q'.repeat(43))),false);exchangeTemporary=false;await page.getByRole('button',{name:'Try again / Reintentar',exact:true}).click();await page.locator('#nbCover').waitFor();assert.equal(exchangeAttempts,3);assert.ok(!page.url().includes(proof));await page.waitForFunction(n=>document.querySelectorAll('#stickerChoices img').length===n,count);
   assert.equal(await page.evaluate(()=>document.cookie.includes('pp_planner')),false);assert.equal(await page.evaluate(()=>history.state?.ppPlanner2027??null),null);
   await page.locator('#nbEdit').click();assert.equal(await page.locator('#nbDesigns button').count(),18);await page.locator('#nbDesigns button').nth(17).click();await page.locator('#nbCoverArt img.nb-cover-image').evaluate(async img=>{await img.decode();if(!img.naturalWidth)throw Error('Editorial cover did not decode')});await page.locator('#nbEditTab-text').click();await page.locator('#nb-title').fill('Private fixture cover');await page.locator('#nbEditDone').click();
   await page.locator('#nbCoverStickers').click();await page.getByRole('button',{name:'Add Included fixture 1',exact:true}).click();await page.locator('#nbCloseStickers').click();await page.locator('#nbCoverArt #stickerBoard .placed-sticker').waitFor({state:'visible'});assert.equal(await page.locator('#nbCoverArt #stickerBoard .placed-sticker').count(),1);
   await page.locator('#nbOpen').click();assert.equal(await page.locator('#stickerBoard .placed-sticker').count(),0);assert.equal(await page.locator('#nbView-draw').isVisible(),true);
   const openPanel=async name=>{await page.locator('#nbMenuOpen').click();await page.getByRole('button',{name,exact:true}).click()};
   const edit=async()=>{
    if(edition==='everyday'){const note=page.locator('#notes');if(!await note.isVisible())await page.locator('#nbSheet').click();await note.fill('Private fixture note');return}
    if(edition==='wellness'){await openPanel('Meals');await page.getByLabel('Breakfast',{exact:true}).fill('Private fixture meal');return}
    if(edition==='creative'){await page.getByLabel('Post title',{exact:true}).fill('Private fixture post');return}
    await openPanel('Budget');await page.getByLabel('Food',{exact:true}).fill('350');await page.getByLabel('Food',{exact:true}).press('Tab');
   };
   {await page.locator('.nb-month-rail [data-month="4"]').click();assert.equal(await page.locator('#date').inputValue(),'2027-04-01')}await edit();await page.locator('#nbView-stickers').click();await page.getByRole('button',{name:'Add Included fixture 2',exact:true}).click();await page.getByRole('button',{name:'My Stickers',exact:true}).click();await page.locator('.pp-personal-upload input').setInputFiles({name:'Personal fixture.png',mimeType:'image/png',buffer:png});await page.getByRole('button',{name:'Add Personal fixture',exact:true}).click();assert.equal(await page.locator('#stickerBoard .placed-sticker').count(),2);await page.locator('#nbCloseStickers').click();
   await page.locator('#nbView-draw').click();await page.locator('.nb-tool-popover summary').filter({hasText:/^Photo$/}).click();await page.locator('#inkPhoto').waitFor();await page.waitForFunction(()=>!document.getElementById('inkPhoto').disabled);await page.locator('#inkPhoto').setInputFiles({name:'fixture.png',mimeType:'image/png',buffer:png});const ink=page.locator('#inkBoard');await ink.locator('image').waitFor();await page.getByRole('button',{name:'Larger +',exact:true}).click();await page.getByRole('button',{name:'Pen',exact:true}).click();await ink.scrollIntoViewIfNeeded();const box=await ink.boundingBox();assert.equal(await ink.evaluate(el=>getComputedStyle(el).touchAction),'none');assert.equal(await ink.evaluate(el=>getComputedStyle(el).pointerEvents),'all');await page.touchscreen.tap(box.x+box.width*.12,box.y+box.height*.12);assert.equal(await ink.locator('path').count(),1);await page.getByRole('button',{name:'Undo drawing',exact:true}).click();assert.equal(await ink.locator('path').count(),0);await page.waitForFunction(()=>document.getElementById('inkStatus').textContent==='Drawing and photo saved');await ink.scrollIntoViewIfNeeded();const nextBox=await ink.boundingBox();await page.mouse.move(nextBox.x+nextBox.width*.15,nextBox.y+nextBox.height*.15);await page.mouse.down();await page.mouse.move(nextBox.x+nextBox.width*.25,nextBox.y+nextBox.height*.25,{steps:5});await page.mouse.up();assert.equal(await ink.locator('path').count(),1);await page.waitForFunction(()=>document.getElementById('inkStatus').textContent==='Drawing and photo saved');const storedMedia=[...media.values()].find(v=>v.photo);assert.equal(storedMedia.photo.asset_id,asset);assert.ok(storedMedia.photo.w>.38);assert.equal(storedMedia.strokes.length,1);assert.ok(!JSON.stringify(storedMedia).includes('blob:'));await page.locator('#nbView-draw').click();
   await page.waitForFunction(()=>document.getElementById('status')?.textContent==='Saved');
   assert.ok(revision>0);assert.ok(Object.values(payload.pages).some(p=>p.elements.some(e=>e.assetId===personalId)));assert.equal(JSON.parse(payload.pages['notes:review-cover-settings'].text).title,'Private fixture cover');assert.equal(JSON.parse(payload.pages['notes:review-cover-settings'].text).design,17);assert.equal(payload.pages['notes:review-cover'].elements.length,1);let saved=JSON.stringify(payload);assert.ok(!saved.includes('blob:')&&!saved.includes(proof));
   assert.ok(saved.includes(edition==='everyday'?'Private fixture note':edition==='wellness'?'Private fixture meal':edition==='creative'?'Private fixture post':'350'));
   assert.equal(await page.evaluate(()=>Object.keys(sessionStorage).some(k=>k.startsWith('pp-2027-'))||Object.keys(localStorage).some(k=>k.startsWith('pp-2027-'))),false);
   await page.reload();{await page.locator('.paper,article').waitFor();assert.equal(await page.locator('#date').inputValue(),'2027-04-01');if(edition==='everyday'){assert.equal(await page.locator('#date').inputValue(),'2027-04-01');assert.equal(await page.locator('#notes').isVisible(),true,'Restore the exact saved sheet')}else if(edition==='wellness')assert.equal(await page.getByLabel('Breakfast',{exact:true}).inputValue(),'Private fixture meal');else if(edition==='creative')assert.equal(await page.getByLabel('Post title',{exact:true}).inputValue(),'Private fixture post');else assert.equal(await page.getByLabel('Food',{exact:true}).inputValue(),'350');await page.locator('#stickerBoard .placed-sticker[aria-label="Personal fixture"]').waitFor();assert.equal(await page.locator('#stickerBoard .placed-sticker').count(),2);await page.locator('#nbBack').click()}await page.locator('#nbCover').waitFor();assert.equal(await page.locator('#nbCoverArt .nb-title').innerText(),'Private fixture cover');await page.locator('#nbCoverArt #stickerBoard .placed-sticker').waitFor({state:'visible'});assert.equal(await page.locator('#nbCoverArt #stickerBoard .placed-sticker').count(),1);
   await page.locator('#nbOpen').click();
   if(edition==='everyday'){const note=page.locator('#notes');if(!await note.isVisible())await page.locator('#nbSheet').click();assert.equal(await note.inputValue(),'Private fixture note')}
   else if(edition==='wellness'){await openPanel('Meals');assert.equal(await page.getByLabel('Breakfast',{exact:true}).inputValue(),'Private fixture meal')}
   else if(edition==='creative')assert.equal(await page.getByLabel('Post title',{exact:true}).inputValue(),'Private fixture post');
   else{await openPanel('Budget');assert.equal(await page.getByLabel('Food',{exact:true}).inputValue(),'350')}
   await page.locator('#stickerBoard .placed-sticker[aria-label="Personal fixture"]').waitFor();await page.locator('#stickerBoard .placed-sticker[aria-label="Personal fixture"] img').evaluate(img=>img.decode());assert.equal(await page.locator('#stickerBoard .placed-sticker').count(),2);
   await page.locator('#nbView-draw').click();await page.locator('#inkBoard image').waitFor();assert.equal(await page.locator('#inkBoard path').count(),1);await page.locator('#nbView-draw').click();
   await page.setViewportSize({width:1024,height:768});{await page.waitForFunction(()=>document.querySelector('.pp-motion-spread')!==null);const tool=await page.locator('.nb-toolbar').boundingBox();assert.ok(tool.width<600&&tool.height<65,'Landscape toolbar remains compact: '+JSON.stringify(tool));await page.getByRole('button',{name:'Notes page',exact:true}).click();assert.equal(await page.locator('.paper,article').isVisible(),false);await page.getByRole('button',{name:'Stickers on notes',exact:true}).click();assert.equal(await page.locator('.pp-motion-left-graphics #stickerBoard .placed-sticker').count(),0,'Notes must not inherit planner stickers');}await page.locator('#nbCloseStickers').click();await page.getByRole('button',{name:'Planner page',exact:true}).click();{await page.locator('#stickerBoard .placed-sticker[aria-label="Personal fixture"]').waitFor();assert.equal(await page.locator('#stickerBoard .placed-sticker').count(),2,'Returning from Notes retains both private stickers');}await page.setViewportSize({width:390,height:844});
   {await page.locator('#nbBack').click();await page.waitForFunction(()=>document.getElementById('status')?.textContent==='Saved');saved=JSON.stringify(payload)}temporary=true;await page.reload();await page.getByRole('button',{name:'Try again / Reintentar',exact:true}).waitFor();assert.equal(await page.locator('#ppPrivateGate > form').isVisible(),false);assert.equal(await page.evaluate(()=>history.state?.ppPlanner2027??null),null);temporary=false;await page.getByRole('button',{name:'Try again / Reintentar',exact:true}).click();await page.locator('#nbCover').waitFor();await page.waitForFunction(n=>document.querySelectorAll('#stickerChoices img').length===n,count);await page.locator('#nbCoverStickers').click();await page.getByRole('button',{name:'My Stickers',exact:true}).waitFor();await page.getByRole('button',{name:'My Stickers',exact:true}).click();await page.getByRole('button',{name:'Add Personal fixture',exact:true}).locator('img').evaluate(img=>img.decode());await page.locator('#nbCloseStickers').click();
   if(edition==='everyday'){
    const originalExchanges=exchangeAttempts;
    // Let the private sticker request finish before navigating away, especially on WebKit.
    // This asserts a real successful response, rather than swallowing access-control errors.
    const afterPersonalImage=async navigate=>{const pending=page.waitForResponse(res=>res.url().endsWith('/personal-sticker-image')&&res.request().method()==='POST');await navigate();const res=await pending;assert.equal(res.status(),200);assert.equal(await res.finished(),null);};
    await afterPersonalImage(()=>page.goto(url+'&layout=dashboard&section=meal'));
    await page.locator('#lifeColorCycle').waitFor();
    await page.locator('.life-week-form').getByLabel('Recipe').selectOption('oats');
    await page.locator('.life-week-form').getByRole('button',{name:'Add meal to calendar'}).click();
    await page.locator('.life-activities').getByText('Berry overnight oats · ×1',{exact:true}).waitFor();
    await page.locator('.life-mobile-dock [data-view="more"]').click();await page.locator('.life-nav').getByRole('button',{name:'Workouts',exact:true}).click();
    await page.locator('.life-week-form').getByLabel('Routine').selectOption('foundation');
    await page.locator('.life-week-form').getByRole('button',{name:'Add workout to calendar'}).click();
    await page.locator('.life-activities').getByText(/The feel-good start · \d+ min/).waitFor();
    await page.locator('.life-mobile-dock [data-view="home"]').click();
    await page.locator('.life-wins').waitFor();
    const activity=page.locator('.life-activities li').filter({hasText:'Berry overnight oats · ×1'});await activity.locator('input[type=checkbox]').check();
    await page.locator('.life-toast[data-kind=win]').waitFor();assert.equal(await page.locator('.life-wins progress').evaluate(p=>p.value),1);
    await page.locator('.life-toast').waitFor({state:'hidden',timeout:7000});
    await page.setViewportSize({width:820,height:1180});assert.equal(await page.locator('.life-mobile-dock').isVisible(),false);assert.equal(await page.locator('.life-nav').isVisible(),true);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
    const sectionNames=['Home','Plan','Habits','Routines','Projects','Notes','Reset','Your year','Goals','Bucket list','Challenges','Workouts','Meals','Wellness','Money','Library','Learning','Travel','Household','People','Events','Stickers','Drawing','Settings'];
    for(const name of sectionNames){await page.locator('.life-nav').getByRole('button',{name,exact:true}).click();assert.equal((await page.locator('.life-nav button[aria-current=page]').innerText()).trim(),name);assert.equal(await page.locator('.life-intro h1').isVisible(),true);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true,'Tablet section overflow: '+name)}
    await page.locator('.life-nav').getByRole('button',{name:'Habits',exact:true}).click();
    await page.getByLabel('Habit 1',{exact:true}).fill('Fixture habit');
    await page.locator('.habit-table tbody tr').first().locator('input[type=checkbox]:enabled').first().check();
    await page.locator('.life-toast[data-kind=win]').waitFor();assert.match(await page.locator('#habitProgress').innerText(),/Completed: 1/);
    await page.locator('.life-nav').getByRole('button',{name:'Routines',exact:true}).click();
    await page.locator('.routine-row input:not([type=checkbox])').first().fill('Fixture routine');
    await page.locator('.routine-row input[type=checkbox]').first().check();await page.locator('.life-toast[data-kind=win]').waitFor();
    await page.locator('.life-nav').getByRole('button',{name:'Goals',exact:true}).click();
    await page.locator('.life-list-form input').fill('Fixture goal');await page.locator('.life-list-form button').click();await page.locator('.life-ledger-row').filter({hasText:'Fixture goal'}).locator('input[type=checkbox]').check();await page.waitForFunction(()=>document.getElementById('status')?.textContent==='Saved');
    assert.equal(new URL(page.url()).searchParams.get('section'),'goals');
    assert.ok(JSON.stringify(payload).includes('Fixture habit'));assert.ok(JSON.stringify(payload).includes('Fixture routine'));assert.ok(JSON.stringify(payload).includes('Fixture goal'));

    await page.setViewportSize({width:390,height:844});assert.equal(await page.locator('.life-mobile-dock').isVisible(),true);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
    await page.locator('.life-mobile-dock [data-view="more"]').click();await page.locator('.life-nav').getByRole('button',{name:'Settings',exact:true}).click();

    await page.getByLabel('Your preferred name (optional)').fill('Fixture buyer');await page.getByRole('button',{name:'Save preferences',exact:true}).click();
    await page.waitForFunction(()=>document.getElementById('status')?.textContent==='Saved');
    assert.equal(exchangeAttempts,originalExchanges);assert.ok(JSON.stringify(payload).includes('Berry overnight oats'));assert.ok(JSON.stringify(payload).includes('The feel-good start'));assert.ok(JSON.stringify(payload).includes('Private fixture note'));
    await afterPersonalImage(()=>page.getByRole('button',{name:'Open classic notebook',exact:true}).click());await page.locator('#nbCover').waitFor();assert.equal(exchangeAttempts,originalExchanges);
    await page.locator('#nbCoverMenu').click();await page.locator('#nbDashboard').click();await page.locator('.life-mobile-dock [data-view="more"]').click();await page.locator('.life-nav').getByRole('button',{name:'Settings',exact:true}).click();await page.getByLabel('Your preferred name (optional)').waitFor();assert.equal(await page.getByLabel('Your preferred name (optional)').inputValue(),'Fixture buyer');assert.equal(exchangeAttempts,originalExchanges);
    await afterPersonalImage(()=>page.getByRole('button',{name:'Open classic notebook',exact:true}).click());await page.locator('#nbCover').waitFor();await page.waitForFunction(()=>['Private planner ready','Saved'].includes(document.getElementById('status')?.textContent));assert.equal(exchangeAttempts,originalExchanges);assert.ok(JSON.stringify(payload).includes('Fixture buyer'));assert.ok(JSON.stringify(payload).includes('Berry overnight oats'));assert.ok(JSON.stringify(payload).includes('The feel-good start'));saved=JSON.stringify(payload);
   }
   allow=false;deviceSession=false;await page.reload();await page.getByRole('button',{name:'Use private access link / Usar enlace privado',exact:true}).waitFor();assert.equal(await page.locator('#ppPrivateGate > form').isVisible(),false);assert.equal(await page.locator('main').isVisible(),false);assert.equal(await page.locator('#stickerChoices img').count(),0);assert.deepEqual(errors,[]);
   // Same browser previously opened a buyer's notebook: the admin route must not reuse that token or state.
   await page.goto(url+'&studio=neon');await page.getByRole('button',{name:'Try again / Reintentar',exact:true}).waitFor();
   assert.equal(await page.locator('main').isVisible(),false);assert.equal(await page.locator('#ppPrivateGate > form').isVisible(),false);assert.equal(adminCalls,0);assert.equal(await page.locator('#ppPrivateGate details').count(),0);
   adminAllowed=true;await page.getByRole('button',{name:'Try again / Reintentar',exact:true}).click();await page.locator('#nbCover').waitFor();
   assert.equal(adminCalls,1);assert.notEqual(await page.locator('#nbCoverArt .nb-title').innerText(),'Private fixture cover');
   await page.waitForFunction(n=>document.querySelectorAll('#stickerChoices img').length===n,count);
   await page.locator('#nbEdit').click();await page.locator('#nbEditTab-text').click();await page.locator('#nb-title').fill('Independent Studio fixture');await page.locator('#nbEditDone').click();await page.waitForFunction(()=>document.getElementById('status')?.textContent==='Saved');
   assert.ok(adminRevision>0);assert.ok(JSON.stringify(adminPayload).includes('Independent Studio fixture'));assert.equal(JSON.stringify(payload),saved);
   await page.reload();await page.locator('#nbCover').waitFor();assert.equal(await page.locator('#nbCoverArt .nb-title').innerText(),'Independent Studio fixture');assert.equal(adminCalls,2);
   assert.deepEqual(errors,[]);
   console.log(browserName+' '+edition+' actual private notebook and Studio isolation fixture PASS');
  }finally{await page.close()}
 }}finally{await browser.close()}
}}finally{await new Promise(r=>server.close(r))}
