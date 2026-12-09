import {GiftDiagnostic,giftCode,giftLog} from './business-surprise-diagnostics.mjs';
import {sendGiftRecoveryEmail} from './business-surprise-email.mjs';
import {claimBusinessSurprise} from './business-surprise-claims.mjs';
const origins=new Set(['https://thelaunchera.com','https://www.thelaunchera.com']);
const authBase='https://ep-mute-hall-be5h4hlz.neonauth.c-9.us-east-2.aws.neon.tech/neondb/auth';
// This adapter delegates validation of the existing session to Neon Auth itself.
// Never decode a bearer token locally and treat its unverified claims as identity.
export async function verifyBusinessSurpriseSession(request,fetcher=fetch){
 const authorization=request.headers.get('Authorization')||'';
 if(!/^Bearer [A-Za-z0-9._~+\/=-]{20,4096}$/.test(authorization))return null;
 let response;try{response=await fetcher(authBase+'/get-session',{method:'GET',headers:{Authorization:authorization,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(5000)});}catch{throw new GiftDiagnostic('AUTH_UNAVAILABLE')}
 if(response.status>=500||response.status===429)throw new GiftDiagnostic('AUTH_UNAVAILABLE');
 if(!response.ok)return null;
 let data;try{data=await response.json()}catch{throw new GiftDiagnostic('AUTH_UNAVAILABLE')}
 const user=data?.user,session=data?.session;
 if(!user||!session||typeof user.id!=='string'||!user.id||session.userId!==user.id||user.emailVerified!==true||!Number.isFinite(Date.parse(session.expiresAt))||Date.parse(session.expiresAt)<=Date.now())return null;
 return {subject:user.id,verified:true,email:user.email};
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
 const identity=await verifyBusinessSurpriseSession(request,options.fetcher??fetch);
 if(!identity)return fail('AUTH_FAILED',401);
 const gift=await claimBusinessSurprise(env,identity,options);
 let emailStatus='unavailable';try{emailStatus=await sendGiftRecoveryEmail(env,identity,options)}catch{}
 if(emailStatus!=='sent')giftLog('EMAIL_FAILED',reference,options.logger);
 return json({...gift,emailStatus},200);
 }catch(error){return fail(giftCode(error),503);}
}
