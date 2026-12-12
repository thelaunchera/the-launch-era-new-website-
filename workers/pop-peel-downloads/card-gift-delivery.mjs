import {emailVisuals,logoMarkup,heroMarkup} from "./email-visuals.mjs";
import {createPopPeelNeonQuery} from "./neon.mjs";
const id=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const email=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const origin="https://thelaunchera.com";
export const giftReady=env=>env.PP_NEON_TARGET==="production"&&!!env.PP_NEON_DATABASE_URL&&/^re_/.test(env.RESEND_API_KEY||"");
export async function sendCardGift(env,j,{query=createPopPeelNeonQuery(env),send=fetch}={}){
 if(!giftReady(env)||!id.test(j?.order_id||"")||!id.test(j?.card_key||"")||!id.test(j?.share_id||"")||typeof j.recipient_email!=="string"||j.recipient_email.length>254||!email.test(j.recipient_email))throw Error("Gift unavailable");
 const locale=j.locale==="es"?"es":"en",es=locale==="es",url=origin+"/pop-and-peel/cards/receive/?lang="+locale+"#"+j.share_id,subject=es?"Una sorpresa especial para ti":"A special surprise for you",copy=es?"Alguien pensó en ti y te envió una tarjeta personalizada. Ábrela cuando quieras.":"Someone thought of you and sent you a personalized card. Open it whenever you like.",label=es?"Abrir mi tarjeta":"Open my card",note=es?"Enviado a petición de quien compró esta tarjeta.":"Sent at the request of the person who purchased this card.";
 const art=await emailVisuals(query,'card-gift-'+locale);
 let provider=null;
 const allowed=await query("select public.pp_authorize_card_gift($1::uuid,$2::text,$3::text,$4::uuid) as ok",[j.order_id,j.card_key,j.recipient_email,j.share_id]);
 if(allowed.rows?.[0]?.ok!==true){await query("select public.pp_finish_card_gift($1::uuid,$2::text,$3::text) as ok",[j.order_id,j.card_key,null]);return "review"}
 try{
  const response=await send("https://api.resend.com/emails",{method:"POST",redirect:"manual",signal:AbortSignal.timeout(15000),headers:{Authorization:"Bearer "+env.RESEND_API_KEY,"Content-Type":"application/json","Idempotency-Key":"pp-gift-"+j.share_id},body:JSON.stringify({from:"Pop & Peel Studio <hello@thelaunchera.com>",to:[j.recipient_email],subject:subject+" | Pop & Peel Studio",text:copy+"\n\n"+url+"\n\n"+note,html:"<!doctype html><html lang='"+locale+"'><body style='font:16px Arial,sans-serif;background:#fffaf4;padding:28px;text-align:center;color:#191919'>"+logoMarkup(art.logo)+heroMarkup(art.hero)+"<h1>"+subject+"</h1><p>"+copy+"</p><p><a href='"+url+"' style='display:inline-block;background:#ffc8dc;color:#191919;border-radius:30px;padding:14px 24px;text-decoration:none;font-weight:bold'>"+label+"</a></p><p style='font-size:12px'>"+note+"</p></body></html>"})});
  if(response.ok){const d=await response.json();if(typeof d.id==="string"&&/^[A-Za-z0-9_-]{8,128}$/.test(d.id))provider=d.id}
 }catch{}
 const done=await query("select public.pp_finish_card_gift($1::uuid,$2::text,$3::text) as ok",[j.order_id,j.card_key,provider]);
 if(done.rows?.[0]?.ok!==true)throw Error("Gift receipt unavailable");
 return provider?"accepted":"review";
}
export async function runCardGifts(env,{queryFactory=createPopPeelNeonQuery,send=fetch}={}){
 if(!giftReady(env))return;
 const query=queryFactory(env);
 for(let i=0;i<4;i++){
  const result=await query("select public.pp_claim_paid_card_gift() as gift");
  const raw=result.rows?.[0]?.gift,j=typeof raw==="string"?JSON.parse(raw):raw;
  if(!j)return;
  await sendCardGift(env,j,{query,send});
 }
}
