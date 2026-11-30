import { readdirSync, readFileSync, mkdirSync, writeFileSync, statSync } from 'node:fs';
import { resolve, join } from 'node:path';
const root=resolve(process.argv[2]||'public');
const dir=join(root,'pop-and-peel/cards/envelopes/atelier');
const slug=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const validId=id=>typeof id==='string'&&id.length<=80&&slug.test(id)&&!['catalog','classic'].includes(id);
const label=x=>typeof x==='string'&&x.trim().length>0&&x.length<=100;
const pair=x=>Array.isArray(x)&&x.length===2&&x.every(n=>Number.isFinite(n)&&n>0&&n<=1);
function webp(v){
 if(typeof v!=='string'||v.length>16_000_000||!/^data:image\/webp;base64,[A-Za-z0-9+/]+={0,2}$/.test(v))throw Error('invalid WebP data');
 const buf=Buffer.from(v.slice(23),'base64');
 if(buf.length<20||buf.toString('ascii',0,4)!=='RIFF'||buf.toString('ascii',8,12)!=='WEBP'||buf.readUInt32LE(4)+8!==buf.length)throw Error('invalid WebP container');
 return buf;
}
const entries=[], rejected=[];
mkdirSync(join(dir,'thumbs'),{recursive:true});
for(const file of readdirSync(dir).sort()){
 if(!file.endsWith('.json')||file==='catalog.json')continue;
 const id=file.slice(0,-5),path=join(dir,file);
 try{
  if(!validId(id)||statSync(path).size>60_000_000)throw Error('invalid envelope identifier or size');
  const a=JSON.parse(readFileSync(path,'utf8'));
  if(a.id!==id||!label(a.en)||!label(a.es)||!/^#[0-9a-f]{6}$/i.test(a.color)||!pair(a.sealCenter)||!pair(a.sealSize))throw Error('missing original envelope metadata');
  if(a.previewOnly===true||a.active===false||a.ready===false)throw Error('not an active complete envelope');
  for(const k of ['back','pocket','flap','seal'])webp(a[k]);
  writeFileSync(join(dir,'thumbs',id+'.webp'),webp(a.closed));
  entries.push({id,en:a.en.trim(),es:a.es.trim(),color:a.color});
 }catch(e){rejected.push({id,reason:e.message});}
}
const prior=['ivory-lace','royal-romance','botanical-garden','sweet-coquette','french-toile','daisy-sunshine','christmas-wishes'];
for(const id of prior)if(!entries.some(a=>a.id===id))throw Error('Previously approved envelope missing or invalid: '+id);
entries.sort((a,b)=>{const i=prior.indexOf(a.id),j=prior.indexOf(b.id);return (i<0?prior.length:i)-(j<0?prior.length:j)||a.id.localeCompare(b.id)});
writeFileSync(join(dir,'catalog.json'),JSON.stringify({version:1,envelopes:entries},null,2)+'\n');
console.log('Ready original envelopes:',entries.length,'Rejected incomplete bundles:',JSON.stringify(rejected));
