import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const project=Deno.env.get("SUPABASE_URL")||"";
const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const cors={"Access-Control-Allow-Origin":"https://thelaunchera.com","Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin","X-Content-Type-Options":"nosniff"};
const reply=(v:unknown,s=200)=>new Response(JSON.stringify(v),{status:s,headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}});
const authHeaders=()=>({apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"});
const objectUrl=(p:string)=>project+"/storage/v1/object/pop-peel-originals/"+p.split("/").map(encodeURIComponent).join("/");
const importDriveOriginal=async(stickerId:string,driveFileUrl:string):Promise<{bytes:Uint8Array;path:string}>=>{
 let driveId="";
 try{const u=new URL(driveFileUrl);if(u.protocol==="https:"&&u.hostname==="drive.google.com"){driveId=u.pathname.match(/^\/file\/d\/([A-Za-z0-9_-]+)/)?.[1]||(u.pathname==="/uc"?u.searchParams.get("id")||"":"");}}catch{}
 if(!/^[A-Za-z0-9_-]{10,}$/.test(driveId))throw new Error("The Drive original link is not valid.");
 const secretRes=await fetch(project+"/rest/v1/rpc/get_pop_peel_drive_import_webhook",{method:"POST",headers:authHeaders(),body:"{}",signal:AbortSignal.timeout(15000)});
 if(!secretRes.ok)throw new Error("The private Drive import connection is unavailable. Upload the PNG or try again.");
 const hookValue=await secretRes.json(),hook=typeof hookValue==="string"?hookValue:"";
 let hookUrl:URL;
 try{hookUrl=new URL(hook)}catch{throw new Error("The private Drive import connection is not configured.")}
 if(hookUrl.protocol!=="https:"||hookUrl.hostname!=="hook.us2.make.com")throw new Error("The private Drive import endpoint is not trusted.");
 const catalogId="creator-"+stickerId,path="catalog/"+catalogId+".png";
 const existingRes=await readOriginal(path);
 if(existingRes.ok){
  const bytes=new Uint8Array(await existingRes.arrayBuffer());
  if(bytes.length>50*1024*1024)throw new Error("PNG must be 50 MB or smaller.");
  if(!isPng(bytes))throw new Error("The saved Drive original is not a valid PNG.");
  const updateRes=await fetch(project+"/rest/v1/stickers?id=eq."+encodeURIComponent(stickerId),{method:"PATCH",headers:{...authHeaders(),Prefer:"return=minimal"},body:JSON.stringify({storage_path:path}),signal:AbortSignal.timeout(15000)});
  if(!updateRes.ok)throw new Error("The original exists in private storage, but its library path could not be saved.");
  return {bytes,path};
 }
 const importRes=await fetch(hookUrl.toString(),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({drive_id:driveId,catalog_id:catalogId}),signal:AbortSignal.timeout(120000)});
 if(!importRes.ok)throw new Error("Google Drive could not import this original. Check the Drive connection or upload its PNG.");
 const result=await importRes.json();
 if(result?.ok!==true||result.storage_key!=="pop-peel-originals/"+path)throw new Error("Drive import did not return the expected private original.");
 const originalRes=await readOriginal(path);
 if(!originalRes.ok)throw new Error("The Drive original was not saved to private storage.");
 const bytes=new Uint8Array(await originalRes.arrayBuffer());
 if(bytes.length>50*1024*1024)throw new Error("PNG must be 50 MB or smaller.");
 const updateRes=await fetch(project+"/rest/v1/stickers?id=eq."+encodeURIComponent(stickerId),{method:"PATCH",headers:{...authHeaders(),Prefer:"return=minimal"},body:JSON.stringify({storage_path:path}),signal:AbortSignal.timeout(15000)});
 if(!updateRes.ok)throw new Error("The original was imported, but its private library path could not be saved.");
 return {bytes,path};
};

import { AwsClient } from "npm:aws4fetch@1.0.20";
function r2Config(){
 const clean=(s:string)=>s.trim().replace(/^["']|["']$/g,"").trim();
 let endpoint=clean(Deno.env.get("R2_ENDPOINT")||"");if(/^[a-f0-9]{32}$/i.test(endpoint))endpoint="https://"+endpoint+".r2.cloudflarestorage.com";else if(!endpoint.startsWith("https://"))endpoint="https://"+endpoint;
 const u=new URL(endpoint),accessKeyId=clean(Deno.env.get("R2_ACCESS_KEY_ID")||""),secretAccessKey=clean(Deno.env.get("R2_SECRET_ACCESS_KEY")||"");
 if(!accessKeyId||!secretAccessKey||clean(Deno.env.get("R2_BUCKET")||"")!=="pop-peel-assets"||u.protocol!=="https:"||!/^[a-f0-9]{32}(?:\.(?:eu|us|fedramp))?\.r2\.cloudflarestorage\.com$/i.test(u.hostname)||u.port||u.username||u.password||u.search||u.hash)throw Error("R2 unavailable");
 return {aws:new AwsClient({accessKeyId,secretAccessKey,service:"s3",region:"auto",retries:0}),base:u.origin+"/pop-peel-assets/"};
}

const digest=async(b:Uint8Array)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
async function copyOriginalToR2(path:string,bytes:Uint8Array){
 const {aws,base}=r2Config(),bucket="pop-peel-originals",r2_key="originals/"+path,url=base+r2_key.split("/").map(encodeURIComponent).join("/"),sha256=await digest(bytes);
 let get=await aws.fetch(url,{signal:AbortSignal.timeout(20000)});
 if(get.status===404){await get.body?.cancel();const put=await aws.fetch(url,{method:"PUT",headers:{"Content-Type":"image/png","If-None-Match":"*"},body:bytes,signal:AbortSignal.timeout(30000)});if(!put.ok&&put.status!==412)throw Error("R2 upload failed: "+put.status);await put.body?.cancel();get=await aws.fetch(url,{signal:AbortSignal.timeout(30000)});}
 if(!get.ok)throw Error("R2 readback failed: "+get.status);
 const read=new Uint8Array(await get.arrayBuffer());if(read.length!==bytes.length||await digest(read)!==sha256)throw Error("R2 existing asset differs or verification failed");
 const now=new Date().toISOString();
 const ledger=await fetch(project+"/rest/v1/pop_peel_r2_objects?on_conflict=bucket_id,object_path",{method:"POST",headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json",Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({bucket_id:bucket,object_path:path,r2_key,source_bytes:bytes.length,mime_type:"image/png",sha256,status:"verified",attempts:1,copied_at:now,verified_at:now,updated_at:now,consumers:["shop_catalog"]})});if(!ledger.ok)throw Error("R2 ledger update failed");await ledger.body?.cancel();
 return {status:"verified",verified:true,error:undefined};
}

async function readOriginal(path:string):Promise<Response>{
 const ledger=await fetch(project+"/rest/v1/pop_peel_r2_objects?bucket_id=eq.pop-peel-originals&object_path=eq."+encodeURIComponent(path)+"&select=status,sha256,source_bytes,r2_key",{headers:authHeaders()});
 if(!ledger.ok)throw Error("Original ledger unavailable");
 const row=(await ledger.json())[0];
 if(row?.status==="verified"){
  if(row.r2_key!=="originals/"+path||!row.sha256)throw Error("Invalid original ledger");
  const {aws,base}=r2Config();const res=await aws.fetch(base+row.r2_key.split("/").map(encodeURIComponent).join("/"),{signal:AbortSignal.timeout(30000)});
  if(!res.ok)throw Error("Verified original unavailable");
  const bytes=new Uint8Array(await res.arrayBuffer());
  if(bytes.length!==Number(row.source_bytes)||await digest(bytes)!==row.sha256)throw Error("Original integrity check failed");
  return new Response(bytes);
 }
 return fetch(objectUrl(path),{headers:authHeaders(),signal:AbortSignal.timeout(30000)});
}
const isPng=(b:Uint8Array)=>b.length>=33&&b[0]===137&&b[1]===80&&b[2]===78&&b[3]===71&&b[4]===13&&b[5]===10&&b[6]===26&&b[7]===10;
const hex=(b:ArrayBuffer)=>Array.from(new Uint8Array(b)).map(v=>v.toString(16).padStart(2,"0")).join("");
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 try{
  if(!project||!service)return reply({error:"Commercial listing service unavailable"},503);
  const origin=req.headers.get("Origin")||"";
  if(origin&&origin!=="https://thelaunchera.com"&&origin!=="https://www.thelaunchera.com")return reply({error:"Origin not allowed"},403);
  const bearer=req.headers.get("Authorization")||"";
  if(!bearer.startsWith("Bearer "))return reply({error:"Sign in required"},401);
  const userRes=await fetch(project+"/auth/v1/user",{headers:{apikey:service,Authorization:bearer},signal:AbortSignal.timeout(15000)});
  if(!userRes.ok)return reply({error:"Session expired. Sign in again."},401);
  const user=await userRes.json();
  const adminsRes=await fetch(project+"/rest/v1/studio_admins?select=user_id&user_id=eq."+encodeURIComponent(user.id),{headers:authHeaders(),signal:AbortSignal.timeout(15000)});
  if(!adminsRes.ok||!(await adminsRes.json()).length)return reply({error:"Studio admin access required"},403);
  const form=await req.formData();
  const stickerId=String(form.get("sticker_id")||"");
  const publicId=String(form.get("public_id")||"").toLowerCase();
  const titleInput=String(form.get("title")||"").trim().slice(0,180);
  const category=String(form.get("category")||"").trim().toLowerCase();
  const suppliedFile=form.get("file");
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(stickerId))return reply({error:"Invalid sticker reference"},400);
  if(!/^pp-[0-9a-f]{12}$/.test(publicId)||!/^[a-z0-9][a-z0-9-]{0,79}$/.test(category))return reply({error:"Choose a valid product ID and category"},400);
  if(suppliedFile!==null&&!(suppliedFile instanceof File))return reply({error:"The replacement original must be a PNG file"},400);
  const categoryRes=await fetch(project+"/rest/v1/shop_categories?select=slug&slug=eq."+encodeURIComponent(category),{headers:authHeaders(),signal:AbortSignal.timeout(15000)});
  if(!categoryRes.ok||!(await categoryRes.json()).length)return reply({error:"Choose an existing shop category"},400);
  const stickerRes=await fetch(project+"/rest/v1/stickers?select=id,title,slug,status,storage_path,drive_file_url&id=eq."+encodeURIComponent(stickerId),{headers:authHeaders(),signal:AbortSignal.timeout(15000)});
  if(!stickerRes.ok)return reply({error:"Could not read the sticker from the private library"},503);
  const sticker=(await stickerRes.json())[0];
  if(!sticker)return reply({error:"Sticker not found in the private library"},404);
  if(sticker.status==="archived")return reply({error:"Archived stickers cannot be listed for sale"},409);
  const existingRes=await fetch(project+"/rest/v1/shop_catalog?select=public_id,review_state,published,sale_enabled&sticker_id=eq."+encodeURIComponent(stickerId),{headers:authHeaders(),signal:AbortSignal.timeout(15000)});
  if(!existingRes.ok)return reply({error:"Could not check the commercial catalog"},503);
  const existing=(await existingRes.json())[0];
  if(existing)return reply({error:"This sticker already has a commercial listing",existing},409);
  let bytes:Uint8Array|null=null,storagePath="";
  const useDriveOriginal=async()=>{
   try{const imported=await importDriveOriginal(stickerId,String(sticker.drive_file_url||""));bytes=imported.bytes;storagePath=imported.path;return null;}
   catch(error){return reply({error:error instanceof Error?error.message:"The Drive original could not be imported."},422);}
  };
  if(suppliedFile instanceof File){
   if(suppliedFile.size>40*1024*1024)return reply({error:"PNG must be 40 MB or smaller for automatic R2 sync"},413);
   bytes=new Uint8Array(await suppliedFile.arrayBuffer());
  }else{
   const source=String(sticker.storage_path||"");
   if(/^(?:catalog|recovered-lab)\/[A-Za-z0-9_-]+\.png$/i.test(source)){
    const originalRes=await readOriginal(source);
    if(originalRes.ok){bytes=new Uint8Array(await originalRes.arrayBuffer());storagePath=source;}
    else if(sticker.drive_file_url){const failed=await useDriveOriginal();if(failed)return failed;}
    else return reply({error:"The private original could not be opened. Upload its PNG from your device."},422);
   }else if(source.startsWith("https://raw.githubusercontent.com/thelaunchera/todavia-estoy-a-tiempo/main/content-lab/public/resources/")&&/\.png$/i.test(source)&&!source.includes("..")){
    const remoteRes=await fetch(source,{redirect:"error",signal:AbortSignal.timeout(30000),headers:{Accept:"image/png"}});
    if(remoteRes.ok)bytes=new Uint8Array(await remoteRes.arrayBuffer());
    else if(sticker.drive_file_url){const failed=await useDriveOriginal();if(failed)return failed;}
    else return reply({error:"The Content Lab PNG could not be retrieved. Upload its PNG from your device."},422);
   }else if(sticker.drive_file_url){const failed=await useDriveOriginal();if(failed)return failed;}
   else return reply({error:"This source needs a PNG upload from your device before it can become a product."},422);
  }
  if(!bytes||!isPng(bytes))return reply({error:"The original is not a valid PNG. Choose a PNG file."},422);
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),width=view.getUint32(16),height=view.getUint32(20);
  if(!width||!height)return reply({error:"PNG dimensions are invalid"},422);
  if(!storagePath){
   const digest=hex(await crypto.subtle.digest("SHA-256",bytes)).slice(0,12);
   storagePath="catalog/"+publicId+"-"+digest+".png";
  }
  const r2Copy=await copyOriginalToR2(storagePath,bytes);

  const insertRes=await fetch(project+"/rest/v1/shop_catalog",{method:"POST",headers:{...authHeaders(),Prefer:"return=representation"},body:JSON.stringify({public_id:publicId,title:titleInput||sticker.title,category,sticker_id:stickerId,storage_path:storagePath,original_verified:true,sale_enabled:false,published:false,preview_path:publicId+".jpg",preview_qa:"pending",review_state:"pending"}),signal:AbortSignal.timeout(20000)});
  if(!insertRes.ok){
   const detail=await insertRes.text().catch(()=>"");

   return reply({error:"Could not create the private commercial listing",detail:detail.slice(0,180)},409);
  }
  const created=(await insertRes.json())[0];

  return reply({ok:true,r2_status:r2Copy.status,r2_verified:r2Copy.verified,,public_id:created.public_id,display_number:created.display_number,review_state:created.review_state,published:created.published,sale_enabled:created.sale_enabled,storage_path:created.storage_path,width,height});
 }catch(error){return reply({error:error instanceof Error?error.message.slice(0,180):"Commercial listing failed"},500);}
});
