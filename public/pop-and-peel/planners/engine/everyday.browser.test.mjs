import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const require=createRequire(process.env.PP_PLAYWRIGHT_PACKAGE_JSON);
const {chromium,webkit}=require('playwright');
const allowed=new Set(['/everyday-review/index.html','/everyday-review/everyday.css','/everyday-review/everyday.mjs','/core.mjs']);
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
     await page.reload();
     assert.equal(await page.locator('#notes').inputValue(),'Sample note');
     assert.equal(await page.getByRole('checkbox',{name:'Sample task'}).isChecked(),true);
     assert.equal(await page.locator('#cover').getAttribute('data-cover'),'gingham');
     await page.locator('#language').click();
     assert.equal(await page.locator('html').getAttribute('lang'),'es');
     assert.equal(await page.locator('#notes').inputValue(),'Sample note');
     await page.getByRole('button',{name:'Mes',exact:true}).click();
     assert.equal(await page.locator('#calendar button').count(),42);
     assert.equal(await page.locator('#notes').inputValue(),'');
     await page.getByRole('button',{name:'Año',exact:true}).click();
     assert.equal(await page.locator('#calendar button').count(),12);
     await page.getByRole('button',{name:'Semana',exact:true}).click();
     assert.equal(await page.locator('#calendar button').count(),7);
     await page.getByRole('button',{name:'Día',exact:true}).click();
     assert.equal(await page.locator('#notes').inputValue(),'Sample note');
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'Horizontal overflow at '+width);
     assert.deepEqual(errors,[]);
     console.log(name+' '+width+' PASS');
    }finally{await context.close()}
   }
  }finally{await browser.close()}
 }
}finally{await new Promise(resolve=>server.close(resolve))}
