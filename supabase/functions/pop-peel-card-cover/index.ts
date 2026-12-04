import {cardRead} from "./card-r2-read.ts";
import { AwsClient } from "npm:aws4fetch@1.0.20";
function r2Config(){
 const clean=(s:string)=>s.trim().replace(/^["']|["']$/g,"").trim();
 let endpoint=clean(Deno.env.get("R2_ENDPOINT")||"");if(/^[a-f0-9]{32}$/i.test(endpoint))endpoint="https://"+endpoint+".r2.cloudflarestorage.com";else if(!endpoint.startsWith("https://"))endpoint="https://"+endpoint;
 const u=new URL(endpoint),accessKeyId=clean(Deno.env.get("R2_ACCESS_KEY_ID")||""),secretAccessKey=clean(Deno.env.get("R2_SECRET_ACCESS_KEY")||"");
 if(!accessKeyId||!secretAccessKey||clean(Deno.env.get("R2_BUCKET")||"")!=="pop-peel-assets"||u.protocol!=="https:"||!/^[a-f0-9]{32}(?:\.(?:eu|us|fedramp))?\.r2\.cloudflarestorage\.com$/i.test(u.hostname)||u.port||u.username||u.password||u.search||u.hash)throw Error("R2 unavailable");
 return {aws:new AwsClient({accessKeyId,secretAccessKey,service:"s3",region:"auto",retries:0}),base:u.origin+"/pop-peel-assets/"};
}

async function signedCardMedia(path:string,bytes:number,mime:string){
 if(!bytes)return "";
 if(!/^(photo|audio)\/[0-9a-f-]{36}$/i.test(path))throw Error("Invalid media");
 const key="card-delivery/"+path;
 const rows=await api("pop_peel_r2_objects?bucket_id=eq.pop-peel-card-delivery&status=eq.verified&r2_key=eq."+encodeURIComponent(key)+"&select=r2_key,source_bytes,mime_type");
 if(!rows?.some((r:any)=>r.r2_key===key&&Number(r.source_bytes)===bytes&&r.mime_type===mime))throw Error("Unverified media");
 const {aws,base}=r2Config();
 return (await aws.sign(new Request(base+key.split("/").map(encodeURIComponent).join("/")+"?X-Amz-Expires=300"),{aws:{signQuery:true}})).url;
}

async function writeCardR2(path:string,bytes:Uint8Array,mime:string){
 if(!/^(photo|audio)\/[0-9a-f-]{36}$/i.test(path))throw Error("Invalid card path");
 const {aws,base}=r2Config(),r2_key="card-delivery/"+path,url=base+r2_key.split("/").map(encodeURIComponent).join("/");
 const digest=async(b:Uint8Array)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
 const sha256=await digest(bytes);
 const put=await aws.fetch(url,{method:"PUT",headers:{"Content-Type":mime,"If-None-Match":"*"},body:bytes,signal:AbortSignal.timeout(20000),redirect:"error"});if(!put.ok&&put.status!==412)throw Error("R2 upload failed");await put.body?.cancel();
 const get=await aws.fetch(url,{signal:AbortSignal.timeout(20000),redirect:"error"});if(!get.ok)throw Error("R2 readback failed");const read=new Uint8Array(await get.arrayBuffer());if(read.length!==bytes.length||await digest(read)!==sha256)throw Error("R2 verification failed");
 const now=new Date().toISOString();const ledger=await fetch(project+"/rest/v1/pop_peel_r2_objects?on_conflict=bucket_id,object_path",{method:"POST",headers:{...headers,Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({bucket_id:"pop-peel-card-delivery",object_path:path,r2_key,source_bytes:bytes.length,mime_type:mime,sha256,status:"verified",attempts:1,copied_at:now,verified_at:now,updated_at:now})});if(!ledger.ok)throw Error("R2 ledger update failed");await ledger.body?.cancel();
}

// Private, pre-purchase cover drafts only. A cover reference is never an order extras reference.
const origin="https://thelaunchera.com",project=Deno.env.get("SUPABASE_URL")!,key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const headers={apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"};
const cors={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"content-type","Cache-Control":"no-store","Referrer-Policy":"no-referrer"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const jpeg=(a:Uint8Array)=>a.length>=128&&a.length<=360000&&a[0]===255&&a[1]===216&&a[a.length-2]===255&&a[a.length-1]===217;
const encode=(a:Uint8Array)=>{let s="";for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s)};
async function api(path:string,method="GET",body?:unknown){const r=await fetch(project+"/rest/v1/"+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error("Storage unavailable");return r.status===204?null:await r.json()}
async function readCover(ref:string,expected:number){const r=await cardRead("photo/"+ref,{headers,signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error("Cover unavailable");const b=new Uint8Array(await r.arrayBuffer());if(b.length!==expected||!jpeg(b))throw Error("Cover mismatch");return b}
function selector(card:string,ref:string){return "shop_card_extras_drafts?ref=eq."+ref+"&card_key=eq."+card+"&ready=eq.false&settings->>coverDraftOnly=eq.true"}
async function findCover(card:string,ref:string){const rows=await api(selector(card,ref)+"&select=settings,photo_bytes,photo_mime");return rows?.[0]}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method!=="POST"||req.headers.get("origin")!==origin)return reply({error:"Unavailable"},403);
 try{
  if(Number(req.headers.get("content-length")||0)>500000)return reply({error:"Cover too large"},413);
  const reader=req.body?.getReader();if(!reader)return reply({error:"Invalid request"},400);
  let raw="",size=0;const decoder=new TextDecoder();for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>500000){await reader.cancel();return reply({error:"Cover too large"},413)}raw+=decoder.decode(value,{stream:true})}raw+=decoder.decode();
  let d:any;try{d=JSON.parse(raw)}catch{return reply({error:"Invalid request"},400)}
  if(!d||typeof d.card_key!=="string"||!uuid.test(d.card_key))return reply({error:"Invalid card"},400);
  if(d.action==="load"){
   if(typeof d.ref!=="string"||!uuid.test(d.ref))return reply({error:"Unavailable"},404);
   const v=await findCover(d.card_key,d.ref);if(!v||v.settings?.coverReady!==true||v.photo_mime!=="image/jpeg")return reply({error:"Unavailable"},404);
   if(d.delivery==="signed-link")return reply({coverUrl:await signedCardMedia("photo/"+d.ref,v.photo_bytes,v.photo_mime)});
   return reply({coverData:"data:image/jpeg;base64,"+encode(await readCover(d.ref,v.photo_bytes))})
  }
  if(d.action!=="stage"||typeof d.coverData!=="string"||d.coverData.length>480024)return reply({error:"Invalid cover"},400);
  const m=d.coverData.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/);if(!m)return reply({error:"Invalid cover"},400);
  let bytes:Uint8Array;try{bytes=Uint8Array.from(atob(m[1]),c=>c.charCodeAt(0))}catch{return reply({error:"Invalid cover"},400)}if(!jpeg(bytes))return reply({error:"Invalid cover"},400);
  // Reserve under the existing global/per-card quota; nonzero photo bytes keep ready=false.
  const ref=await api("rpc/shop_stage_card_extras_v2","POST",{p_key:d.card_key,p_settings:{coverDraftOnly:true,coverReady:false},p_audio_mime:null,p_audio_bytes:0,p_photo_mime:"image/jpeg",p_photo_bytes:bytes.length});if(typeof ref!=="string"||!uuid.test(ref))throw Error("Invalid storage result");
  await writeCardR2("photo/"+ref,bytes,"image/jpeg");
  const stored=await readCover(ref,bytes.length);if(stored.some((b,i)=>b!==bytes[i]))throw Error("Cover mismatch");
  await api(selector(d.card_key,ref),"PATCH",{settings:{coverDraftOnly:true,coverReady:true}});
  const check=await findCover(d.card_key,ref);if(check?.settings?.coverReady!==true)throw Error("Draft unavailable");
  return reply({ref,bytes:bytes.length});
 }catch{return reply({error:"Could not save private cover"},503)}
});