import {authenticatedAdmin} from "./studio-neon-admin-auth.mjs";
import {createPopPeelNeonQuery} from "./neon.mjs";
const origin="https://thelaunchera.com";
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const value=r=>{const x=r?.rows?.[0]?.data;return typeof x==="string"?JSON.parse(x):x};
const escapeHtml=x=>x.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export async function handleInquiryDelivery(request,env,{authorize=authenticatedAdmin,queryFactory=createPopPeelNeonQuery,http=(...args)=>globalThis.fetch(...args)}={}){
 const headers={"Cache-Control":"private, no-store","Vary":"Origin","Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"Authorization, Content-Type, Idempotency-Key","Referrer-Policy":"no-referrer"};
 const reply=(d,status=200)=>Response.json(d,{status,headers});
 if(request.headers.get("Origin")!==origin)return reply({error:"forbidden"},403);
 if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(request.method!=="POST")return reply({error:"method"},405);
 if(env.PP_NEON_TARGET!=="production")return reply({error:"unavailable"},503);
 try{
  if(!await authorize(request,undefined,env,queryFactory))return reply({error:"forbidden"},403);
  const path=new URL(request.url).pathname;
  if(path.endsWith("/list")||path.endsWith("/state")||path.endsWith("/history")){
   const part=request.headers.get("Authorization").split(".")[1];
   const actor=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(part.length/4)*4,"=")),c=>c.charCodeAt(0)))).sub;
   if(!uuid.test(actor))return reply({error:"forbidden"},403);
   const q=queryFactory(env);
   if(path.endsWith("/list")){const rows=value(await q("select public.pp_inquiry_admin_list($1::uuid) as data",[actor]));return Array.isArray(rows)?reply({ok:true,rows,delivery_enabled:env.PP_INQUIRY_DELIVERY_ENABLED==='true'&&/^re_/.test((env.RESEND_API_KEY||'').trim())}):reply({error:"unavailable"},503)}
   if(path.endsWith("/history")){
    const raw=await request.text();if(raw.length>512)return reply({error:"invalid"},400);
    const d=JSON.parse(raw);if(!d||Object.keys(d).length!==1||!uuid.test(d.inquiry_id))return reply({error:"invalid"},400);
    const rows=value(await q("select public.pp_inquiry_delivery_history($1::uuid,$2::uuid) as data",[actor,d.inquiry_id]));
    if(!Array.isArray(rows))return reply({error:"unavailable"},503);
    const allowed=new Set(["sent","delivered","opened","clicked","bounced","failed","complained","delivery_delayed"]);
    const key=(env.PP_RESEND_STATUS_API_KEY||env.RESEND_API_KEY||"").trim();
    let unavailable=false,reason=null;
    for(const row of rows.slice(0,3)){
     if(row.state!=="accepted"||typeof row.provider_id!=="string"||!uuid.test(row.provider_id)||!/^re_/.test(key))continue;
     if(row.delivery_checked_at&&Date.now()-Date.parse(row.delivery_checked_at)<30000)continue;
     try{
      const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
      let res;try{res=await http("https://api.resend.com/emails/"+encodeURIComponent(row.provider_id),{method:"GET",redirect:"manual",signal:controller.signal,headers:{Authorization:"Bearer "+key}});}finally{clearTimeout(timer);}
      if(!res.ok){unavailable=true;reason=[401,403].includes(res.status)?"status_permission":res.status===429?"rate_limited":"provider_unavailable";break;}
      const data=await res.json();
      if(data.id!==row.provider_id||!allowed.has(data.last_event)){unavailable=true;reason="provider_event_unavailable";continue;}
      const saved=await q("select public.pp_inquiry_delivery_record_event($1::uuid,$2::uuid,$3::text) as data",[actor,row.id,data.last_event]);
      if(value(saved)===true){row.delivery_event=data.last_event;row.delivery_checked_at=new Date().toISOString();}else{unavailable=true;reason="event_not_saved";}
     }catch{unavailable=true;reason="status_query_failed";break;}
    }
    return reply({ok:true,unavailable,reason,rows:rows.map(({provider_id,id,...safe})=>safe)});
   }
   const raw=await request.text();if(raw.length>1024)return reply({error:"invalid"},400);
   const d=JSON.parse(raw);if(!d||Object.keys(d).length!==2||!uuid.test(d.id)||!["read","follow_up","archive"].includes(d.action))return reply({error:"invalid"},400);
   const result=value(await q("select public.pp_inquiry_admin_state($1::uuid,$2::uuid,$3::text) as data",[actor,d.id,d.action]));return result?.ok===true?reply(result):reply({error:"unavailable"},503);
  }
  if(new URL(request.url).pathname.endsWith("/owner-preview")){
   const recipient=typeof env.PP_MARKETING_PREVIEW_EMAIL==="string"?env.PP_MARKETING_PREVIEW_EMAIL.trim():"";
   const apiKey=typeof env.RESEND_API_KEY==="string"?env.RESEND_API_KEY.trim():"";
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient))return reply({error:"preview_recipient_unavailable"},503);
   if(!/^re_/.test(apiKey))return reply({error:"preview_provider_unavailable"},503);
   let key=request.headers.get("Idempotency-Key");
   if(!key){try{const raw=await request.text();if(raw.length>512)return reply({error:"invalid"},400);const d=JSON.parse(raw);key=d.request_id;}catch{return reply({error:"invalid"},400)}}
   if(!uuid.test(key||""))return reply({error:"invalid"},400);
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
   try{
    const res=await http("https://api.resend.com/emails",{method:"POST",redirect:"manual",signal:controller.signal,headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json","Idempotency-Key":"pp-inquiry-owner-preview-"+key},body:JSON.stringify({from:"Pop & Peel Studio <hello@thelaunchera.com>",to:[recipient],reply_to:"hello@thelaunchera.com",subject:"Pop & Peel Studio — prueba privada de mensajes",text:"Prueba administrativa del transporte de mensajes. No se ha contactado a ningún cliente."})});
    if([401,403].includes(res.status))return reply({error:"preview_provider_denied"},503);
    if([400,422].includes(res.status))return reply({error:"preview_provider_rejected"},422);
    const data=res.ok?await res.json().catch(()=>null):null;
    return typeof data?.id==="string"&&/^[A-Za-z0-9_-]{8,128}$/.test(data.id)?reply({ok:true,accepted:true}):reply({error:"review_required"},409);
   }catch{return reply({error:"review_required"},409)}finally{clearTimeout(timer)}
  }
  // Explicit production gate; authenticated owner actions only.
  if(env.PP_INQUIRY_DELIVERY_ENABLED!=="true"||!/^re_/.test((env.RESEND_API_KEY||"").trim()))return reply({error:"unavailable"},503);
  const part=request.headers.get("Authorization").split(".")[1];
  const actor=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(part.length/4)*4,"=")),c=>c.charCodeAt(0)))).sub;
  if(!uuid.test(actor))return reply({error:"forbidden"},403);
  if(!request.body)return reply({error:"invalid"},400);
  const reader=request.body.getReader(),decoder=new TextDecoder();let raw="",size=0;
  try{for(;;){const {done,value:chunk}=await reader.read();if(done)break;size+=chunk.byteLength;if(size>32000){await reader.cancel();return reply({error:"invalid"},413)}raw+=decoder.decode(chunk,{stream:true})}raw+=decoder.decode()}finally{reader.releaseLock()}
  let d;try{d=JSON.parse(raw)}catch{return reply({error:"invalid"},400)}
  if(!d||Object.keys(d).length!==6||!Object.keys(d).every(k=>["id","inquiry_id","mode","subject","message","expected_recipient"].includes(k))||typeof d.expected_recipient!=="string"||d.expected_recipient.length>254||!uuid.test(d.id)||!uuid.test(d.inquiry_id)||!["reply","follow_up"].includes(d.mode)||typeof d.subject!=="string"||!d.subject.trim()||d.subject.length>200||/[\r\n]/.test(d.subject)||typeof d.message!=="string"||!d.message.trim()||d.message.length>6000)return reply({error:"invalid"},400);
  const subject=d.subject.trim(),message=d.message.trim();
  const fingerprint=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify([subject,message])))),x=>x.toString(16).padStart(2,"0")).join("");
  const q=queryFactory(env),claim=value(await q("select public.pp_inquiry_delivery_reserve($1::uuid,$2::uuid,$3::uuid,$4::text,$5::text) as data",[actor,d.id,d.inquiry_id,d.mode,fingerprint]));
  if(claim?.claimed!==true)return claim?.state==="accepted"?reply({ok:true,accepted:true,duplicate:true}):reply({error:"review_required"},409);
  if(claim.id!==d.id||claim.state!=="reserved")return reply({error:"review_required"},409);
  const resolve=async(state,provider=null)=>value(await q("select public.pp_inquiry_delivery_resolve($1::uuid,$2::uuid,$3::text,$4::text) as data",[actor,d.id,state,provider]));
  if(typeof claim.recipient!=="string"||claim.recipient.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(claim.recipient)){await resolve("rejected");return reply({error:"invalid_recipient"},422)}
  if(claim.recipient.trim().toLowerCase()!==d.expected_recipient.trim().toLowerCase()){await resolve("rejected");return reply({error:"review_required"},409)}
  let receipt=null;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
  try{
   const response=await http("https://api.resend.com/emails",{method:"POST",redirect:"manual",signal:controller.signal,headers:{Authorization:"Bearer "+env.RESEND_API_KEY.trim(),"Content-Type":"application/json","Idempotency-Key":"pp-inquiry-"+d.id},body:JSON.stringify({from:"Pop & Peel Studio <hello@thelaunchera.com>",to:[claim.recipient],reply_to:"hello@thelaunchera.com",subject,text:message,html:'<div style="font-family:Arial;white-space:pre-wrap;color:#30272e">'+escapeHtml(message)+'</div>'})});
   if(response.ok){const data=await response.json().catch(()=>null);if(typeof data?.id==="string"&&/^[A-Za-z0-9_-]{8,128}$/.test(data.id))receipt=data.id}
  }catch{}finally{clearTimeout(timer)}
  const result=await resolve(receipt?"accepted":"unknown",receipt);
  if(!receipt||result?.ok!==true||result.state!=="accepted")return reply({error:"review_required"},409);
  return reply({ok:true,accepted:true,duplicate:false});
 }catch{return reply({error:"review_required"},503)}
}
