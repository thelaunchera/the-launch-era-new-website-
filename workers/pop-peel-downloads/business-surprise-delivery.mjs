import {GiftDiagnostic} from './business-surprise-diagnostics.mjs';
import {assets,campaign} from './business-surprise-assets.mjs';
const enc=new TextEncoder();
const b64=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
// The caller must authenticate the recipient and atomically recover or create
// their campaign entitlement before invoking this internal function.
export async function issueBusinessGift(env,entitlement,now=Date.now()){
 if(env.PP_BUSINESS_SURPRISE_ENABLED!=='true'||env.PP_NEON_TARGET==='preproduction')throw new GiftDiagnostic('CAMPAIGN_DISABLED');
 if(!entitlement||entitlement.campaign!==campaign||entitlement.authorized!==true||typeof entitlement.recipientId!=='string'||!entitlement.recipientId)throw Error('authorization_required');
 if(typeof env.DOWNLOAD_SIGNING_SECRET!=='string'||env.DOWNLOAD_SIGNING_SECRET.length<32)throw new GiftDiagnostic('DOWNLOAD_CONFIG_FAILED');
 if(!env.ASSETS)throw new GiftDiagnostic('R2_FAILED');
 // Verify presence and expected size on each issuance without streaming 15 MB per claim.
 let heads;try{heads=await Promise.all(assets.map(a=>env.ASSETS.head(a.key)))}catch{throw new GiftDiagnostic('R2_FAILED')}
 if(heads.some(h=>!h))throw new GiftDiagnostic('R2_MISSING');
 if(heads.some((h,i)=>h.size!==assets[i].bytes))throw new GiftDiagnostic('R2_SIZE_MISMATCH');
 let secret;try{secret=await crypto.subtle.importKey('raw',enc.encode(env.DOWNLOAD_SIGNING_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign'])}catch{throw new GiftDiagnostic('DOWNLOAD_CONFIG_FAILED')}
 const exp=Math.floor(now/1000)+600;
 return {campaign,expiresAt:exp,items:await Promise.all(assets.map(async a=>{
  const payload=b64(enc.encode(JSON.stringify({aud:'pop-peel-downloads',key:a.key,exp})));
  const sig=b64(new Uint8Array(await crypto.subtle.sign('HMAC',secret,enc.encode(payload))));
  return {id:a.id,downloadUrl:'https://downloads.thelaunchera.com/download?token='+payload+'.'+sig};
 }))};
}
