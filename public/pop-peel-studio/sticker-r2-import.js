/* Shared Neon-authenticated R2 upload. No Supabase fallback. */
(function(root){
 "use strict";
 root.ppUploadStickerNeon=async function(form,{getToken,commercial=false,onVerified=()=>{}}={}){
  const file=form.get("file");
  if(!(file instanceof Blob)||file.size<33||file.size>40*1024*1024)throw Error("PNG inválido o mayor de 40 MB.");
  if(typeof commercial!=="boolean"||typeof getToken!=="function")throw Error("Configuración de importación inválida.");
  const sha256=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await file.arrayBuffer())),b=>b.toString(16).padStart(2,"0")).join("");
  const url=new URL("https://downloads.thelaunchera.com/studio/api/v1/sticker-upload");
  for(const key of ["title","slug","category","collection_id"])url.searchParams.set(key,String(form.get(key)||""));
  url.searchParams.set("size",String(file.size));url.searchParams.set("sha256",sha256);url.searchParams.set("commercial",String(commercial));
  const token=await getToken();
  if(typeof token!=="string"||!token)throw Error("Inicia sesión con Neon.");
  const response=await fetch(url,{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"image/png"},body:file,credentials:"omit",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer"});
  if(response.ok){
   const result=await response.clone().json();
   if(result.ok!==true||result.r2_verified!==true||typeof result.sticker_id!=="string"||result.storage_path!=="catalog/"+url.searchParams.get("slug")+".png")throw Error("Neon no confirmó el registro y la integridad del sticker.");
   onVerified(result);
  }
  return response;
 };
})(globalThis);
