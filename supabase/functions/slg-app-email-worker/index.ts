import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const PROJECT=Deno.env.get("SUPABASE_URL")??"",SERVICE_KEY=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")??"";
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
async function db(path:string,init:RequestInit={}) {
 const r=await fetch(PROJECT+"/rest/v1/"+path,{...init,headers:{apikey:SERVICE_KEY,Authorization:"Bearer "+SERVICE_KEY,"Content-Type":"application/json",...init.headers}});
 const raw=await r.text();if(!r.ok)throw new Error("Database request failed: "+r.status+" "+raw.slice(0,250));
 if(!raw)return null;try{return JSON.parse(raw)}catch{return raw}
}
const esc=(v:string)=>v.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));
const validEmail=(v:string)=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)&&v.length<=180;
function copy(appId:string,eventType:string,locale:string) {
 const es=locale==="es",better=appId==="better-eating";
 if(appId!=="better-eating"&&appId!=="self-love-gym-free") {
  if(eventType==="welcome")return es?{subject:"Bienvenida — tu cuenta ya está lista",title:"Tu espacio ya está preparado.",body:"Tu cuenta está lista. Explora la aplicación a tu ritmo y vuelve cuando quieras.",cta:"ABRIR LA APLICACIÓN"}:{subject:"Welcome — your account is ready",title:"Your space is ready.",body:"Your account is ready. Explore the app at your own pace and come back whenever you like.",cta:"OPEN THE APP"};
  if(eventType==="followup_day_2")return es?{subject:"Un pequeño paso para hoy",title:"No hace falta hacerlo todo de una vez.",body:"Prueba una sola función de la aplicación y descubre cómo puede ayudarte. Los pasos pequeños también cuentan.",cta:"VOLVER A LA APLICACIÓN"}:{subject:"One small step for today",title:"You don't have to do everything at once.",body:"Try just one feature in the app and see how it can help. Small steps count, too.",cta:"RETURN TO THE APP"};
  return es?{subject:"¿Cómo va tu primera semana?",title:"Tu próxima visita puede ser sencilla.",body:"Vuelve a la aplicación, revisa lo que te ha resultado útil y elige un próximo paso que encaje contigo.",cta:"ABRIR LA APLICACIÓN"}:{subject:"How is your first week going?",title:"Your next visit can be simple.",body:"Open the app again, revisit what has been useful and choose a next step that works for you.",cta:"OPEN THE APP"};
 }
 if(better) {
  if(eventType==="welcome")return es?{subject:"Bienvenida a Better Eating — una semana más sencilla",title:"Tu semana puede empezar con algo pequeño.",body:"Tu cuenta gratuita ya está lista. Planifica unas pocas comidas, guarda tus ideas favoritas y crea una lista de compras sin complicarte.",cta:"ABRIR BETTER EATING"}:{subject:"Welcome to Better Eating — make this week a little easier",title:"Your week can start with one small step.",body:"Your free account is ready. Plan a few meals, save favorite ideas and build a grocery list without overthinking it.",cta:"OPEN BETTER EATING"};
  if(eventType==="followup_day_2")return es?{subject:"No necesitas planificarlo todo",title:"Una comida planeada ya es un buen comienzo.",body:"Elige una receta que te guste y deja listos solo los ingredientes principales. Better Eating está ahí para ayudarte a simplificar, no para añadir presión.",cta:"PLANIFICAR UNA COMIDA"}:{subject:"You don't have to plan everything",title:"One planned meal is a good start.",body:"Choose one recipe you enjoy and get just the main ingredients ready. Better Eating is here to make things simpler, not add pressure.",cta:"PLAN ONE MEAL"};
  return es?{subject:"Un pequeño reinicio para tu próxima semana",title:"Haz que la próxima semana sea un poco más fácil.",body:"Revisa tus comidas favoritas, reutiliza lo que ya tienes y añade solo lo que falta a tu lista. Pequeños pasos también cuentan.",cta:"PREPARAR MI SEMANA"}:{subject:"A gentle reset for your next week",title:"Make next week a little easier.",body:"Review your favorite meals, reuse what you already have and add only what is missing to your list. Small steps count, too.",cta:"PLAN MY WEEK"};
 }
 if(eventType==="welcome")return es?{subject:"Bienvenida a Self Love Gym — tu espacio empieza aquí",title:"Empieza a tu ritmo. Este espacio es tuyo.",body:"Tu cuenta gratuita ya está lista. Explora los entrenamientos para principiantes, guarda tus favoritos y celebra cada pequeño paso.",cta:"ABRIR MIS ENTRENAMIENTOS"}:{subject:"Welcome to Self Love Gym — your little space starts here",title:"Start at your own pace. This space is yours.",body:"Your free account is ready. Explore beginner-friendly workouts, save your favorites and celebrate every small step.",cta:"OPEN MY WORKOUTS"};
 if(eventType==="followup_day_2")return es?{subject:"Un entrenamiento corto también cuenta",title:"Cinco minutos siguen siendo cinco minutos para ti.",body:"No necesitas un día perfecto ni una rutina larga. Elige un entrenamiento suave, muévete a tu ritmo y para si algo no se siente bien.",cta:"ELEGIR UN ENTRENAMIENTO"}:{subject:"A short workout still counts",title:"Five minutes are still five minutes for you.",body:"You don't need a perfect day or a long routine. Choose a gentle workout, move at your own pace and stop if something doesn't feel right.",cta:"PICK A WORKOUT"};
 return es?{subject:"¿Cómo te has sentido esta semana?",title:"Cada pequeño paso merece reconocimiento.",body:"Vuelve a revisar tus entrenamientos, observa qué te hizo sentir bien y elige un próximo paso que encaje con tu semana real.",cta:"VOLVER A SELF LOVE GYM"}:{subject:"How has your week been feeling?",title:"Every small step deserves a little credit.",body:"Take another look at your workouts, notice what felt good and choose a next step that fits your real week.",cta:"RETURN TO SELF LOVE GYM"};
}
function emailMarkup(app:any,event:any,prefs:any,locale:string) {
 const c=copy(event.app_id,event.event_type,locale),name=String(app.name||"Self Love Gym"),url=String(app.app_url),unsubscribe="https://thelaunchera.com/email-preferences/?token="+encodeURIComponent(String(prefs.unsubscribe_token));
 const isFollowup=event.event_type!=="welcome";
 const greeting=locale==="es"?"Hola":"Hi";
 const footer=locale==="es"?(isFollowup?"Recibes estos consejos porque aceptaste recibir seguimientos de esta aplicación gratuita. Puedes darte de baja cuando quieras.":"Este es el correo de bienvenida de tu cuenta. Puedes administrar tus preferencias de correo aquí."):(isFollowup?"You're receiving these tips because you opted in to follow-up emails from this free app. You can unsubscribe at any time.":"This is your account welcome email. You can manage your email preferences here.");
 const html='<div style="margin:0;padding:28px 14px;background:#f8f5ef;font-family:Arial,Helvetica,sans-serif;color:#242321"><div style="max-width:580px;margin:0 auto;background:#fffefa;border:1px solid #e5dfd6;border-radius:18px;overflow:hidden"><div style="padding:28px 28px 12px"><p style="margin:0 0 18px;font-size:11px;font-weight:bold;letter-spacing:2px;color:#a85e70">'+esc(name.toUpperCase())+'</p><p style="margin:0 0 10px;color:#77716a;font-size:14px">'+greeting+',</p><h1 style="margin:0 0 16px;font-size:28px;line-height:1.2;font-weight:600">'+esc(c.title)+'</h1><p style="margin:0;color:#514c46;font-size:15px;line-height:1.75">'+esc(c.body)+'</p><p style="margin:28px 0"><a href="'+esc(url)+'" style="display:inline-block;padding:14px 22px;background:#242321;color:#fffefa;border-radius:999px;text-decoration:none;font-weight:bold;font-size:12px;letter-spacing:.5px">'+esc(c.cta)+'</a></p><p style="margin:0 0 24px;color:#77716a;font-size:13px;line-height:1.6">'+(locale==="es"?"Con cariño,":"With care,")+'<br><strong>'+esc(name)+'</strong></p></div><div style="border-top:1px solid #e5dfd6;padding:18px 28px;background:#fbfaf7"><p style="margin:0;color:#77716a;font-size:11px;line-height:1.6">'+esc(footer)+' <a href="'+esc(unsubscribe)+'" style="color:#8c526b"> '+(locale==="es"?"Administrar preferencias":"Manage preferences")+'</a></p></div></div></div>';
 const textBody=c.title+"\n\n"+c.body+"\n\n"+c.cta+": "+url+"\n\n"+footer+"\n"+unsubscribe;
 return {subject:c.subject,html,text:textBody,unsubscribe};
}
async function mark(id:string,patch:any){await db("slg_app_email_events?id=eq."+encodeURIComponent(id),{method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify(patch)})}
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 try {
  const token=req.headers.get("x-slg-app-email-token")??"";
  const verified=await db("rpc/slg_verify_app_email_worker_token",{method:"POST",body:JSON.stringify({p_token:token})});
  if(verified!==true)return json({error:"Unauthorized"},401);
  const hook=await db("rpc/slg_app_email_make_webhook_url",{method:"POST",body:"{}"});
  if(typeof hook!=="string"||!hook.startsWith("https://hook.us2.make.com/"))throw new Error("Email delivery route is not configured.");
  const events=await db("rpc/slg_claim_app_email_events",{method:"POST",body:JSON.stringify({p_limit:25})});
  const counts={claimed:Array.isArray(events)?events.length:0,sent:0,failed:0,cancelled:0};
  if(!Array.isArray(events))return json({ok:true,...counts});
  for(const event of events) {
   try {
    const prefRows=await db("slg_app_email_preferences?select=marketing_consent,followups_enabled,unsubscribe_token,locale,welcome_sent_at&user_id=eq."+encodeURIComponent(event.user_id)+"&app_id=eq."+encodeURIComponent(event.app_id)+"&limit=1");
    const prefs=Array.isArray(prefRows)?prefRows[0]:null;
    if(!prefs){await mark(event.id,{status:"cancelled",locked_at:null,last_error:"Email preferences not found."});counts.cancelled++;continue;}
    const isFollowup=String(event.event_type).startsWith("followup_");
    if(isFollowup&&(!prefs.marketing_consent||!prefs.followups_enabled)){await mark(event.id,{status:"cancelled",locked_at:null,last_error:"User follow-up consent is disabled."});counts.cancelled++;continue;}
    const recipient=String(event.recipient_email??"").trim().toLowerCase();
    if(!validEmail(recipient)){await mark(event.id,{status:"cancelled",locked_at:null,last_error:"No valid confirmed recipient email."});counts.cancelled++;continue;}
    const apps=await db("slg_product_settings?select=id,name,app_url,access_mode,public_status&id=eq."+encodeURIComponent(event.app_id)+"&limit=1");
    const app=Array.isArray(apps)?apps[0]:null;
    if(!app||!["free","paid"].includes(app.access_mode)||app.public_status!=="published"){await mark(event.id,{status:"cancelled",locked_at:null,last_error:"App is no longer published or available."});counts.cancelled++;continue;}
    if(app.access_mode==="paid"){
     const entitlements=await db("slg_app_entitlements?select=status,current_period_end&user_id=eq."+encodeURIComponent(event.user_id)+"&app_id=eq."+encodeURIComponent(event.app_id)+"&limit=1");
     const entitlement=Array.isArray(entitlements)?entitlements[0]:null;
     const active=!!entitlement&&["active","trialing"].includes(entitlement.status)&&(!entitlement.current_period_end||new Date(entitlement.current_period_end)>new Date());
     if(!active){await mark(event.id,{status:"cancelled",locked_at:null,last_error:"Paid app access is no longer active."});counts.cancelled++;continue;}
    }
    const locale=event.locale==="es"?"es":(prefs.locale==="es"?"es":"en");
    const content=emailMarkup(app,event,prefs,locale);
    const key=String(event.idempotency_key||("slg-app-email-"+event.id));
    const payload={type:"slg_free_app_email",app_id:event.app_id,event_type:event.event_type,event_key:key,idempotency_key:key,customer_email:recipient,email_subject:content.subject,email_html:content.html,email_text:content.text,reply_to:"hello@thelaunchera.com",unsubscribe_url:content.unsubscribe};
    const sent=await fetch(hook,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),signal:AbortSignal.timeout(15000)});
    const raw=await sent.text();let result:any={};try{result=raw?JSON.parse(raw):{}}catch{}
    if(!sent.ok||result.ok!==true)throw new Error("Make did not confirm email delivery ("+sent.status+").");
    await mark(event.id,{status:"sent",sent_at:new Date().toISOString(),provider_message_id:typeof result.email_id==="string"?result.email_id:null,locked_at:null,last_error:null});
    if(event.event_type==="welcome")await db("slg_app_email_preferences?user_id=eq."+encodeURIComponent(event.user_id)+"&app_id=eq."+encodeURIComponent(event.app_id),{method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify({welcome_sent_at:new Date().toISOString(),updated_at:new Date().toISOString()})});
    counts.sent++;
   } catch(e) {
    const message=e instanceof Error?e.message:"Email delivery failed.";
    const attempt=Number(event.attempt_count??1),delay=Math.min(60,10*Math.pow(2,Math.max(0,attempt-1)));
    await mark(event.id,{status:"failed",locked_at:null,next_attempt_at:new Date(Date.now()+delay*60000).toISOString(),last_error:message.slice(0,400)});
    counts.failed++;
   }
  }
  return json({ok:true,...counts});
 } catch(e) {
  console.error("SLG free app email worker error",e instanceof Error?e.message:"unknown");
  return json({error:"Email worker unavailable."},500);
 }
});