import {emailVisuals,logoMarkup,heroMarkup} from "./email-visuals.mjs";
import {campaign} from './business-surprise-assets.mjs';
import {createPopPeelNeonQuery} from './neon.mjs';
// Recovery email contains no bearer token or expiring asset links. Account verification is required again.
export async function sendGiftRecoveryEmail(env,identity,options={}){
 if(typeof identity?.email!=='string'||identity.email.length>254||!/^\S+@\S+\.\S+$/.test(identity.email)||identity.verified!==true||!/^re_/.test(env.RESEND_API_KEY||''))return 'unavailable';
 const query=options.query??createPopPeelNeonQuery(env);
 const args=[campaign,identity.subject];
 const row=(await query('SELECT gift_email_sent_at,gift_email_attempt_at FROM public.pp_business_surprise_claims WHERE campaign=$1 AND recipient_id=$2',args)).rows?.[0];
 if(row?.gift_email_sent_at)return 'sent';
 // One attempt lease. Avoid duplicates even after provider timeout; no automatic resend outside Resend's 24-hour idempotency window.
 const lease=await query("UPDATE public.pp_business_surprise_claims SET gift_email_attempt_at=COALESCE(gift_email_attempt_at,now()) WHERE campaign=$1 AND recipient_id=$2 AND gift_email_sent_at IS NULL AND (gift_email_attempt_at IS NULL OR gift_email_attempt_at BETWEEN now()-interval '23 hours' AND now()-interval '2 minutes') RETURNING gift_email_attempt_at",args);
 if(lease.rows?.length!==1)return 'pending';
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(campaign+'|'+identity.subject))),x=>x.toString(16).padStart(2,'0')).join('');
 const url='https://thelaunchera.com/pop-and-peel/download/?gift=business-surprise';
 const art=await emailVisuals(query,'business-surprise-en');
 const html='<div style="font-family:Arial,sans-serif;background:#fcf6ef;padding:28px;color:#29221e"><div style="max-width:540px;margin:auto;background:white;border-radius:24px;padding:28px">'+logoMarkup(art.logo)+heroMarkup(art.hero)+'<h1 style="color:#c91858">Your 10 free stickers are here!</h1><p>Your Business Surprise Pack is saved in your free gift library. Sign in using the same email address to access your ten PNG downloads whenever you need them.</p><p><a style="display:inline-block;background:#c91858;color:white;text-decoration:none;border-radius:25px;padding:14px 22px" href="'+url+'">Open my gift library</a></p><hr><h2>¡Tus 10 stickers gratis están aquí!</h2><p>Tu regalo está guardado en la biblioteca. Inicia sesión con este mismo correo para recuperar tus diez PNG.</p><p><a href="'+url+'&amp;lang=es">Abrir mi biblioteca de regalos</a></p><p>No purchase necessary / Sin compra obligatoria.</p></div></div>';
 try{
 const response=await (options.emailFetcher??fetch)('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'pp-business-gift/'+digest},body:JSON.stringify({from:'Pop & Peel Studio <hello@thelaunchera.com>',to:[identity.email],subject:'Your 10 free Pop & Peel stickers / Tus 10 stickers gratis',html}),signal:AbortSignal.timeout(8000)});
 if(!response.ok)return 'pending';
 const receipt=await response.json();if(typeof receipt.id!=='string'||!receipt.id)return 'pending';
 await query('UPDATE public.pp_business_surprise_claims SET gift_email_sent_at=now(),gift_email_id=$3 WHERE campaign=$1 AND recipient_id=$2',[...args,receipt.id]);return 'sent';
 }catch{return 'pending'}
}
