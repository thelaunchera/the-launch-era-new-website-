import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const project=Deno.env.get("SUPABASE_URL")||"";
const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
import { AwsClient } from "npm:aws4fetch@1.0.20";
function r2Config(){
 const clean=(s:string)=>s.trim().replace(/^["']|["']$/g,"").trim();
 let endpoint=clean(Deno.env.get("R2_ENDPOINT")||"");if(/^[a-f0-9]{32}$/i.test(endpoint))endpoint="https://"+endpoint+".r2.cloudflarestorage.com";else if(!endpoint.startsWith("https://"))endpoint="https://"+endpoint;
 const u=new URL(endpoint),accessKeyId=clean(Deno.env.get("R2_ACCESS_KEY_ID")||""),secretAccessKey=clean(Deno.env.get("R2_SECRET_ACCESS_KEY")||"");
 if(!accessKeyId||!secretAccessKey||clean(Deno.env.get("R2_BUCKET")||"")!=="pop-peel-assets"||u.protocol!=="https:"||!/^[a-f0-9]{32}(?:\.(?:eu|us|fedramp))?\.r2\.cloudflarestorage\.com$/i.test(u.hostname)||u.port||u.username||u.password||u.search||u.hash)throw Error("R2 unavailable");
 return {aws:new AwsClient({accessKeyId,secretAccessKey,service:"s3",region:"auto",retries:0}),base:u.origin+"/pop-peel-assets/"};
}

const digest=async(b:Uint8Array)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
async function copyOriginalToR2(path:string,bytes:Uint8Array,preview=false){
 const {aws,base}=r2Config(),bucket=preview?"pop-peel-previews":"pop-peel-originals",r2_key=(preview?"previews/":"originals/")+path,url=base+r2_key.split("/").map(encodeURIComponent).join("/"),sha256=await digest(bytes);
 let get=await aws.fetch(url,{signal:AbortSignal.timeout(20000)});
 if(get.status===404){await get.body?.cancel();const put=await aws.fetch(url,{method:"PUT",headers:{"Content-Type":preview?"image/jpeg":"image/png","If-None-Match":"*"},body:bytes,signal:AbortSignal.timeout(30000)});if(!put.ok&&put.status!==412)throw Error("R2 upload failed: "+put.status);await put.body?.cancel();get=await aws.fetch(url,{signal:AbortSignal.timeout(30000)});}
 if(!get.ok)throw Error("R2 readback failed: "+get.status);
 const read=new Uint8Array(await get.arrayBuffer());if(read.length!==bytes.length||await digest(read)!==sha256)throw Error("R2 existing asset differs or verification failed");
 const now=new Date().toISOString();
 const ledger=await fetch(project+"/rest/v1/pop_peel_r2_objects?on_conflict=bucket_id,object_path",{method:"POST",headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json",Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({bucket_id:bucket,object_path:path,r2_key,source_bytes:bytes.length,mime_type:preview?"image/jpeg":"image/png",sha256,status:"verified",attempts:1,copied_at:now,verified_at:now,updated_at:now,consumers:["shop_catalog"]})});if(!ledger.ok)throw Error("R2 ledger update failed");await ledger.body?.cancel();
 return {status:"verified",verified:true,error:undefined};
}

Deno.serve(async(req)=>{
 if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 if(!service||!project)return reply({error:"Unavailable"},503);
 const token=req.headers.get("Authorization")||"";
 if(token!=="Bearer "+service)return reply({error:"Forbidden"},403);
 try{
 const id=req.headers.get("x-catalog-id")||"";
 if(!/^[a-z0-9][a-z0-9-]{1,159}$/.test(id))return reply({error:"Invalid catalog id"},400);
 const mime=req.headers.get("content-type")?.split(";")[0],preview=mime==="image/jpeg";if(!preview&&mime!=="image/png")return reply({error:"PNG or JPEG required"},415);
 const reader=req.body?.getReader();if(!reader)return reply({error:"PNG required"},422);
 const chunks:Uint8Array[]=[];let size=0;
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>40*1024*1024){await reader.cancel();return reply({error:"Too large"},413);}chunks.push(value);}
 const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}
 if(preview?(size<4||bytes[0]!==255||bytes[1]!==216||bytes[size-2]!==255||bytes[size-1]!==217):(size<33||![137,80,78,71,13,10,26,10].every((b,i)=>bytes[i]===b)||new DataView(bytes.buffer).getUint32(12)!==0x49484452||!new DataView(bytes.buffer).getUint32(16)||!new DataView(bytes.buffer).getUint32(20)))return reply({error:"Invalid PNG"},422);
 const path=preview?id+".jpg":"catalog/"+id+".png";
 await copyOriginalToR2(path,bytes,preview);
 return reply({ok:true,storage_key:(preview?"pop-peel-previews/":"pop-peel-originals/")+path,source_size:size,r2_verified:true,sha256:await digest(bytes)});
 }catch(e){console.error("Drive import failed",e instanceof Error?e.message:"unknown");return reply({error:"Import failed"},500);}
});