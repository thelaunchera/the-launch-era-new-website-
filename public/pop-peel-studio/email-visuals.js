(function(){
'use strict';
const api="https://downloads.thelaunchera.com/email-visuals/admin",safe=/^https:\/\/downloads\.thelaunchera\.com\/email-visuals\/(?:file\/[a-f0-9]{64}\.png|[a-z0-9-]+\/(?:logo|hero)\?v=20261212)$/;
function el(tag,txt){const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;return n}
const labels={"purchase":"Confirmación de compra","card-gift":"Card Club · Regalo al destinatario","mini-planner":"Mini Planner gratuito","business-surprise":"Business Surprise Pack (bilingüe)","followup-day1":"Seguimiento · Día 1","followup-day3":"Seguimiento · Día 3","followup-day7":"Seguimiento · Día 7","creative-canva":"Freebie · Canva","creative-notion":"Freebie · Notion","creative-90s":"Freebie · Stickers 90s","fitness-freebie":"Fitness Sticker Pack","inquiry":"Confirmación de consulta","order-access":"Acceso a pedido","sticker-drop":"Nuevos stickers"};
const isActive=id=>/^(purchase|card-gift|mini-planner|business-surprise-en|followup-day[137]|creative-(canva|notion|90s))/.test(id);
function name(id){const m=id.match(/^(.*)-(en|es)$/),base=m?m[1]:id;const caption=labels[base]||base.replace(/^(subscriber|buyer|creative)-day(\d+)$/,(_,k,d)=>({subscriber:"Suscriptores",buyer:"Compradores",creative:"Freebies creativos"}[k]+" · Día "+d)).replace(/^promo-day(\d+)$/,"Promoción · Día $1");return caption+(m?" · "+m[2].toUpperCase():"")}
async function prepare(file){
 if(!file||!/^image\/(?:png|jpeg|webp)$/.test(file.type)||file.size>20*1024*1024)throw Error("Selecciona PNG, JPG o WebP de hasta 20 MB.");
 let bitmap,release=()=>{};try{bitmap=await createImageBitmap(file);release=()=>bitmap.close()}catch{const u=URL.createObjectURL(file);bitmap=new Image();release=()=>URL.revokeObjectURL(u);try{bitmap.src=u;await bitmap.decode()}catch(e){release();throw e}}
 try{const w=bitmap.width||bitmap.naturalWidth,h=bitmap.height||bitmap.naturalHeight;if(!w||!h)throw Error();const factor=Math.min(1,1200/Math.max(w,h)),canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(w*factor));canvas.height=Math.max(1,Math.round(h*factor));canvas.getContext("2d").drawImage(bitmap,0,0,canvas.width,canvas.height);const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/png"));if(!blob)throw Error("No pudimos preparar la imagen.");return blob}finally{release()}
}
window.ppEmailVisualsAdmin=async({getToken,view,isCurrent,feedback})=>{
 const panel=el("section");panel.className="panel";const heading=el("h2","Logo y foto de cada correo");const note=el("p","Sube imágenes desde tu dispositivo. El logo y la foto se guardan por separado para cada correo e idioma. Usa el logo o la foto original con Restaurar. No se envían correos al guardar.");
 const status=el("p","Cargando plantillas…");status.setAttribute("role","status");panel.append(heading,note,status);view.append(panel);
 async function call(path="",options={}){const token=await getToken();const response=await fetch(api+path,{...options,cache:"no-store",headers:{Authorization:"Bearer "+token,...options.headers}});const data=await response.json().catch(()=>null);if(!response.ok){const e=Error("No se pudo confirmar el cambio. Vuelve a intentarlo.");e.status=response.status;e.code=data?.error;throw e}return data}
 let items;try{items=(await call()).items;if(!Array.isArray(items)||items.some(x=>typeof x.id!=="string"||!safe.test(x.logo)||!safe.test(x.hero)))throw Error()}catch{if(isCurrent())status.textContent="No se pudo cargar la lista. Actualiza el Studio para reintentar.";return}if(!isCurrent())return;status.textContent="Selecciona el correo que quieras personalizar.";
 const style=el("style");style.textContent=".pp-email-visual-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;padding:12px 0}.pp-email-visual-slot{display:flex;flex-direction:column;gap:8px;min-width:0;padding:12px;border:1px solid #e5dcd6;border-radius:14px;background:#faf7f2}.pp-email-visual-slot img{width:100%;height:140px;object-fit:contain;background:white;border-radius:10px}.pp-email-visual-slot button{min-height:44px}.pp-email-visual-item summary{font-weight:650;cursor:pointer;padding:12px 0}@media(max-width:520px){.pp-email-visual-grid{grid-template-columns:1fr}}";panel.append(style);
 for(const row of items){
  if(row.id==="business-surprise-es")continue;
  const item=el("details");item.className="item pp-email-visual-item";const summary=el("summary",name(row.id));item.append(summary);
  if(!isActive(row.id))item.append(el("p","Configuración preparada para esta plantilla. La ruta de envío anterior requiere verificación antes de aplicar este diseño."));
  const grid=el("div");grid.className="pp-email-visual-grid";item.append(grid);
  for(const role of ["logo","hero"]){
   const slot=el("div");slot.className="pp-email-visual-slot";const title=el("strong",role==="logo"?"Logo":"Foto del correo"),img=el("img");img.alt=role==="logo"?"Logo de esta plantilla":"Imagen de esta plantilla";img.loading="lazy";img.src=row[role];
   const file=el("input");file.type="file";file.accept="image/png,image/jpeg,image/webp";file.hidden=true;
   const upload=el("button",role==="logo"?"Subir logo":"Subir foto"),reset=el("button","Restaurar original"),message=el("small","");message.setAttribute("role","status");upload.type=reset.type="button";
   const setBusy=v=>upload.disabled=reset.disabled=v;
   async function save(blob){setBusy(true);message.textContent="Guardando imagen…";try{const d=await call("/"+row.id+"/"+role+(blob?"":"?reset=1"),{method:"POST",...(blob?{headers:{"Content-Type":"image/png"},body:blob}:{})});if(d.ok!==true||!safe.test(d.url))throw Error();img.src=d.url;message.textContent="Imagen guardada y verificada.";feedback?.("Imagen del correo actualizada.","ok")}catch{message.textContent="No pudimos guardar la imagen. Inténtalo nuevamente.";feedback?.(message.textContent,"error")}finally{setBusy(false)}}
   upload.onclick=()=>file.click();reset.onclick=()=>{if(confirm("¿Restaurar la imagen original de este correo?"))void save(null)};
   file.onchange=async()=>{if(!file.files?.[0])return;setBusy(true);message.textContent="Preparando imagen…";try{await save(await prepare(file.files[0]))}catch(e){message.textContent=e.message||"No pudimos preparar la imagen."}finally{file.value="";setBusy(false)}};
   img.onerror=()=>{message.textContent="No pudimos mostrar la imagen. Revisa o vuelve a subir el archivo."};slot.append(title,img,file,upload,reset,message);grid.append(slot);
  }
  if(["purchase-en","purchase-es"].includes(row.id)){
   const send=el("button","Enviar prueba a mi correo"),result=el("small","Solo a tu dirección de prueba autorizada. No genera una compra.");send.type="button";send.style.cssText="display:block;width:100%;min-height:44px;margin-top:8px";result.style.cssText="display:block;line-height:1.5;margin-top:8px";result.setAttribute("role","status");let requestId=null;
   send.onclick=async()=>{if(send.disabled)return;send.disabled=true;result.textContent="Enviando prueba…";try{requestId=requestId||crypto.randomUUID();const d=await call("/"+row.id+"/preview",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({request_id:requestId})});if(d.ok!==true)throw Error();result.textContent="Correo de prueba aceptado. Revisa tu bandeja de entrada.";requestId=null;feedback?.("Correo de prueba enviado.","ok")}catch(e){result.textContent=e.code==="preview_unavailable"?"La dirección de prueba aún no está disponible en el servidor.":e.code==="preview_transport"?"No se pudo conectar con el servicio de correo. Reintenta sin duplicar la solicitud.":e.code==="preview_unconfirmed"?"El servicio de correo no confirmó el envío. Puedes reintentar.":e.status===400||e.status===404?"La función de prueba todavía no está disponible en el servidor.":e.status===403?"No se pudo autorizar la prueba. Actualiza el Studio.":"No se confirmó el envío. Puedes reintentar sin duplicar la solicitud.";feedback?.(result.textContent,"error")}finally{send.disabled=false}};
   item.append(send,result);
  }
  panel.append(item);
 }
};
})();