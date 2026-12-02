// Self Love Gym private Studio — authenticated inquiry reply/follow-up through Make.
const allowedOrigins=new Set(["https://thelaunchera.com","https://www.thelaunchera.com","https://thelaunchera.github.io"]);
const url=Deno.env.get("SUPABASE_URL")||"",secret=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const cors=(origin:string|null)=>({"Access-Control-Allow-Origin":origin&&allowedOrigins.has(origin)?origin:"https://thelaunchera.com","Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"content-type, apikey, authorization, x-client-info","Vary":"Origin","Cache-Control":"no-store"});
const response=(body:unknown,status:number,origin:string|null)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json",...cors(origin)}});
const esc=(v:string)=>v.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
async function rest(path:string,init:RequestInit={}):Promise<any>{const r=await fetch(url+"/rest/v1/"+path,{...init,headers:{"apikey":secret,"Authorization":"Bearer "+secret,"Content-Type":"application/json",...init.headers}});if(!r.ok)throw new Error("Database request failed "+r.status);return r.status===204?null:await r.json()}
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get("origin");
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors(origin)});
 if(req.method!=="POST")return response({error:"Method not allowed"},405,origin);
 if(origin&&!allowedOrigins.has(origin))return response({error:"Origin not allowed"},403,origin);
 const authorization=req.headers.get("authorization")||"";
 if(!authorization.startsWith("Bearer ")||!url||!secret)return response({error:"Sign in required"},401,origin);
 try{
  const auth=await fetch(url+"/auth/v1/user",{headers:{"apikey":secret,"Authorization":authorization}});
  if(!auth.ok)return response({error:"Sign in required"},401,origin);
  const user=await auth.json();
  const admins=await rest("app_admins?select=user_id&user_id=eq."+encodeURIComponent(user.id)+"&limit=1");
  if(!Array.isArray(admins)||!admins.length)return response({error:"Studio admin access required"},403,origin);
  const body=await req.json(),inquiryId=typeof body.inquiry_id==="string"?body.inquiry_id:"";
  const mode=body.mode==="follow_up"?"follow_up":"reply";
  const subject=typeof body.subject==="string"?body.subject.trim().slice(0,180):"";
  const message=typeof body.message==="string"?body.message.trim():"";
  if(!/^[0-9a-f-]{36}$/i.test(inquiryId)||!message||message.length>5000)return response({error:"Add a message before sending."},422,origin);
  const rows=await rest("slg_inquiries?select=id,email,full_name,locale&id=eq."+encodeURIComponent(inquiryId)+"&limit=1");
  if(!Array.isArray(rows)||!rows.length)return response({error:"Inquiry not found."},404,origin);
  const row=rows[0],to=String(row.email||"").trim().toLowerCase();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to))return response({error:"Inquiry has no valid email address."},422,origin);
  const displayName=String(row.full_name||"there").split(/\s+/)[0];
  const safeName=esc(displayName),safeMessage=esc(message).replaceAll("\n","<br>");
  const emailSubject=subject||(mode==="follow_up"?"Following up — Self Love Gym":"Re: "+String(row.subject||"Self Love Gym inquiry"));
  const locale=String(row.locale||"en")==="es"?"es":"en";
  const image=mode==="follow_up"?"workouts.png":"contact.png";
  const imageAlt=locale==="es"?(mode==="follow_up"?"Entrenamientos de Self Love Gym":"Bienvenida a Self Love Gym"):(mode==="follow_up"?"Self Love Gym workouts":"Welcome to Self Love Gym");
  const greeting=locale==="es"?"Hola":"Hi";
  const signoff=locale==="es"?"Con cariño,":"Warmly,";
  const visit=locale==="es"?"Visita Self Love Gym":"Visit Self Love Gym";
  const html=`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin:0;padding:24px 12px;background:#faf9f7;font-family:Arial,Helvetica,sans-serif;color:#191919"><tr><td align="center"><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#ffffff;border:1px solid #e9e1e3;border-radius:14px;overflow:hidden"><tr><td><img src="https://thelaunchera.com/self-love-gym/photos/${image}" width="600" alt="${imageAlt}" style="display:block;width:100%;max-width:600px;height:auto;border:0"></td></tr><tr><td style="padding:26px 24px 30px"><p style="margin:0 0 12px;color:#9a6178;font-size:11px;font-weight:bold;letter-spacing:2px">SELF LOVE GYM</p><p style="margin:0 0 14px;font-size:16px;line-height:1.6;color:#51494d">${greeting} ${safeName},</p><div style="font-size:15px;line-height:1.75;color:#51494d;overflow-wrap:anywhere">${safeMessage}</div><p style="margin:22px 0 0;color:#51494d;font-size:14px;line-height:1.7">${signoff}<br><strong style="color:#191919">Self Love Gym</strong></p><div style="height:1px;background:#eee4e8;margin:24px 0 15px"></div><p style="margin:0;font-size:11px;line-height:1.6;color:#8b7d84"><a href="https://thelaunchera.com/self-love-gym/" style="color:#8c526b;text-decoration:underline">${visit}</a> · Move at your own pace.</p></td></tr></table></td></tr></table>`;
  const makeUrl=await rest("rpc/slg_make_freebie_webhook_url",{method:"POST",body:"{}"});\n  if(typeof makeUrl!=="string"||!makeUrl.startsWith("https://hook.us2.make.com/"))throw new Error("Make email route is not configured");\n  const sent=await fetch(makeUrl,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({type:mode==="follow_up"?"studio_inquiry_follow_up":"studio_inquiry_reply",customer_email:to,customer_name:displayName,business_name:"Self Love Gym",reply_to:"hello@thelaunchera.com",email_subject:emailSubject,email_html:html,email_text:message+"\n\nSelf Love Gym",inquiry_id:inquiryId,source:"slg_inquiries"}),signal:AbortSignal.timeout(15000)});
  if(!sent.ok)throw new Error("Make did not accept the email request.");
  const now=new Date().toISOString();
  const changes=mode==="follow_up"?{follow_up_at:now,status:"in_progress",updated_at:now}:{last_response_at:now,status:"contacted",updated_at:now};
  await rest("slg_inquiries?id=eq."+encodeURIComponent(inquiryId),{method:"PATCH",headers:{"Prefer":"return=minimal"},body:JSON.stringify(changes)});
  return response({ok:true,queued:true},200,origin);
 }catch(e){console.error("Self Love Gym Studio email error",e instanceof Error?e.message:"unknown");return response({error:e instanceof Error?e.message:"Could not send email."},502,origin)}
});
