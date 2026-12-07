/* Shared direct R2 upload for individual PNG, ZIP and sheet splitter. No binary Edge fallback. */
(function(root){
 "use strict";
 root.ppImportSticker=async function(apiUrl,apiKey,accessToken,form){
  const file=form.get("file");
  if(!(file instanceof Blob)||file.size<33||file.size>40*1024*1024)throw Error("PNG inválido o mayor de 40 MB.");
  const sha256=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await file.arrayBuffer())),b=>b.toString(16).padStart(2,"0")).join("");
  const metadata={title:String(form.get("title")||""),slug:String(form.get("slug")||""),category:String(form.get("category")||""),collection_id:String(form.get("collection_id")||""),size:file.size,sha256};
  const call=action=>fetch(apiUrl+"/functions/v1/pop-peel-sticker-import",{method:"POST",headers:{apikey:apiKey,Authorization:"Bearer "+accessToken,"Content-Type":"application/json"},body:JSON.stringify({...metadata,action}),cache:"no-store",redirect:"error"});
  const prepared=await call("prepare");
  if(!prepared.ok)return prepared;
  const p=await prepared.json();
  if(p.ok!==true||typeof p.upload_url!=="string")throw Error("Cloudflare no autorizó la subida.");
  const url=new URL(p.upload_url);
  if(url.protocol!=="https:"||! /^[a-f0-9]{32}(?:\.(?:eu|us|fedramp))?\.r2\.cloudflarestorage\.com$/i.test(url.hostname)||url.username||url.password||url.port||!url.pathname.startsWith("/pop-peel-assets/_incoming/")||!url.pathname.endsWith("/"+sha256+".png"))throw Error("Destino R2 no válido.");
  const uploaded=await fetch(url.href,{method:"PUT",headers:{"Content-Type":"image/png","If-None-Match":"*"},body:file,credentials:"omit",redirect:"error",referrerPolicy:"no-referrer"});
  // A previous successful PUT may be retried; Worker must verify its exact hash.
  if(!uploaded.ok&&uploaded.status!==412)throw Error("Cloudflare rechazó la subida ("+uploaded.status+").");
  const response=await call("confirm");
  if(!response.ok)return response;
  const result=await response.clone().json();
  if(result.ok!==true||result.r2_verified!==true)throw Error("Cloudflare no confirmó la integridad del sticker.");
  return response;
 };
})(globalThis);
