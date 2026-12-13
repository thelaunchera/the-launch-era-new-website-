import {emailVisuals,logoMarkup,heroMarkup} from "./email-visuals.mjs";
import {createPopPeelNeonQuery} from "./neon.mjs";
const allowed=new Set(["https://thelaunchera.com","https://www.thelaunchera.com"]);
const pattern=/^[a-f0-9]{64}$/;
const hex=bytes=>Array.from(bytes,x=>x.toString(16).padStart(2,"0")).join("");
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const digest=async v=>hex(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v))));
const makeCode=()=>{const n=crypto.getRandomValues(new Uint32Array(1))[0];return String(n%100000000).padStart(8,"0")};
const activationFor=async(device,code)=>digest("pp-mini-device-code-v1:"+device+":"+code);
const one=(r,k)=>r?.rows?.length===1?r.rows[0][k]:null;
export async function handleMiniPlannerAccess(request,env,{queryFactory=createPopPeelNeonQuery,send=fetch}={}){
 if(new URL(request.url).pathname!=="/freebies/mini-planner")return null;
 const origin=request.headers.get("Origin"),headers={"Cache-Control":"no-store","Vary":"Origin","X-Content-Type-Options":"nosniff"};
 if(allowed.has(origin))Object.assign(headers,{"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"Content-Type"});
 const reply=(body,status=200)=>Response.json(body,{status,headers});
 if(!allowed.has(origin))return reply({error:"unavailable"},403);
 if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(request.method!=="POST")return reply({error:"unavailable"},405);
 if(env.PP_NEON_TARGET!=="production"||!env.PP_NEON_DATABASE_URL)return reply({error:"unavailable"},503);
 try{
  const raw=await request.text();if(raw.length>2048)return reply({error:"invalid_request"},400);
  let b;try{b=JSON.parse(raw)}catch{return reply({error:"invalid_request"},400)}
  if(!b||typeof b!=="object"||Array.isArray(b))return reply({error:"invalid_request"},400);
  const q=queryFactory(env);
  if(b.action==="device_code"){
   if(Object.keys(b).some(k=>!["action","token","code"].includes(k))||typeof b.token!=="string"||!pattern.test(b.token)||typeof b.code!=="string"||!/^\d{8}$/.test(b.code))return reply({error:"invalid_code"},400);
   const s=one(await q("select public.pp_mini_device_code($1::text,$2::text) as state",[await digest(b.token),await digest(await activationFor(b.token,b.code))]),"state");
   return s==="ready"?reply({planner_ready:true}):reply({error:s==="locked"?"code_locked":"invalid_code"},s==="locked"?429:401);
  }
  if(b.action==="validate"||b.action==="confirm"||b.action==="device_verify"||b.action==="device_status"){
   if(Object.keys(b).some(k=>!["action","token"].includes(k))||typeof b.token!=="string"||!pattern.test(b.token))return reply({error:"invalid_link"},401);
   const hash=await digest(b.token);
   if(b.action==="device_verify")return one(await q("select public.pp_mini_device_verify($1::text) as ok",[hash]),"ok")===true?reply({verified:true}):reply({error:"invalid_link"},401);
   if(b.action==="device_status"){const s=one(await q("select public.pp_mini_device_status($1::text) as state",[hash]),"state");return s==="ready"?reply({planner_ready:true}):s==="pending"?reply({verification_pending:true}):reply({error:"invalid_link"},401)}
   if(b.action==="validate")return one(await q("select public.pp_mini_validate($1::text) as ok",[hash]),"ok")===true?reply({planner_ready:true}):reply({error:"invalid_link"},401);
   const access=random();
   return one(await q("select public.pp_mini_confirm($1::text,$2::text) as ok",[hash,await digest(access)]),"ok")===true?reply({planner_ready:true,access_token:access}):reply({error:"invalid_link"},401);
  }
  const email=typeof b.email==="string"?b.email.trim().toLowerCase():"";
  if(b.action!=="request"||Object.keys(b).some(k=>!["action","email","language","consent","device"].includes(k))||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!["en","es"].includes(b.language)||typeof b.consent!=="boolean"||(b.device!==undefined&&(typeof b.device!=="string"||!pattern.test(b.device))))return reply({error:"invalid_request"},400);
  if(!/^re_/.test(env.RESEND_API_KEY||""))return reply({error:"unavailable"},503);
  const oneTimeCode=b.device?makeCode():null,code=b.device?await activationFor(b.device,oneTimeCode):random(),args=[email,b.language,b.consent,await digest(code)],id=one(b.device?await q("select public.pp_mini_device_request($1::text,$2::text,$3::boolean,$4::text,$5::text) as id",[...args,await digest(b.device)]):await q("select public.pp_mini_request($1::text,$2::text,$3::boolean,$4::text) as id",args),"id");
  if(!id)return reply({error:"try_later"},429);
  const es=b.language==="es",url="https://thelaunchera.com/pop-and-peel/planners/mini/?lang="+b.language+(b.device?"#verify=":"#activate=")+code;
  const subject=es?"Tu Mini Planner te espera":"Your Mini Planner is waiting",intro=es?"Tu pequeño espacio para organizar tus días. Activa tu planner una vez y vuelve cuando quieras.":"A little space for your daily plans. Activate once and come back whenever you like.",cta=es?"Abrir mi Mini Planner":"Open my Mini Planner",note=es?"El enlace es válido durante 24 horas. Si no lo solicitaste, ignora este correo.":"Your link is valid for 24 hours. If you did not request it, ignore this email.";
  const guide=b.device?(es?"Confirma tu correo con el botón de arriba o introduce el código privado directamente en el Mini Planner. La app reconocerá tu verificación automáticamente. No necesitas contraseña ni copiar enlaces. Guarda este correo de forma privada. En el teléfono la vista es compacta; en tablet tienes más espacio.":"Confirm your email using the button above or enter the private code directly in Mini Planner. The app will recognize your verification automatically. No password or copying links is needed. Keep this email private. Enjoy a compact phone layout and more space on a tablet."):es?"Para usar el Mini Planner como app, añade primero la página del planner a la pantalla de inicio desde Safari (Compartir > Añadir a pantalla de inicio). Abre el icono Mini Planner. Mantén pulsado el botón de este correo y copia el enlace privado; pégalo en Usar mi enlace privado dentro de la app y actívalo una vez. Guarda el correo de forma privada. No necesitas contraseña. En teléfono la vista es compacta y en tablet tienes más espacio.":"To use Mini Planner as an app, first add the planner page to your Home Screen from Safari (Share > Add to Home Screen). Open the Mini Planner icon. Press and hold the button in this email to copy the private link, paste it into Use my private link inside the app, and activate once. Keep this email private. No password is required. Enjoy a compact phone layout and more space on a tablet.";
  const codeText=oneTimeCode?(es?"Tu código privado para activar el Mini Planner desde la app: ":"Your private code to activate Mini Planner inside the app: ")+oneTimeCode:"";
  const art=await emailVisuals(q,"mini-planner-"+b.language);
  let provider;
  try{
   const r=await send("https://api.resend.com/emails",{method:"POST",redirect:"manual",signal:AbortSignal.timeout(15000),headers:{Authorization:"Bearer "+env.RESEND_API_KEY,"Content-Type":"application/json","Idempotency-Key":"pp-mini-access/"+id},body:JSON.stringify({from:"Pop & Peel Studio <hello@thelaunchera.com>",to:[email],reply_to:"hello@thelaunchera.com",subject,text:intro+"\n\n"+cta+": "+url+"\n\n"+codeText+"\n\n"+guide+"\n\n"+note,html:"<!doctype html><html lang='"+b.language+"'><body style='margin:0;background:#FAF8F3;padding:24px;font-family:Arial;color:#30272e'><div style='max-width:520px;margin:auto;background:#fff;border-radius:22px;padding:24px'>"+logoMarkup(art.logo)+heroMarkup(art.hero)+"<h1 style='color:#743b58'>"+subject+"</h1><p>"+intro+"</p><p><a style='display:inline-block;background:#743b58;color:white;padding:14px 20px;border-radius:24px;text-decoration:none' href='"+url+"'>"+cta+"</a></p>"+(oneTimeCode?"<p style='background:#F7DCE9;padding:16px;border-radius:12px;text-align:center;font-size:18px;font-weight:bold'>"+codeText+"</p>":"")+"<p>"+guide+"</p><p>"+note+"</p></div></body></html>"})});
   if(!r.ok){await q("select public.pp_mini_mark($1::uuid,$2::text,$3::boolean) as ok",[id,null,false]);return reply({error:"unavailable"},503)}
   provider=(await r.json()).id;
   if(typeof provider!=="string"||!/^[A-Za-z0-9_-]{8,128}$/.test(provider))return reply({error:"unavailable"},503);
  }catch{return reply({error:"unavailable"},503)}
  if(one(await q("select public.pp_mini_mark($1::uuid,$2::text,$3::boolean) as ok",[id,provider,true]),"ok")!==true)return reply({error:"unavailable"},503);
  return reply({verification_pending:true});
 }catch{return reply({error:"unavailable"},503)}
}
