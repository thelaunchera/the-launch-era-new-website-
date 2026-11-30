import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
const root='public/pop-and-peel/cards/';
const ids=new Set();
for(const [g,n] of [['royal',8],['princess',8],['classic',9]]){
 const {schema,items}=JSON.parse(readFileSync(root+'accessories/wax-'+g+'.json','utf8'));
 assert.equal(schema,1);assert.equal(items.length,n);
 for(const item of items){
  assert.ok(item.id.startsWith(g+'-'));assert.ok(!ids.has(item.id));ids.add(item.id);
  assert.equal(item.category,g);assert.equal(item.width,160);assert.equal(item.height,160);
  const png=Buffer.from(item.preview.split(',')[1],'base64');
  assert.equal(png.readUInt32BE(0),0x89504e47);assert.equal(png.readUInt32BE(16),160);assert.equal(png.readUInt32BE(20),160);assert.equal(png[25],6);
  const chunks=[];for(let p=8;p<png.length;){const n=png.readUInt32BE(p),tag=png.toString('ascii',p+4,p+8);if(tag==='IDAT')chunks.push(png.subarray(p+8,p+8+n));p+=12+n;}
  const raw=inflateSync(Buffer.concat(chunks));assert.equal(raw.length,160*(160*4+1));
  let transparent=false,opaque=false;for(let y=0;y<160;y++){assert.equal(raw[y*641],0);for(let x=0;x<160;x++){const a=raw[y*641+4+x*4];transparent||=a===0;opaque||=a>200;}}
  assert.ok(transparent&&opaque,item.id+' alpha channel');
 }
}
assert.equal(ids.size,25);
const editor=readFileSync(root+'index.html','utf8'),renderer=readFileSync(root+'renderer.js','utf8');
// Independent wax artwork is retained for archive/legacy delivery, not offered in the editor.
assert.ok(renderer.includes('seal:customWax||a.seal'),'Legacy renderer compatibility');
assert.ok(renderer.includes('const useOriginal=a.atelier&&!a.customWax&&!a.atelierPaper&&!a.atelierSeal'),'Original closed envelope is preserved');
assert.ok(editor.includes("ex.stage(v.key,v.bonusIds,v.format,cover,v.format==='animated'?atelierDesign:'')"),'Selected original envelope is staged for paid delivery');
assert.ok(editor.includes('refreshAtelierCatalog()'),'Dynamic original catalog is enabled');
assert.ok(!editor.includes('paid delivery is pending verification'),'Obsolete commercial restriction must not return');
await import('./qa-pop-peel-original-envelope-only.mjs');
console.log('PASS: 25 preserved transparent assets, original envelopes, retired wax customization, paid original selection');
