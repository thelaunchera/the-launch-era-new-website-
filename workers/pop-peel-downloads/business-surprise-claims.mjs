import {GiftDiagnostic} from './business-surprise-diagnostics.mjs';
import {campaign} from './business-surprise-assets.mjs';
import {issueBusinessGift} from './business-surprise-delivery.mjs';
import {createPopPeelNeonQuery} from './neon.mjs';
// verifiedIdentity must come from the server-side authenticated session adapter.
// Never pass a browser-supplied subject or email directly into this function.
export async function claimBusinessSurprise(env, verifiedIdentity, options={}){
 if(env.PP_BUSINESS_SURPRISE_ENABLED!=='true'||env.PP_NEON_TARGET==='preproduction')throw new GiftDiagnostic('CAMPAIGN_DISABLED');
 const recipientId=verifiedIdentity?.subject;
 if(verifiedIdentity?.verified!==true||typeof recipientId!=='string'||!recipientId.trim()||recipientId.length>255)throw Error('authorization_required');
 
 // Resolve storage first; do not register a claim if gift issuance is unavailable.
 const gift=await issueBusinessGift(env,{campaign,recipientId,authorized:true},options.now??Date.now());
 try{
 const query=options.query??createPopPeelNeonQuery(env);
 await query('INSERT INTO public.pp_business_surprise_claims (campaign,recipient_id) VALUES ($1,$2) ON CONFLICT (campaign,recipient_id) DO NOTHING',[campaign,recipientId]);
 const result=await query('SELECT campaign,recipient_id,claimed_at FROM public.pp_business_surprise_claims WHERE campaign=$1 AND recipient_id=$2',[campaign,recipientId]);
 if(result.rows?.length!==1||result.rows[0].campaign!==campaign||result.rows[0].recipient_id!==recipientId)throw Error('claim_unavailable');
 return {...gift,claimedAt:result.rows[0].claimed_at};
 }catch{throw new GiftDiagnostic('NEON_FAILED')}
}
