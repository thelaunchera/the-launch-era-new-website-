const value=r=>{const x=r?.rows?.[0]?.data;return typeof x==="string"?JSON.parse(x):x};
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const escapeHtml=x=>x.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export async function acknowledgePublicContact(id,q,env,http=(...args)=>globalThis.fetch(...args)){
 if(!uuid.test(id||"")||!/^re_/.test((env.RESEND_API_KEY||"").trim()))return false;
 try{
 const claim=value(await q("SELECT public.pp_inquiry_ack_claim($1::uuid) AS data",[id]));
 if(!claim||typeof claim.email!=="string"||claim.email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(claim.email)||!["en","es"].includes(claim.language)||typeof claim.name!=="string")return false;
 const es=claim.language==="es",first=claim.name.trim().split(/\s+/)[0].slice(0,100);
 const subject=es?"Recibimos tu mensaje — Pop & Peel Studio":"We received your inquiry — Pop & Peel Studio";
 const greeting=es?"¡Gracias por escribirnos, "+first+"!":"Thanks for reaching out, "+first+"!";
 const message=es?"Recibimos tu consulta. La revisaremos y te responderemos por correo.":"We received your inquiry. We’ll review it and reply by email.";
 const html='<div style="font-family:Arial,sans-serif;line-height:1.65;color:#242124"><img src="https://thelaunchera.com/pop-and-peel/assets/checkout-logo.png" width="170" alt="Pop &amp; Peel Studio" style="display:block;width:170px;max-width:100%;height:auto;margin:0 auto 18px"><h2>'+escapeHtml(greeting)+'</h2><p>'+message+'</p><p><strong>Pop &amp; Peel Studio</strong></p></div>';
 let state="unknown",receipt=null;
 try{
 const response=await http("https://api.resend.com/emails",{method:"POST",redirect:"error",signal:AbortSignal.timeout(12000),headers:{Authorization:"Bearer "+env.RESEND_API_KEY.trim(),"Content-Type":"application/json","Idempotency-Key":"pp-contact-ack-"+id},body:JSON.stringify({from:"Pop & Peel Studio <hello@thelaunchera.com>",to:[claim.email],reply_to:"hello@thelaunchera.com",subject,text:greeting+"\n\n"+message,html})});
 if(response.ok){const data=await response.json().catch(()=>null);if(typeof data?.id==="string"&&/^[A-Za-z0-9_-]{8,128}$/.test(data.id)){state="accepted";receipt=data.id}}
 else if([400,401,403,422].includes(response.status))state="rejected";
 }catch{}
 const saved=value(await q("SELECT public.pp_inquiry_ack_finish($1::uuid,$2::text,$3::text) AS data",[id,state,receipt]));
 return state==="accepted"&&saved===true;
 }catch{return false}
}
