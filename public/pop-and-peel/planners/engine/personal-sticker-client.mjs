// Buyer-only transport. Never store purchase proofs or image URLs persistently.
const base='https://downloads.thelaunchera.com/commerce/planner-engine/';
const idRE=/^personal-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export function createPersonalStickerClient({edition,plannerToken,fetcher=fetch,urlAPI=URL}){
 if(!['everyday','wellness','creative','money'].includes(edition)||! /^[A-Za-z0-9_-]{43}$/.test(plannerToken||''))throw TypeError('Invalid access');
 const controller=new AbortController(),urls=new Set();let closed=false;
 async function request(path,fields={}){
  if(closed)throw Error('Closed');
  const r=await fetcher(base+path,{method:'POST',headers:{Authorization:'Bearer '+plannerToken,'Content-Type':'application/json'},body:JSON.stringify({edition,version:'2027.1',...fields}),credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal});
  if(closed)throw Error('Closed');return r;
 }
 return Object.freeze({
 async list(){const r=await request('personal-stickers');if(r.status===503)return null;if(!r.ok)throw Error('Library unavailable');const v=await r.json();if(!Array.isArray(v?.items)||v.items.length>100||!v.items.every(i=>idRE.test(i.id)&&typeof i.title==='string'&&i.title.length>0&&i.title.length<=120)||new Set(v.items.map(i=>i.id)).size!==v.items.length)throw Error('Invalid library');return v.items},
 async upload(file){if(!file||file.type!=='image/png'||file.size<45||file.size>1048576)throw Error('Choose a PNG up to 1 MB');const a=new Uint8Array(await file.arrayBuffer());if(![137,80,78,71,13,10,26,10].every((v,i)=>a[i]===v))throw Error('Invalid PNG');let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));const title=(file.name||'Sticker').replace(/\.png$/i,'').trim().slice(0,120)||'Sticker';const r=await request('personal-sticker-upload',{title,data:btoa(s)});if(!r.ok)throw Error(r.status===409?'Library limit reached':'Upload unavailable');const v=await r.json();if(!idRE.test(v?.id))throw Error('Upload unconfirmed');return v.id},
 async image(id){if(!idRE.test(id))throw Error('Invalid sticker');const r=await request('personal-sticker-image',{asset_id:id});if(!r.ok||r.headers.get('Content-Type')!=='image/png')throw Error('Image unavailable');const blob=await r.blob();if(closed||blob.size<45||blob.size>1048576)throw Error('Invalid image');const url=urlAPI.createObjectURL(blob);urls.add(url);return url},
 release(url){if(urls.delete(url))urlAPI.revokeObjectURL(url)},
 close(){if(closed)return;closed=true;controller.abort();for(const url of urls)urlAPI.revokeObjectURL(url);urls.clear();plannerToken=null}
 });
}
