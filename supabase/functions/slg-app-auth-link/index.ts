import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const PROJECT=Deno.env.get("SUPABASE_URL")??"",SERVICE_KEY=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")??"";
const ALLOWED=new Set(["https://thelaunchera.com","https://www.thelaunchera.com","https://app.thelaunchera.com"]);
const cors=(origin:string|null)=>({"Access-Control-Allow-Origin":origin&&ALLOWED.has(origin)?origin:"https://thelaunchera.com","Access-Control-Allow-Headers":"content-type, apikey, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"});
const json=(body:unknown,status=200,origin:string|null=null)=>new Response(JSON.stringify(body),{status,headers:{...cors(origin),"Content-Type":"application/json","Cache-Control":"no-store"}});
async function db(path:string,init:RequestInit={}) {
 const r=await fetch(PROJECT+"/rest/v1/"+path,{...init,headers:{apikey:SERVICE_KEY,Authorization:"Bearer "+SERVICE_KEY,"Content-Type":"application/json",...init.headers}});
 const raw=await r.text();if(!r.ok)throw new Error("Database request failed: "+r.status+" "+raw.slice(0,250));
 if(!raw)return null;try{return JSON.parse(raw)}catch{return raw}
}
const esc=(v:string)=>v.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));
const validEmail=(v:string)=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)&&v.length<=180;
async function sha256(v:string){const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");}
async function appFor(appId:string){
 if(!/^[a-z0-9-]{2,80}$/.test(appId))throw new Error("Invalid app.");
 const rows=await db("slg_product_settings?select=id,name,app_url,access_mode,public_status,access_requires_auth&id=eq."+encodeURIComponent(appId)+"&limit=1");
 const app=Array.isArray(rows)?rows[0]:null;
 if(!app||!["free","paid"].includes(app.access_mode)||app.public_status!=="published"||app.access_requires_auth!==true)throw new Error("This app is not available for account access.");
 if(typeof app.app_url!=="string"||!app.app_url.startsWith("https://"))throw new Error("This app has no secure sign-in return URL.");
 return app;
}
function normalizedReturnUrl(value:string) {
 const url=new URL(value);
 return url.origin.toLowerCase()+url.pathname.replace(/\\/?$/,"/");
}
async function authGenerate(type:string,email:string,redirectTo:string,app:any){
 const payload:any={type,email,redirect_to:redirectTo,data:{app_id:app.id,app_name:app.name}};
 if(type==="signup")payload.password=crypto.randomUUID()+"!aA9";
 const r=await fetch(PROJECT+"/auth/v1/admin/generate_link",{method:"POST",headers:{apikey:SERVICE_KEY,Authorization:"Bearer "+SERVICE_KEY,"Content-Type":"application/json"},body:JSON.stringify(payload)});
 const raw=await r.text();let data:any={};try{data=raw?JSON.parse(raw):{}}catch{}
 if(!r.ok)throw new Error(String(data.msg||data.message||data.error_description||data.error||"Could not create a secure sign-in link."));
 if(typeof data.action_link!=="string"||!data.action_link.startsWith("https://"))throw new Error("The sign-in provider did not return a secure link.");
 const actionUrl=new URL(data.action_link),actualRedirect=String(data.redirect_to??actionUrl.searchParams.get("redirect_to")??"");
 if(!actualRedirect||normalizedReturnUrl(actualRedirect)!==normalizedReturnUrl(redirectTo))
  throw new Error("Supabase Auth returned the wrong app destination. Add this production app URL to the Supabase Auth redirect allowlist before sending sign-in links.");
 return data;
}
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get("origin");
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors(origin)});
 if(req.method!=="POST")return json({error:"Method not allowed"},405,origin);
 if(origin&&!ALLOWED.has(origin))return json({error:"Origin not allowed"},403,origin);
 try{
  const body=await req.json().catch(()=>({})),appId=String(body.appId??""),email=String(body.email??"").trim().toLowerCase(),locale=body.locale==="es"?"es":"en";
  if(!validEmail(email))return json({error:locale==="es"?"Escribe un correo válido.":"Enter a valid email address."},422,origin);
  const app=await appFor(appId),emailHash=await sha256(email);
  const allowed=await db("rpc/slg_consume_app_auth_link_rate_limit",{method:"POST",body:JSON.stringify({p_app_id:appId,p_email_hash:emailHash,p_limit:3})});
  if(allowed!==true)return json({error:locale==="es"?"Has solicitado varios enlaces. Espera unos minutos e inténtalo de nuevo.":"Too many sign-in links requested. Please wait a few minutes and try again."},429,origin);
  const users=await db("rpc/slg_app_auth_user_lookup",{method:"POST",body:JSON.stringify({p_email:email})});
  const existing=Array.isArray(users)?users[0]:null;
  const type=existing?.email_confirmed_at?"magiclink":"signup";
  let link:any;
  try{link=await authGenerate(type,email,app.app_url,app);}
  catch(err){
   const message=err instanceof Error?err.message:"";
   if(type==="signup"&&/already.*(registered|exists)|user.*exists/i.test(message))link=await authGenerate("magiclink",email,app.app_url,app);
   else throw err;
  }
  const refreshedUsers=await db("rpc/slg_app_auth_user_lookup",{method:"POST",body:JSON.stringify({p_email:email})});
  const refreshed=Array.isArray(refreshedUsers)?refreshedUsers[0]:null;
  const userId=String(link.user?.id??existing?.user_id??refreshed?.user_id??"");
  if(!userId)throw new Error("The sign-in link was created without an account identifier.");
  let prefsRows=await db("slg_app_email_preferences?select=unsubscribe_token,marketing_consent,followups_enabled&user_id=eq."+encodeURIComponent(userId)+"&app_id=eq."+encodeURIComponent(appId)+"&limit=1");
  let prefs=Array.isArray(prefsRows)?prefsRows[0]:null;
  if(!prefs){
   await db("slg_app_email_preferences",{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify({user_id:userId,app_id:appId,locale,marketing_consent:false,followups_enabled:false})});
   prefsRows=await db("slg_app_email_preferences?select=unsubscribe_token&user_id=eq."+encodeURIComponent(userId)+"&app_id=eq."+encodeURIComponent(appId)+"&limit=1");
   prefs=Array.isArray(prefsRows)?prefsRows[0]:null;
  }else{
   await db("slg_app_email_preferences?user_id=eq."+encodeURIComponent(userId)+"&app_id=eq."+encodeURIComponent(appId),{method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify({locale,updated_at:new Date().toISOString()})});
  }
  const hook=await db("rpc/slg_app_email_make_webhook_url",{method:"POST",body:"{}"});
  if(typeof hook!=="string"||!hook.startsWith("https://hook.us2.make.com/"))throw new Error("The email delivery route is not configured.");
  const unsubscribeUrl=prefs?.unsubscribe_token?"https://thelaunchera.com/email-preferences/?token="+encodeURIComponent(String(prefs.unsubscribe_token)):"https://thelaunchera.com/email-preferences/";
  const subject=locale==="es"?"Tu enlace seguro para entrar a "+app.name:"Your secure sign-in link for "+app.name;
  const title=locale==="es"?"Entra a tu espacio.":"Sign in to your space.";
  const intro=locale==="es"?"Usa el botón para confirmar tu correo y entrar de forma segura. Este enlace es personal y no debes compartirlo.":"Use the button below to confirm your email and sign in securely. This link is personal; please don't share it.";
  const button=locale==="es"?"ENTRAR A "+String(app.name).toUpperCase():"SIGN IN TO "+String(app.name).toUpperCase();
  const html='<div style="margin:0;padding:28px 14px;background:#f8f5ef;font-family:Arial,Helvetica,sans-serif;color:#242321"><div style="max-width:560px;margin:0 auto;background:#fffefa;border:1px solid #e5dfd6;border-radius:18px;overflow:hidden"><div style="padding:30px"><p style="margin:0 0 18px;font-size:11px;font-weight:bold;letter-spacing:2px;color:#a85e70">THE LAUNCH ERA</p><h1 style="margin:0 0 14px;font-size:28px;line-height:1.2;font-weight:600">'+esc(title)+'</h1><p style="margin:0;color:#514c46;font-size:15px;line-height:1.7">'+esc(intro)+'</p><p style="margin:28px 0"><a href="'+esc(link.action_link)+'" style="display:inline-block;padding:14px 22px;background:#242321;color:#fffefa;border-radius:999px;text-decoration:none;font-weight:bold;font-size:12px;letter-spacing:.5px">'+esc(button)+'</a></p><p style="margin:0;color:#77716a;font-size:12px;line-height:1.6">'+(locale==="es"?"Si no solicitaste este enlace, puedes ignorar este correo.":"If you didn't request this link, you can ignore this email.")+'</p></div><div style="border-top:1px solid #e5dfd6;padding:16px 30px;background:#fbfaf7"><p style="margin:0;color:#77716a;font-size:11px;line-height:1.6">'+(locale==="es"?"Administrar preferencias de correo: ":"Manage email preferences: ")+'<a href="'+esc(unsubscribeUrl)+'" style="color:#8c526b">'+(locale==="es"?"preferencias":"preferences")+'</a></p></div></div></div>';
  const textBody=title+"\n\n"+intro+"\n\n"+button+": "+link.action_link+"\n\n"+(locale==="es"?"Si no solicitaste este enlace, ignora este correo.":"If you didn't request this link, ignore this email.")+"\n"+unsubscribeUrl;
  const idempotency="slg-auth-link-"+crypto.randomUUID();
  const sent=await fetch(hook,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({type:"slg_free_app_email",app_id:appId,event_type:"auth_link",event_key:idempotency,idempotency_key:idempotency,customer_email:email,email_subject:subject,email_html:html,email_text:textBody,reply_to:"hello@thelaunchera.com",unsubscribe_url:unsubscribeUrl}),signal:AbortSignal.timeout(15000)});
  const raw=await sent.text();let result:any={};try{result=raw?JSON.parse(raw):{}}catch{}
  if(!sent.ok||result.ok!==true)throw new Error("The email provider did not confirm the sign-in email.");
  return json({ok:true,message:locale==="es"?"Revisa tu correo para continuar.":"Check your inbox to continue."},200,origin);
 }catch(e){
  const message=e instanceof Error?e.message:"Could not send the sign-in link.";
  console.error("SLG free app auth-link error",message);
  const status=message.includes("Too many")?429:message.includes("not available")?403:422;
  return json({error:message},status,origin);
 }
});