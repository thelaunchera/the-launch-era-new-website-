import {GiftDiagnostic,giftCode,giftLog} from './business-surprise-diagnostics.mjs';
import {sendGiftRecoveryEmail} from './business-surprise-email.mjs';
import {claimBusinessSurprise} from './business-surprise-claims.mjs';
const origins=new Set(['https://thelaunchera.com','https://www.thelaunchera.com']);
import {verifyGiftJwt} from './business-surprise-auth.mjs';
import {createPopPeelNeonQuery} from './neon.mjs';
export async function verifyBusinessSurpriseSession(request,env,options={}){
 const verified=await verifyGiftJwt(request,options.fetcher??fetch);
 if(!verified)return null;
 let rows;try{const query=options.identityQuery??createPopPeelNeonQuery(env);({rows}=await query('SELECT id,email FROM public.pp_gift_verified_identity($1::uuid)',[verified.subject]))}catch{throw new GiftDiagnostic('NEON_FAILED')}
 if(rows?.length!==1||rows[0].id!==verified.subject||typeof rows[0].email!=='string'||!rows[0].email)return null;
 return {subject:verified.subject,verified:true,email:rows[0].email};
}
export async function handleBusinessSurprise(request,env,options={}){
 const path=new URL(request.url).pathname;
 if(path!=='/surprise/claim')return null;
 const origin=request.headers.get('Origin');
 const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Vary':'Origin'};
 const json=(body,status)=>Response.json(body,{status,headers});
 if(!origins.has(origin))return json({error:'origin_denied'},403);
 Object.assign(headers,{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type'});
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(request.method!=='POST')return json({error:'method_not_allowed'},405);
 const reference=crypto.randomUUID();
 const fail=(code,status)=>{giftLog(code,reference,options.logger);return json({error:status===401?'authorization_required':'campaign_unavailable',diagnostic:code,reference},status)};
 if(env.PP_NEON_TARGET!=='production'||env.PP_BUSINESS_SURPRISE_ENABLED!=='true')return fail('CAMPAIGN_DISABLED',503);
 try{
 const identity=await verifyBusinessSurpriseSession(request,env,options);
 if(!identity)return fail('AUTH_FAILED',401);
 const gift=await claimBusinessSurprise(env,identity,options);
 let emailStatus='unavailable';try{emailStatus=await sendGiftRecoveryEmail(env,identity,options)}catch{}
 if(emailStatus!=='sent')giftLog('EMAIL_FAILED',reference,options.logger);
 return json({...gift,emailStatus},200);
 }catch(error){return fail(giftCode(error),503);}
}
