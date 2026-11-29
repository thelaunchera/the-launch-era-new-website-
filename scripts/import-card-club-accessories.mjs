#!/usr/bin/env node
// Import an extracted, approved accessory folder into the public preview catalog.
// Do not put paid originals into public/. Run in a review branch and QA before release.
import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
const input=process.argv[2];
if(!input)throw Error('Usage: node scripts/import-card-club-accessories.mjs <extracted bundle directory>');
const root=path.resolve('public/pop-and-peel/cards/accessories');
const src=path.resolve(input);
const hash=b=>createHash('sha256').update(b).digest('hex');
const id=/^[a-z0-9][a-z0-9-]{0,79}$/;
const labels={classic:{en:'Classic & romantic',es:'Clásicos y románticos'},princess:{en:'Princess',es:'Princesas'},royal:{en:'Kings & queens',es:'Reyes y reinas'}};
const safe=(p)=>{if(typeof p!=='string'||!p||p.includes('\\')||path.isAbsolute(p)||p.split('/').some(x=>x==='..'||x==='.'||!x))throw Error('Unsafe source path');return path.join(src,p)};
const bilingual=x=>x&&typeof x.en==='string'&&x.en.trim()&&typeof x.es==='string'&&x.es.trim();
const readAsset=async p=>{const b=await readFile(safe(p));const png=b.length>24&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));const webp=b.length>20&&b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP';if(!png&&!webp)throw Error('Missing or invalid preview: '+p);return {b,ext:png?'png':'webp'}};
const incoming=JSON.parse(await readFile(path.join(src,'manifest.json'),'utf8'));
const list=Array.isArray(incoming)?incoming:incoming.items;
if(!Array.isArray(list))throw Error('Invalid input manifest');
let old={schema:1,items:[]};
try{old=JSON.parse(await readFile(path.join(root,'catalog.json'),'utf8'))}catch(e){if(e.code!=='ENOENT')throw e}
if(old.schema!==1||!Array.isArray(old.items))throw Error('Invalid existing catalog');
const byId=new Map(old.items.map(x=>[x.id,x]));
const pending=[];const incomingIds=new Set();
for(const x of list){
 const kind=x.kind||'seal',category=x.category||x.collection,categoryLabel=x.categoryLabel||labels[category];
 if(!id.test(x.id)||!id.test(category)||!bilingual(x.label)||!bilingual(categoryLabel)||!['seal','envelope'].includes(kind)||incomingIds.has(x.id))throw Error('Invalid or duplicate catalog entry');
 incomingIds.add(x.id);
 const source=kind==='seal'?{preview:x.preview||x.assets?.preview,image:x.preview||x.assets?.image}:x.assets;
 const keys=kind==='seal'?['preview','image']:['preview','back','pocket','flap'];
 const images=await Promise.all(keys.map(async k=>[k,await readAsset(source?.[k])]));
 const revision=hash(Buffer.concat(images.map(([,a])=>a.b))).slice(0,24);
 const assets={},folder=(kind==='seal'?'seals':'envelopes')+'/'+x.id;
 for(const [k,a] of images){assets[k]=folder+'/'+revision+'-'+k+'.'+a.ext;pending.push({dest:path.join(root,assets[k]),b:a.b})}
 const entry={id:x.id,kind,category,categoryLabel,label:x.label,revision,assets,active:true};
 // Existing IDs cannot silently change artwork. Assign a fresh ID for a changed design.
 if(byId.has(x.id)&&byId.get(x.id).revision!==revision)throw Error('Existing ID has different artwork; use a new ID: '+x.id);
 byId.set(x.id,entry);
}
for(const x of pending){await mkdir(path.dirname(x.dest),{recursive:true});await writeFile(x.dest,x.b)}
await mkdir(root,{recursive:true});
await writeFile(path.join(root,'catalog.json'),JSON.stringify({schema:1,items:[...byId.values()]},null,2)+'\n');
console.log('Imported '+list.length+' entries; '+byId.size+' catalog entries. Checkout/recipient QA still required.');
