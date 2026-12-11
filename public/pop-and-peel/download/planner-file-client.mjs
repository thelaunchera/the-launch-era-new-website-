// Buyer-only planner PDF / sticker downloads. No token in Worker URL.
const workerBase='https://downloads.thelaunchera.com/commerce/planner-file';
const legacyBase='https://ulmjngflopipcradglno.supabase.co/functions/v1/pop-peel-commerce/download';
const modern=/^[A-Za-z0-9_-]{43}$/;
const historical=/^[A-Za-z0-9_-]{16,1200}\.[A-Za-z0-9_-]{40,100}$/;
const pdf=/^(?:(?:everyday|wellness|creative|money)_planner_(?:en|es)|wedding-party-planner-(?:digital|printable))\.pdf$/;
const png=/^(?:everyday|wellness|creative|money)_stickers_(?:en|es)\.png$/;
function validLegacyUrl(value){
 if(typeof value!=='string')return false;
 try{const u=new URL(value);return u.origin==='https://ulmjngflopipcradglno.supabase.co'&&u.pathname==='/functions/v1/pop-peel-commerce/'&&u.searchParams.has('download')&&!u.username&&!u.password&&!u.hash;}catch{return false;}
}
async function checkedBlob(response,mime){
 if(!response.ok||response.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()!==mime)throw Error('Download unavailable');
 const blob=await response.blob();
 if(!blob.size||blob.type!==mime)throw Error('Invalid private file');
 return blob;
}
export async function getPrivatePlannerFile(name,token,fetcher=fetch){
 if(typeof name!=='string'||typeof token!=='string')throw Error('Invalid private request');
 const mime=pdf.test(name)?'application/pdf':png.test(name)?'image/png':null;
 if(!mime||(!modern.test(token)&&!historical.test(token)))throw Error('Invalid private request');
 const options={cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'};
 if(modern.test(token)){
  const url=new URL(workerBase);url.searchParams.set('file',name);
  const response=await fetcher(url.href,{...options,method:'GET',headers:{Authorization:'Bearer '+token}});
  if(response.ok)return checkedBlob(response,mime);
  if(response.status!==404)throw Error('Download unavailable');
  const data=await response.json().catch(()=>null);
  if(!data||data.error!=='legacy_required'||Object.keys(data).length!==1)throw Error('Download unavailable');
 }
 // Only a historical signed ticket or an explicit Neon "legacy_required" may reach this path.
 const response=await fetcher(legacyBase,{...options,method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,planner_file:name})});
 if(!response.ok)throw Error('Download unavailable');
 const data=await response.json();
 if(!validLegacyUrl(data?.url))throw Error('Invalid private download link');
 return checkedBlob(await fetcher(data.url,options),mime);
}
