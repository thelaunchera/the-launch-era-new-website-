import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const require=createRequire(process.env.PP_PLAYWRIGHT_PACKAGE_JSON);
const {chromium,webkit}=require('playwright');
const allowed=new Set(['/everyday-review/index.html','/everyday-review/everyday.css','/everyday-review/everyday.mjs','/core.mjs','/everyday-review/stickers.mjs','/everyday-review/sticker-drawer.mjs']);
const server=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://localhost').pathname;if(!allowed.has(path)){res.writeHead(404);res.end();return}const body=await readFile(new URL('.'+path,import.meta.url));res.writeHead(200,{'Content-Type':path.endsWith('.mjs')?'text/javascript':path.endsWith('.css')?'text/css':'text/html'});res.end(body)}catch{res.writeHead(500);res.end()}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url='http://127.0.0.1:'+server.address().port+'/everyday-review/index.html';
try{
 for(const [name,engine] of [['chromium',chromium],['webkit',webkit]]){
  const browser=await engine.launch({headless:true});
  try{
   for(const width of [360,390,768,820,1024,1440]){
    const context=await browser.newContext({viewport:{width,height:900},locale:'en-US'});
    try{
     const page=await context.newPage(),errors=[];
     page.on('pageerror',e=>errors.push(e.message));
     await page.goto(url);
     await page.locator('#heading').waitFor();
     assert.match(await page.locator('#heading').innerText(),/January 2027/);
     assert.equal(await page.locator('#swatches button').count(),6);
     await page.getByRole('button',{name:'Gingham',exact:true}).click();
     assert.equal(await page.locator('#cover').getAttribute('data-cover'),'gingham');
     await page.locator('#theme').click();
     assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
     await page.getByRole('button',{name:'Day',exact:true}).click();
     await page.locator('#taskInput').fill('Sample task');
     await page.locator('#addTask').click();
     await page.getByRole('checkbox',{name:'Sample task'}).check();
     await page.locator('#notes').fill('Sample note');
     await page.getByRole('button',{name:'Add Focus',exact:true}).click();
     const placed=page.locator('#stickerBoard .placed-sticker');
     assert.equal(await placed.count(),1);
     await page.getByRole('button',{name:'Size +',exact:true}).click();
     assert.match(await placed.first().getAttribute('style'),/scale\(1.1\)/);
     await page.getByRole('button',{name:'Rotate right',exact:true}).click();
     assert.match(await placed.first().getAttribute('style'),/rotate\(15deg\)/);
     await placed.first().scrollIntoViewIfNeeded();
     const box=await placed.first().boundingBox();
     await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
     await page.mouse.down();await page.mouse.move(box.x+box.width/2+24,box.y+box.height/2+12,{steps:4});await page.mouse.up();
     const snapshot=()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('pp-2027-everyday-review-v1')).state.pages['day:2027-01-01'].elements);
     let items=await snapshot();assert.ok(items[0].x>.5&&items[0].y>.5,'Pointer drag updates position');
     await page.getByRole('button',{name:'Duplicate',exact:true}).click();
     assert.equal(await placed.count(),2);
     const duplicate=(await snapshot())[1].id;
     await page.getByRole('button',{name:'Backward',exact:true}).click();
     assert.equal((await snapshot())[0].id,duplicate);
     await page.getByRole('button',{name:'Remove',exact:true}).click();
     assert.equal(await placed.count(),1);
     await page.getByRole('button',{name:'Favorite Focus',exact:true}).click();
     await page.getByRole('button',{name:'Favorites',exact:true}).click();
     assert.equal(await page.locator('#stickerChoices .sticker-tile').count(),1);
     await page.reload();
     assert.equal(await placed.count(),1);
     assert.match(await placed.first().getAttribute('style'),/rotate\(15deg\)/);
     assert.equal(await page.locator('#notes').inputValue(),'Sample note');
     assert.equal(await page.getByRole('checkbox',{name:'Sample task'}).isChecked(),true);
     assert.equal(await page.locator('#cover').getAttribute('data-cover'),'gingham');
     await page.locator('#language').click();
     assert.equal(await page.locator('html').getAttribute('lang'),'es');
     assert.equal(await page.locator('#notes').inputValue(),'Sample note');
     await page.getByRole('button',{name:'Mes',exact:true}).click();
     assert.equal(await page.locator('#calendar button').count(),42);
     assert.equal(await page.locator('#notes').inputValue(),'');
     assert.equal(await placed.count(),0);
     await page.getByRole('button',{name:'Año',exact:true}).click();
     assert.equal(await page.locator('#calendar button').count(),12);
     await page.getByRole('button',{name:'Semana',exact:true}).click();
     assert.equal(await page.locator('#calendar button').count(),7);
     await page.getByRole('button',{name:'Día',exact:true}).click();
     assert.equal(await page.locator('#notes').inputValue(),'Sample note');
     assert.equal(await placed.count(),1);
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'Horizontal overflow at '+width);
     assert.deepEqual(errors,[]);
     console.log(name+' '+width+' PASS');
    }finally{await context.close()}
   }
  }finally{await browser.close()}
 }
}finally{await new Promise(resolve=>server.close(resolve))}
