import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const PROJECT=Deno.env.get("SUPABASE_URL")??"",SERVICE_KEY=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")??"";
const ALLOWED=new Set(["https://thelaunchera.com","https://www.thelaunchera.com","https://app.thelaunchera.com"]);
const cors=(origin:string|null)=>({"Access-Control-Allow-Origin":origin&&ALLOWED.has(origin)?origin:"https://thelaunchera.com","Access-Control-Allow-Headers":"content-type, apikey","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"});
const json=(body:unknown,status=200,origin:string|null=null)=>new Response(JSON.stringify(body),{status,headers:{...cors(origin),"Content-Type":"application/json","Cache-Control":"no-store"}});
async function db(path:string,init:RequestInit={}){const r=await fetch(PROJECT+"/rest/v1/"+path,{...init,headers:{apikey:SERVICE_KEY,Authorization:"Bearer "+SERVICE_KEY,"Content-Type":"application/json",...init.headers}});const raw=await r.text();if(!r.ok)throw new Error("Database request failed "+r.status);return raw?JSON.parse(raw):null}
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get("origin");
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors(origin)});
 if(req.method!=="POST")return json({error:"Method not allowed"},405,origin);
 if(origin&&!ALLOWED.has(origin))return json({error:"Origin not allowed"},403,origin);
 try{
  const body=await req.json().catch(()=>({})),token=String(body.token??"");
  if(!/^[0-9a-f-]{36}$/i.test(token))return json({error:"Invalid preference link."},422,origin);
  const rows=await db("slg_app_email_preferences?select=user_id,app_id&unsubscribe_token=eq."+encodeURIComponent(token)+"&limit=1");
  const pref=Array.isArray(rows)?rows[0]:null;
  if(!pref)return json({error:"This preference link is invalid or has expired."},404,origin);
  const now=new Date().toISOString();
  await db("slg_app_email_preferences?user_id=eq."+encodeURIComponent(pref.user_id)+"&app_id=eq."+encodeURIComponent(pref.app_id),{method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify({marketing_consent:false,followups_enabled:false,unsubscribed_at:now,updated_at:now})});
  await db("slg_app_email_events?user_id=eq."+encodeURIComponent(pref.user_id)+"&app_id=eq."+encodeURIComponent(pref.app_id)+"&event_type=like.followup_*&status=in.(queued,failed)",{method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify({status:"cancelled",last_error:"User unsubscribed.",locked_at:null})});
  return json({ok:true,message:"You are unsubscribed from follow-up emails for this app."},200,origin);
 }catch(e){console.error("SLG app unsubscribe error",e instanceof Error?e.message:"unknown");return json({error:"We could not update your preferences. Please try again."},500,origin)}
});