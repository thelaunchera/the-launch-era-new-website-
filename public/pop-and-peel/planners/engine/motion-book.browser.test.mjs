import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';
import {fileURLToPath} from 'node:url';

const require=createRequire(process.env.PP_PLAYWRIGHT_PACKAGE_JSON);
const {chromium,webkit}=require('playwright');
const root=new URL('./',import.meta.url),rootPath=fileURLToPath(root);
const mime={'.html':'text/html','.mjs':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{try{const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname),file=new URL('.'+pathname,root),path=fileURLToPath(file);if(!path.startsWith(rootPath))throw Error('Outside fixture root');const body=await readFile(file);res.writeHead(200,{'Content-Type':mime[extname(path)]||'application/octet-stream'});res.end(body)}catch{res.writeHead(404);res.end()}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url='http://127.0.0.1:'+server.address().port+'/everyday-review/index.html';

try{
 for(const [name,engine] of [['chromium',chromium],['webkit',webkit]]){
  const browser=await engine.launch({headless:true});
  try{
   const context=await browser.newContext({viewport:{width:1024,height:768},locale:'en-US'}),page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
   await page.goto(url);await page.locator('#nbOpen').click();await page.locator('.pp-motion-facing').waitFor();
   const [left,right,rail]=await Promise.all([page.locator('.pp-motion-facing').boundingBox(),page.locator('.pp-motion-spread>.paper').boundingBox(),page.locator('.pp-motion-spread>.nb-month-rail').boundingBox()]);
   assert.ok(Math.abs(left.width-right.width)<Math.max(left.width,right.width)*.06,'Facing pages must remain the same width');
   assert.ok(left.height>=548&&left.height<=725,'Landscape book must use a stable tablet height');
   assert.ok(Math.abs((rail.y+rail.height)-(right.y+right.height))<5,'Month tabs must reach the bottom of the page');
   assert.equal(await page.locator('.pp-motion-binding .pp-motion-ring').count(),10);
   await page.getByRole('button',{name:'Stickers on notes',exact:true}).click();
   assert.equal(await page.locator('#nbStickerPicker').isVisible(),true);
   assert.equal(await page.locator('.pp-motion-left-graphics>#stickerBoard').count(),1);
   await page.getByRole('button',{name:'Add Focus',exact:true}).click();
   assert.equal(await page.locator('.pp-motion-left-graphics .placed-sticker').count(),1);
   const quick=page.locator('.pp-sticker-quick:visible');await quick.waitFor();assert.ok((await quick.boundingBox()).width<100,'Sticker quick actions must remain compact');
   await quick.getByRole('button',{name:/Adjust size and rotation/}).click();
   await quick.getByRole('button',{name:/Smaller/}).waitFor();
   await quick.getByRole('button',{name:/Done/}).click();
   const overlay=await page.locator('.pp-motion-left-graphics').evaluate(node=>{const a=node.getBoundingClientRect(),b=node.parentElement.getBoundingClientRect(),sticker=node.querySelector('.placed-sticker').getBoundingClientRect();return {position:getComputedStyle(node).position,width:a.width,height:a.height,dx:Math.abs(a.left-b.left),dy:Math.abs(a.top-b.top),dw:Math.abs(a.width-b.width),dh:Math.abs(a.height-b.height),stickerVisible:sticker.width>0&&sticker.height>0&&sticker.right>a.left&&sticker.left<a.right&&sticker.bottom>a.top&&sticker.top<a.bottom}});
   assert.equal(overlay.position,'absolute');assert.ok(overlay.width>100&&overlay.height>100&&overlay.dx<3&&overlay.dy<3&&overlay.dw<3&&overlay.dh<3,'Notes graphics must overlay the entire writing canvas');assert.ok(overlay.stickerVisible,'Placed sticker must intersect the visible Notes canvas');
   await page.locator('#nbCloseStickers').click();
   await page.getByRole('button',{name:'Draw on notes',exact:true}).click();
   assert.equal(await page.locator('html').evaluate(node=>node.classList.contains('nb-drawing')),true);
   assert.equal(await page.locator('.pp-motion-left-graphics>#inkBoard').count(),1);
   await page.getByRole('button',{name:'Draw',exact:true}).click();
   // Exercise an overflowing sheet without touching any real purchase or saved data.
   const scroll=await page.locator('.pp-motion-spread>.paper').evaluate(paper=>{const surface=paper.querySelector('.nb-page-surface'),probe=document.createElement('button');probe.textContent='QA end of sheet';probe.style.cssText='display:block;flex:0 0 900px;min-height:900px';surface.append(probe);const overflow=getComputedStyle(paper).overflowY;paper.scrollTop=paper.scrollHeight;const p=paper.getBoundingClientRect(),q=probe.getBoundingClientRect(),result={overflow,scrolled:paper.scrollTop>0,endReachable:q.bottom<=p.bottom+2};probe.remove();paper.scrollTop=0;return result});
   assert.equal(scroll.overflow,'auto');assert.ok(scroll.scrolled&&scroll.endReachable,'Long sheet content must remain reachable within the bound book');
   const next=page.getByRole('button',{name:'Next page',exact:true});await next.waitFor();await page.waitForFunction(()=>!document.querySelector('.pp-motion-page-controls button:last-child').disabled);
   await next.click();
   const duration=await page.locator('.pp-motion-leaf').evaluate(node=>node.getAnimations()[0]?.effect?.getTiming().duration);
   assert.equal(duration,1600,'Page turn should be deliberate rather than abrupt');
   await page.waitForFunction(()=>!document.querySelector('.pp-motion-spread')?.dataset.motionTurning);
   const dock=await page.locator('.pp-motion-tool-dock').boundingBox(), canvas=await page.locator('.pp-motion-note-canvas').boundingBox();assert.ok(dock.y>=canvas.y+canvas.height-1,'Notes controls must not cover annotation canvas');
   await page.locator('.pp-motion-customize summary').click();
   await page.locator('.pp-motion-category').filter({hasText:'Cover'}).click();
   await page.locator('.pp-motion-accessory-field:not([hidden])').getByRole('button',{name:'Sage',exact:true}).click();
   assert.equal(await page.locator('.pp-motion-spread').getAttribute('data-motion-cover'),'sage');
   const tone=await page.locator('.nb-month-rail button').first().evaluate(n=>getComputedStyle(n).backgroundColor);assert.equal(tone,'rgb(220, 224, 204)');
   await page.locator('.pp-motion-category').filter({hasText:'Clasp'}).click();
   await page.locator('.pp-motion-accessory-field:not([hidden])').getByRole('button',{name:'Sage',exact:true}).click();
   await page.locator('.pp-motion-customize summary').click();
   const clasp=page.getByRole('button',{name:'Close planner',exact:true});await clasp.waitFor();
   const cb=await clasp.boundingBox(),mb=await page.locator('.nb-month-rail').boundingBox();assert.ok(cb.x>=mb.x+mb.width-1,'Leather clasp must sit outside the month tabs on the right');
   assert.ok(cb.x>=0&&cb.x+cb.width<=1024+1,'Leather clasp must remain within the landscape viewport');
   await clasp.click();assert.equal(await page.locator('#nbCoverArt').isVisible(),true);
   await page.locator('#nbOpen').click();await page.locator('.pp-motion-facing').waitFor();
   const selectedSide=await page.locator('.pp-motion-spread').getAttribute('data-motion-side');
   assert.ok(['left','right'].includes(selectedSide));
   await page.setViewportSize({width:820,height:1180});
   await page.locator('.pp-motion-orientation').waitFor();
   await page.waitForFunction(()=>document.querySelector('.pp-motion-compact')!==null);
   assert.equal(await page.locator('.pp-motion-compact').getAttribute('data-motion-side'),selectedSide,'Rotation must preserve the selected sheet');
   assert.equal(await page.locator('.pp-motion-facing').isVisible(),selectedSide==='left');
   assert.equal(await page.locator('.paper').isVisible(),selectedSide==='right');
   assert.match(await page.locator('.pp-motion-orientation-text').innerText(),/Turn your tablet sideways/);
   assert.equal(await page.locator('.pp-motion-compact .pp-motion-binding').isVisible(),true);
   assert.equal(await page.locator('.pp-motion-compact .pp-motion-ring:visible').count(),10);
   assert.equal(await page.locator('.pp-motion-compact .pp-motion-tool-dock').isVisible(),true);
   await page.locator('.pp-motion-customize summary').click();
   await page.getByRole('button',{name:'Texture',exact:true}).click();
   await page.getByRole('button',{name:'Soft linen',exact:true}).click();
   assert.equal(await page.locator('.pp-motion-compact').getAttribute('data-motion-texture'),'linen');
   await page.getByRole('button',{name:'Month tabs',exact:true}).click();
   await page.getByRole('button',{name:'Pastel meadow',exact:true}).click();
   assert.equal(await page.locator('.pp-motion-compact').getAttribute('data-motion-tabs'),'meadow');
   await page.locator('.pp-motion-customize summary').click();
   await page.getByRole('button',{name:'Notes page',exact:true}).click();
   assert.equal(await page.locator('.pp-motion-facing').isVisible(),true);
   await page.getByRole('button',{name:'Planner page',exact:true}).click();
   assert.equal(await page.locator('.pp-motion-facing').isVisible(),false);
   const portraitPaper=await page.locator('.paper').boundingBox(),portraitRail=await page.locator('.nb-month-rail').boundingBox();
   assert.ok(portraitPaper.height<720,'Portrait calendar must not stretch into an excessively long sheet');
   assert.ok(Math.abs((portraitRail.y+portraitRail.height)-(portraitPaper.y+portraitPaper.height))<8,'Portrait month tabs must reach the page bottom');
   await page.locator('#nbBack').click();await page.setViewportSize({width:1024,height:768});
   const cover=await page.locator('#nbCoverArt').boundingBox();assert.ok(cover.width>=450,'Landscape cover must use the available tablet space');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   assert.deepEqual(errors,[]);await context.close();console.log(name+' motion-book tablet PASS');
  }finally{await browser.close()}
 }
}finally{await new Promise(resolve=>server.close(resolve))}
