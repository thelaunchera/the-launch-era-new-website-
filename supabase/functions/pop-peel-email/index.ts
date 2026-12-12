import { freebieDownloads } from "../_shared/pop-peel-freebie-download.ts";

const project=Deno.env.get("SUPABASE_URL")||"", service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"", secret=Deno.env.get("POP_PEEL_ACCESS_SECRET")||"", resend=(Deno.env.get("RESEND_API_KEY")||"").trim(), address=(Deno.env.get("POP_PEEL_MAILING_ADDRESS")||"").trim();
const origin="https://thelaunchera.com", endpoint=project+"/functions/v1/pop-peel-email", site=origin+"/pop-and-peel/", landing=site+"email/";
const cors={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"content-type, authorization, apikey, x-client-info","Cache-Control":"no-store","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"};
const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json"}});
const enc=new TextEncoder(), uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, mac=/^[A-Za-z0-9_-]{43}$/;
const headers={apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"};
async function db(path:string,method="GET",body?:unknown,prefer="return=representation"){const r=await fetch(project+"/rest/v1/"+path,{method,headers:{...headers,Prefer:prefer},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error("db_"+r.status);const text=await r.text();return text?JSON.parse(text):[];}
const eq=(v:string)=>encodeURIComponent(v);
async function signingSecret(){const row=(await db("shop_email_worker_config?select=signing_secret&id=eq.true"))[0];return typeof row?.signing_secret==="string"?row.signing_secret:"";}
async function setting(key:string){return (await db("studio_settings?select=value&key=eq."+eq(key)))[0]?.value;}
async function admin(req:Request){const auth=req.headers.get("authorization")||"";if(!auth.startsWith("Bearer "))return false;const r=await fetch(project+"/auth/v1/user",{headers:{apikey:service,Authorization:auth},signal:AbortSignal.timeout(10000)});if(!r.ok)return false;const u=await r.json();return uuid.test(u.id||"")&&(await db("studio_admins?select=user_id&user_id=eq."+u.id)).length===1;}
async function token(id:string,scope:string){const secret=await signingSecret();if(secret.length<32)throw Error("token_secret_missing");const k=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);const b=await crypto.subtle.sign("HMAC",k,enc.encode("pop-peel-email-v1:"+scope+":"+id));return id+"."+btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");}
async function validToken(value:unknown,scope:string){if(typeof value!=="string")return null;const [id,sig,extra]=value.split(".");if(extra!==undefined||!uuid.test(id||"")||!mac.test(sig||""))return null;const expected=await token(id,scope);let diff=expected.length^value.length;for(let i=0;i<expected.length;i++)diff|=expected.charCodeAt(i)^value.charCodeAt(i);return diff===0?id:null;}
async function subscriber(id:string){return (await db("shop_subscribers?select=id,email,language,consent_at,email_verified_at,unsubscribed_at,source&id=eq."+id))[0];}
async function purchased(email:string){const customers=await db("customers?select=id&email=ilike."+eq(email.replace(/[\\%_]/g,"\\$&")));if(!customers.length)return false;const ids=customers.map((c:any)=>c.id).filter((id:string)=>uuid.test(id));if(!ids.length)return false;return (await db("orders?select=id&customer_id=in.("+ids.join(",")+")&status=in.(paid,fulfilled)&is_test=eq.false&limit=1")).length>0;}
async function files(){const rows=await db("shop_freebie_members?select=public_id,shop_catalog!inner(public_id,title,storage_path,original_verified,sale_enabled,published)");const assets=rows.map((r:any)=>r.shop_catalog).filter((a:any)=>a.original_verified&&a.sale_enabled&&a.published&&/^catalog\/[a-zA-Z0-9_-]+\.png$/.test(a.storage_path||""));if(assets.length!==5)throw Error("freebie_unavailable");return freebieDownloads(project,assets,await signingSecret());}
const esc=(x:unknown)=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]||c));
const days:Record<string,number>={day1:1,day3:3,day6:6,day10:10};
const promoDays:Record<string,number>={promo14:14,promo18:18,promo23:23,promo30:30};
async function promoOfferValid(){const plans=await setting("pop_peel_discount_plans");return Array.isArray(plans)&&plans.some((p:any)=>p.code==="PEEL50PLUS"&&p.status==="active"&&p.voided===false&&p.scope==="singles_over_50"&&Number(p.amount)===20&&p.stackable===false&&p.end==null&&p.max_uses==null&&typeof p.start==="string"&&p.start<=new Date().toISOString().slice(0,10));}
async function promoActive(){const c=await setting("pop_peel_promo_email_campaign");return c?.status==="active"&&c.send_enabled===true&&await promoOfferValid();}
async function enroll(s:any){if(s.unsubscribed_at||!s.email_verified_at)return;const start=Date.parse(s.email_verified_at);const rows=Object.entries(days).map(([step,d])=>({subscriber_id:s.id,step,due_at:new Date(start+d*86400000).toISOString()}));await db("shop_email_jobs?on_conflict=subscriber_id,step","POST",rows,"resolution=ignore-duplicates,return=minimal");}
async function confirm(id:string){const s=await subscriber(id);if(!s||s.unsubscribed_at||s.source!=="starter-freebie")return false;if(!s.email_verified_at)await db("shop_subscribers?id=eq."+id+"&email_verified_at=is.null&unsubscribed_at=is.null","PATCH",{email_verified_at:new Date().toISOString()});const latest=await subscriber(id);if(!latest?.email_verified_at||latest.unsubscribed_at)return false;await enroll(latest);return true;}
async function unsubscribe(id:string){await db("shop_subscribers?id=eq."+id+"&unsubscribed_at=is.null","PATCH",{unsubscribed_at:new Date().toISOString()});await db("shop_email_jobs?subscriber_id=eq."+id+"&status=eq.queued","PATCH",{status:"skipped",reason:"unsubscribed"});return true;}
async function mail(s:any,step:string,jobid:string,test=false,dropSnapshot?:any){
 const es=s.language==="es", first=step==="confirm", creative=s.source==="creative-freebie", buyer=s.source==="buyer-opt-in";const promo=Object.hasOwn(promoDays,step);const drop=step==="sticker_drop";const template=drop?{...dropSnapshot?.[es?"es":"en"],image_url:dropSnapshot?.image_url}:await setting("pop_peel_"+(promo?"promo_email_draft_":buyer?"buyer_email_draft_":creative?"creative_email_draft_":"email_draft_")+(promo?promoDays[step]:first?0:days[step])+"_"+(es?"es":"en"));if(promo&&!await promoOfferValid())throw Error("promo_offer_invalid");if(promo&&!test&&template?.status!=="published")throw Error("promo_not_published");
 if(!template||!template.subject||!template.body)throw Error("missing_template");
 if(!promo&&/(?:\$\s*\d|\b\d+(?:[.,]\d+)?\s*(?:USD|dollars|dólares|%))/i.test([template.subject,template.body,template.preheader,template.cta].join(" ")))throw Error("evergreen_offer_requires_separate_campaign");
 const preview=test&&uuid.test(s.id||"");const day=new Date().toISOString().slice(0,10);
 const actionToken=preview?await token(s.id,"owner-preview-access:"+day):test?"":await token(s.id,"access"), unsubToken=preview?await token(s.id,"owner-preview-unsubscribe:"+day):test?"":await token(s.id,"unsubscribe");
 const access=landing+"#access="+actionToken+"&lang="+(es?"es":"en"), optout=landing+"#unsubscribe="+unsubToken+"&lang="+(es?"es":"en");
 const target:Record<string,{query:string,art:string}>=(creative||buyer)?{confirm:{query:"view=collections",art:"welcome"},day1:{query:"view=collections",art:"mix"},day3:{query:"view=mix",art:"mix"},day6:{query:"collection=functional-planning",art:"planning"},day10:{query:"view=collections",art:"discover"}}:{confirm:{query:"view=collections",art:"welcome"},day1:{query:"collection=fitness",art:"fitness"},day3:{query:"view=mix",art:"mix"},day6:{query:"collection=functional-planning",art:"planning"},day10:{query:"view=collections",art:"discover"}};
 const featuredPack=drop&&typeof dropSnapshot?.featured_pack==="string"&&/^[a-z0-9][a-z0-9_-]{0,160}$/.test(dropSnapshot.featured_pack)?dropSnapshot.featured_pack:"";
 const selected=drop?{query:featuredPack?"featured_pack="+encodeURIComponent(featuredPack):"view=new",art:"discover"}:promo?{query:"view=mix",art:"mix"}:target[step];if(!selected)throw Error("invalid_step");
 const shop=site+"?lang="+(es?"es":"en")+"&"+selected.query+"&utm_source=pop_peel_email&utm_medium=email&utm_campaign="+(drop?"new_":promo?"promotion_":"welcome_")+step+(drop?(featuredPack?"#books":"#all"):"");
 const directArt=typeof template.image_url==="string"&&/^https:\/\/pop-peel-previews\.thelaunchera\.workers\.dev\/marketing\/email\/[a-f0-9]{64}\.png$/.test(template.image_url)?template.image_url:"";if((promo||drop)&&!directArt)throw Error("marketing_image_required");// Evergreen mail uses the R2 image chosen in Studio. The public store cover is only a safe fallback until an owner uploads a campaign-specific R2 image; no Supabase Storage/Edge image dependency.
 const visualKey=(drop?"sticker-drop":promo?"promo-day"+promoDays[step]:(buyer?"buyer":creative?"creative":"subscriber")+"-day"+(first?0:days[step]))+"-"+(es?"es":"en");
 const visualBase="https://downloads.thelaunchera.com/email-visuals/"+visualKey;
 const art=visualBase+"/hero?v=20261212"+(directArt?"&source="+encodeURIComponent(directArt):"");
 let body=String(template.body), label=String(template.cta), link=shop;
 if(first){link=shop;} // Until collection click tracking is installed, the day-6 draft is general, not personalized.
 const footer=es?"Cancelar suscripción":"Unsubscribe", note=s.source==="buyer-opt-in"?(es?"Recibiste este mensaje porque aceptaste recibir novedades de Pop & Peel Studio al comprar.":"You received this message because you opted in to Pop & Peel Studio updates at checkout."):creative?(es?"Recibiste este mensaje porque solicitaste un recurso gratuito y aceptaste recibir novedades de Pop & Peel Studio.":"You received this message because you requested a free resource and opted in to Pop & Peel Studio updates."):(es?"Recibiste este mensaje porque solicitaste el pack de Pop & Peel.":"You received this message because you requested the Pop & Peel pack.");
 const heading=esc(promo?(template.title||template.subject):template.subject), preheader=esc(template.preheader||""), featured=drop?(es?"NUEVOS STICKERS":"NEW STICKER DROPS"):(creative||buyer)?(es?"UN DETALLE CREATIVO":"A LITTLE CREATIVE PICK"):(es?"EL STICKER DE HOY":"TODAY’S STICKER"), alt=drop?(es?"Novedades de Pop & Peel Studio":"Pop & Peel Studio new arrivals"):(creative||buyer)?(es?"Vista creativa de Pop & Peel":"Pop & Peel creative preview"):(es?"Diseño de muestra de Pop & Peel, protegido":"Protected Pop & Peel sticker preview");
 const paragraphs=(body+(promo&&template.signature?"\n\n"+template.signature:"")).split(/\n\n+/).map(p=>'<p style="margin:0 0 15px;line-height:1.65;text-align:left;font-size:16px;color:#30282b">'+esc(p).replace(/\n/g,"<br>")+'</p>').join("");
 const html='<div style="display:none;max-height:0;overflow:hidden;opacity:0">'+preheader+'</div><table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#FBE9E8" style="background:#FBE9E8;font-family:Arial,sans-serif"><tr><td align="center" style="padding:20px 8px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#FFF8EF" style="max-width:560px;background:#FFF8EF;border-radius:22px;overflow:hidden"><tr><td align="center" style="padding:23px 18px 12px"><img src="'+esc(visualBase+"/logo?v=20261212")+'" width="150" alt="Pop &amp; Peel Studio" style="display:block;width:150px;max-width:100%;height:auto"><h1 style="font-size:28px;line-height:1.18;letter-spacing:-.5px;color:#3C2530;margin:22px 0 4px">'+heading+'</h1></td></tr><tr><td align="center" style="padding:10px 18px 20px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#F2D4D9" style="background:#F2D4D9;border-radius:18px;max-width:360px"><tr><td align="center" style="padding:12px 10px 10px"><p style="font-size:10px;font-weight:bold;letter-spacing:2px;color:#79425C;margin:0 0 7px">'+featured+'</p><a href="'+esc(link)+'" style="text-decoration:none"><img src="'+esc(art)+'" width="320" height="320" alt="'+alt+'" style="display:block;width:100%;max-width:320px;height:auto;border-radius:12px;border:0"></a></td></tr></table></td></tr><tr><td style="padding:0 26px">'+paragraphs+'</td></tr><tr><td align="center" style="padding:8px 24px 28px"><table role="presentation" cellspacing="0" cellpadding="0"><tr><td bgcolor="#79425C" style="background:#79425C;border-radius:30px"><a href="'+esc(link)+'" style="display:block;padding:15px 24px;color:#FFFFFF;font-size:15px;font-weight:bold;text-decoration:none;border-radius:30px">'+esc(label)+'</a></td></tr></table></td></tr><tr><td align="center" style="border-top:1px solid #EAD7D3;padding:20px 24px;color:#635D56;font-size:12px;line-height:1.65">'+esc(note)+'<br>Pop &amp; Peel Studio · '+esc(address)+'<br><a href="'+esc(optout)+'" style="color:#79425C;text-decoration:underline">'+footer+'</a></td></tr></table></td></tr></table>';
 const payload:any={from:"Pop & Peel Studio <hello@thelaunchera.com>",to:[s.email],subject:(test?"[TEST] ":"")+template.subject,html,text:body+"\n"+label+": "+link+"\n"+footer+": "+optout+"\nPop & Peel Studio · "+address,reply_to:"hello@thelaunchera.com"};
 if(!test)payload.headers={"List-Unsubscribe":"<"+endpoint+"?action=unsubscribe&token="+unsubToken+">","List-Unsubscribe-Post":"List-Unsubscribe=One-Click"};
 const r=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+resend,"Content-Type":"application/json","Idempotency-Key":"pop-peel-email-"+jobid},body:JSON.stringify(payload),signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error("provider_"+r.status);const data=await r.json();if(typeof data.id!=="string")throw Error("provider_missing_id");return data.id;
}
async function reconcilePromotions(dryRun=false){let candidates=0;const now=Date.now();const cutoff=new Date(now-30*86400000).toISOString();let offset=0;for(;;){const rows=await db("shop_email_jobs?select=subscriber_id,sent_at,shop_subscribers!inner(id,source,consent_at,unsubscribed_at)&step=eq.confirm&status=eq.sent&sent_at=gt."+eq(cutoff)+"&shop_subscribers.consent_at=not.is.null&shop_subscribers.unsubscribed_at=is.null&shop_subscribers.source=in.(starter-freebie,creative-freebie,buyer-opt-in)&order=id.asc&limit=100&offset="+offset);if(!rows.length)break;const pending=rows.flatMap((r:any)=>Object.entries(promoDays).map(([step,d])=>({subscriber_id:r.subscriber_id,step,due_at:new Date(Date.parse(r.sent_at)+d*86400000).toISOString()})).filter(x=>Date.parse(x.due_at)>now));candidates+=pending.length;if(!dryRun&&pending.length)await db("shop_email_jobs?on_conflict=subscriber_id,step","POST",pending,"resolution=ignore-duplicates,return=minimal");if(rows.length<100)break;offset+=rows.length;}return {candidates,dryRun};}
async function worker(){const cfg=await setting("pop_peel_email_campaign");const welcomeActive=cfg?.send_enabled===true&&cfg?.status==="active",promotionActive=await promoActive();if(!welcomeActive&&!promotionActive)return {paused:true};if(!resend||!address||(await signingSecret()).length<32)return {configured:false};if(promotionActive)await reconcilePromotions();const now=new Date().toISOString(),jobs=await db("shop_email_jobs?select=id,subscriber_id,step&status=eq.queued&step=in.("+[...(welcomeActive?["confirm",...Object.keys(days)]:[]),...(promotionActive?Object.keys(promoDays):[])].join(",")+")&due_at=lte."+eq(now)+"&order=due_at.asc&limit=10");let sent=0,skipped=0,review=0;
 for(const job of jobs){const claimed=await db("shop_email_jobs?id=eq."+job.id+"&status=eq.queued","PATCH",{status:"sending"});if(!claimed.length)continue;
 try{const s=await subscriber(job.subscriber_id),cfg=await setting("pop_peel_email_campaign");const promo=Object.hasOwn(promoDays,job.step);if(promo?!await promoActive():cfg?.send_enabled!==true||cfg?.status!=="active"){await db("shop_email_jobs?id=eq."+job.id,"PATCH",{status:"queued"});continue;}
 if(!s||s.unsubscribed_at||!s.consent_at||!["starter-freebie","creative-freebie","buyer-opt-in"].includes(s.source)){await db("shop_email_jobs?id=eq."+job.id,"PATCH",{status:"skipped",reason:"not_eligible"});skipped++;continue;}
 if(job.step!=="confirm"){const welcome=(await db("shop_email_jobs?subscriber_id=eq."+s.id+"&step=eq.confirm&select=status"))[0];if(welcome?.status!=="sent"){await db("shop_email_jobs?id=eq."+job.id,"PATCH",{status:"skipped",reason:"welcome_not_sent"});skipped++;continue;}}if(promo){const row=(await db("shop_email_jobs?id=eq."+job.id+"&select=due_at"))[0];if(!row||Date.now()-Date.parse(row.due_at)>86400000){await db("shop_email_jobs?id=eq."+job.id,"PATCH",{status:"skipped",reason:"promo_expired"});skipped++;continue;}}const id=await mail(s,job.step,job.id);const now=new Date().toISOString();await db("shop_email_jobs?id=eq."+job.id,"PATCH",{status:"sent",provider_id:id,sent_at:now});sent++;if(job.step==="confirm"){const rows=Object.entries({...days,...(await promoActive()?promoDays:{})}).map(([step,d])=>({subscriber_id:s.id,step,due_at:new Date(Date.parse(now)+d*86400000).toISOString()}));await db("shop_email_jobs?on_conflict=subscriber_id,step","POST",rows,"resolution=ignore-duplicates,return=minimal");}
 }catch(e){await db("shop_email_jobs?id=eq."+job.id,"PATCH",{status:"review",reason:e instanceof Error?e.message.slice(0,100):"send_error"});review++;}}
 return {sent,skipped,review};}


async function stickerDropActive(){const cfg=await setting("pop_peel_sticker_drop_campaign");return cfg?.status==="active"&&cfg?.send_enabled===true?cfg:null;}
async function stickerDropImage(url:unknown){if(typeof url!=="string"||!/^https:\/\/pop-peel-previews\.thelaunchera\.workers\.dev\/marketing\/email\/[a-f0-9]{64}\.png$/.test(url))return false;const r=await fetch(url,{headers:{Range:"bytes=0-7"},redirect:"error",signal:AbortSignal.timeout(10000)});if(!r.ok||!r.body)return false;const reader=r.body.getReader();try{const v=(await reader.read()).value;return !!v&&v.length>=8&&[137,80,78,71,13,10,26,10].every((b,i)=>v[i]===b);}finally{await reader.cancel();}}
async function stickerDropWorker(){
 const cfg=await stickerDropActive();if(!cfg)return {paused:true};
 if(!await stickerDropImage(cfg.image_url))return {image_ready:false};
 await db("rpc/pp_prepare_sticker_drop","POST",{});
 const jobs=await db("pp_sticker_drop_deliveries?select=id,subscriber_id,email_key,pp_sticker_drop_editions!inner(template)&status=eq.queued&order=edition_id.asc,id.asc&limit=5");
 let sent=0,skipped=0,review=0;
 for(const job of jobs){
  if(!await stickerDropActive())break;
  const snapshot=job.pp_sticker_drop_editions?.template;
  if(!await stickerDropImage(snapshot?.image_url))break;
  const claimed=await db("pp_sticker_drop_deliveries?id=eq."+job.id+"&status=eq.queued","PATCH",{status:"sending",claimed_at:new Date().toISOString()});if(!claimed.length)continue;
  try{
   if(!await stickerDropActive()){await db("pp_sticker_drop_deliveries?id=eq."+job.id,"PATCH",{status:"queued",claimed_at:null});break;}
   const s=await subscriber(job.subscriber_id);
   const optedOut=(await db("shop_subscribers?select=id&email=ilike."+eq(job.email_key.replace(/[\\%_]/g,"\\async function e2eTest(){"))+"&unsubscribed_at=not.is.null&limit=1")).length>0;
   if(!s||!s.consent_at||s.unsubscribed_at||optedOut||String(s.email).trim().toLowerCase()!==job.email_key||!["starter-freebie","creative-freebie","buyer-opt-in"].includes(s.source)){await db("pp_sticker_drop_deliveries?id=eq."+job.id,"PATCH",{status:"skipped",reason:"not_eligible"});skipped++;continue;}
   const provider=await mail(s,"sticker_drop",job.id,false,snapshot);
   await db("pp_sticker_drop_deliveries?id=eq."+job.id,"PATCH",{status:"sent",provider_id:provider,sent_at:new Date().toISOString()});sent++;
  }catch(e){await db("pp_sticker_drop_deliveries?id=eq."+job.id,"PATCH",{status:"review",reason:e instanceof Error?e.message.slice(0,100):"send_error"});review++;}
 }
 return {sent,skipped,review};
}
async function runAllEmailCampaigns(){const existing=await worker();try{if(!resend||!address||(await signingSecret()).length<32)return {...existing,sticker_drop:{configured:false}};return {...existing,sticker_drop:await stickerDropWorker()};}catch{console.error("sticker drop worker failed");return {...existing,sticker_drop:{error:"review_required"}};}}

async function e2eTest(){
 const cfg=await setting("pop_peel_email_campaign");if(cfg?.send_enabled!==false||!resend||!address)return reply({error:"test_requires_paused_configuration"},409);
 const testEmail="pop-peel-e2e-"+crypto.randomUUID()+"@example.invalid";let id="",stage="signup";const results:Record<string,unknown>={};let error=false;
 const call=async(action:string,t:string)=>{const r=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json",Origin:origin},body:JSON.stringify({action,token:t}),signal:AbortSignal.timeout(20000)});return {status:r.status,data:await r.json()}};
 try{
 const signup=await fetch(project+"/functions/v1/pop-peel-freebie",{method:"POST",headers:{"Content-Type":"application/json",Origin:origin},body:JSON.stringify({email:testEmail,language:"es",consent:true}),signal:AbortSignal.timeout(20000)});const signupData=await signup.json();
 const sub=(await db("shop_subscribers?email=eq."+eq(testEmail)+"&select=id,email,language,consent_at,email_verified_at,unsubscribed_at,source"))[0];id=sub?.id||"";
 if(!signup.ok||signupData.stickers?.length!==5||!uuid.test(id)||sub.email_verified_at||sub.language!=="es")throw Error("signup");
 results.signup=true;
 const jobs=()=>db("shop_email_jobs?subscriber_id=eq."+id+"&select=id,step,status,due_at");
 const initial=await jobs();if(initial.length!==1||initial[0].step!=="confirm"||initial[0].status!=="queued")throw Error("initial_queue");results.initial_queue=true;
 stage="send";const provider=await mail({...sub,email:"delivered@resend.dev"},"confirm",initial[0].id,false);await db("shop_email_jobs?id=eq."+initial[0].id,"PATCH",{status:"sent",provider_id:provider,sent_at:new Date().toISOString()});results.provider_id=provider;
 stage="confirm";const access=await token(id,"access"),unsub=await token(id,"unsubscribe");const denied=await call("download",access);if(denied.status!==403)throw Error("download_without_confirmation");results.preconfirmation_blocked=true;
 const confirmed=await call("confirm",access);if(confirmed.status!==200||confirmed.data.stickers?.length!==5||!(await subscriber(id))?.email_verified_at)throw Error("confirm");results.confirmation=true;
 stage="files";const a=confirmed.data.stickers;const checks=await Promise.all(a.map(async(x:any)=>{const f=await fetch(x.url,{headers:{Range:"bytes=0-7"},signal:AbortSignal.timeout(10000)});if(!f.ok||!f.body)return false;const reader=f.body.getReader();try{const v=(await reader.read()).value;return !!v&&v.length>=8&&[137,80,78,71,13,10,26,10].every((b,i)=>v[i]===b)}finally{await reader.cancel()}}));results.png_files=checks.filter(Boolean).length;if(results.png_files!==5)throw Error("png");
 const refreshed=await call("download",access);if(refreshed.status!==200||refreshed.data.stickers?.length!==5)throw Error("refresh");results.refresh=true;
 stage="sequence";const again=await call("confirm",access);if(again.status!==200)throw Error("repeat_confirm");const all=await jobs(),v=await subscriber(id);const follow=all.filter((x:any)=>x.step!=="confirm");if(all.length!==5||follow.length!==4||follow.some((x:any)=>x.status!=="queued"||Math.abs(Date.parse(x.due_at)-Date.parse(v.email_verified_at)-days[x.step]*86400000)>1000))throw Error("schedule");results.scheduled_days=follow.map((x:any)=>days[x.step]).sort((a:number,b:number)=>a-b);results.no_duplicates=true;
 stage="unsubscribe";const opt=await fetch(endpoint+"?action=unsubscribe&token="+encodeURIComponent(unsub),{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:"List-Unsubscribe=One-Click",signal:AbortSignal.timeout(20000)});if(!opt.ok||!(await subscriber(id))?.unsubscribed_at)throw Error("unsubscribe");const after=await jobs();if(after.filter((x:any)=>x.status==="skipped").length!==4||after.some((x:any)=>x.status==="queued"))throw Error("unsubscribe_queue");results.unsubscribe=true;results.future_emails_cancelled=4;
 const reuse=await call("download",access);results.download_after_unsubscribe=reuse.status===200&&reuse.data.stickers?.length===5;
 }catch{error=true;results.failed_stage=stage}
 finally{try{if(!id){id=(await db("shop_subscribers?email=eq."+eq(testEmail)+"&select=id"))[0]?.id||"";}if(uuid.test(id))await db("shop_subscribers?id=eq."+id+"&email=eq."+eq(testEmail),"DELETE");const remaining=await db("shop_subscribers?email=eq."+eq(testEmail)+"&select=id");results.test_record_removed=remaining.length===0;}catch{results.test_record_removed=false;error=true;}}
 return reply({passed:!error&&results.test_record_removed===true,...results},error?502:200);
}

Deno.serve(async(req)=>{try{if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});if(req.method!=="POST")return reply({error:"method"},405);
 const u=new URL(req.url);if(u.searchParams.get("action")==="unsubscribe"){const body=await req.text();if(body!=="List-Unsubscribe=One-Click")return reply({error:"invalid_request"},400);const id=await validToken(u.searchParams.get("token"),"unsubscribe");if(!id)return reply({error:"invalid_link"},400);await unsubscribe(id);return reply({ok:true});}
 const raw=await req.text();if(raw.length>4096)return reply({error:"invalid_request"},400);const d=JSON.parse(raw);
 if(["confirm","download","unsubscribe"].includes(d.action)){if(req.headers.get("origin")!==origin)return reply({error:"origin"},403);let id=await validToken(d.token,d.action==="unsubscribe"?"unsubscribe":"access");if(!id){const scope=d.action==="unsubscribe"?"owner-preview-unsubscribe:":"owner-preview-access:";let previewId=null;for(const offset of [0,1]){const day=new Date(Date.now()-offset*86400000).toISOString().slice(0,10);previewId=await validToken(d.token,scope+day);if(previewId)break;}if(!previewId)return reply({error:"invalid_link"},400);if(d.action==="unsubscribe")return reply({ok:true,preview:true});return reply({stickers:await files(),preview:true});}if(d.action==="unsubscribe"){await unsubscribe(id);return reply({ok:true});}if(d.action==="confirm"){if(!await confirm(id))return reply({error:"not_eligible"},400);}const s=await subscriber(id);if(!s?.email_verified_at)return reply({error:"confirmation_required"},403);return reply({stickers:await files()});}
 if(d.action==="scheduled_run"||d.action==="scheduled_check"||d.action==="scheduled_test"||d.action==="scheduled_e2e"||d.action==="scheduled_owner_preview"){const supplied=req.headers.get("x-pop-peel-worker")||"";if(supplied.length!==72)return reply({error:"unauthorized"},401);const row=(await db("shop_email_worker_config?select=scheduler_token&id=eq.true"))[0];const expected=row?.scheduler_token||"";let diff=expected.length^supplied.length;for(let i=0;i<expected.length;i++)diff|=expected.charCodeAt(i)^supplied.charCodeAt(i);if(diff!==0||!expected)return reply({error:"unauthorized"},401);if(d.action==="scheduled_check"&&d.promo_dry_run===true){return reply(await reconcilePromotions(true));}if(d.action==="scheduled_owner_preview"){const cfg=await setting("pop_peel_email_campaign");if(!cfg||!resend||!address)return reply({error:"preview_not_configured"},409);if(!uuid.test(d.batch||"")||!["es","en"].includes(d.language)||!["confirm","day1","day3","day6","day10",...Object.keys(promoDays)].includes(d.step))return reply({error:"invalid_preview"},400);try{const id=await mail({id:d.batch,email:"dailinsegura17@gmail.com",language:d.language,source:"buyer-opt-in"},d.step,"preview-"+d.batch+"-"+d.language+"-"+d.step,true);return reply({accepted:true,id,language:d.language,step:d.step});}catch(e){const m=e instanceof Error?e.message:"unknown";return reply({accepted:false,reason:/^(provider_\d+|missing_template|prices_changed|db_\d+)$/.test(m)?m:"preview_failed",language:d.language,step:d.step},502);}}if(d.action==="scheduled_e2e")return await e2eTest();if(d.action==="scheduled_test"){const cfg=await setting("pop_peel_email_campaign");if(cfg?.send_enabled!==false||!resend||!address)return reply({error:"test_requires_paused_configuration"},409);let provider:string;try{provider=await mail({email:"delivered@resend.dev",language:"es"},"confirm",crypto.randomUUID(),true);}catch(e){const m=e instanceof Error?e.message:"unknown";return reply({provider_accepted:false,reason:/^(provider_\d+|provider_missing_id|missing_template|db_\d+)$/.test(m)?m:"test_failed"},502);}const synthetic=crypto.randomUUID();const access=await token(synthetic,"access"),unsub=await token(synthetic,"unsubscribe");const signed=(await validToken(access,"access"))===synthetic&&(await validToken(unsub,"unsubscribe"))===synthetic&&(await validToken(access,"unsubscribe"))===null&&(await validToken(access.slice(0,-1)+(access.endsWith("A")?"B":"A"),"access"))===null;return reply({provider_accepted:true,provider_id:provider,token_checks:signed});}
 if(d.action==="scheduled_check"){const cfg=await setting("pop_peel_email_campaign");const assets=await files();const checks=await Promise.all(assets.map(async(a:any)=>{const r=await fetch(a.url,{method:"GET",headers:{Range:"bytes=0-7"},signal:AbortSignal.timeout(10000)});if(!r.ok)return false;const reader=r.body?.getReader();if(!reader)return false;try{const part=await reader.read();const v=part.value;return !!v&&v.length>=8&&[137,80,78,71,13,10,26,10].every((b,i)=>v[i]===b)}finally{await reader.cancel()}}));return reply({resend_key_present:!!resend,mailing_address_present:!!address,token_secret_present:(await signingSecret()).length>=32,send_enabled:cfg?.send_enabled===true,freebie_png_checks:checks.filter(Boolean).length,freebie_expected:5});}return reply(await runAllEmailCampaigns());}
 if(!await admin(req))return reply({error:"unauthorized"},401);
 if(d.action==="sync_resend_template_image"){
  // Existing transactional Resend templates only; never send or create emails here.
  const allowed=new Set(["pop-peel-postpurchase-day1-en","pop-peel-postpurchase-day1-es","pop-peel-postpurchase-day7-en","pop-peel-postpurchase-day7-es"]);
  const alias=String(d.alias||""),imageUrl=String(d.image_url||"");
  if(!allowed.has(alias))return reply({error:"template_not_allowed"},400);
  if(!await stickerDropImage(imageUrl))return reply({error:"r2_image_not_verified"},422);
  if(!resend)return reply({error:"resend_not_configured"},503);
  const url="https://api.resend.com/templates/"+alias;
  const authHeaders={Authorization:"Bearer "+resend,"Content-Type":"application/json"};
  const current=await fetch(url,{headers:authHeaders,signal:AbortSignal.timeout(12000)});
  if(!current.ok)return reply({error:"resend_template_read_"+current.status},502);
  const existing=await current.json();
  if(existing.status!=="published"||typeof existing.html!=="string")return reply({error:"resend_template_not_published"},409);
  const imagePattern=/<img\b[^>]*\bsrc="(?:https:\/\/ulmjngflopipcradglno\.supabase\.co\/functions\/v1\/pop-peel-email-art\/feature-hd-[^"]+\.jpg|https:\/\/pop-peel-previews\.thelaunchera\.workers\.dev\/marketing\/email\/[a-f0-9]{64}\.png|https:\/\/thelaunchera\.com\/pop-and-peel\/assets\/pop-peel-hero\.png)"/g;
  const matches=[...existing.html.matchAll(imagePattern)];
  if(matches.length!==1)return reply({error:"resend_art_slot_requires_review"},409);
  const oldImageTag=matches[0][0];
  const nextHtml=existing.html.replace(oldImageTag,oldImageTag.replace(/src="[^"]+"/,'src="'+imageUrl+'"'));
  if(nextHtml!==existing.html){
    const update=await fetch(url,{method:"PATCH",headers:authHeaders,body:JSON.stringify({html:nextHtml}),signal:AbortSignal.timeout(16000)});
    if(!update.ok)return reply({error:"resend_template_update_"+update.status},502);
    const publish=await fetch(url+"/publish",{method:"POST",headers:authHeaders,signal:AbortSignal.timeout(16000)});
    if(!publish.ok)return reply({error:"resend_template_publish_"+publish.status},502);
  }
  const verify=await fetch(url,{headers:authHeaders,signal:AbortSignal.timeout(12000)});
  if(!verify.ok)return reply({error:"resend_template_verify_"+verify.status},502);
  const live=await verify.json();
  if(live.status!=="published"||typeof live.html!=="string"||!live.html.includes('src="'+imageUrl+'"'))return reply({error:"resend_template_verification_failed"},502);
  const key="pop_peel_resend_template_art_"+alias;
  await db("studio_settings?on_conflict=key","POST",{key,value:{image_url:imageUrl,alias,verified_at:new Date().toISOString(),status:"published"}},"resolution=merge-duplicates,return=representation");
  if((await setting(key))?.image_url!==imageUrl)return reply({error:"studio_image_confirmation_failed"},502);
  return reply({ok:true,alias,image_url:imageUrl,published:true});
 }
 if(d.action==="welcome_owner_preview"){
  if(!["es","en"].includes(d.language)||!["confirm",...Object.keys(days)].includes(d.step)||!uuid.test(d.batch||""))return reply({error:"invalid_preview"},400);
  if(!resend||!address||(await signingSecret()).length<32)return reply({error:"configuration_incomplete"},409);
  const family=d.family??"welcome";if(!["welcome","buyer","creative"].includes(family))return reply({error:"invalid_preview"},400);
  const draft=await setting("pop_peel_"+(family==="welcome"?"":family+"_")+"email_draft_"+(d.step==="confirm"?0:days[d.step])+"_"+d.language);
  if(draft?.image_url&&!await stickerDropImage(draft.image_url))return reply({error:"image_not_verified"},409);
  const source=family==="buyer"?"buyer-opt-in":family==="creative"?"creative-freebie":"starter-freebie";
  const id=await mail({id:d.batch,email:"dailinsegura17@gmail.com",language:d.language,source},d.step,"welcome-preview-"+family+"-"+d.batch+"-"+d.language+"-"+d.step,true);
  return reply({accepted:true,id});
 }
 if(d.action==="sticker_drop_toggle"){
  if(typeof d.enabled!=="boolean")return reply({error:"invalid_request"},400);
  const cfg=await setting("pop_peel_sticker_drop_campaign");
  if(!cfg)return reply({error:"missing_template"},409);
  if(d.enabled){
   if(!resend||!address||(await signingSecret()).length<32||!await stickerDropImage(cfg.image_url))return reply({error:"configuration_incomplete"},409);
   if(!["en","es"].every(l=>["subject","body","cta"].every(k=>typeof cfg[l]?.[k]==="string"&&cfg[l][k].trim())))return reply({error:"missing_template"},409);
   await db("pp_sticker_drop_publications?select=public_id&limit=1");
   await db("pp_sticker_drop_editions?select=id&limit=1");
   await db("pp_sticker_drop_deliveries?select=id&limit=1");
   // The disabled configuration makes this RPC a no-op; it also verifies the installed contract.
   if(cfg.send_enabled!==true)await db("rpc/pp_prepare_sticker_drop","POST",{});
  }
  const next={...cfg,status:d.enabled?"active":"paused",send_enabled:d.enabled};
  const changed=await db("studio_settings?key=eq.pop_peel_sticker_drop_campaign","PATCH",{value:next});
  if(changed.length!==1)return reply({error:"configuration_not_saved"},409);
  const verified=await setting("pop_peel_sticker_drop_campaign");
  if(verified?.send_enabled!==d.enabled||verified?.status!==next.status)return reply({error:"configuration_not_saved"},409);
  return reply({ok:true,enabled:d.enabled});
 }
 if(d.action==="sticker_drop_owner_preview"){if(!["en","es"].includes(d.language)||!uuid.test(d.batch||""))return reply({error:"invalid_preview"},400);const cfg=await setting("pop_peel_sticker_drop_campaign");if(!resend||!address||!await stickerDropImage(cfg?.image_url))return reply({error:"preview_not_configured"},409);const id=await mail({id:d.batch,email:"dailinsegura17@gmail.com",language:d.language,source:"buyer-opt-in"},"sticker_drop","drop-preview-"+d.batch+"-"+d.language,true,cfg);return reply({accepted:true,id});}
 if(d.action==="promo_owner_preview"){if(!["es","en"].includes(d.language)||!Object.hasOwn(promoDays,d.step)||!uuid.test(d.batch||""))return reply({error:"invalid_preview"},400);const id=await mail({id:d.batch,email:"dailinsegura17@gmail.com",language:d.language,source:"buyer-opt-in"},d.step,"promo-preview-"+d.batch+"-"+d.language+"-"+d.step,true);return reply({accepted:true,id});}
 if(d.action==="status"){const cfg=await setting("pop_peel_email_campaign");return reply({resend_key_present:!!resend,mailing_address_present:!!address,token_secret_present:(await signingSecret()).length>=32,send_enabled:cfg?.send_enabled===true,status:cfg?.status||"paused"});}
 if(d.action==="run")return reply(await runAllEmailCampaigns());
 if(d.action==="provider_test"){if(!resend||!address||(await signingSecret()).length<32)return reply({error:"configuration_incomplete"},409);const id=await mail({email:"delivered@resend.dev",language:d.language==="es"?"es":"en"},"confirm",crypto.randomUUID(),true);return reply({test_provider_accepted:true,id});}
 return reply({error:"invalid_action"},400);
 }catch(e){console.error("pop-peel-email request failed");return reply({error:"request_failed"},503);}});
