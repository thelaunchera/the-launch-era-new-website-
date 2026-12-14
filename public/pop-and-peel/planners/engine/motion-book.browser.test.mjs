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
   await page.goto(url);await page.locator('#nbOpen').click();await page.locator('.pp-motion-tool-dock').waitFor();
   const paper=page.locator('.paper'), facing=page.locator('.pp-motion-facing'), rail=page.locator('.nb-month-rail');
   async function layoutCheck(width,height){
    await page.setViewportSize({width,height});
    await page.waitForFunction(()=>document.querySelector('.paper').getBoundingClientRect().width>0);
    assert.equal(await paper.isVisible(),true);
    assert.equal(await facing.isVisible(),false);
    assert.equal(await page.locator('.pp-motion-binding').isVisible(),false);
    assert.equal(await page.locator('.pp-motion-orientation').isVisible(),false);
    assert.equal(await rail.locator('button').count(),12);
    assert.equal(await rail.isVisible(),true);
    const box=await paper.boundingBox();assert.ok(box.width>width*.70,'Use most of the viewport for the active sheet');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'No horizontal document overflow');
    assert.equal(await page.locator('.pp-motion-leaf').isVisible(),false);
   }
   await layoutCheck(1024,768);
   await rail.locator('[data-month="3"]').click();
   assert.equal(await page.locator('#date').inputValue(),'2027-03-01');
   assert.equal(await rail.locator('[data-month="3"]').getAttribute('aria-current'),'date');
   await page.getByRole('button',{name:'Notes page',exact:true}).click();
   assert.equal(await facing.isVisible(),true);assert.equal(await paper.isVisible(),false);
   await page.locator('.pp-motion-notes').fill('Editorial QA notes');
   await page.getByRole('button',{name:'Stickers on notes',exact:true}).click();
   await page.locator('#nbStickerPicker').waitFor();
   await page.getByRole('button',{name:'Add Focus',exact:true}).click();
   assert.equal(await page.locator('.pp-motion-left-graphics .placed-sticker').count(),1);
   await page.locator('#nbCloseStickers').click();
   await page.setViewportSize({width:820,height:1180});
   assert.equal(await facing.isVisible(),true);
   assert.equal(await page.locator('.pp-motion-notes').inputValue(),'Editorial QA notes');
   await page.getByRole('button',{name:'Draw on notes',exact:true}).click();
   const ink=page.locator('.pp-motion-left-graphics>#inkBoard');await ink.waitFor();
   await page.getByRole('button',{name:'Pen',exact:true}).click();
   await ink.scrollIntoViewIfNeeded();const rect=await ink.boundingBox();assert.ok(rect.width>100&&rect.height>100);
   const before=await ink.locator('path').count();
   await page.mouse.move(rect.x+rect.width*.25,rect.y+rect.height*.25);await page.mouse.down();await page.mouse.move(rect.x+rect.width*.4,rect.y+rect.height*.4,{steps:5});await page.mouse.up();
   assert.equal(await ink.locator('path').count(),before+1);
   await page.getByRole('button',{name:'Planner page',exact:true}).click();
   await layoutCheck(820,1180);
   await page.getByRole('button',{name:'Notes page',exact:true}).click();
   assert.equal(await page.locator('.pp-motion-notes').inputValue(),'Editorial QA notes');
   await rail.locator('[data-month="4"]').click();
   assert.equal(await paper.isVisible(),true,'Month links return to the planner from notes');
   assert.equal(await page.locator('#date').inputValue(),'2027-04-01');
   await page.locator('.pp-motion-customize summary').click();
   await page.getByRole('button',{name:'Sage',exact:true}).click();
   assert.equal(await page.locator('.pp-motion-compact').getAttribute('data-motion-cover'),'sage');
   assert.equal(await page.getByRole('button',{name:'Clasp',exact:true}).count(),0);
   await page.locator('.pp-motion-customize summary').click();
   await layoutCheck(390,844);
   await layoutCheck(1180,820);
   await page.locator('#nbBack').click();assert.equal(await page.locator('#nbCoverArt').isVisible(),true);
   assert.equal(await page.locator('.pp-book-transition').count(),0);
   assert.deepEqual(errors,[]);await context.close();console.log(name+' editorial planner PASS');
  }finally{await browser.close()}
 }
}finally{await new Promise(resolve=>server.close(resolve))}
