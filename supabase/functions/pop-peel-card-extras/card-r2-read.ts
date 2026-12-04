import { AwsClient } from "npm:aws4fetch@1.0.20";
export async function cardRead(path:string,init:RequestInit):Promise<Response>{
 const project=Deno.env.get("SUPABASE_URL")!, key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
 const encoded=path.split("/").map(encodeURIComponent).join("/");
 if(!/^(?:(?:photo|audio)\/[0-9a-f-]{36}|vintage\/(?:en|es)\/[a-z0-9-]+\.(?:jpg|png))$/i.test(path))throw Error("Invalid card asset");
 try{
 const headers={apikey:key,Authorization:"Bearer "+key};
 const q=new URLSearchParams({bucket_id:"eq.pop-peel-card-delivery",object_path:"eq."+path,status:"eq.verified",select:"r2_key,source_bytes,sha256"});
 const ledger=await fetch(project+"/rest/v1/pop_peel_r2_objects?"+q,{headers,signal:AbortSignal.timeout(5000)});
 if(ledger.ok){
 const row=(await ledger.json())[0];
 const clean=(s:string)=>s.trim().replace(/^["']|["']$/g,"").trim();
 let endpoint=clean(Deno.env.get("R2_ENDPOINT")||"");
 if(/^[a-f0-9]{32}$/i.test(endpoint))endpoint="https://"+endpoint+".r2.cloudflarestorage.com";else if(!endpoint.startsWith("https://"))endpoint="https://"+endpoint;
 const u=new URL(endpoint);
 const accessKeyId=clean(Deno.env.get("R2_ACCESS_KEY_ID")||""),secretAccessKey=clean(Deno.env.get("R2_SECRET_ACCESS_KEY")||"");
 if(row?.r2_key==="card-delivery/"+path&&/^[a-f0-9]{64}$/.test(row.sha256)&&Number(row.source_bytes)>0&&Number(row.source_bytes)<=20971520&&accessKeyId&&secretAccessKey&&clean(Deno.env.get("R2_BUCKET")||"")==="pop-peel-assets"&&u.protocol==="https:"&&/^[a-f0-9]{32}(?:\.(?:eu|us|fedramp))?\.r2\.cloudflarestorage\.com$/i.test(u.hostname)&&!u.username&&!u.password&&!u.port&&!u.search&&!u.hash){
 const aws=new AwsClient({accessKeyId,secretAccessKey,service:"s3",region:"auto",retries:0});
 const r=await aws.fetch(u.origin+"/pop-peel-assets/card-delivery/"+encoded,{signal:AbortSignal.timeout(10000),redirect:"error"});
 if(r.ok){const b=await r.arrayBuffer();const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");if(b.byteLength===Number(row.source_bytes)&&hash===row.sha256)return new Response(b,{headers:{"Content-Type":r.headers.get("Content-Type")||"application/octet-stream","X-Asset-Source":"cloudflare-r2"}});}
 else await r.body?.cancel();
 }
 }else await ledger.body?.cancel();
 }catch{console.warn("card-r2-read-unavailable");}
 return new Response("Verified R2 card asset unavailable",{status:503});
}