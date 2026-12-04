const origin="https://thelaunchera.com";
const cors={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store","Vary":"Origin"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
const makeUrl="https://hook.us2.make.com/ztirdqf4g4i9i1npb0k4lsci4zt822gf";
const escapeHtml=(v:string)=>v.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll("\"","&quot;").replaceAll("'","&#39;");
const subjects:Record<string,string>={general:"General / Consulta general",order:"Order support / Ayuda con pedido",download:"Download help / Ayuda de descarga",license:"License / Licencia",custom:"Custom design / Diseño personalizado",other:"Other / Otro"};
Deno.serve(async req=>{
if(req.headers.get("origin")!==origin)return json({ok:false},403);
if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
if(req.method!=="POST")return json({ok:false},405);
try{
const raw=await req.text();if(raw.length>16000)return json({ok:false},413);
const d=JSON.parse(raw);if(!d||typeof d!=="object")return json({ok:false},400);
const str=(v:unknown)=>typeof v==="string"?v.trim():"";
const name=str(d.name),email=str(d.email).toLowerCase(),topic=str(d.topic),message=str(d.message),reference=str(d.reference),lang=d.lang==="es"?"ES":"EN";
if(str(d.website))return json({ok:true});
if(name.length<2||name.length>100||email.length>254||! /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(email)||!Object.hasOwn(subjects,topic)||message.length<10||message.length>3000||reference.length>100)return json({ok:false,error:"invalid"},400);
const base=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");if(!base||!key)return json({ok:false},503);
const headers={apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"};
const since=new Date(Date.now()-3600000).toISOString();
const lookup=await fetch(base+"/rest/v1/inquiries?select=id&email=eq."+encodeURIComponent(email)+"&created_at=gte."+encodeURIComponent(since)+"&limit=5",{headers});
if(!lookup.ok)return json({ok:false},503);
if((await lookup.json()).length>=5)return json({ok:false,error:"rate_limit"},429);
const subject=subjects[topic]+" · "+lang+(reference?" · "+reference:"");
const id=crypto.randomUUID();
const result=await fetch(base+"/rest/v1/inquiries",{method:"POST",headers:{...headers,Prefer:"return=minimal"},body:JSON.stringify({id,name,email,subject,message,status:"new",source:"website",language:lang.toLowerCase(),ack_status:"pending"})});
if(!result.ok)return json({ok:false},503);
let emailQueued=false;
try{
 const first=escapeHtml(name.split(/\s+/)[0]);
 const subject=lang==="ES"?"Recibimos tu mensaje — Pop & Peel Studio":"We received your inquiry — Pop & Peel Studio";
 const html=lang==="ES"
  ?'<div style="font-family:Arial,sans-serif;line-height:1.65;color:#242124"><img src="https://thelaunchera.com/pop-and-peel/assets/checkout-logo.png?v=20261204" width="170" height="57" alt="Pop &amp; Peel Studio" style="display:block;width:170px;max-width:100%;height:auto;margin:0 auto 18px;border:0"><h2>¡Gracias por escribirnos, '+first+'!</h2><p>Recibimos tu consulta para Pop & Peel Studio. Vamos a revisar tu mensaje y te responderemos por correo electrónico.</p><p>Gracias por comunicarte con nosotros.<br><strong>Pop & Peel Studio</strong></p></div>'
  :'<div style="font-family:Arial,sans-serif;line-height:1.65;color:#242124"><img src="https://thelaunchera.com/pop-and-peel/assets/checkout-logo.png?v=20261204" width="170" height="57" alt="Pop &amp; Peel Studio" style="display:block;width:170px;max-width:100%;height:auto;margin:0 auto 18px;border:0"><h2>Thanks for reaching out, '+first+'!</h2><p>We’ve received your Pop & Peel Studio inquiry. We’ll review your message and get back to you by email.</p><p>Thanks for getting in touch.<br><strong>Pop & Peel Studio</strong></p></div>';
 const sent=await fetch(makeUrl,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({type:"studio_inquiry_received",customer_email:email,customer_name:name,business_name:"Pop & Peel Studio",reply_to:"hello@thelaunchera.com",email_subject:subject,email_html:html,email_text:lang==="ES"?"Recibimos tu consulta. La revisaremos y te responderemos por correo.":"We received your inquiry. We’ll review it and reply by email.",inquiry_id:id,source:"pop-and-peel"}),signal:AbortSignal.timeout(12000)});
 emailQueued=sent.ok;
 await fetch(base+"/rest/v1/inquiries?id=eq."+encodeURIComponent(id),{method:"PATCH",headers:{...headers,Prefer:"return=minimal"},body:JSON.stringify({ack_status:emailQueued?"accepted":"pending",ack_attempt_at:new Date().toISOString()})});
}catch{console.warn("Pop & Peel Make acknowledgement remains queued",id)}
return json({ok:true,email_queued:emailQueued},201)
}catch{return json({ok:false},400)}
});