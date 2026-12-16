import assert from 'node:assert/strict';
import {programs as gymPrograms} from './everyday-review/gym-catalog.mjs';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {point,stroke,eraseAt,addStroke,createHistory,INKS} from './everyday-review/drawing-model.mjs';
assert.deepEqual(point(-1,501),[0,500]);
assert.throws(()=>stroke('invalid',INKS[0],4,[[0,0]]));
const fixtureStroke=stroke('pen',INKS[0],4,[[0,0],[100,100]]);
assert.equal(eraseAt([fixtureStroke],[50,50]).length,0);
assert.throws(()=>addStroke(Array(60).fill(fixtureStroke),fixtureStroke));
const hist=createHistory();hist.commit([fixtureStroke]);assert.equal(hist.undo().length,0);assert.equal(hist.redo().length,1);
import {plannerEngine as planner} from './core.mjs';
import {interiorKeys,weekDays,fieldCommand,checkCommand,habitProgress} from './everyday-review/interior-model.mjs';
const keys=interiorKeys('2027-01-01');
assert.equal(weekDays('2027-01-01').filter(d=>d.enabled).length,3);
assert.equal(weekDays('2027-12-31').filter(d=>d.enabled).length,5);
assert.equal(interiorKeys('2027-01-02').habits,keys.habits);
assert.notEqual(interiorKeys('2027-01-04').habits,keys.habits);
assert.throws(()=>interiorKeys('2028-01-01'));
let demo=planner.createState('everyday');
demo=planner.apply(demo,fieldCommand(demo,keys.habitTemplate,'habit-1','Walk'));
demo=planner.apply(demo,checkCommand(demo,keys.habits,'habit-1-4','Walk',true));
assert.deepEqual(habitProgress(demo,'2027-01-01'),{completed:1,total:3});
assert.deepEqual(habitProgress(demo,'2027-01-04'),{completed:0,total:7});
const require=createRequire(process.env.PP_PLAYWRIGHT_PACKAGE_JSON);
const {chromium,webkit}=require('playwright');
const allowed=new Set(['/everyday-review/index.html','/everyday-review/everyday.css','/everyday-review/everyday.mjs','/core.mjs','/everyday-review/stickers.mjs','/everyday-review/sticker-drawer.mjs','/everyday-review/drawing-tools.mjs','/everyday-review/drawing-model.mjs','/everyday-review/interior-model.mjs','/everyday-review/interior-pages.mjs','/review-editor.mjs','/review-editor.css','/notebook-review.mjs','/notebook-review.css','/private-planner-session.mjs','/planner-autosave.mjs','/included-sticker-drawer.mjs','/owned-sticker-client.mjs','/personal-sticker-client.mjs','/notebook-art/tab-normal.png','/notebook-art/tab-selected.png','/notebook-art/everyday-left.svg','/notebook-art/everyday-right.svg',"/cover-previews/01-blush-lavender.webp","/cover-previews/02-rose-gold.webp","/cover-previews/03-watercolor-blossom.webp","/cover-previews/04-blush-leather.webp","/cover-previews/05-botanical-ribbon.webp","/cover-previews/06-colorful-daisies.webp","/cover-previews/07-terracotta-arch.webp","/cover-previews/08-burgundy-bloom.webp","/cover-previews/09-sage-garden.webp","/cover-previews/10-blue-serenity.webp","/cover-previews/11-peach-botanical.webp","/cover-previews/12-lavender-moon.webp"]);
// Explicit local fixture dependencies for both legacy and dashboard layouts.
for(const path of ['/everyday-review/life-integrated-modules.mjs','/everyday-review/gym-catalog.mjs','/creative-review/creative-model.mjs','/wellness-review/wellness-model.mjs','/money-review/money-model.mjs','/everyday-review/life-dashboard.mjs','/everyday-review/life-dashboard.css','/planner-pwa.mjs','/planner-sw.js','/everyday-review/manifest.webmanifest','/everyday-review/app-icon-192.png','/motion-book.mjs','/motion-book.css',...['13-editorial-lavender-heart','14-editorial-blush-peony','15-editorial-sage-magnolia','16-editorial-lilac-charms','17-editorial-ivory-sage','18-editorial-botanical-ivory'].map(id=>'/cover-previews/'+id+'.webp')])allowed.add(path);
const server=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://localhost').pathname;if(!allowed.has(path)){res.writeHead(404);res.end();return}const body=await readFile(new URL('.'+path,import.meta.url));res.writeHead(200,{'Content-Type':path.endsWith('.mjs')?'text/javascript':path.endsWith('.css')?'text/css':path.endsWith('.webp')?'image/webp':path.endsWith('.png')?'image/png':path.endsWith('.svg')?'image/svg+xml':'text/html'});res.end(body)}catch{res.writeHead(500);res.end()}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url='http://127.0.0.1:'+server.address().port+'/everyday-review/index.html';
try{
 for(const [name,engine] of [['chromium',chromium],['webkit',webkit]]){
  const browser=await engine.launch({headless:true});
  try{
   // Separate synthetic dashboard session; the legacy coverage below is unchanged.
   for(const width of [390,820,1440]){
    const context=await browser.newContext({viewport:{width,height:900},locale:'en-US'});
    try{
     const page=await context.newPage(),errors=[];
     page.on('pageerror',e=>errors.push(e.message));
     // Delay the real dashboard module to prove the old calendar never becomes visible.
     let release;const barrier=new Promise(resolve=>{release=resolve});
     const delayed=async route=>{await barrier;await route.continue()};
     await page.route('**/life-dashboard.mjs',delayed);
     const opening=page.goto(url+'?layout=dashboard',{waitUntil:'commit'});
     try{await opening;await page.locator('#ppLifeBoot').waitFor({state:'visible'});assert.equal(await page.locator('main').isVisible(),false);assert.equal(await page.locator('#cover').isVisible(),false);assert.equal(await page.locator('#calendar').isVisible(),false);await page.locator('html[data-pp-life-boot]').waitFor()}finally{release()}
     const color=page.locator('#lifeColorCycle');await color.waitFor();await page.unroute('**/life-dashboard.mjs',delayed);assert.equal(await page.locator('#ppLifeBoot').isVisible(),false);assert.equal(await page.locator('html[data-pp-life-boot]').count(),0);assert.equal(await page.locator('main').isVisible(),true);assert.equal(await page.locator('#cover').isVisible(),false);
     // Home shows actionable tools, not a duplicate monthly calendar.
     assert.equal(await page.locator('#calendar').isVisible(),false);
     assert.equal(await page.locator('.life-period').isVisible(),false);
     assert.equal(await page.locator('.life-grid [data-life-space]').count(),6);
     assert.equal(await page.locator('.top .life-menu-toggle').count(),0);
     assert.equal(await page.locator('.life-wins').isVisible(),true);
     const overview=await page.locator('.life-grid').boundingBox();
     assert.ok(overview.y<450,'Overview must appear early: '+JSON.stringify(overview));
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
     if(width<=700){await page.locator('.life-mobile-dock [data-view="more"]').click();await page.locator('.life-menu-close').click();assert.equal(await page.locator('.life-nav').isVisible(),false);await page.locator('.life-mobile-dock [data-view="calendar"]').click();}
     else await page.locator('.life-nav').getByRole('button',{name:'Plan',exact:true}).click();
     assert.equal(await page.locator('#calendar').isVisible(),true);assert.equal(await page.locator('.life-period').isVisible(),true);
     if(width<=700)await page.locator('.life-mobile-dock [data-view="home"]').click();else await page.locator('.life-nav').getByRole('button',{name:'Home',exact:true}).click();
     await page.locator('#next').click();assert.equal(await page.locator('#date').inputValue(),'2027-01-02');await page.locator('#prev').click();assert.equal(await page.locator('#date').inputValue(),'2027-01-01');
     const original=await page.locator('html').evaluate(e=>e.style.getPropertyValue('--bg'));
     await color.click();const changed=await page.locator('html').evaluate(e=>e.style.getPropertyValue('--bg'));assert.notEqual(changed,original);
     await page.reload();await color.waitFor();assert.equal(await page.locator('html').evaluate(e=>e.style.getPropertyValue('--bg')),changed);
     const form=page.locator('.life-form');await form.getByLabel('Activity').fill('Fixture lunch');await form.getByLabel('Time').fill('12:30');await form.getByLabel('Category').selectOption('meal');await form.getByLabel('Date').fill('2027-06-12');await form.getByRole('button',{name:'Add',exact:true}).click();
     const list=page.locator('.life-activities');await list.getByText('Fixture lunch',{exact:true}).waitFor();await list.getByRole('checkbox').check();await list.getByRole('button',{name:'Edit Fixture lunch'}).click();
     await form.getByLabel('Activity').fill('Fixture lunch moved');await form.getByLabel('Date').fill('2027-06-13');await form.getByRole('button',{name:'Save',exact:true}).click();
     await list.getByText('Fixture lunch moved',{exact:true}).waitFor();assert.equal(await list.getByRole('checkbox').isChecked(),true);
     await page.locator('#date').fill('2027-06-12');await page.locator('#date').dispatchEvent('change');assert.equal(await list.getByText('Fixture lunch',{exact:false}).count(),0);
     await page.locator('#date').fill('2027-06-13');await page.locator('#date').dispatchEvent('change');assert.equal(await list.getByText('Fixture lunch moved',{exact:true}).count(),1);
     const nav=page.locator('.life-nav');if(width<=700)await page.locator('.life-mobile-dock [data-view="more"]').click();await nav.getByRole('button',{name:'Money',exact:true}).click();
     await page.locator('.life-money-total').waitFor();assert.equal(await page.locator('.life-money-total').innerText(),'$0.00');
     const ledger=page.locator('.life-money-form');await ledger.getByLabel('Description').fill('Fixture income');await ledger.getByLabel('Amount (USD)').fill('1000');await ledger.getByLabel('Type').selectOption('income');await ledger.getByRole('button',{name:'Add transaction'}).click();
     await ledger.getByLabel('Description').fill('Fixture groceries');await ledger.getByLabel('Amount (USD)').fill('125');await ledger.getByLabel('Type').selectOption('expense');await ledger.getByRole('button',{name:'Add transaction'}).click();assert.equal(await page.locator('.life-money-total').innerText(),'$875.00');
     const limit=page.getByLabel('Budget for Groceries');await limit.fill('300');await limit.dispatchEvent('change');assert.match(await page.locator('.life-budget-row').first().innerText(),/\$175\.00 left/);
     await ledger.getByLabel('Description').fill('Fixture bill');await ledger.getByLabel('Amount (USD)').fill('50');await ledger.getByLabel('Type').selectOption('bill');await ledger.getByRole('button',{name:'Add transaction'}).click();await page.getByRole('button',{name:'Mark paid',exact:true}).click();assert.equal(await page.locator('.life-money-total').innerText(),'$825.00');
     await page.reload();await page.locator('#lifeColorCycle').waitFor();if(width<=700)await page.locator('.life-mobile-dock [data-view="more"]').click();await nav.getByRole('button',{name:'Money',exact:true}).click();assert.equal(await page.locator('.life-money-total').innerText(),'$825.00');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
     if(width<=700)await page.locator('.life-mobile-dock [data-view="more"]').click();await nav.getByRole('button',{name:'Meals',exact:true}).click();
     const transfer=page.locator('.life-transfer');await transfer.getByLabel('First day in Everyday').fill('2027-06-13');
     const payload={name:'meals.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'slg-calendar-week-v1',kind:'meal',entries:[{day:0,slot:'breakfast',title:'Fixture oatmeal'},{day:1,slot:'lunch',title:'Fixture soup'}]}))};
     await transfer.getByLabel('Calendar file').setInputFiles(payload);await transfer.getByRole('button',{name:'Import week'}).click();await page.locator('.life-activities').getByText('Fixture oatmeal',{exact:true}).waitFor();
     await transfer.getByLabel('First day in Everyday').fill('2027-06-13');await transfer.getByLabel('Calendar file').setInputFiles(payload);await transfer.getByRole('button',{name:'Import week'}).click();await page.getByRole('status').filter({hasText:'No new activities to import.'}).waitFor();assert.equal(await page.locator('.life-activities').getByText('Fixture oatmeal',{exact:true}).count(),1);
     await page.locator('#date').fill('2027-06-14');await page.locator('#date').dispatchEvent('change');await page.locator('.life-activities').getByText('Fixture soup',{exact:true}).waitFor();
     const week=page.locator('.life-week-form');await week.getByLabel('Meal slot').selectOption('breakfast');await week.getByLabel('Recipe').selectOption('oats');await week.getByLabel('Servings').selectOption('2');await week.locator('.life-gym-preview summary').click();assert.match(await week.locator('.life-gym-preview').innerText(),/80 g · rolled oats/);assert.match(await week.locator('.life-gym-preview').innerText(),/Refrigerate overnight/);await week.getByRole('button',{name:'Add meal to calendar'}).click();await page.locator('.life-activities').getByText('Berry overnight oats · ×2',{exact:true}).waitFor();
     await week.getByLabel('Recipe').selectOption('oats');await week.getByLabel('Servings').selectOption('2');await week.getByRole('button',{name:'Add meal to calendar'}).click();assert.equal(await page.locator('.life-activities').getByText('Berry overnight oats · ×2',{exact:true}).count(),1);
     const grocery=page.locator('.life-grocery-card');const oats=grocery.locator('.life-grocery-row').filter({hasText:'rolled oats'});assert.match(await oats.innerText(),/80 g/);await oats.getByRole('checkbox').check();await grocery.getByLabel('Extra grocery item').fill('Fixture extra');await grocery.getByRole('button',{name:'Add item',exact:true}).click();await page.reload();await page.locator('#lifeColorCycle').waitFor();assert.equal(await oats.getByRole('checkbox').isChecked(),true);assert.equal(await grocery.getByText('Fixture extra',{exact:true}).count(),1);

     if(width<=700)await page.locator('.life-mobile-dock [data-view="more"]').click();await nav.getByRole('button',{name:'Workouts',exact:true}).click();
     await week.getByLabel('Workout level').selectOption('beginner');await week.getByLabel('Routine').selectOption('foundation');await week.locator('.life-gym-preview summary').click();assert.match(await week.locator('.life-gym-preview').innerText(),/Chair sit-to-stand/);assert.equal(await week.locator('.life-gym-preview ol li').count(),gymPrograms.find(p=>p.id==='foundation').moves.length);await week.getByRole('button',{name:'Add workout to calendar'}).click();await page.locator('.life-activities').getByText(/The feel-good start · \d+ min/).waitFor();
     const session=page.locator('.life-workout-session');await page.locator('.life-activities').getByRole('button',{name:'Start workout',exact:true}).click();await session.waitFor();await session.getByRole('button',{name:'Start timer'}).click();await session.getByRole('button',{name:'Pause',exact:true}).click();await session.getByRole('button',{name:'Close',exact:true}).click();await session.waitFor({state:'detached'});assert.equal(await page.locator('.life-activities').getByRole('checkbox').isChecked(),false);
     await page.locator('.life-activities').getByRole('button',{name:'Start workout',exact:true}).click();for(let i=1;i<gymPrograms.find(p=>p.id==='foundation').moves.length;i++)await session.getByRole('button',{name:'Next exercise'}).click();await session.getByRole('button',{name:'Finish workout'}).click();await session.waitFor({state:'detached'});assert.equal(await page.locator('.life-activities').getByRole('checkbox').isChecked(),true);await page.locator('.life-toast[data-kind=win]').waitFor();
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
     await page.reload();await page.locator('#lifeColorCycle').waitFor();if(width<=700)await page.locator('.life-mobile-dock [data-view="more"]').click();await nav.getByRole('button',{name:'Workouts',exact:true}).click();await page.locator('.life-activities').getByText(/The feel-good start · \d+ min/).waitFor();
     if(width<=700)await page.locator('.life-mobile-dock [data-view="more"]').click();await nav.getByRole('button',{name:'Projects',exact:true}).click();
     const creative=page.locator('.life-integrated-creative');await creative.getByLabel('Post title').fill('Integrated fixture post');await creative.getByLabel('Caption & copy').fill('Integrated fixture caption');await creative.getByLabel('Planned time').fill('11:45');await creative.getByRole('button',{name:'Add content to calendar'}).click();
     if(width<=700)await page.locator('.life-mobile-dock [data-view="home"]').click();else await nav.getByRole('button',{name:'Home',exact:true}).click();
     await page.locator('.life-activities').getByText('Integrated fixture post',{exact:true}).waitFor();
     if(width<=700)await page.locator('.life-mobile-dock [data-view="more"]').click();await nav.getByRole('button',{name:'Wellness',exact:true}).click();
     const wellness=page.locator('.life-integrated-wellness');await wellness.getByRole('button',{name:'Hydration',exact:true}).click();await wellness.getByRole('button',{name:'Add water entry'}).click();assert.equal(await wellness.locator('#waterCount').innerText(),'1 / 8');
     await wellness.getByRole('button',{name:'Sleep',exact:true}).click();await wellness.getByLabel('Hours slept').selectOption('8');
     if(width<=700)await page.locator('.life-mobile-dock [data-view="more"]').click();await nav.getByRole('button',{name:'Money',exact:true}).click();
     const money=page.locator('.life-integrated-money');await money.getByRole('button',{name:'Savings goals',exact:true}).click();await money.locator('details').first().locator('summary').click();await money.getByLabel('Goal 1',{exact:true}).fill('Fixture savings');await money.getByLabel('Target 1',{exact:true}).fill('100');await money.getByLabel('Target 1',{exact:true}).dispatchEvent('change');await money.getByLabel('Saved 1',{exact:true}).fill('25');await money.getByLabel('Saved 1',{exact:true}).dispatchEvent('change');assert.equal(await money.getByLabel('Goal progress 1').evaluate(p=>p.value),25);
     await page.reload();await page.locator('#lifeColorCycle').waitFor();await money.locator('details').first().locator('summary').click();assert.equal(await money.getByLabel('Goal 1',{exact:true}).inputValue(),'Fixture savings');
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
     assert.deepEqual(errors,[]);console.log(name+' dashboard '+width+' PASS');
    }finally{await context.close()}
   }
   for(const width of [360,390,768,820,1024,1440]){
    const context=await browser.newContext({viewport:{width,height:900},locale:'en-US'});
    try{
     const page=await context.newPage(),errors=[];
     page.on('pageerror',e=>errors.push(e.message));
     await page.goto(url);await page.locator('#nbCover').waitFor();const beforeCover=await page.locator('#nbCoverArt').boundingBox();assert.ok(beforeCover.y>=12);await page.locator('#nbEdit').click();assert.equal(await page.locator('#nbSettings').evaluate(d=>d.open),true);assert.equal(await page.locator('#nbCoverArt').evaluate(e=>e.getBoundingClientRect().y),beforeCover.y);assert.equal(await page.locator('#nbDesigns button').count(),18);await page.locator('#nbDesigns button').nth(8).click();await page.locator('#nbEditTab-text').click();assert.equal(await page.locator('#nbDesigns').isVisible(),false);await page.locator('#nb-title').fill('Sample personal title');await page.locator('#nb-name').fill('Sample name');await page.locator('#nbEditTab-style').click();await page.locator('#nb-font').selectOption('italic');assert.equal(await page.locator('#nbCoverArt').getAttribute('data-font'),'italic');await page.locator('#nb-font').selectOption('serif');await page.locator('#nbEditDone').click();assert.equal(await page.locator('#nbSettings').isVisible(),false);assert.equal(await page.locator('.nb-title').innerText(),'Sample personal title');assert.equal(await page.locator('#nbCoverArt').getAttribute('data-design'),'9');await page.locator('#nbCoverStickers').click();await page.getByRole('button',{name:'Add Focus',exact:true}).click();assert.equal(await page.locator('#nbCoverArt #stickerBoard .placed-sticker').count(),1);await page.locator('#nbCloseStickers').click();await page.locator('#nbCoverDraw').click();await page.locator('#inkBoard').scrollIntoViewIfNeeded();const cv=await page.locator('#inkBoard').boundingBox();await page.mouse.move(cv.x+cv.width*.3,cv.y+cv.height*.25);await page.mouse.down();await page.mouse.move(cv.x+cv.width*.5,cv.y+cv.height*.3,{steps:4});await page.mouse.up();assert.equal(await page.locator('#nbCoverArt #inkBoard path').count(),1);await page.locator('#nbOpen').click();const ornamentImages=page.locator('.nb-page-ornaments img');assert.equal(await ornamentImages.count(),2);assert.equal(await ornamentImages.evaluateAll(async imgs=>{await Promise.all(imgs.map(img=>img.decode()));return imgs.every(img=>img.naturalWidth>0&&img.alt===''&&getComputedStyle(img).pointerEvents==='none')}),true);assert.equal(await page.locator('.nb-page-ornaments').getAttribute('aria-hidden'),'true');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
     await page.locator('#heading').waitFor();
     assert.match(await page.locator('#heading').innerText(),/January 2027/);assert.equal(await page.locator('#nav').isVisible(),false);assert.equal(await page.locator('#calendar').isVisible(),true);assert.equal(await page.locator('.writing').isVisible(),false);const decorations=page.locator('#stickerBoard .placed-sticker'),strokes=page.locator('#inkBoard path');
     await page.locator('#nbView-stickers').click();await page.getByRole('button',{name:'Add Focus',exact:true}).click();const calendarSticker=await decorations.first().getAttribute('data-id');await page.locator('#nbCloseStickers').click();
     const calSnapshot=()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('pp-2027-everyday-review-v1')).state.pages['month:2027-01'].elements);
     assert.equal((await calSnapshot())[0].id,calendarSticker);
     await page.locator('#nbView-draw').click();const monthInk=await page.locator('#inkBoard').boundingBox();await page.mouse.move(monthInk.x+monthInk.width*.2,monthInk.y+monthInk.height*.15);await page.mouse.down();await page.mouse.move(monthInk.x+monthInk.width*.3,monthInk.y+monthInk.height*.19,{steps:3});await page.mouse.up();assert.equal(await strokes.count(),1);await page.locator('#nbView-draw').click();
     await page.locator('#nbSheet').click();assert.equal(await page.locator('.writing').isVisible(),true);assert.equal(await page.locator('#calendar').isVisible(),false);assert.equal(await decorations.count(),0);assert.equal(await strokes.count(),0);
     await page.locator('#nbView-stickers').click();await page.getByRole('button',{name:'Add Focus',exact:true}).click();const notesSticker=await decorations.first().getAttribute('data-id');assert.notEqual(notesSticker,calendarSticker);await page.locator('#nbCloseStickers').click();
     const sheetSnapshot=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('pp-2027-everyday-review-v1')).state.pages['notes:review-writing-month-2027-01'].elements);assert.equal(sheetSnapshot[0].id,notesSticker);
     await page.reload();await page.waitForFunction(()=>document.documentElement.classList.contains('nb-ready')&&!document.documentElement.classList.contains('pp-motion-boot'));assert.equal(await page.locator('.writing').isVisible(),true);assert.equal(await decorations.first().getAttribute('data-id'),notesSticker);assert.equal(await strokes.count(),0);
     await page.locator('#nbSheet').click();assert.equal(await page.locator('#calendar').isVisible(),true);assert.equal(await decorations.first().getAttribute('data-id'),calendarSticker);assert.equal(await strokes.count(),1);
     // Remove only regression fixtures so the remaining existing scenarios retain their original expectations.
     await decorations.first().click();await page.locator('#nbView-stickers').click();await page.getByRole('button',{name:'Remove',exact:true}).click();await page.locator('#nbCloseStickers').click();await page.locator('#nbView-draw').click();page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Clear drawing',exact:true}).click();assert.equal(await strokes.count(),0);await page.locator('#nbView-draw').click();
     await page.locator('#nbSheet').click();await decorations.first().click();await page.locator('#nbView-stickers').click();await page.getByRole('button',{name:'Remove',exact:true}).click();await page.locator('#nbCloseStickers').click();await page.locator('#nbSheet').click();if(width>=768){const tabs=page.locator('#nbMonthRail button');assert.equal(await tabs.count(),12);assert.equal(await tabs.nth(0).getAttribute('aria-current'),'date');assert.match(await tabs.nth(0).evaluate(e=>getComputedStyle(e,'::before').backgroundImage),/tab-selected\.png/);await tabs.nth(4).click();assert.equal(await tabs.nth(4).getAttribute('aria-current'),'date');assert.match(await tabs.nth(0).evaluate(e=>getComputedStyle(e,'::before').backgroundImage),/tab-normal\.png/);assert.match(await page.locator('#heading').innerText(),/May 2027/);await tabs.nth(0).click();if(width<900){const paper=await page.locator('.paper').boundingBox();assert.ok(paper.height>=540&&paper.height<720,'Portrait sheet should stay balanced instead of filling the full viewport');}assert.equal(await page.evaluate(async()=>{const images=await Promise.all(['tab-normal.png','tab-selected.png'].map(async n=>{const img=new Image();img.src=new URL('../notebook-art/'+n,location.href).href;await img.decode();return img.naturalWidth}));return images.every(w=>w===72)}),true);}await page.locator('#nbMenuOpen').click();await page.locator('#nbMonthSelect').selectOption('2');assert.match(await page.locator('#heading').innerText(),/February 2027/);await page.locator('#nbMenuOpen').click();await page.locator('#nbMonthSelect').selectOption('1');assert.match(await page.locator('#heading').innerText(),/January 2027/);
     
     
     assert.equal(await page.locator('#nbCoverArt').getAttribute('data-design'),'9');
     await page.locator('#nbMenuOpen').click();await page.locator('#theme').click();
     assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
     await page.locator('#nbMenuOpen').click();await page.getByRole('button',{name:'Day',exact:true}).click();
     await page.locator('#taskInput').fill('Sample task');
     await page.locator('#addTask').click();
     await page.getByRole('checkbox',{name:'Sample task'}).check();
     await page.locator('#notes').fill('Sample note');
     await page.locator('#nbView-stickers').click();await page.getByRole('button',{name:'Add Focus',exact:true}).click();
     const placed=page.locator('#stickerBoard .placed-sticker');
     assert.equal(await placed.count(),1);
     await page.getByRole('button',{name:'Size +',exact:true}).click();
     assert.match(await placed.first().getAttribute('style'),/scale\(1.1\)/);
     await page.getByRole('button',{name:'Rotate right',exact:true}).click();
     assert.match(await placed.first().getAttribute('style'),/rotate\(15deg\)/);
     await page.locator('#nbCloseStickers').click();await placed.first().scrollIntoViewIfNeeded();
     const box=await placed.first().boundingBox();
     await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
     await page.mouse.down();await page.mouse.move(box.x+box.width/2+24,box.y+box.height/2+12,{steps:4});await page.mouse.up();
     const snapshot=()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('pp-2027-everyday-review-v1')).state.pages['day:2027-01-01'].elements);
     let items=await snapshot();assert.ok(items[0].x>.5&&items[0].y>.5,'Pointer drag updates position');
     await page.locator('#nbView-stickers').click();await page.getByRole('button',{name:'Duplicate',exact:true}).click();
     assert.equal(await placed.count(),2);
     const duplicate=(await snapshot())[1].id;
     await page.getByRole('button',{name:'Backward',exact:true}).click();
     assert.equal((await snapshot())[0].id,duplicate);
     await page.getByRole('button',{name:'Remove',exact:true}).click();
     assert.equal(await placed.count(),1);
     await page.getByRole('button',{name:'Favorite Focus',exact:true}).click();
     await page.getByRole('button',{name:'Favorites',exact:true}).click();
     assert.equal(await page.locator('#stickerChoices .sticker-tile').count(),1);
     const ink=page.locator('#inkBoard'),paths=ink.locator('path');
     await page.locator('#nbView-draw').click();await ink.scrollIntoViewIfNeeded();
     const ib=await ink.boundingBox();
     await page.mouse.move(ib.x+ib.width*.25,ib.y+ib.height*.3);
     await page.mouse.down();await page.mouse.move(ib.x+ib.width*.6,ib.y+ib.height*.6,{steps:8});await page.mouse.up();
     assert.equal(await paths.count(),1);
     await page.getByRole('button',{name:'Undo drawing',exact:true}).click();assert.equal(await paths.count(),0);
     await page.getByRole('button',{name:'Redo drawing',exact:true}).click();assert.equal(await paths.count(),1);
     await page.getByRole('button',{name:'Marker',exact:true}).click();
     await page.locator('.nb-tool-popover summary').filter({hasText:/^Color$/}).click();await page.getByRole('button',{name:'Rose',exact:true}).click();assert.equal(await page.locator('.nb-tool-popover[open]').count(),0);
     await page.locator('.nb-tool-popover summary').filter({hasText:/^Stroke width$/}).click();await page.getByRole('button',{name:'Stroke width 16',exact:true}).click();assert.equal(await page.locator('.nb-tool-popover[open]').count(),0);
     await ink.scrollIntoViewIfNeeded();const ib2=await ink.boundingBox();
     await page.mouse.move(ib2.x+ib2.width*.2,ib2.y+ib2.height*.8);
     await page.mouse.down();await page.mouse.move(ib2.x+ib2.width*.5,ib2.y+ib2.height*.8,{steps:5});await page.mouse.up();
     assert.equal(await paths.count(),2);assert.equal(await paths.last().getAttribute('opacity'),'.35');
     await page.getByRole('button',{name:'Eraser',exact:true}).click();
     await ink.scrollIntoViewIfNeeded();const ib3=await ink.boundingBox();
     await page.mouse.click(ib3.x+ib3.width*.35,ib3.y+ib3.height*.8);
     assert.equal(await paths.count(),1);
     await page.getByRole('button',{name:'Undo drawing',exact:true}).click();assert.equal(await paths.count(),2);
     await page.locator('.nb-tool-popover summary').filter({hasText:/^Photo$/}).click();await page.locator('#inkPhoto').setInputFiles({name:'sample.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jh1sAAAAASUVORK5CYII=','base64')});
     await ink.locator('image').waitFor();
     const photoSnapshot=()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('pp-2027-everyday-photo-review-v1'))['day:2027-01-01']);
     const original=await photoSnapshot();await page.getByRole('button',{name:'Larger +',exact:true}).click();assert.ok((await photoSnapshot()).w>original.w);
     await ink.scrollIntoViewIfNeeded();const photoBox=await ink.locator('image').boundingBox();const point=await ink.locator('image').evaluate(el=>{const r=el.getBoundingClientRect();for(const x of [.25,.4,.65,.75,.5])for(const y of [.25,.4,.65,.75,.5]){const px=r.left+r.width*x,py=r.top+r.height*y;const hit=document.elementFromPoint(px,py);if(hit?.closest('#inkBoard')&&!hit.closest('[data-photo=resize]'))return {x:px,y:py}}return null});assert.ok(point,'An unobstructed photo drag target must remain available');await page.mouse.move(point.x,point.y);await page.mouse.down();await page.mouse.move(point.x+18,point.y+10,{steps:4});await page.mouse.up();const moved=await photoSnapshot();assert.ok(moved.x>original.x);assert.ok(moved.y>original.y);
     await page.locator('#next').click();assert.equal(await ink.locator('image').count(),0);await page.locator('#prev').click();assert.equal(await ink.locator('image').count(),1);assert.deepEqual(await photoSnapshot(),moved);
     await page.reload();await page.waitForFunction(()=>document.documentElement.classList.contains('nb-ready')&&!document.documentElement.classList.contains('pp-motion-boot'));assert.equal(await ink.locator('image').count(),1);assert.deepEqual(await photoSnapshot(),moved);await page.locator('#nbView-draw').click();
     await page.locator('.nb-tool-popover summary').filter({hasText:/^Photo$/}).click();await page.getByRole('button',{name:'Remove photo',exact:true}).click();assert.equal(await ink.locator('image').count(),0);
     const interior=page.locator('.interior-section');await page.locator('#nbView-extras').click();
     await interior.getByRole('button',{name:'Routines',exact:true}).click();
     await interior.getByLabel('Step 1',{exact:true}).first().fill('Morning walk');
     await interior.getByRole('checkbox',{name:'Morning 1 complete',exact:true}).check();
     await interior.getByRole('button',{name:'Habit tracker',exact:true}).click();
     await interior.getByLabel('Habit 1',{exact:true}).fill('Read');
     await interior.getByRole('checkbox',{name:'Habit 1 2027-01-01',exact:true}).check();
     assert.match(await page.locator('#habitProgress').innerText(),/1 \/ 3/);
     assert.equal(await interior.getByRole('checkbox',{name:'Habit 1 2026-12-28',exact:true}).isDisabled(),true);
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
     await interior.getByRole('button',{name:'Top priorities',exact:true}).click();
     await interior.getByLabel('Priority 1',{exact:true}).fill('Finish project');
     await interior.getByRole('checkbox',{name:'Priority 1 complete',exact:true}).check();
     await page.locator('#nbView-page').click();
     assert.equal(await page.locator('#tasks').getByRole('checkbox',{name:'Finish project',exact:true}).isChecked(),true);
     await page.locator('#nbView-extras').click();
     await interior.getByRole('button',{name:'Vision board',exact:true}).click();
     await interior.getByLabel('How I want to feel',{exact:true}).fill('Calm');
     await interior.getByRole('button',{name:'Brain dump',exact:true}).click();
     await interior.getByLabel('Everything on my mind',{exact:true}).fill('Ideas');
     await interior.getByRole('button',{name:'Gratitude',exact:true}).click();
     await interior.getByLabel('I’m grateful for…',{exact:true}).fill('A sunny day');
     await interior.getByRole('button',{name:'Reflections',exact:true}).click();await page.locator('#nbView-stickers').click();await page.getByRole('button',{name:'Add Focus',exact:true}).click();assert.equal(await placed.count(),1);await page.locator('#nbCloseStickers').click();
     await interior.getByLabel('What went well?',{exact:true}).fill('Walked today');
     await page.locator('#next').click();assert.equal(await placed.count(),0);
     assert.equal(await interior.getByLabel('What went well?',{exact:true}).inputValue(),'');
     await interior.getByRole('button',{name:'Routines',exact:true}).click();
     assert.equal(await interior.getByLabel('Step 1',{exact:true}).first().inputValue(),'Morning walk');
     assert.equal(await interior.getByRole('checkbox',{name:'Morning 1 complete',exact:true}).isChecked(),false);
     await page.locator('#prev').click();
     assert.equal(await interior.getByRole('checkbox',{name:'Morning 1 complete',exact:true}).isChecked(),true);
     await page.reload();await page.waitForFunction(()=>document.documentElement.classList.contains('nb-ready')&&!document.documentElement.classList.contains('pp-motion-boot'));await page.locator('#nbView-extras').click();
     await interior.getByRole('button',{name:'Gratitude',exact:true}).click();
     assert.equal(await interior.getByLabel('I’m grateful for…',{exact:true}).inputValue(),'A sunny day');
     await interior.getByRole('button',{name:'Reflections',exact:true}).click();
     assert.equal(await interior.getByLabel('What went well?',{exact:true}).inputValue(),'Walked today');
     assert.equal(await placed.count(),1);await interior.getByRole('button',{name:'Habit tracker',exact:true}).click();
     assert.equal(await interior.getByRole('checkbox',{name:'Habit 1 2027-01-01',exact:true}).isChecked(),true);await page.locator('#nbView-page').click();
     assert.equal(await paths.count(),2);assert.equal(await ink.locator('image').count(),0);
     assert.equal(await placed.count(),1);
     assert.match(await placed.first().getAttribute('style'),/rotate\(15deg\)/);
     assert.equal(await page.locator('#notes').inputValue(),'Sample note');
     await page.locator('#nbView-page').click();assert.equal(await page.getByRole('checkbox',{name:'Sample task'}).isChecked(),true);
     await page.locator('#nbBack').click();
     assert.equal(await page.locator('#nbCoverArt').getAttribute('data-design'),'9');
     assert.equal(await page.locator('.nb-title').innerText(),'Sample personal title');
     assert.equal(await page.locator('.nb-name').innerText(),'Sample name');assert.equal(await placed.count(),1);assert.equal(await paths.count(),1);
     assert.equal(await page.locator('.nb-cover-image').evaluate(async img=>{await img.decode();return img.naturalWidth}),720);
     await page.locator('#nbOpen').click();
     await page.locator('#nbMenuOpen').click();await page.locator('#language').click();
     assert.equal(await page.locator('html').getAttribute('lang'),'es');
     assert.equal(await page.locator('#notes').inputValue(),'Sample note');
     await page.locator('#nbMenuOpen').click();await page.getByRole('button',{name:'Mes',exact:true}).click();
     assert.equal(await page.locator('#calendar button').count(),42);
     assert.equal(await page.locator('#notes').inputValue(),'');
     assert.equal(await placed.count(),0);
     assert.equal(await paths.count(),0);
     await page.locator('#nbMenuOpen').click();await page.getByRole('button',{name:'Año',exact:true}).click();
     assert.equal(await page.locator('#calendar button').count(),12);
     await page.locator('#nbMenuOpen').click();await page.getByRole('button',{name:'Semana',exact:true}).click();
     assert.equal(await page.locator('#calendar button').count(),7);
     await page.locator('#nbMenuOpen').click();await page.getByRole('button',{name:'Día',exact:true}).click();
     assert.equal(await page.locator('#notes').inputValue(),'Sample note');
     assert.equal(await placed.count(),1);
     assert.equal(await paths.count(),2);
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'Horizontal overflow at '+width);
     if(width===390){
      // Real notebook selector with synthetic API responses: no production proof or private artwork.
      let authorized=false,rev=0,payload=null;const proof='Q'.repeat(43),png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jh1sAAAAASUVORK5CYII=','base64');
      await page.route('https://downloads.thelaunchera.com/commerce/planner-engine/**',async route=>{
       const req=route.request(),headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type'};
       if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
       assert.equal(req.headers().authorization,'Bearer '+proof);assert.ok(!req.url().includes(proof));const b=req.postDataJSON();assert.equal(b.edition,'everyday');
       const json=(body,status=200)=>route.fulfill({status,headers,contentType:'application/json',body:JSON.stringify(body)});
       if(!authorized)return json({},404);
       if(req.url().endsWith('/read'))return json({edition:'everyday',version:'2027.1',instance_id:'11111111-1111-4111-8111-111111111111',revision:rev,payload});
       if(req.url().endsWith('/included-stickers'))return json({items:Array.from({length:30},(_,i)=>({id:'planner-2027-everyday-'+String(i+1).padStart(2,'0'),title:'Included fixture '+(i+1)}))});
       if(req.url().endsWith('/included-sticker-image'))return route.fulfill({status:200,headers,contentType:'image/png',body:png});
       if(req.url().endsWith('/save')){assert.equal(b.expected_revision,rev);payload=b.payload;return json({status:'saved',revision:++rev})}
       return json({},404);
      });
      await page.goto(url+'?included=1');if(await page.locator('#nbOpen').isVisible())await page.locator('#nbOpen').click();
      await page.locator('#nbView-stickers').click();assert.equal(await page.locator('#stickerChoices img').count(),0);assert.equal(await page.locator('#stickerChoices .sticker-tile').count(),0);
      await page.locator('#nbIncludedProof').fill(proof);await page.locator('#nbIncludedUnlock').click();await page.waitForFunction(()=>!document.getElementById('nbIncludedUnlock').disabled);assert.equal(await page.locator('#stickerChoices img').count(),0);
      authorized=true;await page.locator('#nbIncludedProof').fill(proof);await page.locator('#nbIncludedUnlock').click();await page.locator('#stickerChoices img').first().waitFor();assert.equal(await page.locator('#stickerChoices img').count(),30);
      await page.locator('#stickerChoices .sticker-tile > button').first().click();await page.waitForFunction(()=>document.getElementById('nbIncludedStatus').textContent.includes('saved')||document.getElementById('nbIncludedStatus').textContent.includes('guardados'));
      assert.ok(payload);const pageId=Object.keys(payload.pages)[0];assert.equal(payload.pages[pageId].elements[0].assetId,'planner-2027-everyday-01');assert.ok(!JSON.stringify(payload).includes('blob:'));
      assert.equal(await page.evaluate(p=>location.href.includes(p)||JSON.stringify(history.state).includes(p)||JSON.stringify(sessionStorage).includes(p)||JSON.stringify(localStorage).includes(p),proof),false);
      await page.locator('#nbIncludedDisconnect').click();await page.locator('#nbIncludedProof').waitFor();assert.equal(await page.locator('#stickerChoices img').count(),0);assert.equal(await page.locator('#stickerBoard .placed-sticker').count(),0);
      // Existing Studio authorization, separate from purchase proof and paid persistence.
      let studioSignedIn=false,studioAllowed=false,originalRequests=0;const jwt='fixture.studio.jwt';
      await page.route('https://downloads.thelaunchera.com/studio/**',async route=>{
       const req=route.request(),origin=new URL(url).origin,headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Credentials':'true','Access-Control-Expose-Headers':'set-auth-jwt','Access-Control-Allow-Methods':'GET, OPTIONS','Access-Control-Allow-Headers':'Authorization'};
       if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
       if(req.url().endsWith('/get-session'))return route.fulfill({status:studioSignedIn?200:401,headers:{...headers,...(studioSignedIn?{'set-auth-jwt':jwt}:{})},contentType:'application/json',body:JSON.stringify(studioSignedIn?{session:{id:'fixture'},user:{emailVerified:true}}:{})});
       if(req.url().includes('/private-original?')){originalRequests++;assert.equal(req.headers().authorization,'Bearer '+jwt);assert.match(new URL(req.url()).searchParams.get('storage_path'),/^catalog\/planner-2027-everyday-\d{2}\.png$/);assert.ok(!req.url().includes(jwt));return route.fulfill({status:studioAllowed?200:403,headers,contentType:studioAllowed?'image/png':'application/json',body:studioAllowed?png:'{}'})}
       return route.fulfill({status:404,headers});
      });
      await page.goto(url+'?included=1&studio=neon');if(await page.locator('#nbOpen').isVisible())await page.locator('#nbOpen').click();
      await page.locator('#nbView-stickers').click();assert.equal(await page.locator('#stickerChoices img').count(),0);
      await page.locator('#nbStudioStickerOpen').click();await page.waitForFunction(()=>!document.getElementById('nbStudioStickerOpen').disabled);assert.equal(originalRequests,0);assert.equal(await page.locator('#stickerChoices img').count(),0);
      studioSignedIn=true;await page.locator('#nbStudioStickerOpen').click();await page.waitForFunction(()=>!document.getElementById('nbStudioStickerOpen').disabled);assert.equal(await page.locator('#stickerChoices img').count(),0);
      studioAllowed=true;await page.locator('#nbStudioStickerOpen').click();await page.locator('#stickerChoices img').first().waitFor();assert.equal(await page.locator('#stickerChoices img').count(),30);
      await page.locator('#stickerChoices .sticker-tile > button').first().click();assert.equal(await placed.count(),1);const ownerPlacement=await placed.first().getAttribute('data-id');
      await page.locator('#nbCloseStickers').click();await page.locator('#next').click();assert.equal(await placed.count(),0);await page.locator('#prev').click();assert.equal(await placed.first().getAttribute('data-id'),ownerPlacement);
      assert.equal(await page.evaluate(p=>location.href.includes(p)||JSON.stringify(history.state).includes(p)||JSON.stringify(sessionStorage).includes(p)||JSON.stringify(localStorage).includes(p),jwt),false);
      await page.locator('#nbView-stickers').click();await page.locator('#nbStudioStickerClose').click();assert.equal(await page.locator('#stickerChoices img').count(),0);assert.equal(await placed.count(),0);
      await page.locator('#nbStudioStickerOpen').click();await page.locator('#stickerChoices img').first().waitFor();assert.equal(await placed.first().getAttribute('data-id'),ownerPlacement);
     }
     assert.deepEqual(errors,[]);
     console.log(name+' '+width+' PASS');
    }finally{await context.close()}
   }
  }finally{await browser.close()}
 }
}finally{await new Promise(resolve=>server.close(resolve))}
