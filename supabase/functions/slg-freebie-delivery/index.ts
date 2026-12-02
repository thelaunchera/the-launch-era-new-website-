import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const PROJECT = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const headers = { apikey: SERVICE_KEY, Authorization: "Bearer " + SERVICE_KEY, "Content-Type": "application/json" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", "Access-Control-Allow-Origin": "https://thelaunchera.com", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "content-type, apikey, authorization" } });
const allowed = new Set(["https://thelaunchera.com", "https://www.thelaunchera.com", "https://app.thelaunchera.com"]);
async function db(path: string, init: RequestInit = {}) {
 const r = await fetch(PROJECT + "/rest/v1/" + path, { ...init, headers: { ...headers, ...init.headers } });
 if (!r.ok) throw new Error("database request failed " + r.status);
 if (r.status === 204) return null; const raw = await r.text(); if (!raw) return null; try { return JSON.parse(raw); } catch { return null; }
}
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));
Deno.serve(async (req: Request) => {
 const origin=req.headers.get("origin");
 if(req.method==="OPTIONS") return new Response(null,{status:204,headers:{"Access-Control-Allow-Origin":origin&&allowed.has(origin)?origin:"https://thelaunchera.com","Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"content-type, apikey, authorization","Vary":"Origin"}});
 if(req.method!=="POST") return json({error:"Method not allowed"},405);
 if(origin&&!allowed.has(origin)) return json({error:"Origin not allowed"},403);
 if(!PROJECT||!SERVICE_KEY) return json({error:"Service unavailable"},503);
 try {
  const body=await req.json();
  if(typeof body?.website==="string"&&body.website.trim()) return json({ok:true});
  const email=typeof body?.email==="string"?body.email.trim().toLowerCase():"";
  const name=typeof body?.name==="string"?body.name.trim().slice(0,120):"";
  const locale=body?.locale==="es"?"es":"en";
  const consent=body?.consent===true;
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>180||!consent) return json({error:"Please enter a valid email and accept the email delivery."},422);
  const since=new Date(Date.now()-10*60*1000).toISOString();
  const recent=await db("slg_freebie_orders?select=id&email=eq."+encodeURIComponent(email)+"&created_at=gte."+encodeURIComponent(since));
  if(Array.isArray(recent)&&recent.length>=2) return json({error:"Please wait a few minutes before requesting another delivery."},429);
  const inserted=await db("slg_freebie_orders?select=id,email,full_name,locale,created_at",{method:"POST",headers:{"Prefer":"return=representation"},body:JSON.stringify({email,full_name:name,locale,consent,freebie_key:"free_workout_app",source:"self-love-gym-landing",delivery_status:"pending"})});
  const order=Array.isArray(inserted)?inserted[0]:null;
  if(!order?.id) throw new Error("freebie order was not saved");
  const subject=locale==="es"?"Tu acceso gratuito a Self Love Gym":"Your free Self Love Gym workout access";
  const appUrl="https://app.thelaunchera.com/self-love-gym/";
  const html=locale==="es"
   ? '<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#20171d"><p style="letter-spacing:2px;color:#a04c70">SELF LOVE GYM</p><h1>Tu próximo entrenamiento empieza aquí.</h1><p>Gracias por solicitar tu acceso gratuito. Ya puedes abrir la Free Workout App y comenzar a tu ritmo.</p><p style="margin:28px 0"><a href="'+appUrl+'" style="background:#751d42;color:white;padding:14px 22px;border-radius:8px;text-decoration:none;font-weight:bold">ABRIR FREE WORKOUT APP</a></p><p>Guarda este correo para volver cuando quieras.</p><p>Con cariño,<br>Self Love Gym</p></div>'
   : '<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#20171d"><p style="letter-spacing:2px;color:#a04c70">SELF LOVE GYM</p><h1>Your next workout starts here.</h1><p>Thanks for requesting free access. You can now open the Free Workout App and get started at your own pace.</p><p style="margin:28px 0"><a href="'+appUrl+'" style="background:#751d42;color:white;padding:14px 22px;border-radius:8px;text-decoration:none;font-weight:bold">OPEN FREE WORKOUT APP</a></p><p>Save this email so you can come back anytime.</p><p>With love,<br>Self Love Gym</p></div>';
  const hook=await db("rpc/slg_make_freebie_webhook_url",{method:"POST",body:"{}"});
  if(typeof hook!=="string"||!hook.startsWith("https://hook.")) throw new Error("delivery route is not configured");
  const sent=await fetch(hook,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({type:"slg_freebie_delivery",source:"self_love_gym",campaign:"free_workout_app",customer_email:email,email_subject:subject,email_html:html,locale,order_id:order.id})});
  if(!sent.ok) throw new Error("Make rejected delivery: "+sent.status);
  await db("slg_freebie_orders?id=eq."+order.id,{method:"PATCH",headers:{"Prefer":"return=minimal"},body:JSON.stringify({delivery_status:"sent",make_status:"accepted",delivered_at:new Date().toISOString(),updated_at:new Date().toISOString()})});
  await db("slg_studio_notifications",{method:"POST",headers:{"Prefer":"return=minimal"},body:JSON.stringify({kind:"freebie_order",title:"New free workout request",body:email+" requested the Free Workout App.",related_id:order.id})});
  return json({ok:true,order_id:order.id,message:locale==="es"?"Revisa tu correo para abrir la app gratuita.":"Check your email to open the free app."});
 } catch(e) {
  console.error("SLG freebie delivery failed",e instanceof Error?e.message:"unknown");
  return json({error:"We could not send your access just now. Please try again shortly."},503);
 }
});