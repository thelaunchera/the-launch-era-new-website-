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
 const existingRes=await fetch(objectUrl(path),{headers:authHeaders(),signal:AbortSignal.timeout(20000)});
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
 const originalRes=await fetch(objectUrl(path),{headers:authHeaders(),signal:AbortSignal.timeout(30000)});
 if(!originalRes.ok)throw new Error("The Drive original was not saved to private storage.");
 const bytes=new Uint8Array(await originalRes.arrayBuffer());
 if(bytes.length>50*1024*1024)throw new Error("PNG must be 50 MB or smaller.");
 const updateRes=await fetch(project+"/rest/v1/stickers?id=eq."+encodeURIComponent(stickerId),{method:"PATCH",headers:{...authHeaders(),Prefer:"return=minimal"},body:JSON.stringify({storage_path:path}),signal:AbortSignal.timeout(15000)});
 if(!updateRes.ok)throw new Error("The original was imported, but its private library path could not be saved.");
 return {bytes,path};
};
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
  let bytes:Uint8Array|null=null,storagePath="",uploadedPath="";
  const useDriveOriginal=async()=>{
   try{const imported=await importDriveOriginal(stickerId,String(sticker.drive_file_url||""));bytes=imported.bytes;storagePath=imported.path;return null;}
   catch(error){return reply({error:error instanceof Error?error.message:"The Drive original could not be imported."},422);}
  };
  if(suppliedFile instanceof File){
   if(suppliedFile.size>50*1024*1024)return reply({error:"PNG must be 50 MB or smaller"},413);
   bytes=new Uint8Array(await suppliedFile.arrayBuffer());
  }else{
   const source=String(sticker.storage_path||"");
   if(/^(?:catalog|recovered-lab)\/[A-Za-z0-9_-]+\.png$/i.test(source)){
    const originalRes=await fetch(objectUrl(source),{headers:authHeaders(),signal:AbortSignal.timeout(30000)});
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
   const uploadRes=await fetch(objectUrl(storagePath),{method:"POST",headers:{...authHeaders(),"Content-Type":"image/png","x-upsert":"false","Cache-Control":"private, max-age=0"},body:bytes,signal:AbortSignal.timeout(30000)});
   if(!uploadRes.ok){
    await uploadRes.body?.cancel();
    const checkRes=await fetch(objectUrl(storagePath),{headers:authHeaders(),signal:AbortSignal.timeout(15000)});
    if(!checkRes.ok)return reply({error:"Could not save the original in private storage"},502);
    const saved=new Uint8Array(await checkRes.arrayBuffer());
    const [savedHash,newHash]=await Promise.all([crypto.subtle.digest("SHA-256",saved),crypto.subtle.digest("SHA-256",bytes)]);
    if(saved.length!==bytes.length||hex(savedHash)!==hex(newHash))return reply({error:"A different original already uses this private storage path"},409);
   }else{await uploadRes.body?.cancel();uploadedPath=storagePath;}
  }
  const insertRes=await fetch(project+"/rest/v1/shop_catalog",{method:"POST",headers:{...authHeaders(),Prefer:"return=representation"},body:JSON.stringify({public_id:publicId,title:titleInput||sticker.title,category,sticker_id:stickerId,storage_path:storagePath,original_verified:true,sale_enabled:false,published:false,preview_path:publicId+".jpg",preview_qa:"pending",review_state:"pending"}),signal:AbortSignal.timeout(20000)});
  if(!insertRes.ok){
   const detail=await insertRes.text().catch(()=>"");
   if(uploadedPath)await fetch(objectUrl(uploadedPath),{method:"DELETE",headers:authHeaders()});
   return reply({error:"Could not create the private commercial listing",detail:detail.slice(0,180)},409);
  }
  const created=(await insertRes.json())[0];
  return reply({ok:true,public_id:created.public_id,display_number:created.display_number,review_state:created.review_state,published:created.published,sale_enabled:created.sale_enabled,storage_path:created.storage_path,width,height});
 }catch(error){return reply({error:error instanceof Error?error.message.slice(0,180):"Commercial listing failed"},500);}
});
