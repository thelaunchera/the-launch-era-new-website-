// Buyer-only transport. Never store purchase proofs or image URLs persistently.
const base='https://downloads.thelaunchera.com/commerce/planner-engine/';
const idRE=/^personal-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
// Normalize phone photos locally, retaining PNG transparency and the server's existing limits.
async function normalizeSticker(file){
 if(!file||!file.size||file.size>50*1024*1024)throw Error('image_size');
 const bytes=new Uint8Array(await file.slice(0,24).arrayBuffer());
 const png=[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v);
 if(png&&file.size>=45&&file.size<=4194304&&bytes.length>=24){const d=new DataView(bytes.buffer);if(d.getUint32(16)<=2048&&d.getUint32(20)<=2048)return file}
 if(!png&&!/^image\/(png|jpeg|webp|heic|heif)$/i.test(file.type||'')&&!/\.(png|jpe?g|webp|heic|heif)$/i.test(file.name||''))throw Error('image_format');
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('image_format'));img.src=url});
  if(!img.naturalWidth||!img.naturalHeight)throw Error('image_format');
  const canvas=document.createElement('canvas');let size=Math.min(2048,Math.max(img.naturalWidth,img.naturalHeight));
  while(size>=128){
   const ratio=Math.min(1,size/Math.max(img.naturalWidth,img.naturalHeight));
   canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio));
   canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
   if(blob&&blob.size>=45&&blob.size<=4194304)return blob;
   size=Math.floor(size*.75);
  }
  throw Error('image_size');
 }finally{URL.revokeObjectURL(url)}
}
export function createPersonalStickerClient({edition,plannerToken,fetcher=fetch,urlAPI=URL}){
 if(!['everyday','wellness','creative','money'].includes(edition)||! /^[A-Za-z0-9_-]{43}$/.test(plannerToken||''))throw TypeError('Invalid access');
 const controller=new AbortController(),urls=new Set();let closed=false;
 async function request(path,fields={}){
  if(closed)throw Error('Closed');
  const r=await fetcher(base+path,{method:'POST',headers:{Authorization:'Bearer '+plannerToken,'Content-Type':'application/json'},body:JSON.stringify({edition,version:'2027.1',...fields}),credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal});
  if(closed)throw Error('Closed');return r;
 }
 return Object.freeze({
 async list(){const r=await request('personal-stickers');if(r.status===503)return null;if(!r.ok)throw Error('Library unavailable');const v=await r.json();if(!Array.isArray(v?.items)||v.items.length>1000||!v.items.every(i=>idRE.test(i.id)&&typeof i.title==='string'&&i.title.length>0&&i.title.length<=120)||new Set(v.items.map(i=>i.id)).size!==v.items.length)throw Error('Invalid library');return v.items},
 async upload(file){const normalized=await normalizeSticker(file);const a=new Uint8Array(await normalized.arrayBuffer());if(![137,80,78,71,13,10,26,10].every((v,i)=>a[i]===v))throw Error('Invalid PNG');let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));const title=(file.name||'Sticker').replace(/\.(png|jpe?g|webp|heic|heif)$/i,'').trim().slice(0,120)||'Sticker';const r=await request('personal-sticker-upload',{title,data:btoa(s)});if(!r.ok)throw Error(r.status===409?'library_limit':r.status===422?'image_format':r.status===413?'image_size':r.status===401||r.status===404?'access_unavailable':'upload_unavailable');const v=await r.json();if(!idRE.test(v?.id))throw Error('Upload unconfirmed');return v.id},
 async image(id){if(!idRE.test(id))throw Error('Invalid sticker');const r=await request('personal-sticker-image',{asset_id:id});if(!r.ok||r.headers.get('Content-Type')!=='image/png')throw Error('Image unavailable');const blob=await r.blob();if(closed||blob.size<45||blob.size>4194304)throw Error('Invalid image');const url=urlAPI.createObjectURL(blob);urls.add(url);return url},
 release(url){if(urls.delete(url))urlAPI.revokeObjectURL(url)},
 close(){if(closed)return;closed=true;controller.abort();for(const url of urls)urlAPI.revokeObjectURL(url);urls.clear();plannerToken=null}
 });
}
