/* Shared direct R2 upload for individual PNG, ZIP and sheet splitter. No binary Edge fallback. */
(function(root){
 "use strict";
 // Local preview is a draft, not a trusted technical approval.
 root.ppRenderStickerDraft=async function(file){
  if(!(file instanceof Blob)||file.size<33||file.size>40*1024*1024)throw Error("PNG inválido.");
  const header=new DataView(await file.slice(0,33).arrayBuffer());
  if(header.getUint32(0)!==0x89504e47||header.getUint32(4)!==0x0d0a1a0a||header.getUint32(8)!==13||header.getUint32(12)!==0x49484452)throw Error("PNG inválido.");
  const w=header.getUint32(16),h=header.getUint32(20);
  if(!w||!h||w>8192||h>8192||w*h>16000000)throw Error("Dimensiones fuera del límite de procesamiento local.");
  const url=URL.createObjectURL(file),img=new Image();
  try{
   await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error("No se pudo abrir PNG."));img.src=url;});
   if(img.naturalWidth!==w||img.naturalHeight!==h)throw Error("Dimensiones inconsistentes.");
   const src=document.createElement("canvas");src.width=w;src.height=h;
   const ctx=src.getContext("2d",{willReadFrequently:true});if(!ctx)throw Error("Canvas no disponible.");
   ctx.drawImage(img,0,0);let transparent=0,visible=0,minX=w,minY=h,maxX=-1,maxY=-1;
   // Scan small strips instead of allocating another full-resolution pixel buffer.
   for(let y=0;y<h;y+=64){const rows=Math.min(64,h-y),data=ctx.getImageData(0,y,w,rows).data;for(let i=3;i<data.length;i+=4){const a=data[i],p=(i-3)/4;if(a<16)transparent++;if(a>20){visible++;const x=p%w,yy=y+Math.floor(p/w);minX=Math.min(minX,x);minY=Math.min(minY,yy);maxX=Math.max(maxX,x);maxY=Math.max(maxY,yy);}}}
   if(transparent<w*h*.005||visible<64)throw Error("Se requiere PNG transparente con contenido visible.");
   const n=640,out=document.createElement("canvas");out.width=n;out.height=n;const o=out.getContext("2d");if(!o)throw Error("Canvas no disponible.");
   o.fillStyle="#FAF7F3";o.fillRect(0,0,n,n);
   const bw=maxX-minX+1,bh=maxY-minY+1,s=Math.min(568/bw,568/bh),tw=Math.max(1,Math.round(bw*s)),th=Math.max(1,Math.round(bh*s));
   o.drawImage(src,minX,minY,bw,bh,Math.floor((n-tw)/2),Math.floor((n-th)/2),tw,th);
   src.width=src.height=1;
   o.save();o.translate(320,320);o.rotate(-Math.PI/9);o.font="bold 13px sans-serif";o.fillStyle="rgba(92,45,75,.49)";for(let y=-640;y<640;y+=128)for(let x=-640;x<640;x+=220)o.fillText("POP PEEL STUDIO",x+(Math.round(y/128)%2?110:0),y);o.restore();
   const blob=await new Promise(resolve=>out.toBlob(resolve,"image/jpeg",.88));if(!blob)throw Error("No se pudo crear preview.");
   return {blob,width:w,height:h,previewWidth:n,previewHeight:n,technicalApproval:false};
  }finally{URL.revokeObjectURL(url);}
 };
 root.ppImportSticker=async function(apiUrl,apiKey,accessToken,form){
  const file=form.get("file");
  if(!(file instanceof Blob)||file.size<33||file.size>40*1024*1024)throw Error("PNG inválido o mayor de 40 MB.");
  const sha256=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await file.arrayBuffer())),b=>b.toString(16).padStart(2,"0")).join("");
  const draft=await root.ppRenderStickerDraft(file);
  if(draft.blob.size>1024*1024)throw Error("Preview mayor de 1 MB.");
  const draftHash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await draft.blob.arrayBuffer())),b=>b.toString(16).padStart(2,"0")).join("");
  const metadata={draft_sha256:draftHash,draft_size:draft.blob.size,title:String(form.get("title")||""),slug:String(form.get("slug")||""),category:String(form.get("category")||""),collection_id:String(form.get("collection_id")||""),size:file.size,sha256};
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
  if(typeof p.draft_upload_url!=="string")throw Error("Cloudflare no autorizó el preview privado.");
  const draftUrl=new URL(p.draft_upload_url);
  const slug=metadata.slug.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9_-]+/g,"-").replace(/^-+|-+$/g,"").slice(0,140);
  if(draftUrl.origin!==url.origin||draftUrl.username||draftUrl.password||draftUrl.pathname!=="/pop-peel-assets/drafts/catalog/"+slug+"/"+sha256+"/"+draftHash+".jpg")throw Error("Destino privado del preview no válido.");
  const draftUpload=await fetch(draftUrl.href,{method:"PUT",headers:{"Content-Type":"image/jpeg","If-None-Match":"*"},body:draft.blob,credentials:"omit",redirect:"error",referrerPolicy:"no-referrer"});
  if(!draftUpload.ok&&draftUpload.status!==412)throw Error("Cloudflare rechazó el preview privado ("+draftUpload.status+").");
  const response=await call("confirm");
  if(!response.ok)return response;
  const result=await response.clone().json();
  if(result.ok!==true||result.r2_verified!==true)throw Error("Cloudflare no confirmó la integridad del sticker.");
  if(result.draft_verified!==true)console.warn("Original guardado; preview privado pendiente de verificación.");
  return response;
 };
})(globalThis);
