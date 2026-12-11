// Approved artwork import only. No images or bearer credentials in the repository.
// Uses the existing verified private Studio uploader; no public catalog entries.
export const ARCHIVE_SHA='4851462b4172d552a738fdf2de42bc8b6fa0495dccdefa1bc780d40c3fbd1ea1';
export const ARCHIVE_BYTES=5352234;
export const MANIFEST_SHA='d21df0b8243a032dca7ff7873ca313167f391282843d1a8b58386c9cb24d3504';
export const COUNTS=Object.freeze({everyday:30,wellness:35,creative:30,money:32});
const api='https://downloads.thelaunchera.com/studio/api/v1/sticker-upload';
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const shaPattern=/^[a-f0-9]{64}$/;
const hex=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
export function validateManifest(m){
 if(!Array.isArray(m)||m.length!==127)throw Error('Wrong collection count');
 const ids=new Set(),hashes=new Set(),counts={everyday:0,wellness:0,creative:0,money:0};
 const entries=m.map(x=>{
  if(!x||!Object.hasOwn(COUNTS,x.edition)||!Number.isInteger(x.id)||x.id<1||x.id>COUNTS[x.edition]||typeof x.title!=='string'||!x.title.trim()||x.title.length>180||!shaPattern.test(x.sha256||'')||!Number.isInteger(x.width)||!Number.isInteger(x.height)||x.width<1||x.height<1||x.width>2048||x.height>2048)throw Error('Invalid manifest entry');
  const id=x.edition+'-'+String(x.id).padStart(2,'0');
  if(x.file!==id+'.png'||ids.has(id)||hashes.has(x.sha256))throw Error('Duplicate or invalid filename');
  ids.add(id);hashes.add(x.sha256);counts[x.edition]++;
  const slug='planner-2027-'+id;
  return Object.freeze({edition:x.edition,id,slug,title:x.title,width:x.width,height:x.height,sha256:x.sha256,path:x.edition+'/'+x.file,storage_path:'catalog/'+slug+'.png'});
 });
 for(const e of Object.keys(COUNTS))if(counts[e]!==COUNTS[e])throw Error('Incomplete edition');
 return entries;
}
export async function verifyPng(entry,bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<33||bytes.length>1024*1024)throw Error('Invalid PNG size');
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(v.getUint32(0)!==0x89504e47||v.getUint32(4)!==0x0d0a1a0a||v.getUint32(8)!==13||v.getUint32(12)!==0x49484452||v.getUint32(16)!==entry.width||v.getUint32(20)!==entry.height||v.getUint8(25)!==6||await hex(bytes)!==entry.sha256)throw Error('PNG checksum, RGBA or dimensions mismatch: '+entry.id);
 return bytes;
}
export async function preparePlannerStickerBatch(file,JSZip){
 if(file?.size!==ARCHIVE_BYTES||typeof JSZip?.loadAsync!=='function')throw Error('Select the exact approved ZIP');
 const bytes=new Uint8Array(await file.arrayBuffer());
 if(await hex(bytes)!==ARCHIVE_SHA)throw Error('Archive checksum mismatch');
 const zip=await JSZip.loadAsync(bytes,{checkCRC32:true});
 const m=await zip.file('manifest.json')?.async('uint8array');
 if(!m||await hex(m)!==MANIFEST_SHA)throw Error('Manifest checksum mismatch');
 const entries=validateManifest(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(m)));
 const expected=new Set(['manifest.json',...entries.map(x=>x.path)]);
 const names=Object.values(zip.files).filter(x=>!x.dir).map(x=>x.name);
 if(names.length!==expected.size||names.some(x=>!expected.has(x)))throw Error('Unexpected archive entries');
 const output=[];
 for(const entry of entries){const asset=zip.file(entry.path);if(!asset)throw Error('Missing '+entry.id);const bytes=await verifyPng(entry,await asset.async('uint8array'));output.push({entry,bytes});}
 return output;
}
async function uploadOne({entry,bytes},token,fetcher){
 const params=new URLSearchParams({slug:entry.slug,title:entry.title,category:'planner-2027-'+entry.edition,commercial:'false',sha256:entry.sha256,size:String(bytes.length)});
 const res=await fetcher(api+'?'+params,{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',headers:{Authorization:'Bearer '+token,'Content-Type':'image/png'},body:bytes});
 if(!res.ok)throw Error('Upload stopped ('+res.status+') at '+entry.id);
 const data=await res.json();
 if(data?.ok!==true||data.r2_verified!==true||data.r2_status!=='verified'||data.public_id!==null||data.storage_path!==entry.storage_path||data.bytes!==bytes.length||data.width!==entry.width||data.height!==entry.height||!uuid.test(data.sticker_id||''))throw Error('Unverified private receipt: '+entry.id);
 return {id:entry.id,edition:entry.edition,sticker_id:data.sticker_id,storage_path:data.storage_path,sha256:entry.sha256,bytes:bytes.length,preview_qa:data.preview_qa};
}
// Deliberate invocation after the admin approves the complete, verified batch.
// The existing server performs its own admin identity, checksum, conflict and R2 readback checks.
// Stop at first error; retrying the same exact batch relies on the server's idempotent registration.
export async function importPlannerStickerBatch({file,JSZip,getToken,confirmed=false,fetcher=fetch,onProgress=()=>{},signal}){
 if(confirmed!==true||typeof getToken!=='function')throw Error('Explicit administrator confirmation required');
 const assets=await preparePlannerStickerBatch(file,JSZip),receipts=[];
 try{
  for(const asset of assets){
   if(signal?.aborted)throw Error('Import stopped');
   const token=await getToken();
   if(typeof token!=='string'||!token)throw Error('Administrator session required');
   if(signal?.aborted)throw Error('Import stopped');
   const receipt=await uploadOne(asset,token,fetcher);
   receipts.push(receipt);onProgress({verified:receipts.length,total:assets.length,receipt});
  }
  return {ok:true,receipts};
 }catch(e){return {ok:false,receipts,error:String(e?.message||'Import stopped')}}
}
