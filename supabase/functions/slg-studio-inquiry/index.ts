// Self Love Gym — public inquiry intake with Make-powered acknowledgement.
const allowedOrigins=new Set(["https://thelaunchera.com","https://www.thelaunchera.com","https://thelaunchera.github.io"]);

function cors(origin:string|null){return {"Access-Control-Allow-Origin":origin&&allowedOrigins.has(origin)?origin:"https://thelaunchera.com","Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"content-type, apikey, authorization, x-client-info","Vary":"Origin","Cache-Control":"no-store"}}
function response(body:unknown,status:number,origin:string|null){return new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json",...cors(origin)}})}
const url=Deno.env.get("SUPABASE_URL")||"";
const secret=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const apiHeaders={"Content-Type":"application/json","apikey":secret,"Authorization":"Bearer "+secret};
async function query(path:string,init:RequestInit={}):Promise<any>{const res=await fetch(url+"/rest/v1/"+path,{...init,headers:{...apiHeaders,...init.headers}});if(!res.ok)throw new Error("inquiry persistence request failed "+res.status);return res.status===204?null:await res.json()}
const escapeHtml=(v:string)=>v.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get("origin");
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors(origin)});
 if(req.method!=="POST")return response({error:"Method not allowed"},405,origin);
 if(origin&&!allowedOrigins.has(origin))return response({error:"Origin not allowed"},403,origin);
 if(!url||!secret)return response({error:"Intake temporarily unavailable"},503,origin);
 const size=Number(req.headers.get("content-length")||0);if(size>9000)return response({error:"Payload too large"},413,origin);
 try{
  const body=await req.json();if(!body||typeof body!=="object")return response({error:"Invalid input"},400,origin);
  if(typeof body.website==="string"&&body.website.trim()!=="")return response({ok:true},200,origin);
  const name=typeof body.name==="string"?body.name.trim():"";
  const email=typeof body.email==="string"?body.email.trim().toLowerCase():"";
  const phone=typeof body.phone==="string"?body.phone.trim():"";
  const topic=typeof body.topic==="string"?body.topic:"general";
  const message=typeof body.message==="string"?body.message.trim():"";
  const locale=body.locale==="es"?"es":"en";
  const submission_id=typeof body.submission_id==="string"?body.submission_id:"";
  if(name.length<2||name.length>120||email.length>180||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||phone.length>50||message.length<10||message.length>2500||!["general","free_workout","coach_desk","billing","other"].includes(topic)||!/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(submission_id))return response({error:"Please check your name, email and message."},422,origin);
  const after=new Date(Date.now()-10*60*1000).toISOString();
  const recent=await query("slg_inquiries?select=id&email=eq."+encodeURIComponent(email)+"&created_at=gte."+encodeURIComponent(after)+"&limit=4");
  if(Array.isArray(recent)&&recent.length>=3)return response({error:"Too many requests. Please try again later."},429,origin);
  const record={submission_id,full_name:name,email,phone:phone||null,topic,message,locale,source:"self-love-gym-landing",ack_status:"pending"};
  const created=await query("slg_inquiries?on_conflict=submission_id",{method:"POST",headers:{"Prefer":"resolution=ignore-duplicates,return=representation"},body:JSON.stringify(record)});
  if(!Array.isArray(created))return response({error:"Could not save the message."},503,origin);
  let emailQueued=false;
  if(created.length){
   const greeting=escapeHtml(name.split(/\s+/)[0]);
   const subject=locale==="es"?"Recibimos tu mensaje — Self Love Gym":"We received your inquiry — Self Love Gym";
   const html=locale==="es"
    ?'<div style="font-family:Arial,sans-serif;line-height:1.65;color:#20171d"><h2>¡Gracias por escribirnos, '+greeting+'!</h2><p>Recibimos tu consulta de Self Love Gym. Vamos a revisar tu mensaje y te responderemos por correo electrónico.</p><p>Gracias por comunicarte con nosotros.<br><strong>Self Love Gym</strong></p></div>'
    :'<div style="font-family:Arial,sans-serif;line-height:1.65;color:#20171d"><h2>Thanks for reaching out, '+greeting+'!</h2><p>We’ve received your Self Love Gym inquiry. We’ll review your message and get back to you by email.</p><p>Thanks for getting in touch.<br><strong>Self Love Gym</strong></p></div>';
   try{
    const makeUrl=await query("rpc/slg_make_freebie_webhook_url",{method:"POST",body:"{}"});\n    if(typeof makeUrl!=="string"||!makeUrl.startsWith("https://hook.us2.make.com/"))throw new Error("Email route unavailable");\n    const sent=await fetch(makeUrl,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({type:"studio_inquiry_received",customer_email:email,customer_name:name,business_name:"Self Love Gym",reply_to:"hello@thelaunchera.com",email_subject:subject,email_html:html,email_text:locale==="es"?"Recibimos tu consulta. La revisaremos y te responderemos por correo.":"We received your inquiry. We’ll review it and reply by email.",inquiry_id:created[0].id,source:"self-love-gym"}),signal:AbortSignal.timeout(12000)});
    emailQueued=sent.ok;
    await query("slg_inquiries?id=eq."+encodeURIComponent(created[0].id),{method:"PATCH",headers:{"Prefer":"return=minimal"},body:JSON.stringify({ack_status:emailQueued?"accepted":"pending",ack_attempt_at:new Date().toISOString()})});
   }catch(e){console.error("SLG Make acknowledgement failed",e instanceof Error?e.message:"unknown")}
  }
  return response({ok:true,email_queued:emailQueued},200,origin);
 }catch(e){console.error("SLG inquiry processing unavailable",e instanceof Error?e.message:"unknown");return response({error:"Contact form unavailable. Please try again."},503,origin)}
});
