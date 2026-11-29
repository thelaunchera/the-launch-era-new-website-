/* Pop & Peel Card Club: independent, data-driven accessory catalog.
 * New collections and IDs are data, not hard-coded renderer allowlists.
 * Only approved same-origin accessory files are accepted.
 * Paid delivery must independently validate immutable IDs and revisions.
 */
(function(root){
'use strict';
const base='/pop-and-peel/cards/accessories/';
const idPattern=/^[a-z0-9][a-z0-9-]{0,79}$/;
const types=new Set(['seal','envelope']);
const safePath=/^(?:seals|envelopes)\/[a-z0-9][a-z0-9-]{0,79}\/[a-z0-9][a-z0-9.-]{0,119}\.(?:png|webp)$/;
const label=x=>x&&typeof x.en==='string'&&x.en.trim()&&typeof x.es==='string'&&x.es.trim();
function validate(raw){
 if(!raw||raw.schema!==1||!Array.isArray(raw.items))throw Error('Invalid accessory catalog');
 const seen=new Set();
 return raw.items.map(x=>{
  if(!x||!types.has(x.kind)||!idPattern.test(x.id)||!idPattern.test(x.category)||!label(x.label)||!label(x.categoryLabel)||!idPattern.test(x.revision)||seen.has(x.id))throw Error('Invalid or duplicate accessory');
  seen.add(x.id);
  const keys=x.kind==='seal'?['image','preview']:['back','pocket','flap','preview'];
  for(const k of keys)if(typeof x.assets?.[k]!=='string'||!safePath.test(x.assets[k])||!x.assets[k].startsWith((x.kind==='seal'?'seals':'envelopes')+'/'+x.id+'/'))throw Error('Invalid accessory asset');
  return Object.freeze({...x,assets:Object.freeze({...x.assets}),label:Object.freeze({...x.label}),categoryLabel:Object.freeze({...x.categoryLabel})});
 });
}
async function load(){
 const response=await fetch(base+'catalog.json',{cache:'no-store'});
 if(!response.ok)throw Error('Accessory catalog unavailable');
 return validate(await response.json());
}
function groups(items,kind,lang='en'){
 const map=new Map();
 for(const x of items){if(x.kind!==kind||x.active!==true)continue;
  if(!map.has(x.category))map.set(x.category,{id:x.category,label:x.categoryLabel[lang==='es'?'es':'en'],items:[]});
  map.get(x.category).items.push(x);
 }
 return [...map.values()];
}
function selection(items,kind,id,revision){
 const x=items.find(a=>a.kind===kind&&a.id===id&&a.revision===revision);
 if(!x)throw Error('Accessory revision unavailable');return x;
}
async function imageData(x,key){
 const path=x.assets[key];if(!safePath.test(path))throw Error('Invalid asset path');
 const response=await fetch(base+path,{cache:'force-cache'});
 if(!response.ok)throw Error('Accessory asset unavailable');
 const blob=await response.blob();
 if(!['image/png','image/webp'].includes(blob.type)||!blob.size)throw Error('Invalid accessory image');
 return await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob)});
}
function render(container,items,kind,lang,selected,onSelect){
 container.replaceChildren();
 for(const group of groups(items,kind,lang)){
  const section=document.createElement('section'),heading=document.createElement('h4'),grid=document.createElement('div');
  heading.textContent=group.label;grid.style.cssText='display:grid;grid-template-columns:repeat(auto-fill,minmax(76px,1fr));gap:8px';
  for(const item of group.items){
   const button=document.createElement('button'),img=document.createElement('img'),name=document.createElement('span');
   button.type='button';button.style.cssText='min-height:76px;padding:5px;display:grid;gap:4px;justify-items:center;border:1px solid #d9cabe;border-radius:10px;background:#fffaf5;color:#422e35';
   button.setAttribute('aria-pressed',String(selected?.id===item.id&&selected?.revision===item.revision));img.src=base+item.assets.preview;img.alt='';img.loading='lazy';img.style.cssText='width:100%;max-width:72px;aspect-ratio:1;object-fit:contain';name.textContent=item.label[lang==='es'?'es':'en'];name.style.fontSize='11px';
   button.append(img,name);button.onclick=()=>onSelect({id:item.id,revision:item.revision});grid.append(button);
  }
  section.append(heading,grid);container.append(section);
 }
}
const api={validate,load,groups,selection,imageData,render};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PopPeelAccessoryCatalog=api;
})(typeof window!=='undefined'?window:globalThis);
