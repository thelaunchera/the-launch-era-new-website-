import assert from 'node:assert/strict';
import {readFile, stat} from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(process.env.PP_PLAYWRIGHT_PACKAGE_JSON||import.meta.url);
const {chromium,webkit}=require('playwright');
const root=path.resolve('public');
const js=await readFile(path.join(root,'pop-peel-studio/editorial-posts.js'),'utf8');
const css=await readFile(path.join(root,'pop-peel-studio/editorial-posts.css'),'utf8');
const zip=await readFile(path.join(root,'pop-peel-studio/jszip.min.js'),'utf8');
const shell=await readFile(path.join(root,'pop-peel-studio/index.html'),'utf8');
const style=[...shell.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m=>m[1]).join('\n');
const fixture='<html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+style+'\n'+css+'</style></head><body><div id="app" class="shell"><aside class="side"></aside><main class="main"><div id="root"></div></main></div></body></html>';
const mime={'.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.json':'application/json'};
for(const [name,engine,widths] of [['chromium',chromium,[360,390,820,1024,1440]],['webkit',webkit,[390,820]]]){
 const browser=await engine.launch();
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true});
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  await page.route('http://pp-editorial.test/**',async route=>{const u=new URL(route.request().url());if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:fixture});const f=path.resolve(root,'.'+u.pathname);if(!f.startsWith(root+path.sep))return route.abort();try{await stat(f);return route.fulfill({contentType:mime[path.extname(f)]||'application/octet-stream',body:await readFile(f)})}catch{return route.fulfill({status:404,body:'Not found'})}});
  await page.route('https://downloads.thelaunchera.com/public/preview/**',async route=>route.fulfill({contentType:'image/png',headers:{'access-control-allow-origin':'*'},body:await readFile(path.join(root,'pop-and-peel/assets/pp-freebie-90s-cartoon-stickers.png'))}));
  await page.goto('http://pp-editorial.test/');await page.addScriptTag({content:zip});await page.addScriptTag({content:js});
  const mount=async(owner='fixture-owner')=>page.evaluate(owner=>window.ppEditorialPosts.mount({root:document.querySelector('#root'),owner,isCurrent:()=>true,getCatalog:async()=>[{public_id:'fixture',title:'Fixture sticker'}],onMetricool:()=>{window.metricoolOpened=true}}),owner);
  await mount();assert.equal(await page.locator('.pp-ed-template').count(),20);
  for(const width of widths){await page.setViewportSize({width,height:900});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' overflow '+width)}
  await page.getByRole('button',{name:'Vista feed (9)'}).click();assert.equal(await page.locator('.pp-ed-template').count(),9);
  await page.getByRole('button',{name:'Ver 20 plantillas'}).click();
  await page.locator('.pp-ed-template').filter({hasText:'My organized era'}).click();
  await page.getByText('Imagen lista para exportar.',{exact:true}).waitFor();
  await page.getByLabel('Título',{exact:true}).fill('My edited headline');
  await page.getByLabel('Caption',{exact:true}).fill('Edited caption');
  await page.getByLabel('Fecha de planificación').fill('2027-01-04');
  await page.getByLabel('Estado del borrador').selectOption('ready');
  await page.getByRole('button',{name:'Guardar borrador'}).click();
  await mount();await page.locator('.pp-ed-template').filter({hasText:'My edited headline'}).click();
  assert.equal(await page.getByLabel('Caption',{exact:true}).inputValue(),'Edited caption');
  assert.equal(await page.getByLabel('Fecha de planificación').inputValue(),'2027-01-04');
  await page.getByText('Imagen lista para exportar.',{exact:true}).waitFor();
  const [png]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Descargar PNG',exact:true}).click()]);
  const buf=await readFile(await png.path());assert.equal(buf.readUInt32BE(16),1080);assert.equal(buf.readUInt32BE(20),1350);
  const [archive]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Descargar carrusel ZIP'}).click()]);
  const bytes=await readFile(await archive.path());
  const filenames=await page.evaluate(async encoded=>Object.keys((await JSZip.loadAsync(encoded,{base64:true})).files),bytes.toString('base64'));
  assert.deepEqual(filenames.sort(),['caption.txt','slide-1.png','slide-2.png','slide-3.png']);
  await page.getByRole('button',{name:'Vista panorámica'}).click();await page.getByText('Imagen lista para exportar.',{exact:true}).waitFor();
  assert.ok(await page.locator('.pp-ed-canvas').evaluate(c=>c.width>c.height));
  await page.getByRole('button',{name:'Vista individual'}).click();
  await page.getByText('Buscar stickers del catálogo real').click();await page.getByRole('button',{name:'Fixture sticker'}).click();
  await page.getByText('Imagen lista para exportar.',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Ver Metricool original'}).click();assert.equal(await page.evaluate(()=>window.metricoolOpened),true);
  await mount('other-owner');assert.equal(await page.locator('.pp-ed-template').filter({hasText:'My edited headline'}).count(),0);
  assert.deepEqual(errors,[],name+' runtime errors');
  await context.close();console.log(name+': responsive editor, owner isolation, draft reload, approved media, catalog fixture, PNG/ZIP, panorama and Metricool handoff passed');
 }finally{await browser.close()}
}
