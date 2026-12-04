import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const project=Deno.env.get("SUPABASE_URL")||"";
const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const origin="https://thelaunchera.com";
const headers={apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json","Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"POST,OPTIONS","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info,x-supabase-api-version","Cache-Control":"no-store"}});
const enc=(s:string)=>encodeURIComponent(s);
function validImage(b:Uint8Array,m:string){if(b.length<10000||b.length>20971520)return false;if(m==="image/jpeg")return b[0]===255&&b[1]===216&&b[2]===255&&b[b.length-2]===255&&b[b.length-1]===217;if(m==="image/png"){if(b.length<33)return false;const sig=[137,80,78,71,13,10,26,10],end=[0,0,0,0,73,69,78,68,174,66,96,130];if(!sig.every((v,i)=>b[i]===v)||!end.every((v,i)=>b[b.length-12+i]===v))return false;const dv=new DataView(b.buffer,b.byteOffset,b.byteLength);return dv.getUint32(16)>0&&dv.getUint32(20)>0&&dv.getUint32(16)*dv.getUint32(20)<=40000000}return false}
const digest=async(b:Uint8Array)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
async function db(path:string,method="GET",body?:unknown){const r=await fetch(project+"/rest/v1/"+path,{method,headers:{...headers,Prefer:"return=representation"},body:body===undefined?undefined:JSON.stringify(body)});const t=await r.text();if(!r.ok)throw Error("Database operation failed: "+r.status+" "+t.slice(0,180));return t?JSON.parse(t):null}
import { AwsClient } from "npm:aws4fetch@1.0.20";
function r2Config(){
 const clean=(s:string)=>s.trim().replace(/^["']|["']$/g,"").trim();
 let endpoint=clean(Deno.env.get("R2_ENDPOINT")||"");if(/^[a-f0-9]{32}$/i.test(endpoint))endpoint="https://"+endpoint+".r2.cloudflarestorage.com";else if(!endpoint.startsWith("https://"))endpoint="https://"+endpoint;
 const u=new URL(endpoint),accessKeyId=clean(Deno.env.get("R2_ACCESS_KEY_ID")||""),secretAccessKey=clean(Deno.env.get("R2_SECRET_ACCESS_KEY")||"");
 if(!accessKeyId||!secretAccessKey||clean(Deno.env.get("R2_BUCKET")||"")!=="pop-peel-assets"||u.protocol!=="https:"||!/^[a-f0-9]{32}(?:\.(?:eu|us|fedramp))?\.r2\.cloudflarestorage\.com$/i.test(u.hostname)||u.port||u.username||u.password||u.search||u.hash)throw Error("R2 unavailable");
 return {aws:new AwsClient({accessKeyId,secretAccessKey,service:"s3",region:"auto",retries:0}),base:u.origin+"/pop-peel-assets/"};
}
async function copyVerified(bucket:string,path:string,bytes:Uint8Array,mime:string){
 const prefix=bucket==="pop-peel-card-delivery"?"card-delivery/":bucket==="pop-peel-previews"?"previews/":null;if(!prefix)throw Error("Invalid bucket");
 const {aws,base}=r2Config(),r2_key=prefix+path,url=base+r2_key.split("/").map(enc).join("/"),sha256=await digest(bytes);
 const put=await aws.fetch(url,{method:"PUT",headers:{"Content-Type":mime},body:bytes,signal:AbortSignal.timeout(20000)});if(!put.ok)throw Error("R2 upload failed");await put.body?.cancel();
 const get=await aws.fetch(url,{signal:AbortSignal.timeout(20000)});if(!get.ok)throw Error("R2 readback failed");const read=new Uint8Array(await get.arrayBuffer());if(read.length!==bytes.length||await digest(read)!==sha256)throw Error("R2 verification failed");
 const now=new Date().toISOString();
 const ledger=await fetch(project+"/rest/v1/pop_peel_r2_objects?on_conflict=bucket_id,object_path",{method:"POST",headers:{...headers,Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({bucket_id:bucket,object_path:path,r2_key,source_bytes:bytes.length,mime_type:mime,sha256,status:"verified",attempts:1,copied_at:now,verified_at:now,updated_at:now})});if(!ledger.ok)throw Error("R2 ledger update failed");
}
async function signedPreview(path:string){
 const rows=await db("pop_peel_r2_objects?bucket_id=eq.pop-peel-previews&object_path=eq."+enc(path)+"&status=eq.verified&select=r2_key");
 if(rows?.[0]?.r2_key!=="previews/"+path)throw Error("Preview verification failed");
 const {aws,base}=r2Config(),url=new URL(base+rows[0].r2_key.split("/").map(enc).join("/"));url.searchParams.set("X-Amz-Expires","900");return (await aws.sign(url.toString(),{method:"GET",aws:{signQuery:true}})).url;
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return reply({ok:true});
 if(req.method!=="POST"||req.headers.get("origin")!==origin)return reply({error:"Not allowed"},403);
 try{
  const auth=req.headers.get("authorization")||"";
  if(!/^Bearer\s+\S+$/i.test(auth))return reply({error:"Sign in to the private Studio"},401);
  const identity=await fetch(project+"/auth/v1/user",{headers:{apikey:service,Authorization:auth}});
  if(!identity.ok)return reply({error:"Studio session expired"},401);
  const user=await identity.json();
  const admins=await db("studio_admins?user_id=eq."+enc(user.id)+"&select=user_id&limit=1");
  if(!admins?.length)return reply({error:"Studio admin access required"},403);
  const form=await req.formData();
  const raw=String(form.get("design_id")||"").trim().toLowerCase();
  const slug=raw.replace(/^vintage-new-studio-/,"").replace(/^vintage-new-/,"");const id="vintage-new-studio-"+slug;
  const en=String(form.get("title_en")||"").trim(),es=String(form.get("title_es")||"").trim();
  const category=String(form.get("category")||"");
  const collection=String(form.get("collection")||"The Little Things").trim();
  const bg=String(form.get("bg")||"#f2e6dd"),ink=String(form.get("ink")||"#754358");
  if(!/^vintage-new-studio-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)||id.length>96||en.length<2||en.length>100||es.length<2||es.length>100||collection.length<2||collection.length>80||!/^#[0-9a-fA-F]{6}$/.test(bg)||!/^#[0-9a-fA-F]{6}$/.test(ink)||!["birthday","friendship","thanks","love","encourage","holiday","baby","graduation","wedding","anniversary","housewarming","invitation","royal"].includes(category))return reply({error:"Check the card ID, bilingual names, category and collection"},400);
  const [existing,existingArtwork]=await Promise.all([db("shop_card_design_catalog?design_id=eq."+enc(id)+"&select=design_id&limit=1"),db("shop_vintage_card_artwork?design_id=eq."+enc(id)+"&select=design_id&limit=1")]);
  if(existing.length||existingArtwork.length)return reply({error:"That card ID already exists"},409);
  const files:any={};
  for(const lang of ["en","es"]){
   const art=form.get("art_"+lang),preview=form.get("preview_"+lang);
   if(!(art instanceof File)||!(preview instanceof File))return reply({error:"Upload original artwork and a preview in both English and Spanish"},400);
   const mime=art.type;
   if(!["image/jpeg","image/png"].includes(mime))return reply({error:"Original artwork must be JPG or PNG"},415);
   const bytes=new Uint8Array(await art.arrayBuffer());
   if(!validImage(bytes,mime))return reply({error:"Original artwork is invalid or outside 10 KB–20 MB"},422);
   if(preview.type!=="image/jpeg"||preview.size<10000||preview.size>1048576)return reply({error:"Each preview must be a JPG between 10 KB and 1 MB"},422);
   files[lang]={artBytes:bytes,artMime:mime,artSize:bytes.length,artSha:await digest(bytes),previewBytes:new Uint8Array(await preview.arrayBuffer())};
   if(files[lang].previewBytes.length<10000||files[lang].previewBytes.length>1048576||files[lang].previewBytes[0]!==255||files[lang].previewBytes[1]!==216||files[lang].previewBytes[2]!==255||files[lang].previewBytes[files[lang].previewBytes.length-2]!==255||files[lang].previewBytes[files[lang].previewBytes.length-1]!==217)return reply({error:"Preview must be a valid JPG between 10 KB and 1 MB"},422);
  }
  const slug=id.slice(8);
  const rows=[];
  for(const lang of ["en","es"]){
   const f=files[lang],ext=f.artMime==="image/png"?"png":"jpg";
   const objectPath="vintage/"+lang+"/"+slug+"."+ext;
   const previewPath="card-catalog/"+id+"/"+lang+".jpg";
   rows.push({design_id:id,language:lang,drive_file_id:"studio-upload",expected_bytes:f.artSize,object_path:objectPath});
   await copyVerified("pop-peel-card-delivery",objectPath,f.artBytes,f.artMime);
   await copyVerified("pop-peel-previews",previewPath,f.previewBytes,"image/jpeg");
  }
  await db("shop_card_design_catalog","POST",{design_id:id,title_en:en,title_es:es,category,collection,bg,ink,preview_path_en:"card-catalog/"+id+"/en.jpg",preview_path_es:"card-catalog/"+id+"/es.jpg",status:"draft"});
  await db("shop_vintage_card_artwork","POST",rows);
  for(const lang of ["en","es"]){
   const f=files[lang];
   await db("shop_vintage_card_artwork?design_id=eq."+enc(id)+"&language=eq."+lang,"PATCH",{verified_sha256:f.artSha,verified_at:new Date().toISOString()});
   const check=await db("shop_vintage_card_artwork?design_id=eq."+enc(id)+"&language=eq."+lang+"&select=verified_sha256,expected_bytes");
   if(check.length!==1||check[0].verified_sha256!==f.artSha||Number(check[0].expected_bytes)!==f.artSize)throw Error("Artwork readback verification failed");
  }
  const previews={en:await signedPreview("card-catalog/"+id+"/en.jpg"),es:await signedPreview("card-catalog/"+id+"/es.jpg")};
  return reply({success:true,design_id:id,status:"draft",verified:true,previews});
 }catch(e){return reply({error:e instanceof Error?e.message:"Card creation failed"},400)}
});