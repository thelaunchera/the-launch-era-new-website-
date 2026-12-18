import {createPopPeelNeonQuery} from "./neon.mjs";
import {authenticatedAdmin} from "./studio-neon-admin-auth.mjs";
import {emailVisuals} from "./email-visuals.mjs";
const origin="https://thelaunchera.com",site=origin+"/pop-and-peel/",endpoint="https://downloads.thelaunchera.com/marketing/unsubscribe",landing=site+"email/";
const days={day1:1,day3:3,day6:6,day10:10},promoDays={promo14:14,promo18:18,promo23:23,promo30:30};
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]||c));
const obj=x=>{if(typeof x!=="string")return x;try{return JSON.parse(x)}catch{return x}};
const read=async(q,sql,p=[])=>obj((await q(sql,p)).rows?.[0]?.data);
const setting=(q,k)=>read(q,"select public.pp_marketing_setting($1::text) as data",[k]);
const readiness=q=>read(q,"select public.pp_marketing_ready() as data");
const ready=x=>x?.enabled===true&&x.signing_ready===true&&x.address_ready===true;
const workerFetch=(url,options)=>globalThis.fetch(url,options);
const transportKind=e=>["AbortError","TimeoutError","TypeError","NetworkError"].includes(e?.name)?e.name:"OtherError";
const diagnostic=(stage,fields={})=>console.error(JSON.stringify({component:"pp-marketing",stage,...fields}));
async function bounded(send,url,options,ms,read){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),ms);
 try{return await read(await send(url,{...options,redirect:"manual",signal:controller.signal}));}
 finally{clearTimeout(timer)}
}
const canonicalDropArt=u=>typeof u==='string'&&/^https:\/\/downloads\.thelaunchera\.com\/email-visuals\/file\/[a-f0-9]{64}\.png$/.test(u);
const dropArt=(snapshot,lang)=>snapshot?.[lang]?.image_url||snapshot?.image_url;
async function verifyLegacyArt(url,http,assets){
 if(canonicalDropArt(url)&&assets){
  try{
   const hash=url.slice(-68,-4),key="email-visuals/"+hash+".png",head=await assets.head(key);
   if(!head||head.httpMetadata?.contentType!=="image/png"||head.customMetadata?.sha256!==hash||!Number.isSafeInteger(head.size)||head.size<33||head.size>6*1024*1024)return false;
   const file=await assets.get(key,{range:{offset:0,length:8},onlyIf:{etagMatches:head.etag}});
   if(!file?.body)return false;
   const bytes=new Uint8Array(await file.arrayBuffer());
   return bytes.length===8&&[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v);
  }catch(e){diagnostic("art_r2",{kind:transportKind(e)});return false}
 }
 if(!canonicalDropArt(url)&&(typeof url!=="string"||!/^https:\/\/pop-peel-previews\.thelaunchera\.workers\.dev\/marketing\/email\/[a-f0-9]{64}\.png$/.test(url)))return false;
 try{return await bounded(http,url,{headers:{Range:"bytes=0-7"}},8000,async r=>{if(!r.ok||!r.body)return false;const reader=r.body.getReader();try{const v=(await reader.read()).value;return !!v&&v.length>=8&&[137,80,78,71,13,10,26,10].every((b,i)=>v[i]===b)}finally{await reader.cancel()}})}catch(e){diagnostic("art_transport",{kind:transportKind(e)});return false}
}
export async function renderMarketing(query,j,{http=workerFetch,preview=false,assets}={}){
 const s=j,step=j.step,es=s.language==="es",first=step==="confirm",creative=s.source==="creative-freebie",buyer=s.source==="buyer-opt-in",promo=Object.hasOwn(promoDays,step),drop=step==="sticker_drop",dropSnapshot=j.snapshot;
 const template=drop?{...dropSnapshot?.[es?"es":"en"],image_url:dropArt(dropSnapshot,es?"es":"en")}:await setting(query,"pop_peel_"+(promo?"promo_email_draft_":buyer?"buyer_email_draft_":creative?"creative_email_draft_":"email_draft_")+(promo?promoDays[step]:first?0:days[step])+"_"+(es?"es":"en"));
 if(!template||!template.subject||!template.body||!template.cta||promo&&!preview&&template.status!=="published")throw Error("template_unavailable");
 if(!promo&&/(?:\$\s*\d|\b\d+(?:[.,]\d+)?\s*(?:USD|dollars|dólares|%))/i.test([template.subject,template.body,template.preheader,template.cta].join(" ")))throw Error("template_unavailable");
 if((promo||drop)&&!await verifyLegacyArt(template.image_url,http,assets))throw Error("image_unavailable");
 const unsubToken=preview?null:(await query("select public.pp_marketing_token($1::uuid,$2::text) as token",[j.subscriber_id,"unsubscribe"])).rows?.[0]?.token;
 if(!preview&&(typeof unsubToken!=="string"||!/[a-f0-9-]{36}\.[A-Za-z0-9_-]{43}$/.test(unsubToken)))throw Error("template_unavailable");
 const address=await setting(query,"pp_marketing_mailing_address");
 if(typeof address!=="string"||address.trim().length<10)throw Error("template_unavailable");
 const optout=preview?site:landing+"#unsubscribe="+unsubToken+"&lang="+(es?"es":"en");
 const target=(creative||buyer)?{confirm:{query:"view=collections",art:"welcome"},day1:{query:"view=collections",art:"mix"},day3:{query:"view=mix",art:"mix"},day6:{query:"collection=functional-planning",art:"planning"},day10:{query:"view=collections",art:"discover"}}:{confirm:{query:"view=collections",art:"welcome"},day1:{query:"collection=fitness",art:"fitness"},day3:{query:"view=mix",art:"mix"},day6:{query:"collection=functional-planning",art:"planning"},day10:{query:"view=collections",art:"discover"}};
 const featuredPack=drop&&typeof dropSnapshot?.featured_pack==="string"&&/^[a-z0-9][a-z0-9_-]{0,160}$/.test(dropSnapshot.featured_pack)?dropSnapshot.featured_pack:"";
 const selected=drop?{query:featuredPack?"featured_pack="+encodeURIComponent(featuredPack):"view=new",art:"discover"}:promo?{query:"view=mix",art:"mix"}:target[step];if(!selected)throw Error("invalid_step");
 const shop=site+"?lang="+(es?"es":"en")+"&"+selected.query+"&utm_source=pop_peel_email&utm_medium=email&utm_campaign="+(drop?"new_":promo?"promotion_":"welcome_")+step+(drop?(featuredPack?"#books":"#all"):"");
 const directArt=(drop&&canonicalDropArt(template.image_url)||typeof template.image_url==="string"&&/^https:\/\/pop-peel-previews\.thelaunchera\.workers\.dev\/marketing\/email\/[a-f0-9]{64}\.png$/.test(template.image_url))?template.image_url:"";if((promo||drop)&&!directArt)throw Error("marketing_image_required");// Evergreen mail uses the R2 image chosen in Studio. The public store cover is only a safe fallback until an owner uploads a campaign-specific R2 image; no Supabase Storage/Edge image dependency.
 const visualKey=(drop?"sticker-drop":promo?"promo-day"+promoDays[step]:(buyer?"buyer":creative?"creative":"subscriber")+"-day"+(first?0:days[step]))+"-"+(es?"es":"en");
 const visuals=await emailVisuals(query,visualKey);
 const art=drop&&directArt?directArt:visuals.hero+(directArt&&!visuals.hero.includes('/file/')?"&source="+encodeURIComponent(directArt):"");
 let body=String(template.body), label=String(template.cta), link=shop;
 if(first){link=shop;} // Until collection click tracking is installed, the day-6 draft is general, not personalized.
 if(first&&!creative&&!buyer&&!preview){
  const accessToken=(await query("select public.pp_marketing_token($1::uuid,$2::text) as token",[j.subscriber_id,"access"])).rows?.[0]?.token;
  if(typeof accessToken!=="string"||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.[A-Za-z0-9_-]{43}$/.test(accessToken))throw Error("verification_token_unavailable");
  link=landing+"#access="+accessToken+"&lang="+(es?"es":"en");
  label=es?"Confirmar y descargar":"Confirm & download";
 }
 if(first&&(creative||buyer)&&!preview){
  const verifyToken=(await query("select public.pp_marketing_token($1::uuid,$2::text) as token",[j.subscriber_id,"verify"])).rows?.[0]?.token;
  if(typeof verifyToken!=="string"||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.[A-Za-z0-9_-]{43}$/.test(verifyToken))throw Error("verification_token_unavailable");
  link=landing+"#verify="+verifyToken+"&lang="+(es?"es":"en");
  label=es?"Verificar mi correo":"Verify my email";
 }
 const footer=preview?(es?"Vista previa — sin cancelar suscripción":"Preview — no unsubscribe action"):es?"Cancelar suscripción":"Unsubscribe from emails", note=s.source==="buyer-opt-in"?(es?"Recibiste este mensaje porque aceptaste recibir novedades de Pop & Peel Studio al comprar.":"You received this message because you opted in to Pop & Peel Studio updates at checkout."):creative?(es?"Recibiste este mensaje porque solicitaste un recurso gratuito y aceptaste recibir novedades de Pop & Peel Studio.":"You received this message because you requested a free resource and opted in to Pop & Peel Studio updates."):(es?"Recibiste este mensaje porque solicitaste el pack de Pop & Peel.":"You received this message because you requested the Pop & Peel pack.");
 const heading=esc(promo?(template.title||template.subject):template.subject), preheader=esc(template.preheader||""), featured=drop?(es?"NUEVOS STICKERS":"NEW STICKER DROPS"):(creative||buyer)?(es?"UN DETALLE CREATIVO":"A LITTLE CREATIVE PICK"):(es?"EL STICKER DE HOY":"TODAY’S STICKER"), alt=drop?(es?"Novedades de Pop & Peel Studio":"Pop & Peel Studio new arrivals"):(creative||buyer)?(es?"Vista creativa de Pop & Peel":"Pop & Peel creative preview"):(es?"Diseño de muestra de Pop & Peel, protegido":"Protected Pop & Peel sticker preview");
 const paragraphs=(body+(promo&&template.signature?"\n\n"+template.signature:"")).split(/\n\n+/).map(p=>'<p style="margin:0 0 15px;line-height:1.65;text-align:left;font-size:16px;color:#30282b">'+esc(p).replace(/\n/g,"<br>")+'</p>').join("");
 const html='<div style="display:none;max-height:0;overflow:hidden;opacity:0">'+preheader+'</div><table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#FBE9E8" style="background:#FBE9E8;font-family:Arial,sans-serif"><tr><td align="center" style="padding:20px 8px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#FFF8EF" style="max-width:560px;background:#FFF8EF;border-radius:22px;overflow:hidden"><tr><td align="center" style="padding:23px 18px 12px"><img src="'+esc(visuals.logo)+'" width="150" alt="Pop &amp; Peel Studio" style="display:block;width:150px;max-width:100%;height:auto"><h1 style="font-size:28px;line-height:1.18;letter-spacing:-.5px;color:#3C2530;margin:22px 0 4px">'+heading+'</h1></td></tr><tr><td align="center" style="padding:10px 18px 20px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#F2D4D9" style="background:#F2D4D9;border-radius:18px;max-width:360px"><tr><td align="center" style="padding:12px 10px 10px"><p style="font-size:10px;font-weight:bold;letter-spacing:2px;color:#79425C;margin:0 0 7px">'+featured+'</p><a href="'+esc(link)+'" style="text-decoration:none"><img src="'+esc(art)+'" width="320" height="320" alt="'+alt+'" style="display:block;width:100%;max-width:320px;height:auto;border-radius:12px;border:0"></a></td></tr></table></td></tr><tr><td style="padding:0 26px">'+paragraphs+'</td></tr><tr><td align="center" style="padding:8px 24px 28px"><table role="presentation" cellspacing="0" cellpadding="0"><tr><td bgcolor="#79425C" style="background:#79425C;border-radius:30px"><a href="'+esc(link)+'" style="display:block;padding:15px 24px;color:#FFFFFF;font-size:15px;font-weight:bold;text-decoration:none;border-radius:30px">'+esc(label)+'</a></td></tr></table></td></tr><tr><td align="center" style="border-top:1px solid #EAD7D3;padding:20px 24px;color:#635D56;font-size:12px;line-height:1.65">'+esc(note)+'<br>Pop &amp; Peel Studio · '+esc(address)+'<table role="presentation" cellspacing="0" cellpadding="0" align="center" style="margin:14px auto 0"><tr><td align="center" bgcolor="#FFF8EF" style="border:1px solid #79425C;border-radius:12px;background:#FFF8EF"><a href="'+esc(optout)+'" style="display:block;padding:13px 18px;color:#79425C;font-size:14px;line-height:20px;font-weight:bold;text-decoration:underline;border-radius:12px">'+footer+'</a></td></tr></table></td></tr></table></td></tr></table>';
 return {from:"Pop & Peel Studio <hello@thelaunchera.com>",to:[s.email],subject:template.subject,html,text:body+"\n"+label+": "+link+"\n"+footer+": "+optout+"\nPop & Peel Studio · "+address,reply_to:"hello@thelaunchera.com",headers:preview?{}:{"List-Unsubscribe":"<"+endpoint+"?token="+encodeURIComponent(unsubToken)+">","List-Unsubscribe-Post":"List-Unsubscribe=One-Click"}};
}
export async function runMarketingCampaigns(env,{queryFactory=createPopPeelNeonQuery,send=workerFetch,http=workerFetch}={}){
 if(env.PP_NEON_TARGET!=="production"||env.PP_MARKETING_CAMPAIGNS_ENABLED!=="true"||!/^re_/.test(env.RESEND_API_KEY||""))return {enabled:false};
 const q=queryFactory(env),state=await readiness(q);if(!ready(state))return {enabled:false};
 await q("select public.pp_marketing_reconcile()");
 const result={enabled:true,sent:0,skipped:0,review:0};
 const drop=await setting(q,"pop_peel_sticker_drop_campaign");
 const dropReady=drop?.status==="active"&&drop.send_enabled===true&&(await Promise.all(["en","es"].map(l=>verifyLegacyArt(dropArt(drop,l),http,env.ASSETS)))).every(Boolean);
 if(dropReady)await q("select public.pp_marketing_prepare_drop()");
 for(const [kind,limit] of [["sequence",10],["drop",5]]){
  if(kind==="drop"&&!dropReady)continue;
  for(let i=0;i<limit;i++){
   const j=await read(q,"select public.pp_marketing_claim($1::text) as data",[kind]);
   if(!j)break;if(j.skipped){result.skipped++;continue}
   let provider=null,reason="provider_unconfirmed";
   try{
    const doc=await renderMarketing(q,j,{http,assets:env.ASSETS});
    const auth=(await q("select public.pp_marketing_authorize($1::uuid,$2::text) as ok",[j.id,kind])).rows?.[0]?.ok===true;
    if(!auth)reason="not_authorized";
    else {
     const response=await bounded(send,"https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+env.RESEND_API_KEY,"Content-Type":"application/json","Idempotency-Key":"pop-peel-email-"+j.id},body:JSON.stringify(doc)},20000,async r=>({ok:r.ok,status:r.status,data:await r.json().catch(()=>null)}));
     if(response.ok&&typeof response.data?.id==="string"&&/^[A-Za-z0-9_-]{8,128}$/.test(response.data.id))provider=response.data.id;else diagnostic("campaign_provider",{status:response.status});
    }
   }catch(e){if(["template_unavailable","image_unavailable"].includes(e?.message))reason=e.message}
   const done=await q("select public.pp_marketing_finish($1::uuid,$2::text,$3::text,$4::text) as ok",[j.id,kind,provider,provider?null:reason]);
   if(done.rows?.[0]?.ok!==true)throw Error("marketing_receipt");
   if(provider)result.sent++;else result.review++;
  }
 }
 return result;
}
// Public unsubscribe endpoint supports old signed tokens without exposing signing secret.
export async function handleMarketingUnsubscribe(request,env,{queryFactory=createPopPeelNeonQuery}={}){
 const u=new URL(request.url);if(u.pathname!=="/marketing/unsubscribe")return null;
 const headers={"Cache-Control":"no-store","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff","Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"POST,OPTIONS","Access-Control-Allow-Headers":"Content-Type"};
 const out=(body,status=200)=>Response.json(body,{status,headers});
 if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(request.method!=="POST")return out({error:"method"},405);
 if(env.PP_NEON_TARGET!=="production")return out({error:"unavailable"},503);
 let token=u.searchParams.get("token");
 try{
  const raw=await request.text();if(raw.length>512)return out({error:"invalid"},400);
  if(token){if(new URLSearchParams(raw).get("List-Unsubscribe")!=="One-Click")return out({error:"invalid"},400)}
  else {if(request.headers.get("Origin")!==origin)return out({error:"forbidden"},403);token=JSON.parse(raw).token}
  if(typeof token!=="string"||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.[A-Za-z0-9_-]{43}$/.test(token))return out({error:"invalid"},400);
  const q=queryFactory(env);
  const bridge=request.headers.get("X-Pop-Peel-Worker");
  if(bridge!==null){
   if(bridge.length!==72||!u.searchParams.has("token"))return out({error:"forbidden"},403);
   const status=(await q("select public.pp_marketing_legacy_optout($1::text,$2::text) as state",[token,bridge])).rows?.[0]?.state;
   return status==="mirrored"||status==="legacy_only"?out({ok:true,state:status}):out({error:"forbidden"},403);
  }
  // Opt-out must remain available even while promotional sending is paused.
  if((await readiness(q))?.signing_ready!==true)return out({error:"unavailable"},503);
  const ok=(await q("select public.pp_marketing_unsubscribe($1::text) as ok",[token])).rows?.[0]?.ok===true;
  return ok?out({ok:true}):out({error:"invalid"},400);
 }catch{return out({error:"unavailable"},503)}
}

export async function handleMarketingHealth(request,env,{authorize=authenticatedAdmin,queryFactory=createPopPeelNeonQuery}={}){
 const headers={"Cache-Control":"private, no-store","Vary":"Origin","Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"GET, OPTIONS","Access-Control-Allow-Headers":"Authorization, Content-Type"};
 const reply=(data,status=200)=>Response.json(data,{status,headers});
 if(request.headers.get("Origin")!==origin)return reply({error:"forbidden"},403);
 if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(request.method!=="GET")return reply({error:"method"},405);
 if(env.PP_NEON_TARGET!=="production")return reply({error:"unavailable"},503);
 try{
  if(!await authorize(request,undefined,env,queryFactory))return reply({error:"forbidden"},403);
  const state=await readiness(queryFactory(env));
  if(typeof state?.enabled!=="boolean"||typeof state.address_ready!=="boolean"||typeof state.signing_ready!=="boolean")return reply({error:"unavailable"},503);
  return reply({ok:true,provider_configured:/^re_/.test(env.RESEND_API_KEY||""),preview_configured:typeof env.PP_MARKETING_PREVIEW_EMAIL==="string"&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(env.PP_MARKETING_PREVIEW_EMAIL),address_ready:state.address_ready,signing_ready:state.signing_ready,worker_enabled:env.PP_MARKETING_CAMPAIGNS_ENABLED==="true",database_enabled:state.enabled});
 }catch{return reply({error:"unavailable"},503)}
}
export async function handleMarketingOwnerPreview(request,env,{authorize=authenticatedAdmin,queryFactory=createPopPeelNeonQuery,send=(url,options)=>globalThis.fetch(url,options),http=(url,options)=>globalThis.fetch(url,options)}={}){
 const headers={"Cache-Control":"no-store","Vary":"Origin","Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"Authorization, Content-Type"};
 const reply=(data,status=200)=>Response.json(data,{status,headers});
 if(request.headers.get("Origin")!==origin)return reply({error:"forbidden"},403);
 if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(request.method!=="POST")return reply({error:"method"},405);
 if(env.PP_NEON_TARGET!=="production")return reply({error:"unavailable"},503);
 try{
  if(!await authorize(request,undefined,env,queryFactory))return reply({error:"forbidden"},403);
  const recipient=env.PP_MARKETING_PREVIEW_EMAIL;
  if(typeof recipient!=="string"||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)||!/^re_/.test(env.RESEND_API_KEY||""))return reply({error:"unavailable"},503);
  const raw=await request.text();if(raw.length>1024)return reply({error:"invalid"},400);
  const d=JSON.parse(raw);
  if(!d||Object.keys(d).some(k=>!["family","language","step","batch"].includes(k))||!["subscriber","buyer","creative","promo","drop"].includes(d.family)||!["en","es"].includes(d.language)||!(/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(d.batch||""))||!(d.family==="drop"?d.step==="sticker_drop":d.family==="promo"?Object.hasOwn(promoDays,d.step):["confirm",...Object.keys(days)].includes(d.step)))return reply({error:"invalid"},400);
  const q=queryFactory(env);
  const snapshot=d.family==="drop"?await setting(q,"pop_peel_sticker_drop_campaign"):undefined;
  const doc=await renderMarketing(q,{email:recipient,language:d.language,step:d.step,snapshot,source:d.family==="buyer"?"buyer-opt-in":d.family==="creative"?"creative-freebie":"starter-freebie"},{http,preview:true,assets:env.ASSETS});
  doc.subject="[Preview] "+doc.subject;
  const payload=JSON.stringify(doc),idempotencyKey="pp-owner-preview-"+d.batch+"-"+d.family+"-"+d.language+"-"+d.step;
  let receipt=null;
  // The same batch, body and provider idempotency key are safe to retry once
  // when a network failure obscures the first response. Never retry a 4xx.
  for(let attempt=0;attempt<2;attempt++){
   let response;
   try{response=await bounded(send,"https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+env.RESEND_API_KEY,"Content-Type":"application/json","Idempotency-Key":idempotencyKey},body:payload},15000,async r=>({ok:r.ok,status:r.status,data:await r.json().catch(()=>null)}))}
   catch(e){diagnostic("preview_transport",{attempt:attempt+1,kind:transportKind(e)});continue}
   if(!response.ok)diagnostic("preview_provider",{attempt:attempt+1,status:response.status});
   if(response.status>=300&&response.status<500)return reply({error:"provider_unconfirmed"},502);
   if(!response.ok)continue;
   const data=response.data;
   if(typeof data?.id==="string"&&/^[A-Za-z0-9_-]{8,128}$/.test(data.id)){receipt=data.id;break}
  }
  return receipt?reply({accepted:true,id:receipt}):reply({error:"provider_unconfirmed"},502);
 }catch(e){const reason=["template_unavailable","image_unavailable","marketing_image_required","invalid_step"].includes(e?.message)?e.message:"unavailable";diagnostic("preview_handler_failure",{kind:transportKind(e),reason});return reply({error:reason},503)}
}
