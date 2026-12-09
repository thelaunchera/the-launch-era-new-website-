import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHmac,webcrypto} from 'node:crypto';
import {assets,campaign} from './business-surprise-assets.mjs';
import {issueBusinessGift} from './business-surprise-delivery.mjs';
if (!globalThis.crypto) Object.defineProperty(globalThis,'crypto',{value:webcrypto});
const secret='test-only-secret-not-for-production-123456789';
const entitlement={campaign,authorized:true,recipientId:'fixture-recipient'};
const env=()=>({PP_BUSINESS_SURPRISE_ENABLED:'true',DOWNLOAD_SIGNING_SECRET:secret,ASSETS:{head:async key=>{const a=assets.find(x=>x.key===key);return a?{size:a.bytes}:null;}}});
test('exactly ten unique approved PNG keys',()=>{assert.equal(assets.length,10);assert.equal(new Set(assets.map(a=>a.key)).size,10);for(const a of assets){assert.match(a.key,/^originals\/catalog\/[a-z0-9-]+\.png$/);assert.match(a.sha256,/^[a-f0-9]{64}$/);}});
test('signed URLs match existing worker contract and expire in ten minutes',async()=>{const now=Date.UTC(2026,11,8);const result=await issueBusinessGift(env(),entitlement,now);assert.equal(result.items.length,10);assert.equal(result.expiresAt,now/1000+600);for(const item of result.items){const u=new URL(item.downloadUrl);assert.equal(u.origin,'https://downloads.thelaunchera.com');assert.equal(u.pathname,'/download');const [p,s]=u.searchParams.get('token').split('.');assert.equal(s,createHmac('sha256',secret).update(p).digest('base64url'));const claim=JSON.parse(Buffer.from(p,'base64url').toString());assert.deepEqual(claim,{aud:'pop-peel-downloads',key:assets.find(a=>a.id===item.id).key,exp:result.expiresAt});}});
test('fails closed for disabled or preview campaign, unauthorized recipient, missing secret or asset',async()=>{for(const [patch,code] of [[{PP_BUSINESS_SURPRISE_ENABLED:'false'},'CAMPAIGN_DISABLED'],[{PP_NEON_TARGET:'preproduction'},'CAMPAIGN_DISABLED'],[{DOWNLOAD_SIGNING_SECRET:''},'DOWNLOAD_CONFIG_FAILED'],[{ASSETS:{head:async()=>null}},'R2_MISSING'],[{ASSETS:{head:async()=>({size:1})}},'R2_SIZE_MISMATCH'],[{ASSETS:{head:async()=>{throw Error('private upstream detail')}}},'R2_FAILED']])await assert.rejects(issueBusinessGift({...env(),...patch},entitlement),{message:code});for(const e of [null,{...entitlement,authorized:false},{...entitlement,campaign:'other'},{...entitlement,recipientId:''}])await assert.rejects(issueBusinessGift(env(),e),/authorization_required/);});

import {handleBusinessSurprise} from './business-surprise-routes.mjs';
import {verifyGiftJwt,issuer,jwksUrl} from './business-surprise-auth.mjs';
const subject='e4f168b2-8ccc-4a72-87dd-88922d5dca40';
const keypair=await crypto.subtle.generateKey({name:'Ed25519'},true,['sign','verify']);
const jwk={...await crypto.subtle.exportKey('jwk',keypair.publicKey),kid:'fixture',alg:'EdDSA'};
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
async function makeToken(patch={},header={}){
 const now=Math.floor(Date.now()/1000),p=encode({iss:issuer,aud:issuer,sub:subject,iat:now,exp:now+300,...patch}),h=encode({alg:'EdDSA',kid:'fixture',...header});
 const bytes=await crypto.subtle.sign('Ed25519',keypair.privateKey,new TextEncoder().encode(h+'.'+p));
 return h+'.'+p+'.'+Buffer.from(bytes).toString('base64url');
}
const request=token=>new Request('https://downloads.thelaunchera.com/surprise/claim',{method:'POST',headers:{Origin:'https://thelaunchera.com',Authorization:'Bearer '+token}});
const verified=async()=>Response.json({keys:[jwk]});
const identityQuery=async()=>({rows:[{id:subject,email:'fixture@example.invalid'}]});
test('Pop & Peel JWT rejects Gym issuer, wrong audience, expired, tampered and unsigned tokens',async()=>{
 const token=await makeToken();
 assert.deepEqual(await verifyGiftJwt(request(token),verified),{subject});
 for(const patch of [{iss:'https://ep-soft-rice-beei6dq0.neonauth.c-9.us-east-2.aws.neon.tech'},{aud:'wrong'},{exp:1},{sub:'not-uuid'}])assert.equal(await verifyGiftJwt(request(await makeToken(patch)),verified),null);
 assert.equal(await verifyGiftJwt(request(await makeToken({}, {alg:'none'})),verified),null);
 const parts=token.split('.');parts[1]=encode({iss:issuer,aud:issuer,sub:'e4f168b2-8ccc-4a72-87dd-88922d5dca41',iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+300});assert.equal(await verifyGiftJwt(request(parts.join('.')),verified),null);
 let calls=0;assert.deepEqual(await verifyGiftJwt(request(token),async url=>{calls++;return url===jwksUrl?new Response(null,{status:302,headers:{location:issuer+'/neondb/auth/jwks'}}):Response.json({keys:[jwk]})}),{subject});assert.equal(calls,2);
 await assert.rejects(verifyGiftJwt(request(token),async()=>new Response(null,{status:302,headers:{location:'https://evil.invalid/keys'}})),{message:'AUTH_UNAVAILABLE'});
});
test('gift route redacts provider errors and distinguishes failure stages',async()=>{
 const token=await makeToken(),good={...env(),PP_NEON_TARGET:'production'},opts={fetcher:verified,identityQuery};
 const cases=[
 [{...good,PP_BUSINESS_SURPRISE_ENABLED:'false'},opts,'CAMPAIGN_DISABLED',503],
 [good,{...opts,fetcher:async()=>Response.json({keys:[{...jwk,kid:'other'}]})},'AUTH_FAILED',401],
 [good,{...opts,fetcher:async()=>{throw Error('private token detail')}},'AUTH_UNAVAILABLE',503],
 [good,{...opts,identityQuery:async()=>({rows:[]})},'AUTH_FAILED',401],
 [{...good,DOWNLOAD_SIGNING_SECRET:''},opts,'DOWNLOAD_CONFIG_FAILED',503],
 [{...good,ASSETS:{head:async()=>null}},opts,'R2_MISSING',503],
 [good,{...opts,query:async()=>{throw Error('private database detail')}},'NEON_FAILED',503]
 ];
 for(const [e,opts,code,status] of cases){const logs=[];const res=await handleBusinessSurprise(request(token),e,{...opts,logger:v=>logs.push(v)});assert.equal(res.status,status);const body=await res.json();assert.equal(body.diagnostic,code);assert.match(body.reference,/^[0-9a-f-]{36}$/);assert.deepEqual(JSON.parse(logs[0]),{event:'pp_business_surprise',code,reference:body.reference});assert.ok(!JSON.stringify(body).includes('private'));assert.equal(res.headers.get('Access-Control-Allow-Origin'),'https://thelaunchera.com')}
});
