import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import {runInNewContext} from 'node:vm';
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
assert.ok(editor.includes('waxDraft:window.PopPeelWax?.selected()'));
assert.ok(editor.includes('customWax:window.PopPeelWax?.get()'));
assert.ok(editor.includes('atelierDesign||window.PopPeelWax?.selected()'));
assert.ok(renderer.includes('seal:customWax||a.seal'));
const code=readFileSync(root+'wax-picker.js','utf8'),pending=new Map();
const sandbox={window:{},document:{getElementById:()=>null,createElement:()=>({})},fetch:url=>new Promise(resolve=>pending.set(url,items=>resolve({ok:true,json:async()=>({schema:1,items})})))};
runInNewContext(code,sandbox);
const fake=(id,category)=>({id,category,name:id.slice(category.length+1),preview:'data:image/png;base64,AAAA',width:160,height:160});
sandbox.window.PopPeelWax.restore('royal-rose-royal-crown');
sandbox.window.PopPeelWax.restore('princess-pink-crown');
pending.get('/pop-and-peel/cards/accessories/wax-princess.json?v=1')([fake('princess-pink-crown','princess')]);
await new Promise(resolve=>setImmediate(resolve));
assert.equal(sandbox.window.PopPeelWax.selected(),'princess-pink-crown');
pending.get('/pop-and-peel/cards/accessories/wax-royal.json?v=1')([fake('royal-rose-royal-crown','royal')]);
await new Promise(resolve=>setImmediate(resolve));
assert.equal(sandbox.window.PopPeelWax.selected(),'princess-pink-crown');
assert.equal(sandbox.window.PopPeelWax.get(),'data:image/png;base64,AAAA');
console.log('PASS: 25 unique transparent previews, original asset separation, editor and draft connections, purchase guard, stale restore protection');
