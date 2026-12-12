import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
const require=createRequire(process.env.PP_PLAYWRIGHT_PACKAGE_JSON);
const {chromium,webkit}=require('playwright');
const paths=new Set(['/core.mjs','/private-planner-editor.mjs','/private-planner-session.mjs','/private-notebook-fields.mjs','/wellness-review/wellness-model.mjs','/creative-review/creative-model.mjs','/money-review/money-model.mjs','/everyday-review/interior-model.mjs','/planner-autosave.mjs','/included-sticker-drawer.mjs','/owned-sticker-client.mjs','/personal-sticker-client.mjs','/review-editor.mjs','/review-editor.css','/everyday-review/everyday.css','/everyday-review/sticker-drawer.mjs','/everyday-review/stickers.mjs','/everyday-review/drawing-tools.mjs','/everyday-review/drawing-model.mjs']);
const html='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/everyday-review/everyday.css"><link rel="stylesheet" href="/review-editor.css"><main><div id="host"></div><section id="sheet" style="min-height:420px"><label>Page note<input id="pageNote"></label></section><section id="cover" style="min-height:420px" hidden>Cover</section></main>';
const server=createServer(async(req,res)=>{try{const p=new URL(req.url,'http://localhost').pathname;if(p==='/'){res.writeHead(200,{'Content-Type':'text/html'});res.end(html);return}if(!paths.has(p)){res.writeHead(404);res.end();return}res.writeHead(200,{'Content-Type':p.endsWith('.css')?'text/css':'text/javascript'});res.end(await readFile(new URL('.'+p,import.meta.url)))}catch{res.writeHead(500);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
try{for(const [name,engine] of [['chromium',chromium],['webkit',webkit]]){
 const browser=await engine.launch({headless:true});
 try{for(const [edition,count] of Object.entries({everyday:30,wellness:35,creative:30,money:32})){
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{await page.goto(origin);
   assert.equal(await page.evaluate(async({edition,count})=>{
    const {mountPrivatePlannerEditor}=await import('/private-planner-editor.mjs');
    let rev=0,payload=null,day='day:2027-01-01',deny=false;const sheet=document.getElementById('sheet'),cover=document.getElementById('cover');
    const canvas=document.createElement('canvas');canvas.width=12;canvas.height=16;canvas.getContext('2d').fillRect(2,2,8,12);const png=await new Promise(r=>canvas.toBlob(r,'image/png'));
    const proof='Q'.repeat(43),instance='11111111-1111-4111-8111-111111111111';
    const fetcher=async(url,o)=>{
     if(o.headers.Authorization!=='Bearer '+proof||url.includes(proof))throw Error('Invalid proof');
     const b=JSON.parse(o.body);if(b.edition!==edition||b.version!=='2027.1')throw Error('Invalid edition');
     if(deny)return Response.json({}, {status:404});
     if(url.endsWith('/read'))return Response.json({edition,version:'2027.1',instance_id:instance,revision:rev,payload});
     if(url.endsWith('/save')){if(b.expected_revision!==rev)return Response.json({status:'conflict',revision:rev},{status:409});payload=b.payload;return Response.json({status:'saved',revision:++rev})}
     if(url.endsWith('/personal-stickers'))return Response.json({}, {status:503});
     if(url.endsWith('/included-stickers'))return Response.json({items:Array.from({length:count},(_,i)=>({id:'planner-2027-'+edition+'-'+String(i+1).padStart(2,'0'),title:'Fixture '+(i+1)}))});
     if(url.endsWith('/included-sticker-image'))return new Response(png,{headers:{'Content-Type':'image/png'}});
     throw Error('Unexpected request');
    };
    const open=()=>mountPrivatePlannerEditor({host:document.getElementById('host'),edition,plannerToken:proof,getPage:()=>day,getSurface:()=>day==='notes:review-cover'?cover:sheet,translate:(en,es)=>en,fetcher,delay:60000});
    window.fixture={editor:open(),async reopen(){this.editor.close();this.editor=open();return this.editor.ready},go(v){day=v;cover.hidden=v!=='notes:review-cover';sheet.hidden=!cover.hidden;this.editor.render()},deny(){deny=true},saved:()=>({rev,payload})};
    return await fixture.editor.ready;
   },{edition,count}),true);
   const placed=page.locator('#stickerBoard .placed-sticker');
   assert.equal(await page.locator('#stickerChoices img').count(),count);assert.equal(await page.locator('#inkBoard').count(),0);
   assert.equal(await page.locator('#privateStickerPicker').isVisible(),false);await page.locator('#privateStickerOpen').click();assert.equal(await page.locator('#pageNote').isVisible(),true);assert.equal(await page.locator('#sheet #stickerBoard').count(),1);await page.getByRole('button',{name:'Add Fixture 1',exact:true}).click();await page.getByRole('button',{name:'Rotate right',exact:true}).click();
   await page.getByRole('button',{name:'Size +',exact:true}).click();await page.locator('#privateStickerClose').click();assert.equal(await placed.isVisible(),true);assert.equal(await page.locator('#privateStickerPicker').isVisible(),false);
   assert.equal(await page.evaluate(()=>fixture.editor.fields.note('day:2027-01-01','Private note fixture')),true);
   assert.equal(await page.evaluate(()=>fixture.editor.fields.write('day:2027-01-01','fixture-field','Private field')),true);
   assert.equal(await page.evaluate(()=>fixture.editor.fields.mark('day:2027-01-01','fixture-field',true)),true);
   assert.equal(await page.evaluate(()=>fixture.editor.fields.saveCover({title:'Private cover fixture',design:7,font:'italic'})),true);
   assert.equal(await page.evaluate(()=>fixture.editor.flush()),'saved');assert.equal(await page.evaluate(()=>fixture.saved().rev),1);
   const serialized=await page.evaluate(()=>JSON.stringify(fixture.saved()));assert.ok(!serialized.includes('blob:')&&!serialized.includes('QQQQ'));
   assert.equal(await page.evaluate(()=>fixture.reopen()),true);assert.equal(await placed.count(),1);
   assert.match(await placed.first().getAttribute('style'),/rotate\(15deg\) scale\(1.1\)/);
   assert.equal(await page.evaluate(()=>fixture.editor.getState().pages['day:2027-01-01'].text),'Private note fixture');
   assert.equal(await page.evaluate(()=>fixture.editor.fields.getCover().title),'Private cover fixture');assert.equal(await page.evaluate(()=>fixture.editor.fields.getCover().design),7);assert.equal(await page.evaluate(()=>fixture.editor.getState().pages['day:2027-01-01'].tasks[0].done),true);
   await page.evaluate(()=>fixture.go('day:2027-01-02'));assert.equal(await placed.count(),0);
   await page.evaluate(()=>fixture.go('day:2027-01-01'));assert.equal(await placed.count(),1);
   await page.evaluate(()=>fixture.go('notes:review-cover'));assert.equal(await placed.count(),0);assert.equal(await page.locator('#cover #stickerBoard').count(),1);await page.locator('#privateStickerOpen').click();await page.getByRole('button',{name:'Add Fixture 2',exact:true}).click();await page.locator('#privateStickerClose').click();assert.equal(await placed.count(),1);assert.equal(await page.evaluate(()=>fixture.editor.flush()),'saved');assert.equal(await page.evaluate(()=>fixture.reopen()),true);assert.equal(await page.locator('#cover #stickerBoard .placed-sticker').count(),1);await page.evaluate(()=>fixture.go('day:2027-01-01'));assert.equal(await placed.count(),1);assert.equal(await page.evaluate(()=>fixture.editor.getState().pages['notes:review-cover'].elements[0].assetId),'planner-2027-'+edition+'-02');assert.equal(await page.evaluate(()=>{fixture.deny();return fixture.reopen()}),false);assert.equal(await page.locator('#stickerBoard').count(),0);assert.equal(await page.locator('.private-sticker-surface').count(),0);assert.equal(await page.locator('#host').locator('*').count(),0);
   assert.deepEqual(errors,[]);console.log(name+' '+edition+' private save/reopen fixture PASS');
  }finally{await page.close()}
 }}finally{await browser.close()}
}}finally{await new Promise(r=>server.close(r))}
