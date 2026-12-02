import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const PROJECT = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const ALLOWED = new Set(["https://thelaunchera.com","https://www.thelaunchera.com","https://app.thelaunchera.com"]);
const cors = (origin:string|null) => ({
  "Access-Control-Allow-Origin": origin && ALLOWED.has(origin) ? origin : "https://thelaunchera.com",
  "Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods":"POST, OPTIONS",
  "Vary":"Origin"
});
const response = (body:unknown,status:number,origin:string|null) => new Response(JSON.stringify(body),{status,headers:{...cors(origin),"Content-Type":"application/json","Cache-Control":"no-store"}});
async function db(path:string,init:RequestInit={}) {
  const r=await fetch(PROJECT+"/rest/v1/"+path,{...init,headers:{apikey:SERVICE_KEY,Authorization:"Bearer "+SERVICE_KEY,"Content-Type":"application/json",...init.headers}});
  const raw=await r.text(); if(!r.ok) throw new Error("Database request failed: "+r.status+" "+raw.slice(0,250));
  return raw?JSON.parse(raw):null;
}
async function userFrom(req:Request) {
  const token=(req.headers.get("authorization")??"").replace(/^Bearer\s+/i,"");
  if(!token||!PROJECT||!SERVICE_KEY) throw new Error("Sign in required");
  const r=await fetch(PROJECT+"/auth/v1/user",{headers:{apikey:SERVICE_KEY,Authorization:"Bearer "+token}});
  if(!r.ok) throw new Error("Sign in required");
  const user=await r.json();
  if(!user.email_confirmed_at&&!user.confirmed_at) throw new Error("Confirm your email before opening the app.");
  return user;
}
const validEmail=(v:string)=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)&&v.length<=180;
const esc=(v:string)=>v.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));
async function appFor(appId:string) {
  if(!/^[a-z0-9-]{2,80}$/.test(appId)) throw new Error("Invalid app.");
  const rows=await db("slg_product_settings?select=id,name,app_url,access_mode,public_status,access_requires_auth&id=eq."+encodeURIComponent(appId)+"&limit=1");
  const app=Array.isArray(rows)?rows[0]:null;
  if(!app||!["free","paid"].includes(app.access_mode)||app.public_status!=="published"||app.access_requires_auth!==true) throw new Error("This app is not available for account access.");
  return app;
}
async function ensureAccess(userId:string,app:any) {
 if(app.access_mode==="free")return;
 const rows=await db("slg_app_entitlements?select=status,current_period_end&user_id=eq."+encodeURIComponent(userId)+"&app_id=eq."+encodeURIComponent(app.id)+"&limit=1");
 const entitlement=Array.isArray(rows)?rows[0]:null;
 const active=!!entitlement&&["active","trialing"].includes(entitlement.status)&&(!entitlement.current_period_end||new Date(entitlement.current_period_end)>new Date());
 if(!active)throw new Error("This app requires an active purchase or subscription.");
}
async function getPrefs(userId:string,appId:string) {
  const rows=await db("slg_app_email_preferences?select=*&user_id=eq."+encodeURIComponent(userId)+"&app_id=eq."+encodeURIComponent(appId)+"&limit=1");
  return Array.isArray(rows)?rows[0]??null:null;
}
async function queueEvent(user:any,appId:string,eventType:string,scheduledAt:Date,locale:string) {
  const existingRows=await db("slg_app_email_events?select=id,status,attempt_count&user_id=eq."+encodeURIComponent(user.id)+"&app_id=eq."+encodeURIComponent(appId)+"&event_type=eq."+encodeURIComponent(eventType)+"&limit=1");
  const existing=Array.isArray(existingRows)?existingRows[0]:null;
  const payload={user_id:user.id,app_id:appId,event_type:eventType,status:"queued",scheduled_at:scheduledAt.toISOString(),next_attempt_at:scheduledAt.toISOString(),recipient_email:String(user.email).toLowerCase(),locale,idempotency_key:"slg-"+appId+"-"+user.id+"-"+eventType};
  if(existing) {
    if(eventType!=="welcome"&&existing.status==="cancelled") {
      await db("slg_app_email_events?id=eq."+encodeURIComponent(existing.id),{method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify({...payload,attempt_count:0,locked_at:null,last_error:null})});
    }
    return;
  }
  await db("slg_app_email_events",{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify(payload)});
}
async function ensureWelcome(user:any,appId:string,locale:string,prefs:any) {
  if(!prefs?.welcome_sent_at) await queueEvent(user,appId,"welcome",new Date(),locale);
}
async function ensureFollowups(user:any,appId:string,locale:string) {
  const now=Date.now();
  await queueEvent(user,appId,"followup_day_2",new Date(now+2*86400000),locale);
  await queueEvent(user,appId,"followup_day_7",new Date(now+7*86400000),locale);
}
Deno.serve(async(req:Request)=>{
  const origin=req.headers.get("origin");
  if(req.method==="OPTIONS") return new Response(null,{status:204,headers:cors(origin)});
  if(req.method!=="POST") return response({error:"Method not allowed"},405,origin);
  if(origin&&!ALLOWED.has(origin)) return response({error:"Origin not allowed"},403,origin);
  try {
    const user=await userFrom(req),body=await req.json().catch(()=>({}));
    const appId=String(body.appId??""),app=await appFor(appId);
    await ensureAccess(user.id,app);
    const action=String(body.action??"register");
    if(action==="preferences") {
      const enabled=body.marketingConsent===true,previous=await getPrefs(user.id,appId);
      if(!previous) return response({error:"Create your app account first."},404,origin);
      const now=new Date().toISOString();
      const changes:any={locale:body.locale==="es"?"es":(body.locale==="en"?"en":previous.locale),updated_at:now};
      if(enabled) {
        changes.marketing_consent=true;changes.followups_enabled=true;changes.unsubscribed_at=null;
        if(!previous.marketing_consent){changes.consent_at=now;changes.consent_source="account_preferences";changes.consent_version="2026-12-02";}
      } else {
        changes.marketing_consent=false;changes.followups_enabled=false;changes.unsubscribed_at=now;
      }
      await db("slg_app_email_preferences?user_id=eq."+encodeURIComponent(user.id)+"&app_id=eq."+encodeURIComponent(appId),{method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify(changes)});
      if(enabled) await ensureFollowups(user,appId,changes.locale);
      else await db("slg_app_email_events?user_id=eq."+encodeURIComponent(user.id)+"&app_id=eq."+encodeURIComponent(appId)+"&event_type=like.followup_*&status=in.(queued,failed)",{method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify({status:"cancelled",last_error:"User disabled follow-up emails.",locked_at:null})});
      return response({ok:true,appId,marketingConsent:enabled,followupsEnabled:enabled},200,origin);
    }
    if(action!=="register") return response({error:"Unsupported action."},422,origin);
    const locale=body.locale==="es"?"es":"en";
    const email=String(user.email??"").trim().toLowerCase();
    if(!validEmail(email)) return response({error:"A confirmed email address is required."},422,origin);
    const previous=await getPrefs(user.id,appId);
    const explicitConsent=body.marketingConsent===true;
    const grant=explicitConsent&&!previous?.marketing_consent;
    const prefPayload:any={user_id:user.id,app_id:appId,locale,updated_at:new Date().toISOString()};
    if(!previous) {
      prefPayload.marketing_consent=explicitConsent;
      prefPayload.followups_enabled=explicitConsent;
      if(explicitConsent){prefPayload.consent_at=new Date().toISOString();prefPayload.consent_source="free_app_signup";prefPayload.consent_version="2026-12-02";}
    } else if(explicitConsent) {
      prefPayload.marketing_consent=true;prefPayload.followups_enabled=true;prefPayload.unsubscribed_at=null;
      if(grant){prefPayload.consent_at=new Date().toISOString();prefPayload.consent_source="free_app_signup";prefPayload.consent_version="2026-12-02";}
    }
    await db("slg_app_email_preferences?on_conflict=user_id,app_id",{method:"POST",headers:{Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify(prefPayload)});
    const prefs=await getPrefs(user.id,appId);
    await ensureWelcome(user,appId,locale,prefs);
    if(prefs?.marketing_consent===true&&prefs?.followups_enabled===true) await ensureFollowups(user,appId,locale);
    return response({ok:true,appId,appName:app.name,marketingConsent:!!prefs?.marketing_consent,followupsEnabled:!!prefs?.followups_enabled},200,origin);
  } catch(e) {
    const message=e instanceof Error?e.message:"Could not register this app session.";
    const status=message==="Sign in required"?401:message.includes("Confirm your email")?403:message.includes("requires an active purchase")?402:422;
    console.error("SLG app email registration error",message);
    return response({error:message},status,origin);
  }
});