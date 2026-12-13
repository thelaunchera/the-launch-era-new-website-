import {emailVisuals,logoMarkup,heroMarkup} from "./email-visuals.mjs";
import {createPopPeelNeonQuery} from "./neon.mjs";
const allowed=new Set(["https://thelaunchera.com","https://www.thelaunchera.com"]);
const pattern=/^[a-f0-9]{64}$/;
const hex=bytes=>Array.from(bytes,x=>x.toString(16).padStart(2,"0")).join("");
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const digest=async v=>hex(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v))));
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
  if(b.action==="validate"||b.action==="confirm"){
   if(Object.keys(b).some(k=>!["action","token"].includes(k))||typeof b.token!=="string"||!pattern.test(b.token))return reply({error:"invalid_link"},401);
   const hash=await digest(b.token);
   if(b.action==="validate")return one(await q("select public.pp_mini_validate($1::text) as ok",[hash]),"ok")===true?reply({planner_ready:true}):reply({error:"invalid_link"},401);
   const access=random();
   return one(await q("select public.pp_mini_confirm($1::text,$2::text) as ok",[hash,await digest(access)]),"ok")===true?reply({planner_ready:true,access_token:access}):reply({error:"invalid_link"},401);
  }
  const email=typeof b.email==="string"?b.email.trim().toLowerCase():"";
  if(b.action!=="request"||Object.keys(b).some(k=>!["action","email","language","consent"].includes(k))||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!["en","es"].includes(b.language)||typeof b.consent!=="boolean")return reply({error:"invalid_request"},400);
  if(!/^re_/.test(env.RESEND_API_KEY||""))return reply({error:"unavailable"},503);
  const code=random(),id=one(await q("select public.pp_mini_request($1::text,$2::text,$3::boolean,$4::text) as id",[email,b.language,b.consent,await digest(code)]),"id");
  if(!id)return reply({error:"try_later"},429);
  const es=b.language==="es",url="https://thelaunchera.com/pop-and-peel/planners/mini/?lang="+b.language+"#activate="+code;
  const subject=es?"Tu Mini Planner te espera":"Your Mini Planner is waiting",intro=es?"Tu pequeño espacio para organizar tus días. Activa tu planner una vez y vuelve cuando quieras.":"A little space for your daily plans. Activate once and come back whenever you like.",cta=es?"Abrir mi Mini Planner":"Open my Mini Planner",note=es?"El enlace es válido durante 24 horas. Si no lo solicitaste, ignora este correo.":"Your link is valid for 24 hours. If you did not request it, ignore this email.";
  const guide=es?"Guarda este correo y activa tu enlace en el dispositivo donde usarás el planner. No necesitas contraseña de Pop & Peel. En iPad, abre el planner en Safari y toca Compartir > Añadir a pantalla de inicio (si aparece). Abre el planner desde ese icono después de activarlo; si el navegador solicita un nuevo enlace, puedes pedirlo otra vez. En teléfono, la vista compacta está adaptada a una pantalla más pequeña; en tablet tendrás más espacio para organizar tus días.":"Keep this email and activate your link on the device where you will use your planner. No Pop & Peel password is required. On iPad, open the planner in Safari and tap Share > Add to Home Screen (if available). Open the planner from that icon after activation; if your browser requests a new link, you can request one again. On your phone, the compact layout is adapted to a smaller screen; on a tablet you have more space to organize your days.";
  const art=await emailVisuals(q,"mini-planner-"+b.language);
  let provider;
  try{
   const r=await send("https://api.resend.com/emails",{method:"POST",redirect:"manual",signal:AbortSignal.timeout(15000),headers:{Authorization:"Bearer "+env.RESEND_API_KEY,"Content-Type":"application/json","Idempotency-Key":"pp-mini-access/"+id},body:JSON.stringify({from:"Pop & Peel Studio <hello@thelaunchera.com>",to:[email],reply_to:"hello@thelaunchera.com",subject,text:intro+"\n\n"+cta+": "+url+"\n\n"+guide+"\n\n"+note,html:"<!doctype html><html lang='"+b.language+"'><body style='margin:0;background:#FAF8F3;padding:24px;font-family:Arial;color:#30272e'><div style='max-width:520px;margin:auto;background:#fff;border-radius:22px;padding:24px'>"+logoMarkup(art.logo)+heroMarkup(art.hero)+"<h1 style='color:#743b58'>"+subject+"</h1><p>"+intro+"</p><p><a style='display:inline-block;background:#743b58;color:white;padding:14px 20px;border-radius:24px;text-decoration:none' href='"+url+"'>"+cta+"</a></p><p>"+guide+"</p><p>"+note+"</p></div></body></html>"})});
   if(!r.ok){await q("select public.pp_mini_mark($1::uuid,$2::text,$3::boolean) as ok",[id,null,false]);return reply({error:"unavailable"},503)}
   provider=(await r.json()).id;
   if(typeof provider!=="string"||!/^[A-Za-z0-9_-]{8,128}$/.test(provider))return reply({error:"unavailable"},503);
  }catch{return reply({error:"unavailable"},503)}
  if(one(await q("select public.pp_mini_mark($1::uuid,$2::text,$3::boolean) as ok",[id,provider,true]),"ok")!==true)return reply({error:"unavailable"},503);
  return reply({verification_pending:true});
 }catch{return reply({error:"unavailable"},503)}
}
