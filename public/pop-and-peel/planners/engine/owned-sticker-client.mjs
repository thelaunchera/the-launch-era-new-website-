// Commercial integration adapter, not imported by public design review.
// Proofs are supplied by authorized buyer context and never persisted or put in URLs.
const origin='https://downloads.thelaunchera.com';
const ids=/^[A-Za-z0-9][A-Za-z0-9_-]{0,199}$/;
const counts={everyday:30,wellness:35,creative:30,money:32};
const includedId=(edition,id)=>typeof id==='string'&&new RegExp('^planner-2027-'+edition+'-[0-9]{2}typeof x==='string'&&/^[A-Za-z0-9_-]{43}$/.test(x);
export function createOwnedStickerClient({edition,plannerToken,sourceToken,included=false,fetcher=fetch,urlAPI=URL}){
 if(!['everyday','wellness','creative','money'].includes(edition)||!validProof(plannerToken)||(!included&&!validProof(sourceToken)))throw new TypeError('Missing purchase authorization');
 let disposed=false;const urls=new Set(),controller=new AbortController();
 async function request(path,fields){
  if(disposed)throw Error('Client closed');
  const res=await fetcher(origin+'/commerce/planner-engine/'+path,{method:'POST',headers:{Authorization:'Bearer '+plannerToken,'Content-Type':'application/json'},body:JSON.stringify({edition,version:'2027.1',...(included?{}:{source_token:sourceToken}),...fields}),credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal});
  if(!res.ok)throw Error('Sticker access unavailable');
  if(disposed)throw Error('Client closed');return res;
 }
 return {
  async list(after='',limit=30){
   if(included){if(after!=='' )throw TypeError('Included collection is a single page');const res=await request('included-stickers',{}),data=await res.json();if(!Array.isArray(data?.items)||data.items.length!==counts[edition]||!data.items.every((x,i)=>x?.id==='planner-2027-'+edition+'-'+String(i+1).padStart(2,'0')&&typeof x.title==='string'&&x.title.length>=1&&x.title.length<=180))throw Error('Invalid included collection');return {items:data.items.map(({id,title})=>({id,title})),next:null};}
   if(!(after===''||(typeof after==='string'&&ids.test(after)))||!Number.isInteger(limit)||limit<1||limit>50)throw TypeError('Invalid page');
   const res=await request('my-stickers',{after,limit}),data=await res.json();
   if(!Array.isArray(data?.items)||data.items.length>limit||!data.items.every(x=>typeof x.id==='string'&&ids.test(x.id)&&typeof x.title==='string')||!(data.next===null||data.next===data.items.at(-1)?.id))throw Error('Invalid library');
   return {items:data.items.map(({id,title})=>({id,title})),next:data.next};
  },
  async image(id){
   if(included?!includedId(edition,id):(typeof id!=='string'||!ids.test(id)))throw TypeError('Invalid asset');
   const res=await request(included?'included-sticker-image':'sticker-image',{asset_id:id});
   if(res.headers.get('Content-Type')!=='image/png')throw Error('Invalid image');
   const blob=await res.blob();if(disposed||blob.size<(included?33:8)||blob.size>(included?1048576:26214400))throw Error('Image unavailable');
   const url=urlAPI.createObjectURL(blob);urls.add(url);return url;
  },
  release(url){if(urls.delete(url))urlAPI.revokeObjectURL(url)},
  close(){disposed=true;controller.abort();for(const url of urls)urlAPI.revokeObjectURL(url);urls.clear();plannerToken=null;sourceToken=null}
 };
}
).test(id)&&Number(id.slice(-2))>=1&&Number(id.slice(-2))<=counts[edition];
const validProof=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{43}$/.test(x);
export function createOwnedStickerClient({edition,plannerToken,sourceToken,fetcher=fetch,urlAPI=URL}){
 if(!['everyday','wellness','creative','money'].includes(edition)||!validProof(plannerToken)||!validProof(sourceToken))throw new TypeError('Missing purchase authorization');
 let disposed=false;const urls=new Set(),controller=new AbortController();
 async function request(path,fields){
  if(disposed)throw Error('Client closed');
  const res=await fetcher(origin+'/commerce/planner-engine/'+path,{method:'POST',headers:{Authorization:'Bearer '+plannerToken,'Content-Type':'application/json'},body:JSON.stringify({edition,version:'2027.1',source_token:sourceToken,...fields}),credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal});
  if(!res.ok)throw Error('Sticker access unavailable');
  if(disposed)throw Error('Client closed');return res;
 }
 return {
  async list(after='',limit=30){
   if(!(after===''||(typeof after==='string'&&ids.test(after)))||!Number.isInteger(limit)||limit<1||limit>50)throw TypeError('Invalid page');
   const res=await request('my-stickers',{after,limit}),data=await res.json();
   if(!Array.isArray(data?.items)||data.items.length>limit||!data.items.every(x=>typeof x.id==='string'&&ids.test(x.id)&&typeof x.title==='string')||!(data.next===null||data.next===data.items.at(-1)?.id))throw Error('Invalid library');
   return {items:data.items.map(({id,title})=>({id,title})),next:data.next};
  },
  async image(id){
   if(typeof id!=='string'||!ids.test(id))throw TypeError('Invalid asset');
   const res=await request('sticker-image',{asset_id:id});
   if(res.headers.get('Content-Type')!=='image/png')throw Error('Invalid image');
   const blob=await res.blob();if(disposed||blob.size<8||blob.size>26214400)throw Error('Image unavailable');
   const url=urlAPI.createObjectURL(blob);urls.add(url);return url;
  },
  release(url){if(urls.delete(url))urlAPI.revokeObjectURL(url)},
  close(){disposed=true;controller.abort();for(const url of urls)urlAPI.revokeObjectURL(url);urls.clear();plannerToken=null;sourceToken=null}
 };
}

// Included artwork requires only the exact versioned planner proof; no source order proof.
export const createIncludedStickerClient=options=>createOwnedStickerClient({...options,included:true,sourceToken:undefined});
