import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
const require=createRequire(process.env.PP_PLAYWRIGHT_PACKAGE_JSON);
const {chromium,webkit}=require('playwright');
const allowed=new Set(['/core.mjs','/included-sticker-drawer.mjs','/owned-sticker-client.mjs','/personal-sticker-client.mjs','/everyday-review/sticker-drawer.mjs','/everyday-review/stickers.mjs','/everyday-review/everyday.css']);
const html='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/everyday-review/everyday.css"><main><h3 id="stickerTitle"></h3><p id="stickerHint"></p><div id="stickerCategories" class="sticker-categories"></div><div id="stickerChoices" class="sticker-choices"></div><div id="stickerBoard" class="sticker-board"></div><p id="stickerStatus"></p><div id="stickerTools" class="sticker-tools"></div></main>';
const server=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://localhost').pathname;if(path==='/'){res.writeHead(200,{'Content-Type':'text/html'});res.end(html);return}if(!allowed.has(path)){res.writeHead(404);res.end();return}res.writeHead(200,{'Content-Type':path.endsWith('.css')?'text/css':'text/javascript'});res.end(await readFile(new URL('.'+path,import.meta.url)))}catch{res.writeHead(500);res.end()}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
try{
 for(const [name,engine] of [['chromium',chromium],['webkit',webkit]]){
  const browser=await engine.launch({headless:true});
  try{
   for(const [edition,count] of Object.entries({everyday:30,wellness:35,creative:30,money:32})){
    const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    try{
     await page.goto(origin);
     const ready=await page.evaluate(async({edition,count})=>{
      const {plannerEngine:E}=await import('/core.mjs'),{mountIncludedStickerDrawer}=await import('/included-sticker-drawer.mjs');
      let state=E.createState(edition),day='day:2027-01-01';
      const fixture=document.createElement('canvas');fixture.width=12;fixture.height=16;fixture.getContext('2d').fillRect(2,2,8,12);
      const png=await new Promise(r=>fixture.toBlob(r,'image/png'));
      const items=Array.from({length:count},(_,i)=>({id:'planner-2027-'+edition+'-'+String(i+1).padStart(2,'0'),title:'Fixture '+(i+1)}));
      let peak=0,active=0,calls=0;const revoked=[],personal=[];const personalId='personal-12345678-1234-1234-1234-123456789012';
      const fetcher=async(url,opts)=>{if(opts.headers.Authorization!=='Bearer '+'Q'.repeat(43))throw Error('Missing fixture proof');const body=JSON.parse(opts.body);if(body.edition!==edition||body.version!=='2027.1'||body.source_token||url.includes('QQQQQQ'))throw Error('Invalid fixture request');if(url.endsWith('/personal-stickers'))return Response.json({items:personal});if(url.endsWith('/personal-sticker-upload')){if(!body.data||body.title!=='My flower')throw Error('Invalid upload');if(!personal.length)personal.push({id:personalId,title:body.title});return Response.json({id:personalId})}if(url.endsWith('/personal-sticker-image')){if(body.asset_id!==personalId||!personal.length)throw Error('Invalid personal image');return new Response(png,{headers:{'Content-Type':'image/png'}})}calls++;if(url.endsWith('/included-stickers'))return Response.json({items});active++;peak=Math.max(active,peak);await new Promise(r=>setTimeout(r,5));active--;return new Response(png,{headers:{'Content-Type':'image/png'}})};
      const drawer=mountIncludedStickerDrawer({edition,plannerToken:'Q'.repeat(43),getState:()=>state,getPage:()=>day,apply:cmd=>{state=E.apply(state,cmd);return true},translate:(en,es)=>en,fetcher,urlAPI:{createObjectURL:x=>URL.createObjectURL(x),revokeObjectURL:x=>{revoked.push(x);URL.revokeObjectURL(x)}}});
      window.fixture={drawer,items,revoked,snapshot:()=>state,go:d=>{day=d;drawer.render()},stats:()=>({peak,calls})};
      return await drawer.ready;
     },{edition,count});
     assert.equal(ready,true);
     assert.equal(await page.locator('#stickerChoices .sticker-tile').count(),count);
     assert.equal(await page.locator('#stickerChoices img').count(),count);
     assert.equal(await page.locator('#stickerChoices img').first().evaluate(async img=>{await img.decode();return img.naturalWidth}),12);
     assert.deepEqual(await page.evaluate(()=>window.fixture.stats()),{peak:4,calls:count+1});
     await page.getByRole('button',{name:'Add Fixture 1',exact:true}).click();
     const placed=page.locator('#stickerBoard .placed-sticker');
     await page.getByRole('button',{name:'Size +',exact:true}).click();
     await page.getByRole('button',{name:'Rotate right',exact:true}).click();
     assert.match(await placed.first().getAttribute('style'),/scale\(1.1\)/);
     assert.match(await placed.first().getAttribute('style'),/rotate\(15deg\)/);
     await placed.first().press('ArrowRight');
     assert.ok(await page.evaluate(()=>fixture.snapshot().pages['day:2027-01-01'].elements[0].x>.5));
     await page.getByRole('button',{name:'Duplicate',exact:true}).click();
     assert.equal(await placed.count(),2);
     const id=await page.evaluate(()=>fixture.snapshot().pages['day:2027-01-01'].elements[1].id);
     await page.getByRole('button',{name:'Backward',exact:true}).click();
     assert.equal(await page.evaluate(()=>fixture.snapshot().pages['day:2027-01-01'].elements[0].id),id);
     await page.getByRole('button',{name:'Remove',exact:true}).click();
     assert.equal(await placed.count(),1);
     await page.evaluate(()=>fixture.go('day:2027-01-02'));assert.equal(await placed.count(),0);
     await page.evaluate(()=>fixture.go('day:2027-01-01'));assert.equal(await placed.count(),1);
     await page.getByRole('button',{name:'Favorite Fixture 1',exact:true}).click();
     await page.getByRole('button',{name:'Favorites',exact:true}).click();assert.equal(await page.locator('#stickerChoices img').count(),1);
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
     await page.getByRole('button',{name:'My Stickers',exact:true}).click();
     await page.locator('.pp-personal-upload input').setInputFiles({name:'My flower.png',mimeType:'image/png',buffer:Buffer.from(await page.evaluate(async()=>{const c=document.createElement('canvas');c.width=12;c.height=16;c.getContext('2d').fillRect(2,2,8,12);return [...new Uint8Array(await (await new Promise(r=>c.toBlob(r,'image/png'))).arrayBuffer())]}))});
     await page.getByRole('button',{name:'Add My flower',exact:true}).click();assert.equal(await placed.count(),2);assert.ok(await page.evaluate(()=>fixture.snapshot().pages['day:2027-01-01'].elements.some(e=>e.assetId.startsWith('personal-'))));
     await page.evaluate(()=>fixture.go('day:2027-01-02'));assert.equal(await placed.count(),0);await page.evaluate(()=>fixture.go('day:2027-01-01'));assert.equal(await placed.count(),2);
     const snapshot=await page.evaluate(()=>JSON.stringify(fixture.snapshot()));assert.ok(!snapshot.includes('blob:')&&!snapshot.includes('QQQQQ'));
     await page.evaluate(()=>fixture.drawer.close());assert.equal(await placed.count(),0);assert.equal(await page.locator('#stickerChoices img').count(),0);
     assert.equal(await page.evaluate(()=>fixture.revoked.length),count+1);
     assert.deepEqual(errors,[]);
     console.log(name+' '+edition+' '+count+' PNG fixture PASS');
    }finally{await page.close()}
   }
  }finally{await browser.close()}
 }
}finally{await new Promise(resolve=>server.close(resolve))}
