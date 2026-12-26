import {handlePublicMascot} from "./public-mascot.mjs";
import {handleInquiryDelivery} from "./inquiry-delivery.mjs";
import {handlePublicContact} from "./public-contact.mjs";
import {handleStarterPack} from "./starter-pack.mjs";
import {runMarketingCampaigns,handleMarketingUnsubscribe,handleMarketingOwnerPreview,handleMarketingHealth} from "./marketing-campaigns.mjs";
import {handleSubscriberVerification} from "./subscriber-verification.mjs";
import {handleEmailVisuals} from "./email-visuals.mjs";
import {runCardGifts} from "./card-gift-delivery.mjs";
import {handleMiniPlannerAccess} from "./mini-planner-access.mjs";
import {handleCreativeStarterKit} from "./creative-starter-kit.mjs";
import {handleMarketingSettings} from "./marketing-settings.mjs";
import {handleCartActivity} from "./cart-activity.mjs";
import {handlePlannerEngine} from "./planner-engine.mjs";
import {handleEverydayRecovery} from "./everyday-recovery.mjs";
import {handlePlannerOwnedStickers} from "./planner-owned-stickers.mjs";
import {handlePlannerPersonalStickers} from "./planner-personal-stickers.mjs";
import {handleApprovedPlannerIngest} from "./planner-2027-ingest.mjs";
import {handlePrivatePlannerFile} from "./private-planner-file.mjs";
import {handlePrivateGameAsset} from "./private-game-asset.mjs";
import {handlePrivateQuestRewards} from "./private-quest-rewards.mjs";
import {handlePrivateMixedLibrary} from "./private-mixed-library.mjs";
import { runPurchaseFollowups } from "./purchase-followups.mjs";
import {readNataliaAudioInventory,handlePrivateNataliaPlayback} from "./studio-natalia-audio.mjs";
import {auditStudioR2Page} from "./studio-r2-audit.mjs";
import {handleStudioCardDraftUpload,handleStudioCardPublish,handleStudioCardReplacement} from "./studio-card-draft-upload.mjs";
import {authenticatedAdmin} from "./studio-neon-admin-auth.mjs";
import {registerStudioSticker,createPopPeelNeonQuery} from "./neon.mjs";
import {handleStudioPricing} from "./studio-pricing.mjs";
import {handleStudioCommerceAdmin} from "./studio-commerce-admin.mjs";
import {handleStudioPricingAuth} from "./studio-pricing-auth-relay.mjs";
import {handlePopPeelCommerce,handlePopPeelLiveWebhook} from './commerce-routes.mjs';
import { handleBusinessSurprise } from './business-surprise-routes.mjs';
import { neonReadiness, logNeonConnectivity, commercialR2Readiness, commercialProviderReadiness } from './neon.mjs';
import { handleStripeTestWebhook } from './stripe-test-webhook.mjs';
const enc = new TextEncoder();
async function verifyGitHubActionsIdentity(token){
 const reject=reason=>({ok:false,reason});
 if(typeof token!=="string"||token.length>8192)return reject("token_format");
 const parts=token.split(".");if(parts.length!==3)return reject("jwt_parts");
 let header,claims;
 try{header=JSON.parse(new TextDecoder().decode(decode(parts[0])));claims=JSON.parse(new TextDecoder().decode(decode(parts[1])));}catch{return reject("jwt_decode");}
 if(header.alg!=="RS256"||typeof header.kid!=="string")return reject("jwt_header");
 if(claims.iss!=="https://token.actions.githubusercontent.com")return reject("issuer");
 const aud=Array.isArray(claims.aud)?claims.aud:[claims.aud];
 if(!aud.includes("pop-peel-preview-readiness"))return reject("audience");
 if(claims.repository!=="thelaunchera/the-launch-era-new-website-")return reject("repository");
 if(claims.ref!=="refs/heads/integrate/pp-stripe-test-existing-worker-20261208")return reject("ref");
 if(typeof claims.exp!=="number"||claims.exp<=Date.now()/1000)return reject("expired");
 if(typeof claims.workflow_ref!=="string"||!claims.workflow_ref.startsWith("thelaunchera/the-launch-era-new-website-/.github/workflows/pp-stripe-test-preview-readiness.yml@"))return reject("workflow_ref");
 try{
  const response=await fetch("https://token.actions.githubusercontent.com/.well-known/jwks",{headers:{Accept:"application/json"}});
  if(!response.ok)return reject("jwks_http");
  const jwks=await response.json();
  const jwk=jwks.keys?.find(k=>k.kid===header.kid&&k.kty==="RSA");
  if(!jwk)return reject("jwks_kid");
  const key=await crypto.subtle.importKey("jwk",jwk,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
  const valid=await crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,decode(parts[2]),new TextEncoder().encode(parts[0]+"."+parts[1]));
  return valid?{ok:true}:{ok:false,reason:"signature"};
 }catch{return reject("jwks_or_crypto");}
}

const allowedOrigins = new Set(["https://thelaunchera.com","https://www.thelaunchera.com"]);
function responseHeaders(request){
 const h=new Headers({"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","Vary":"Origin"});
 const origin=request.headers.get("Origin");
 if(allowedOrigins.has(origin)){h.set("Access-Control-Allow-Origin",origin);h.set("Access-Control-Allow-Methods","GET, HEAD, OPTIONS");h.set("Access-Control-Expose-Headers","Content-Disposition, Content-Length, Content-Type");}
 return h;
}
const decode=s=>{const b=s.replace(/-/g,"+").replace(/_/g,"/");return Uint8Array.from(atob(b.padEnd(Math.ceil(b.length/4)*4,"=")),c=>c.charCodeAt(0));};

const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");
async function verifyImport(request,env,json){
 const token=request.headers.get("Authorization")?.replace(/^Bearer /,"")||"";
 if(!env.DOWNLOAD_SIGNING_SECRET||env.DOWNLOAD_SIGNING_SECRET.length<32)return json({error:"unavailable"},503);
 let claims;
 try{
  if(token.length>4096||! /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token))throw Error();
  const [payload,sig]=token.split(".");
  const key=await crypto.subtle.importKey("raw",enc.encode(env.DOWNLOAD_SIGNING_SECRET),{name:"HMAC",hash:"SHA-256"},false,["verify"]);
  if(!await crypto.subtle.verify("HMAC",key,decode(sig),enc.encode("pp-import-v1:"+payload)))throw Error();
  claims=JSON.parse(new TextDecoder().decode(decode(payload)));
  const now=Math.floor(Date.now()/1000);
  if(claims.aud!=="pp-import-v1"||!Number.isSafeInteger(claims.exp)||claims.exp<=now||claims.exp>now+300||! /^[0-9a-f-]{36}$/.test(claims.uid)||! /^[a-z0-9][a-z0-9_-]{0,139}$/.test(claims.slug)||! /^[0-9a-f]{64}$/.test(claims.sha256)||!Number.isSafeInteger(claims.size)||claims.size<33||claims.size>40*1024*1024)throw Error();
 }catch{return json({error:"invalid_import_authorization"},403);}
 return verifyImportObject(claims,env,json);
}

// Shared verifier for the existing signed import and the upcoming Neon-authenticated upload route.
export async function verifyImportObject(claims,env,json){
 if(!/^[0-9a-f-]{36}$/.test(claims.uid)||! /^[a-z0-9][a-z0-9_-]{0,139}$/.test(claims.slug)||! /^[0-9a-f]{64}$/.test(claims.sha256)||!Number.isSafeInteger(claims.size)||claims.size<33||claims.size>40*1024*1024)return json({error:"invalid_import_details"},400);
 const staging="_incoming/"+claims.uid+"/"+claims.sha256+".png";
 const destination="originals/catalog/"+claims.slug+".png";
 try{
  const obj=await env.ASSETS.get(staging);
  if(!obj)return json({error:"upload_not_found"},404);
  if(obj.size!==claims.size){await obj.body?.cancel();return json({error:"size_mismatch"},422);}
  const bytes=await obj.arrayBuffer();
  if(bytes.byteLength!==claims.size||hex(await crypto.subtle.digest("SHA-256",bytes))!==claims.sha256)return json({error:"checksum_mismatch"},422);
  const v=new DataView(bytes);
  if(v.getUint32(0)!==0x89504e47||v.getUint32(4)!==0x0d0a1a0a||v.getUint32(8)!==13||v.getUint32(12)!==0x49484452)return json({error:"invalid_png"},422);
  const width=v.getUint32(16),height=v.getUint32(20);
  if(!width||!height)return json({error:"invalid_dimensions"},422);
  const saved=await env.ASSETS.put(destination,bytes,{onlyIf:{etagDoesNotMatch:"*"},sha256:claims.sha256,httpMetadata:{contentType:"image/png"}});
  if(!saved){
   const existing=await env.ASSETS.get(destination);
   if(!existing||existing.size!==claims.size){await existing?.body?.cancel();return json({error:"destination_conflict"},409);}
   if(hex(await crypto.subtle.digest("SHA-256",await existing.arrayBuffer()))!==claims.sha256)return json({error:"destination_conflict"},409);
  }
  // Confirm the persisted original, not merely the staging bytes or successful PUT.
  const persisted=await env.ASSETS.get(destination);
  if(!persisted||persisted.size!==claims.size){await persisted?.body?.cancel();return json({error:"destination_verification_failed"},503);}
  const readback=await persisted.arrayBuffer();
  if(readback.byteLength!==claims.size||hex(await crypto.subtle.digest("SHA-256",readback))!==claims.sha256)return json({error:"destination_verification_failed"},503);
  let previewQa="pending",previewKey=null;
  try{
   const {renderPreview}=await import("./preview.mjs");
   const jpg=renderPreview(new Uint8Array(bytes),width,height);
   const key="previews/catalog-r2/v5/thumb/"+claims.slug+".jpg";
   await env.ASSETS.put(key,jpg,{httpMetadata:{contentType:"image/jpeg",cacheControl:"private, no-store"}});
   const verified=await env.ASSETS.head(key);
   if(verified?.size===jpg.byteLength&&verified.httpMetadata?.contentType==="image/jpeg"){previewQa="passed";previewKey=key;}
  }catch(e){if(e?.message==="Transparent PNG required")previewQa="rejected";}
  return json({ok:true,r2_key:destination,sha256:claims.sha256,size:claims.size,width,height,preview_qa:previewQa,preview_key:previewKey});
 }catch{return json({error:"import_storage_unavailable"},503);}
}



// Admin-only binary upload. Reuse the existing staging namespace and verifier.
// Production storage is never reachable from preview environments.
export async function handleStudioStickerUpload(request,env,{authorize=authenticatedAdmin,register=registerStudioSticker,verify=verifyImportObject,queryFactory=createPopPeelNeonQuery}={}){
 if(new URL(request.url).pathname!=="/studio/api/v1/sticker-upload")return null;
 const origin=request.headers.get("Origin");
 const headers={"Cache-Control":"private, no-store","Vary":"Origin","X-Content-Type-Options":"nosniff"};
 const json=(body,status=200)=>Response.json(body,{status,headers});
 if(origin!=="https://thelaunchera.com"&&origin!=="https://www.thelaunchera.com")return json({error:"origin_denied"},403);
 headers["Access-Control-Allow-Origin"]=origin;
 headers["Access-Control-Allow-Methods"]="POST, OPTIONS";
 headers["Access-Control-Allow-Headers"]="Authorization, Content-Type";
 if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(request.method!=="POST")return json({error:"method_not_allowed"},405);
 if(env.PP_NEON_TARGET!=="production"||env.PP_STUDIO_PRICING_ENABLED!=="true"||!env.ASSETS)return json({error:"upload_unavailable"},503);
 try{
  if(!await authorize(request,undefined,env))return json({error:"forbidden"},403);
  const subject=JSON.parse(new TextDecoder().decode(decode(request.headers.get("Authorization").split(".")[1]))).sub;
  const url=new URL(request.url),p=url.searchParams;
  const slug=p.get("slug"),title=p.get("title")?.trim(),category=p.get("category"),collection_id=p.get("collection_id")||null,commercial=p.get("commercial");
  const sha256=p.get("sha256"),size=Number(p.get("size"));
  const slugPattern=/^[a-z0-9][a-z0-9_-]{0,139}$/;
  const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
  if(!uuid.test(subject||"")||!slugPattern.test(slug||"")||!title||title.length>180||!slugPattern.test(category||"")||(collection_id&&!uuid.test(collection_id))||!["true","false"].includes(commercial)||! /^[a-f0-9]{64}$/.test(sha256||"")||!Number.isSafeInteger(size)||size<33||size>40*1024*1024)return json({error:"invalid_import_details"},400);
  if(request.headers.get("Content-Type")?.split(";")[0]!=="image/png"||!request.body)return json({error:"invalid_png"},415);
  const length=request.headers.get("Content-Length");if(length!==null&&Number(length)!==size)return json({error:"size_mismatch"},422);
  // Bound reads even when Content-Length is missing or false.
  const reader=request.body.getReader(),bytes=new Uint8Array(size);let offset=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;if(offset+value.byteLength>size){await reader.cancel();return json({error:"size_mismatch"},422);}bytes.set(value,offset);offset+=value.byteLength;}}finally{reader.releaseLock();}
  if(offset!==size||hex(await crypto.subtle.digest("SHA-256",bytes))!==sha256)return json({error:"checksum_mismatch"},422);
  const view=new DataView(bytes.buffer);
  if(view.getUint32(0)!==0x89504e47||view.getUint32(4)!==0x0d0a1a0a||view.getUint32(8)!==13||view.getUint32(12)!==0x49484452||!view.getUint32(16)||!view.getUint32(20))return json({error:"invalid_png"},422);
  const details={slug,title,category,collection_id,commercial:commercial==="true",sha256,size};
  const listingSticker=p.get("listing_sticker_id");
  let listingArgs=null,q=null,public_id=null;
  if(listingSticker!==null){
   if(!uuid.test(listingSticker)||commercial!=="true"||collection_id!==null)return json({error:"invalid_listing"},400);
   let a=2166136261,h=0x9e3779b9;for(let j=0;j<listingSticker.length;j++){const c=listingSticker.charCodeAt(j);a=Math.imul(a^c,16777619);h=Math.imul(h^c,2246822519);h^=h>>>13;}
   public_id="pp-"+(a>>>0).toString(16).padStart(8,"0")+(h>>>0).toString(16).padStart(8,"0").slice(0,4);
   if(slug!==public_id+"-"+sha256.slice(0,12))return json({error:"invalid_listing"},400);
   q=queryFactory(env);listingArgs=[subject,listingSticker,title,category,public_id,sha256,size];
   const check=await q("select public.pp_studio_listing_upload($1::uuid,$2::uuid,$3::text,$4::text,$5::text,$6::text,$7::bigint,$8::jsonb) as data",[...listingArgs,null]);
   const raw=check.rows?.[0]?.data,ready=typeof raw==="string"?JSON.parse(raw):raw;
   if(ready?.ok!==true||ready.storage_path!=="catalog/"+slug+".png")return json({error:"listing_not_ready"},409);
  }
  const staging="_incoming/"+subject+"/"+sha256+".png";
  await env.ASSETS.put(staging,bytes,{onlyIf:{etagDoesNotMatch:"*"},sha256,httpMetadata:{contentType:"image/png"}});
  const response=await verify({uid:subject,slug,sha256,size},env,json);
  if(!response.ok)return response;
  const receipt=await response.json();
  if(listingArgs){
   const result=await q("select public.pp_studio_listing_upload($1::uuid,$2::uuid,$3::text,$4::text,$5::text,$6::text,$7::bigint,$8::jsonb) as data",[...listingArgs,JSON.stringify(receipt)]);
   const raw=result.rows?.[0]?.data,row=typeof raw==="string"?JSON.parse(raw):raw;
   if(row?.ok!==true||row.sticker_id!==listingSticker||row.public_id!==public_id||row.published!==false||row.sale_enabled!==false||row.review_state!=="pending"||row.r2_verified!==true||row.storage_path!=="catalog/"+slug+".png")return json({error:"write_unverified"},503);
   return json(row);
  }
  const registered=await register(env,subject,details,receipt);
  return json(registered);
 }catch(e){
  const status=e?.code==="23505"?409:e?.code==="42501"?403:e?.code==="22023"?400:503;
  return json({error:status===409?"already exists or conflicting record":status===403?"forbidden":status===400?"invalid_import_details":"upload_registration_unavailable"},status);
 }
}


// Protected library reads use the same verified Neon identity as uploads and prices.
export async function verifyStudioReviewOriginal(env,source,publicId){
 if(!source||source.public_id!==publicId||!/^originals\/(?:catalog\/[a-zA-Z0-9_-]+|recovered-lab\/[a-f0-9]{64})\.png$/.test(source.r2_key)||! /^[a-f0-9]{64}$/.test(source.sha256)||!Number.isSafeInteger(source.size)||source.size<33||source.size>40*1024*1024)return null;
 const obj=await env.ASSETS.get(source.r2_key);
 if(!obj)return null;
 if(obj.size!==source.size){await obj.body?.cancel();return null;}
 const bytes=await obj.arrayBuffer();
 if(bytes.byteLength!==source.size||hex(await crypto.subtle.digest("SHA-256",bytes))!==source.sha256)return null;
 const v=new DataView(bytes);
 if(v.getUint32(0)!==0x89504e47||v.getUint32(4)!==0x0d0a1a0a||v.getUint32(8)!==13||v.getUint32(12)!==0x49484452)return null;
 const width=v.getUint32(16),height=v.getUint32(20);
 if(!width||!height||width*height>16000000||width>8192||height>8192)return null;
 const {renderPreview}=await import("./preview.mjs");
 let jpg;try{jpg=renderPreview(new Uint8Array(bytes),width,height);}catch{return null;}
 const key="previews/catalog-r2/v5/thumb/"+publicId+".jpg";
 await env.ASSETS.put(key,jpg,{httpMetadata:{contentType:"image/jpeg",cacheControl:"private, no-store"}});
 const saved=await env.ASSETS.get(key);
 if(!saved)return null;
 if(saved.size!==jpg.byteLength||saved.httpMetadata?.contentType!=="image/jpeg"){await saved.body?.cancel();return null;}
 const readback=await saved.arrayBuffer();
 if(hex(await crypto.subtle.digest("SHA-256",readback))!==hex(await crypto.subtle.digest("SHA-256",jpg)))return null;
 return {r2_key:source.r2_key,sha256:source.sha256,size:source.size,preview_qa:"passed",preview_key:key};
}

// Return private originals only after Neon admin authorization and verified ledger lookup.
export async function handleStudioPrivateOriginal(request,env,{authorize=authenticatedAdmin,queryFactory=createPopPeelNeonQuery}={}){
 const url=new URL(request.url);
 if(url.pathname!=="/studio/api/v1/private-original")return null;
 const origin=request.headers.get("Origin"),headers={"Cache-Control":"private, no-store","Vary":"Origin","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"};
 const json=(body,status)=>Response.json(body,{status,headers});
 if(origin!=="https://thelaunchera.com"&&origin!=="https://www.thelaunchera.com")return json({error:"origin_denied"},403);
 headers["Access-Control-Allow-Origin"]=origin;
 headers["Access-Control-Allow-Methods"]="GET, OPTIONS";
 headers["Access-Control-Allow-Headers"]="Authorization";
 if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(request.method!=="GET")return json({error:"method_not_allowed"},405);
 if(env.PP_NEON_TARGET!=="production"||env.PP_STUDIO_PRICING_ENABLED!=="true"||!env.ASSETS)return json({error:"original_unavailable"},503);
 try{
  if(!await authorize(request,undefined,env,queryFactory))return json({error:"forbidden"},403);
  const path=url.searchParams.get("storage_path");
  if(!path||path.length>250||! /^(catalog\/[a-zA-Z0-9_-]+|recovered-lab\/[a-f0-9]{64})\.png$/.test(path))return json({error:"invalid_path"},400);
  const subject=JSON.parse(new TextDecoder().decode(decode(request.headers.get("Authorization").split(".")[1]))).sub;
  const q=queryFactory(env),r=await q("select public.pp_studio_private_original($1::uuid,$2::text) as data",[subject,path]);
  const value=r.rows?.[0]?.data,source=typeof value==="string"?JSON.parse(value):value;
  if(!source||source.r2_key!=="originals/"+path||!Number.isSafeInteger(source.size)||source.size<33||source.size>40*1024*1024||! /^[a-f0-9]{64}$/.test(source.sha256))return json({error:"original_not_found"},404);
  const object=await env.ASSETS.get(source.r2_key);
  if(!object)return json({error:"original_not_found"},404);
  if(object.size!==source.size){await object.body?.cancel();return json({error:"original_unverified"},422);}
  const bytes=await object.arrayBuffer();
  if(bytes.byteLength!==source.size||hex(await crypto.subtle.digest("SHA-256",bytes))!==source.sha256)return json({error:"original_unverified"},422);
  const v=new DataView(bytes);
  if(v.getUint32(0)!==0x89504e47||v.getUint32(4)!==0x0d0a1a0a||v.getUint32(8)!==13||v.getUint32(12)!==0x49484452)return json({error:"original_unverified"},422);
  return new Response(bytes,{status:200,headers:{...headers,"Content-Type":"image/png","Content-Length":String(source.size),"Content-Disposition":"inline","Content-Security-Policy":"default-src 'none'; sandbox"}});
 }catch(e){return json({error:e?.code==="42501"?"forbidden":"original_unavailable"},e?.code==="42501"?403:503);}
}

// Public delivery is limited to watermarked JPEGs for currently published catalog records.
export async function handlePublicPreview(request,env,{queryFactory=createPopPeelNeonQuery}={}){
 const url=new URL(request.url);
 if(!url.pathname.startsWith("/public/preview/"))return null;
 const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"GET, HEAD, OPTIONS","Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"};
 const json=(body,status)=>Response.json(body,{status,headers});
 if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(!["GET","HEAD"].includes(request.method))return json({error:"method_not_allowed"},405);
 const id=url.pathname.slice("/public/preview/".length);
 if(!/^[a-z0-9][a-z0-9_-]{0,139}$/.test(id)||url.searchParams.has("review"))return json({error:"not_found"},404);
 if(env.PP_NEON_TARGET!=="production"||env.PP_PUBLIC_CATALOG_ENABLED!=="true"||!env.ASSETS)return json({error:"preview_unavailable"},503);
 try{
  const q=queryFactory(env),r=await q("select public.pp_public_preview_source($1::text) as data",[id]);
  const raw=r.rows?.[0]?.data,source=typeof raw==="string"?JSON.parse(raw):raw;
  if(!source||source.public_id!==id)return json({error:"not_found"},404);
  const max=5*1024*1024,cacheKey="previews/catalog-r2/v5/thumb/"+id+".jpg",legacyKey="previews/v4/thumb/"+id+".jpg";
  let jpg=null,kind=null;
  // Accept only the established watermarked cache namespace or checksummed v4 thumbnails.
  const cached=await env.ASSETS.get(cacheKey);
  if(cached){
   if(cached.size>=4&&cached.size<=max&&cached.httpMetadata?.contentType==="image/jpeg"){
    const bytes=new Uint8Array(await cached.arrayBuffer());
    if(bytes.length===cached.size&&bytes[0]===255&&bytes[1]===216&&bytes.at(-2)===255&&bytes.at(-1)===217){jpg=bytes;kind="cloudflare-r2-preview-cache";}
   }else await cached.body?.cancel();
  }
  if(!jpg&&source.legacy_key===legacyKey&&Number.isSafeInteger(source.legacy_size)&&source.legacy_size>=4&&source.legacy_size<=max&&/^[a-f0-9]{64}$/.test(source.legacy_sha256||"")){
   const legacy=await env.ASSETS.get(legacyKey);
   if(legacy){
    if(legacy.size===source.legacy_size&&legacy.httpMetadata?.contentType==="image/jpeg"){
     const bytes=new Uint8Array(await legacy.arrayBuffer());
     if(bytes.length===source.legacy_size&&bytes[0]===255&&bytes[1]===216&&bytes.at(-2)===255&&bytes.at(-1)===217&&hex(await crypto.subtle.digest("SHA-256",bytes))===source.legacy_sha256){jpg=bytes;kind="cloudflare-r2-legacy-preview";}
    }else await legacy.body?.cancel();
   }
  }
  if(!jpg){
   // Do not perform unrestricted PNG decompression on anonymous requests.
   // Missing previews are prepared through authenticated review/backfill before cutover.
   return json({error:"preview_not_ready"},503);
  }
  if(url.searchParams.get("check")==="1")return request.method==="HEAD"?new Response(null,{status:200,headers}):json({ready:true,format:"jpeg",width:640,height:640,version:5,source:kind},200);
  return new Response(request.method==="HEAD"?null:jpg,{status:200,headers:{...headers,"Content-Type":"image/jpeg","Content-Length":String(jpg.byteLength),"Content-Security-Policy":"default-src 'none'; sandbox","X-Asset-Source":kind}});
 }catch{return json({error:"preview_unavailable"},503);}
}

export async function handleStudioLibrary(request,env,{authorize=authenticatedAdmin,queryFactory=createPopPeelNeonQuery}={}){
 const url=new URL(request.url);
 if(url.pathname!=="/studio/api/v1/library")return null;
 const origin=request.headers.get("Origin");
 const headers={"Cache-Control":"private, no-store","Vary":"Origin","X-Content-Type-Options":"nosniff"};
 const json=(body,status=200)=>Response.json(body,{status,headers});
 if(origin!=="https://thelaunchera.com"&&origin!=="https://www.thelaunchera.com")return json({error:"origin_denied"},403);
 headers["Access-Control-Allow-Origin"]=origin;
 headers["Access-Control-Allow-Methods"]="GET, POST, OPTIONS";
 headers["Access-Control-Allow-Headers"]="Authorization, Content-Type";
 if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(!["GET","POST"].includes(request.method))return json({error:"method_not_allowed"},405);
 if(env.PP_NEON_TARGET!=="production"||env.PP_STUDIO_PRICING_ENABLED!=="true")return json({error:"library_unavailable"},503);
 try{
  if(!await authorize(request,undefined,env,queryFactory))return json({error:"forbidden"},403);
  const subject=JSON.parse(new TextDecoder().decode(decode(request.headers.get("Authorization").split(".")[1]))).sub;
  if(request.method==="POST"){
   if(request.headers.get("Content-Type")?.split(";")[0]!=="application/json"||!request.body)return json({error:"invalid_values"},415);
   const reader=request.body.getReader(),buffer=new Uint8Array(262144);let length=0;
   try{while(true){const {done,value}=await reader.read();if(done)break;if(length+value.byteLength>buffer.length){await reader.cancel();return json({error:"body_too_large"},413);}buffer.set(value,length);length+=value.byteLength;}}finally{reader.releaseLock();}
   let b;try{b=JSON.parse(new TextDecoder().decode(buffer.subarray(0,length)));}catch{return json({error:"invalid_json"},400);}
   if(b?.kind==="analytics_exclusion"){
    if(Object.keys(b).length!==3||typeof b.visitor_id!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(b.visitor_id)||typeof b.excluded!=="boolean")return json({error:"invalid_values"},400);
    const q=queryFactory(env),r=await q("select public.pp_studio_analytics_exclusion($1::uuid,$2::uuid,$3::boolean) as data",[subject,b.visitor_id,b.excluded]);
    const raw=r.rows?.[0]?.data,data=typeof raw==="string"?JSON.parse(raw):raw;
    if(data?.ok!==true||data.excluded!==b.excluded||data.visitor_id!==b.visitor_id.toLowerCase())return json({error:"write_unverified"},503);
    return json(data);
   }
   if(b?.kind==="notifications_mark_read"){
    if(Object.keys(b).length!==2||!Object.hasOwn(b,"id")||(b.id!==null&&(typeof b.id!=="string"||! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(b.id))))return json({error:"invalid_values"},400);
    const q=queryFactory(env),r=await q("select public.pp_studio_notifications_mark_read($1::uuid,$2::uuid) as data",[subject,b.id]);
    const raw=r.rows?.[0]?.data,data=typeof raw==="string"?JSON.parse(raw):raw;
    if(data?.ok===false&&data.reason==="not_found")return json({error:"not_found"},404);
    if(data?.ok!==true||(data.id===null?b.id!==null:typeof data.id!=="string"||data.id.toLowerCase()!==b.id?.toLowerCase())||!Number.isSafeInteger(data.updated)||data.updated<0||(b.id!==null&&data.updated>1)||!Number.isSafeInteger(data.unread)||data.unread<0)return json({error:"write_unverified"},503);
    return json(data);
   }
   if(b?.kind==="card_gifts_write"){
    const valid=(ids,max)=>Array.isArray(ids)&&ids.length<=max&&ids.every(x=>typeof x==="string"&&x.length>0&&x.length<=200)&&new Set(ids).size===ids.length;
    if(Object.keys(b).length!==3||!valid(b.expected,100)||!valid(b.ids,10)||b.ids.length!==10)return json({error:"invalid_gifts"},400);
    const q=queryFactory(env);let result;
    try{result=await q("select public.pp_studio_card_gifts_write($1::uuid,$2::text[],$3::text[]) as data",[subject,b.expected,b.ids]);}
    catch(e){if(e?.code==="40001")return json({error:"resource_changed"},409);if(e?.code==="22023")return json({error:"invalid_gifts"},400);throw e;}
    const raw=result.rows?.[0]?.data,ids=typeof raw==="string"?JSON.parse(raw):raw;
    if(!valid(ids,10)||ids.length!==10||b.ids.some(x=>!ids.includes(x)))return json({error:"write_unverified"},503);
    return json({ok:true,ids});
   }
   if(b?.kind==="bonus_resource_write"){
    const keys=["kind","resource_key","language","expected","updated_at","enabled"];
    if(Object.keys(b).length!==keys.length||!keys.every(k=>Object.hasOwn(b,k))||typeof b.resource_key!=="string"||! /^[a-z0-9][a-z0-9_-]{0,139}$/.test(b.resource_key)||!["en","es"].includes(b.language)||typeof b.expected!=="boolean"||typeof b.enabled!=="boolean"||typeof b.updated_at!=="string"||b.updated_at.length>64||!Number.isFinite(Date.parse(b.updated_at)))return json({error:"invalid_bonus"},400);
    const q=queryFactory(env);let result;
    try{result=await q("select public.pp_studio_bonus_resource_write($1::uuid,$2::text,$3::text,$4::boolean,$5::text,$6::boolean) as data",[subject,b.resource_key,b.language,b.expected,b.updated_at,b.enabled]);}
    catch(e){if(e?.code==="40001")return json({error:"resource_changed"},409);if(e?.code==="P0002")return json({error:"not_found"},404);if(e?.code==="22023"||e?.code==="22007")return json({error:"invalid_bonus"},400);throw e;}
    const raw=result.rows?.[0]?.data,row=typeof raw==="string"?JSON.parse(raw):raw;
    if(!row||row.resource_key!==b.resource_key||row.language!==b.language||row.enabled!==b.enabled||typeof row.updated_at!=="string")return json({error:"write_unverified"},503);
    return json({ok:true,row});
   }
   if(b?.kind==="creative_freebie_write"){
    const plain=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
    const allowedUpdate=["title","source_url","cover_url","description","category","email_template_id","access_verified","rights_verified","published","archived"];
    if(Object.keys(b).some(k=>!["kind","action","product","language","expected","values"].includes(k))||!["create","update"].includes(b.action)||typeof b.product!=="string"||! /^[a-z0-9][a-z0-9-]{0,79}$/.test(b.product)||!["en","es"].includes(b.language)||!plain(b.values))return json({error:"invalid_freebie"},400);
    if(b.action==="create"){
     if(b.expected!==null||Object.keys(b.values).length!==2||typeof b.values.title!=="string"||typeof b.values.source_url!=="string")return json({error:"invalid_freebie"},400);
    }else if(!plain(b.expected)||Object.keys(b.expected).length!==1||typeof b.expected.updated_at!=="string"||Object.keys(b.values).length!==allowedUpdate.length||!allowedUpdate.every(k=>Object.hasOwn(b.values,k))||typeof b.values.title!=="string"||typeof b.values.source_url!=="string"||!(b.values.cover_url===null||typeof b.values.cover_url==="string")||typeof b.values.description!=="string"||typeof b.values.category!=="string"||!(b.values.email_template_id===null||typeof b.values.email_template_id==="string")||!["access_verified","rights_verified","published","archived"].every(k=>typeof b.values[k]==="boolean"))return json({error:"invalid_freebie"},400);
    const q=queryFactory(env);let result;
    try{result=await q("select public.pp_studio_creative_freebie_write($1::uuid,$2::text,$3::text,$4::text,$5::jsonb,$6::jsonb) as data",[subject,b.action,b.product,b.language,b.expected===null?null:JSON.stringify(b.expected),JSON.stringify(b.values)]);}
    catch(e){if(e?.code==="40001")return json({error:"resource_changed"},409);if(e?.code==="23505")return json({error:"already_exists"},409);if(e?.code==="P0002")return json({error:"not_found"},404);if(e?.code==="22023")return json({error:"invalid_freebie"},400);throw e;}
    const raw=result.rows?.[0]?.data,row=typeof raw==="string"?JSON.parse(raw):raw;
    if(!row||row.product!==b.product||row.language!==b.language||typeof row.updated_at!=="string"||row.title!==b.values.title.trim()||row.source_url!==b.values.source_url.trim()||(b.action==="create"?(row.published!==false||row.archived!==false):allowedUpdate.some(k=>!["title","source_url"].includes(k)&&row[k]!==b.values[k])))return json({error:"write_unverified"},503);
    return json({ok:true,row});
   }
   if(b?.kind==="pack_write"){
    const plain=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
    const slug=/^[a-z0-9][a-z0-9_-]{0,139}$/;
    const expectedKeys=["price_cents","published","sale_enabled","name_en","name_es","members"];
    const ids=x=>Array.isArray(x)&&x.length<=100&&x.every(v=>typeof v==="string"&&slug.test(v))&&new Set(x).size===x.length;
    const names=x=>typeof x==="string"&&x.trim().length>0&&x.trim().length<=200;
    if(Object.keys(b).some(k=>!["kind","slug","action","expected","values"].includes(k))||typeof b.slug!=="string"||!slug.test(b.slug)||!["members","names","publish","withdraw"].includes(b.action)||!plain(b.expected)||!plain(b.values)||Object.keys(b.expected).length!==expectedKeys.length||!expectedKeys.every(k=>Object.hasOwn(b.expected,k))||!(b.expected.price_cents===null||Number.isSafeInteger(b.expected.price_cents))||typeof b.expected.published!=="boolean"||typeof b.expected.sale_enabled!=="boolean"||typeof b.expected.name_en!=="string"||typeof b.expected.name_es!=="string"||!ids(b.expected.members))return json({error:"invalid_pack"},400);
    if(b.action==="members"?(Object.keys(b.values).length!==1||!ids(b.values.members)||b.values.members.length<2):b.action==="names"?(Object.keys(b.values).length!==2||!names(b.values.name_en)||!names(b.values.name_es)):Object.keys(b.values).length!==0)return json({error:"invalid_pack"},400);
    const q=queryFactory(env);let result;
    try{result=await q("select public.pp_studio_pack_write($1::uuid,$2::text,$3::text,$4::jsonb,$5::jsonb) as data",[subject,b.slug,b.action,JSON.stringify(b.expected),JSON.stringify(b.values)]);}
    catch(e){if(e?.code==="40001")return json({error:"pack_changed"},409);if(e?.code==="P0002")return json({error:"not_found"},404);if(e?.code==="22023")return json({error:"pack_not_eligible"},422);throw e;}
    const raw=result.rows?.[0]?.data,data=typeof raw==="string"?JSON.parse(raw):raw,row=data?.row;
    const wantedMembers=b.action==="members"?b.values.members:b.expected.members;
    if(data?.ok!==true||row?.slug!==b.slug||row.price_cents!==b.expected.price_cents||!ids(data.members)||JSON.stringify([...data.members].sort())!==JSON.stringify([...wantedMembers].sort())||row.name_en!==(b.action==="names"?b.values.name_en.trim():b.expected.name_en)||row.name_es!==(b.action==="names"?b.values.name_es.trim():b.expected.name_es)||row.published!==(b.action==="publish"?true:b.action==="withdraw"?false:b.expected.published)||row.sale_enabled!==(b.action==="publish"?true:b.action==="withdraw"?false:b.expected.sale_enabled))return json({error:"write_unverified"},503);
    return json(data);
   }
   if(b?.kind==="preview_backfill"){
    // One asset per authenticated request. Never alter commercial state or original bytes.
    if(typeof b.public_id!=="string"||! /^[a-z0-9][a-z0-9_-]{0,139}$/.test(b.public_id)||Object.keys(b).some(k=>!["kind","public_id"].includes(k)))return json({error:"invalid_preview"},400);
    if(!env.ASSETS)return json({error:"preview_unavailable"},503);
    const q=queryFactory(env),lookup=await q("select public.pp_public_preview_source($1::text) as data",[b.public_id]);
    const raw=lookup.rows?.[0]?.data,source=typeof raw==="string"?JSON.parse(raw):raw;
    if(!source||source.public_id!==b.public_id)return json({error:"not_found"},404);
    // Reuse existing public delivery checks; skip generation if a protected preview already works.
    const check=()=>handlePublicPreview(new Request("https://downloads.thelaunchera.com/public/preview/"+b.public_id+"?check=1"),env,{queryFactory:()=>async()=>lookup});
    const existing=await check();
    if(existing.status===200)return json({ok:true,public_id:b.public_id,ready:true,generated:false});
    if(existing.status!==503)return json({error:"preview_unavailable"},503);
    // Conservative decompression budget for authenticated recovery; large files need offline processing.
    if(!Number.isSafeInteger(source.original_size)||source.original_size>8*1024*1024)return json({error:"offline_preview_required"},422);
    const key=source.original_key;
    if(typeof key!=="string"||!/^originals\/(?:catalog\/[a-zA-Z0-9_-]+|recovered-lab\/[a-f0-9]{64})\.png$/.test(key))return json({error:"invalid_original"},422);
    const head=await env.ASSETS.get(key,{range:{offset:0,length:33}});
    if(!head)return json({error:"original_not_found"},404);
    const prefix=await head.arrayBuffer();
    if(prefix.byteLength!==33)return json({error:"invalid_original"},422);
    const v=new DataView(prefix),width=v.getUint32(16),height=v.getUint32(20);
    if(v.getUint32(0)!==0x89504e47||v.getUint32(4)!==0x0d0a1a0a||v.getUint32(8)!==13||v.getUint32(12)!==0x49484452||!width||!height||width*height>4000000||width>4096||height>4096)return json({error:"offline_preview_required"},422);
    const receipt=await verifyStudioReviewOriginal(env,{public_id:b.public_id,r2_key:key,size:source.original_size,sha256:source.original_sha256},b.public_id);
    if(!receipt)return json({error:"physical_review_failed"},422);
    // Recheck current publication, not the earlier lookup, before reporting success.
    const verified=await handlePublicPreview(new Request("https://downloads.thelaunchera.com/public/preview/"+b.public_id+"?check=1"),env,{queryFactory});
    if(verified.status!==200)return json({error:"preview_unverified"},503);
    return json({ok:true,public_id:b.public_id,ready:true,generated:true});
   }
   if(b?.kind==="organize"){
    const allowed=["kind","p_name_en","p_name_es","p_slug","p_category","p_collection","p_items","p_pack_price"];
    const validText=(v,max)=>typeof v==="string"&&v.trim().length>0&&v.trim().length<=max;
    const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
    if(Object.keys(b).some(k=>!allowed.includes(k))||!validText(b.p_name_en,80)||!validText(b.p_name_es,80)||typeof b.p_slug!=="string"||! /^[a-z0-9][a-z0-9-]{0,59}$/.test(b.p_slug)||!validText(b.p_category,160)||typeof b.p_collection!=="string"||(!["__new","__keep"].includes(b.p_collection)&&!uuid.test(b.p_collection))||!Array.isArray(b.p_items)||b.p_items.length<1||b.p_items.length>100||b.p_items.some(x=>!x||typeof x!=="object"||Array.isArray(x)||Object.keys(x).length!==2||!validText(x.public_id,200)||!validText(x.title,180))||new Set(b.p_items.map(x=>x.public_id)).size!==b.p_items.length||(b.p_pack_price!==null&&(!Number.isInteger(b.p_pack_price)||b.p_pack_price<50||b.p_pack_price>1000000||b.p_items.length<2)))return json({error:"invalid_organization"},400);
    const q=queryFactory(env);let result;
    try{result=await q("select public.pp_studio_organize_neon($1::uuid,$2::text,$3::text,$4::text,$5::text,$6::text,$7::jsonb,$8::integer) as data",[subject,b.p_name_en,b.p_name_es,b.p_slug,b.p_category,b.p_collection,JSON.stringify(b.p_items),b.p_pack_price]);}
    catch(e){if(e?.code==="P0001"||e?.code==="22023"||e?.code==="22P02")return json({error:"invalid_organization"},400);throw e;}
    const value=result.rows?.[0]?.data,data=typeof value==="string"?JSON.parse(value):value;
    if(data?.ok!==true||data.updated!==b.p_items.length||data.pack_slug!==(b.p_pack_price===null?null:b.p_slug)||(b.p_collection==="__keep"?data.collection_id!==null:!uuid.test(data.collection_id||"")||(b.p_collection!=="__new"&&data.collection_id!==b.p_collection)))return json({error:"write_unverified"},503);
    return json(data);
   }
   if(b?.kind==="planner_prices_repair"){
    if(Object.keys(b).sort().join(",")!=="edit,expected,kind"||!b.expected||typeof b.expected!=="object"||Array.isArray(b.expected)||!b.edit||typeof b.edit!=="object"||Array.isArray(b.edit))return json({error:"invalid_config"},400);
    const q=queryFactory(env);let r;
    try{r=await q("select public.pp_studio_planner_prices_repair($1::uuid,$2::jsonb,$3::jsonb) as data",[subject,JSON.stringify(b.expected),JSON.stringify(b.edit)]);}
    catch(e){if(e?.code==="40001")return json({error:"config_changed"},409);if(["P0002","P0003","22023","22P02"].includes(e?.code))return json({error:"invalid_config"},400);throw e;}
    const raw=r.rows?.[0]?.data,value=typeof raw==="string"?JSON.parse(raw):raw;
    if(!value||!Array.isArray(value.products)||value.bundle_cents!==b.edit.bundle_cents||value.checkout_enabled!==b.expected.checkout_enabled||value.mini_cents!==b.expected.mini_cents||!Array.isArray(value.gifts)||value.gifts.length!==b.edit.gifts?.length)return json({error:"write_unverified"},503);
    return json({ok:true,value});
   }
   if(b?.kind==="games_catalog_write"){
    if(Object.keys(b).sort().join(",")!=="edits,expected,kind"||!b.expected||typeof b.expected!=="object"||Array.isArray(b.expected)||!Array.isArray(b.edits)||b.edits.length>50)return json({error:"invalid_catalog"},400);
    const q=queryFactory(env);let r;
    try{r=await q("select public.pp_studio_games_catalog_write($1::uuid,$2::jsonb,$3::jsonb) as data",[subject,JSON.stringify(b.expected),JSON.stringify(b.edits)]);}
    catch(e){if(e?.code==="40001")return json({error:"catalog_changed"},409);if(["P0002","P0003","22023","22P02"].includes(e?.code))return json({error:"invalid_catalog"},400);throw e;}
    const raw=r.rows?.[0]?.data,value=typeof raw==="string"?JSON.parse(raw):raw;
    if(!value||!Array.isArray(value.products)||value.products.length!==b.edits.length||!["access_ready","sales_locked","checkout_enabled"].every(k=>value[k]===b.expected[k]))return json({error:"write_unverified"},503);
    return json({ok:true,value});
   }
   if(b?.kind==="card_prices_write"){
    const valid=x=>x&&typeof x==="object"&&!Array.isArray(x)&&["animated,digital,print","animated,digital,peel,print"].includes(Object.keys(x).sort().join(","))&&Object.values(x).every(v=>Number.isSafeInteger(v)&&v>=1&&v<=1000000);
    if(Object.keys(b).sort().join(",")!=="expected,kind,prices"||!valid(b.expected)||!valid(b.prices))return json({error:"invalid_prices"},400);
    const q=queryFactory(env);let r;
    try{r=await q("select public.pp_studio_card_prices_write($1::uuid,$2::jsonb,$3::jsonb) as data",[subject,JSON.stringify(b.expected),JSON.stringify(b.prices)]);}
    catch(e){if(e?.code==="40001")return json({error:"prices_changed"},409);throw e;}
    const raw=r.rows?.[0]?.data,value=typeof raw==="string"?JSON.parse(raw):raw;
    if(value?.currency!=="usd"||!valid(value.prices)||Object.keys(b.prices).some(k=>value.prices[k]!==b.prices[k]))return json({error:"write_unverified"},503);
    return json({ok:true,value});
   }
   if(b?.kind==="metricool_approve"){
    const payload=b.payload;
    if(Object.keys(b).length!==2||!payload||typeof payload!=="object"||Array.isArray(payload)||Object.keys(payload).sort().join(",")!=="asset_url,caption,format,language,scheduled_date,source_url,title"||!["source_url","title","caption","asset_url","format","scheduled_date"].every(k=>typeof payload[k]==="string")||!(payload.language===null||typeof payload.language==="string"))return json({error:"invalid_approval"},400);
    const q=queryFactory(env),r=await q("select public.pp_studio_metricool_approve($1::uuid,$2::jsonb) as data",[subject,JSON.stringify(payload)]);
    const raw=r.rows?.[0]?.data,row=typeof raw==="string"?JSON.parse(raw):raw;
    if(row?.brand_key!=="pop_and_peel"||row.source_url!==payload.source_url||row.caption!==payload.caption.trim()||row.asset_url!==payload.asset_url||row.scheduled_date!==payload.scheduled_date||!["pending","queued","failed"].includes(row.notion_sync_status))return json({error:"write_unverified"},503);
    return json({ok:true,row});
   }
   if(b?.kind==="commercialize_verified"){
    if(Object.keys(b).length!==4||typeof b.sticker_id!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(b.sticker_id)||typeof b.title!=="string"||!b.title.trim()||b.title.trim().length>180||typeof b.category!=="string"||!/^[a-z0-9][a-z0-9-]{0,79}$/.test(b.category))return json({error:"invalid_listing"},400);
    const q=queryFactory(env),lookup=await q("select public.pp_studio_listing_source($1::uuid,$2::uuid) as data",[subject,b.sticker_id]);
    const raw=lookup.rows?.[0]?.data,source=typeof raw==="string"?JSON.parse(raw):raw;
    if(!source||!env.ASSETS||source.r2_key!=="originals/"+source.storage_path||!/^(catalog\/[a-zA-Z0-9_-]+|recovered-lab\/[a-f0-9]{64})\.png$/.test(source.storage_path)||!Number.isSafeInteger(source.size)||source.size<33||source.size>40*1024*1024||!/^[a-f0-9]{64}$/.test(source.sha256))return json({error:"verified_original_required"},422);
    const obj=await env.ASSETS.get(source.r2_key);if(!obj||obj.size!==source.size){await obj?.body?.cancel();return json({error:"original_unverified"},422);}
    const bytes=await obj.arrayBuffer();if(bytes.byteLength!==source.size||hex(await crypto.subtle.digest("SHA-256",bytes))!==source.sha256)return json({error:"original_unverified"},422);
    const v=new DataView(bytes);if(v.getUint32(0)!==0x89504e47||v.getUint32(4)!==0x0d0a1a0a||v.getUint32(8)!==13||v.getUint32(12)!==0x49484452||!v.getUint32(16)||!v.getUint32(20))return json({error:"invalid_png"},422);
    let a=2166136261,h=0x9e3779b9;for(let j=0;j<b.sticker_id.length;j++){const c=b.sticker_id.charCodeAt(j);a=Math.imul(a^c,16777619);h=Math.imul(h^c,2246822519);h^=h>>>13;}
    const public_id="pp-"+(a>>>0).toString(16).padStart(8,"0")+(h>>>0).toString(16).padStart(8,"0").slice(0,4);
    const result=await q("select public.pp_studio_listing_create($1::uuid,$2::uuid,$3::text,$4::text,$5::jsonb) as data",[subject,b.sticker_id,b.title.trim(),b.category,JSON.stringify({...source,public_id})]);
    const value=result.rows?.[0]?.data,row=typeof value==="string"?JSON.parse(value):value;
    if(row?.ok!==true||row.sticker_id!==b.sticker_id||row.public_id!==public_id||row.published!==false||row.sale_enabled!==false||row.review_state!=="pending"||row.r2_verified!==true)return json({error:"write_unverified"},503);
    return json(row);
   }
   if(b?.kind==="commercial_metadata"){
    const plain=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
    const fields=["title","category"];
    if(typeof b.public_id!=="string"||b.public_id.length<1||b.public_id.length>200||Object.keys(b).some(k=>!["kind","public_id","previous","values"].includes(k))||!plain(b.previous)||!plain(b.values)||Object.keys(b.previous).length!==2||!fields.every(k=>typeof b.previous[k]==="string")||!Object.keys(b.values).length||Object.keys(b.values).some(k=>!fields.includes(k)||typeof b.values[k]!=="string"||!b.values[k].trim()))return json({error:"invalid_metadata"},400);
    const q=queryFactory(env);
    const result=await q("select public.pp_studio_commercial_metadata($1::uuid,$2::text,$3::jsonb,$4::jsonb) as data",[subject,b.public_id,JSON.stringify(b.previous),JSON.stringify(b.values)]);
    const value=result.rows?.[0]?.data,row=typeof value==="string"?JSON.parse(value):value;
    if(!row||row.public_id!==b.public_id||!fields.every(k=>row[k]===(Object.hasOwn(b.values,k)?b.values[k].trim():b.previous[k])))return json({error:"write_unverified"},503);
    return json({ok:true,row});
   }
   if(b?.kind==="commercial_review"){
    const states=["pending","qualified","archived"];
    if(typeof b.public_id!=="string"||b.public_id.length<1||b.public_id.length>200||!states.includes(b.previous)||!states.includes(b.target)||Object.keys(b).some(k=>!["kind","public_id","previous","target"].includes(k)))return json({error:"invalid_review"},400);
    const q=queryFactory(env);let receipt=null;
    if(b.target==="qualified"){
     if(!env.ASSETS||! /^[a-z0-9][a-z0-9_-]{0,139}$/.test(b.public_id))return json({error:"physical_review_required"},422);
     const lookup=await q("select public.pp_studio_commercial_review_source($1::uuid,$2::text,$3::text) as data",[subject,b.public_id,b.previous]);
     const value=lookup.rows?.[0]?.data,source=typeof value==="string"?JSON.parse(value):value;
     receipt=await verifyStudioReviewOriginal(env,source,b.public_id);
     if(!receipt)return json({error:"physical_review_failed"},422);
    }
    const result=await q("select public.pp_studio_commercial_review($1::uuid,$2::text,$3::text,$4::text,$5::jsonb) as data",[subject,b.public_id,b.previous,b.target,receipt===null?null:JSON.stringify(receipt)]);
    const value=result.rows?.[0]?.data,row=typeof value==="string"?JSON.parse(value):value;
    if(!row||row.public_id!==b.public_id||row.review_state!==b.target||row.published!==(b.target==="qualified")||row.sale_enabled!==(b.target==="qualified"))return json({error:"write_unverified"},503);
    return json({ok:true,row});
   }
   const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
   if(!b||!["collections","shop_categories","stickers"].includes(b.kind)||(b.id!=null&&!uuid.test(b.id))||(b.kind==="shop_categories"&&b.id!=null)||!b.values||typeof b.values!=="object"||Array.isArray(b.values))return json({error:"invalid_values"},400);
   if(b.kind==="stickers"&&!uuid.test(b.id||""))return json({error:"invalid_values"},400);
   const q=queryFactory(env);
   const r=b.kind==="stickers"?await q("select public.pp_studio_sticker_edit($1::uuid,$2::uuid,$3::jsonb) as data",[subject,b.id,JSON.stringify(b.values)]):await q("select public.pp_studio_library_collection_write($1::uuid,$2::text,$3::uuid,$4::jsonb) as data",[subject,b.kind,b.id??null,JSON.stringify(b.values)]);
   const data=r.rows?.[0]?.data,row=typeof data==="string"?JSON.parse(data):data;
   if(!row||(b.kind==="stickers"?row.id!==b.id:row.slug!==String(b.values.slug||"").trim()||(b.kind==="collections"&&(!uuid.test(row.id||"")||(b.id&&row.id!==b.id)))))return json({error:"write_unverified"},503);
   return json({ok:true,row});
  }
  const kind=url.searchParams.get("kind"),offsetText=url.searchParams.get("offset")??"0",limitText=url.searchParams.get("limit")??"500";
  if(["metricool_approvals","metricool_posts","analytics_events","analytics_archive","analytics_excluded","instagram_snapshot","email_snapshot","historical_products","size_prices","inquiry_counts"].includes(kind)){
   if([...url.searchParams.keys()].some(k=>k!=="kind")||url.searchParams.getAll("kind").length!==1)return json({error:"invalid_page"},400);
   const q=queryFactory(env),r=await q("select public.pp_studio_migrated_read($1::uuid,$2::text) as data",[subject,kind]);
   if(r.rows?.length!==1)return json({error:"library_unavailable"},503);
   const raw=r.rows[0].data,data=typeof raw==="string"?JSON.parse(raw):raw;
   if(["instagram_snapshot","email_snapshot"].includes(kind)?!(data===null||(data&&typeof data==="object"&&!Array.isArray(data))):!Array.isArray(data))return json({error:"library_unavailable"},503);
   return json({data});
  }
  if(kind==="remaining_settings"){
   if([...url.searchParams.keys()].some(k=>k!=="kind")||url.searchParams.getAll("kind").length!==1)return json({error:"invalid_page"},400);
   const q=queryFactory(env),r=await q("select public.pp_studio_remaining_settings($1::uuid) as data",[subject]);
   const raw=r.rows?.[0]?.data,data=typeof raw==="string"?JSON.parse(raw):raw;
   if(!Array.isArray(data)||data.length>13||data.some(x=>typeof x?.key!=="string"||!Object.hasOwn(x,"value")))return json({error:"library_unavailable"},503);
   return json({data});
  }
  if(kind==="notifications"){
   if([...url.searchParams.keys()].some(k=>k!=="kind")||url.searchParams.getAll("kind").length!==1)return json({error:"invalid_page"},400);
   const q=queryFactory(env);
   const r=await q("select public.pp_studio_notifications_read($1::uuid) as data",[subject]);
   const raw=r.rows?.[0]?.data,data=typeof raw==="string"?JSON.parse(raw):raw;
   if(!data||!Number.isSafeInteger(data.unread)||data.unread<0||!Array.isArray(data.rows)||data.rows.length>100||data.unread<data.rows.filter(x=>x?.read_at===null).length)return json({error:"library_unavailable"},503);
   return json({rows:data.rows,unread:data.unread});
  }
  if(kind==="card_gifts"){
   if([...url.searchParams.keys()].some(k=>k!=="kind")||url.searchParams.getAll("kind").length!==1)return json({error:"invalid_page"},400);
   const q=queryFactory(env),r=await q("select public.pp_studio_card_gifts_read($1::uuid) as data",[subject]);
   const raw=r.rows?.[0]?.data,ids=typeof raw==="string"?JSON.parse(raw):raw;
   if(!Array.isArray(ids)||ids.length>100||ids.some(x=>typeof x!=="string"||!x.length||x.length>200)||new Set(ids).size!==ids.length)return json({error:"library_unavailable"},503);
   return json({ids});
  }
  if(kind==="card_catalog"||kind==="card_artwork"){
   if([...url.searchParams.keys()].some(k=>k!=="kind")||url.searchParams.getAll("kind").length!==1)return json({error:"invalid_page"},400);
   const art=kind==="card_artwork",q=queryFactory(env),r=art?await q("select public.pp_studio_card_artwork_read($1::uuid) as data",[subject]):await q("select public.pp_studio_card_catalog_read($1::uuid) as data",[subject]);
   const raw=r.rows?.[0]?.data,rows=typeof raw==="string"?JSON.parse(raw):raw;
   if(!Array.isArray(rows)||rows.length>500||rows.some(x=>typeof x?.design_id!=="string"||(art?(!["en","es"].includes(x.language)||!["png","jpg"].includes(x.file_format)||!(x.expected_bytes===null||Number.isSafeInteger(Number(x.expected_bytes))&&Number(x.expected_bytes)>=0)||!(x.verified_at===null||typeof x.verified_at==="string")||Object.hasOwn(x,"object_path")||Object.hasOwn(x,"drive_file_id")||Object.hasOwn(x,"verified_sha256")):(!["title_en","title_es","category","collection","status"].every(k=>typeof x[k]==="string")||typeof x.created_at!=="string"))))return json({error:"library_unavailable"},503);
   return json({rows});
  }
  if(kind==="natalia_audio_inventory"){
   if([...url.searchParams.keys()].some(k=>k!=="kind")||url.searchParams.getAll("kind").length!==1)return json({error:"invalid_page"},400);
   return json(await readNataliaAudioInventory(env));
  }
  if(kind==="storage_physical_audit"){
   if([...url.searchParams.keys()].some(k=>!["kind","offset"].includes(k)||url.searchParams.getAll(k).length!==1)||url.searchParams.getAll("kind").length!==1||url.searchParams.getAll("offset").length!==1||!/^\d{1,6}$/.test(offsetText)||Number(offsetText)>100000||Number(offsetText)%5!==0)return json({error:"invalid_page"},400);
   const offset=Number(offsetText),q=queryFactory(env),r=await q("select public.pp_studio_r2_audit_page($1::uuid,$2::integer) as data",[subject,offset]);
   const raw=r.rows?.[0]?.data,data=typeof raw==="string"?JSON.parse(raw):raw;
   if(r.rows?.length!==1)return json({error:"library_unavailable"},503);
   return json(await auditStudioR2Page(env,data,offset));
  }
  if(kind==="storage_read"){
   if([...url.searchParams.keys()].some(k=>k!=="kind")||url.searchParams.getAll("kind").length!==1)return json({error:"invalid_page"},400);
   const q=queryFactory(env),r=await q("select public.pp_studio_storage_read($1::uuid) as data",[subject]);
   const raw=r.rows?.[0]?.data,data=typeof raw==="string"?JSON.parse(raw):raw;
   const exact=(o,keys)=>o!==null&&typeof o==="object"&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
   const count=n=>Number.isSafeInteger(n)&&n>=0;
   const stamp=v=>v===null||(typeof v==="string"&&Number.isFinite(Date.parse(v)));
   const allowed=new Set(["pop-peel-originals","pop-peel-previews","pop-peel-card-delivery","pop-peel-games","pop-peel-planner-delivery"]);
   const fields=["total","verified","pending","copied","failed","verified_bytes"];
   const eventFields=["created_at","consumer","asset_path","source","input_source","outcome","bytes","status_code","trace_id"];
   if(r.rows?.length!==1||!exact(data,["inventory","events","event_count","latest_event"])||!Array.isArray(data.inventory)||data.inventory.length>allowed.size||new Set(data.inventory.map(x=>x?.bucket)).size!==data.inventory.length||
    !data.inventory.every(x=>exact(x,["bucket",...fields])&&allowed.has(x.bucket)&&fields.every(k=>count(x[k]))&&x.verified+x.pending+x.copied+x.failed<=x.total)||
    !Array.isArray(data.events)||data.events.length>30||!count(data.event_count)||data.event_count<data.events.length||!stamp(data.latest_event)||
    !data.events.every(x=>exact(x,eventFields)&&stamp(x.created_at)&&x.created_at!==null&&["consumer","asset_path","source","input_source","outcome","trace_id"].every(k=>x[k]===null||typeof x[k]==="string"&&x[k].length<=4096)&&(x.bytes===null||count(x.bytes))&&(x.status_code===null||count(x.status_code))))return json({error:"library_unavailable"},503);
   let r2_readable=false;
   try{if(env.ASSETS){await env.ASSETS.list({limit:1});r2_readable=true;}}catch{}
   return json({...data,r2_readable});
  }
  if(kind==="integration_snapshots"){
   if([...url.searchParams.keys()].some(k=>k!=="kind")||url.searchParams.getAll("kind").length!==1)return json({error:"invalid_page"},400);
   const q=queryFactory(env),r=await q("select public.pp_studio_integration_snapshots($1::uuid) as data",[subject]);
   const raw=r.rows?.[0]?.data,data=typeof raw==="string"?JSON.parse(raw):raw;
   const exact=(o,keys)=>o!==null&&typeof o==="object"&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
   const count=n=>Number.isSafeInteger(n)&&n>=0;
   const stamp=v=>v===null||(typeof v==="string"&&Number.isFinite(Date.parse(v)));
   const part=(p,valid,nullable=false)=>exact(p,["data","error"])&&typeof p.error==="boolean"&&(p.error?p.data===null:(p.data===null?nullable:valid(p.data)));
   if(r.rows?.length!==1||!exact(data,["instagram","resend","approvals","posts"])||
    !part(data.instagram,x=>exact(x,["account","synced_at"])&&x.account==="popandpeelstudio"&&stamp(x.synced_at),true)||
    !part(data.resend,x=>exact(x,["synced_at"])&&stamp(x.synced_at),true)||
    !part(data.approvals,x=>exact(x,["total","queued"])&&count(x.total)&&count(x.queued)&&x.queued<=x.total)||
    !part(data.posts,x=>exact(x,["total","scheduled","published","synced_at"])&&count(x.total)&&count(x.scheduled)&&count(x.published)&&x.scheduled+x.published<=x.total&&stamp(x.synced_at)))return json({error:"library_unavailable"},503);
   return json(data);
  }
  if(kind==="marketing_summary"||kind==="marketing_subscribers"){
   const page=kind==="marketing_subscribers",params=page?["kind","offset"]:["kind"];
   if([...url.searchParams.keys()].some(k=>!params.includes(k)||url.searchParams.getAll(k).length!==1)||url.searchParams.getAll("kind").length!==1||(page&&(!/^\d{1,7}$/.test(offsetText)||Number(offsetText)>1000000)))return json({error:"invalid_page"},400);
   const q=queryFactory(env),r=page?await q("select public.pp_studio_subscribers_read($1::uuid,$2::integer) as data",[subject,Number(offsetText)]):await q("select public.pp_studio_marketing_read($1::uuid) as data",[subject]);
   const raw=r.rows?.[0]?.data,data=typeof raw==="string"?JSON.parse(raw):raw;
   const validRows=rows=>Array.isArray(rows)&&rows.length<=100&&rows.every(x=>typeof x?.id==="string"&&typeof x.email==="string"&&["en","es"].includes(x.language)&&["consent_at","unsubscribed_at","email_verified_at"].every(k=>x[k]===null||typeof x[k]==="string"))&&new Set(rows.map(x=>x.id)).size===rows.length;
   const countKeys=["fitness_members","mini_requests","mini_confirmed","creative_products","creative_variants","creative_requests"];
   const nonnegative=n=>Number.isSafeInteger(n)&&n>=0;
   if(page){if(!validRows(data))return json({error:"library_unavailable"},503);return json({rows:data,offset:Number(offsetText)});}
   if(!data||!validRows(data.subscribers)||!nonnegative(data.total_subscribers)||!nonnegative(data.active_consent)||data.active_consent>data.total_subscribers||data.subscribers.length!==Math.min(100,data.total_subscribers)||!countKeys.every(k=>nonnegative(data.counts?.[k]))||data.counts.mini_confirmed>data.counts.mini_requests||data.counts.creative_products>data.counts.creative_variants)return json({error:"library_unavailable"},503);
   return json(data);
  }
  if(kind==="bonus_resources"){
   if([...url.searchParams.keys()].some(k=>k!=="kind")||url.searchParams.getAll("kind").length!==1)return json({error:"invalid_page"},400);
   const q=queryFactory(env),r=await q("select public.pp_studio_bonus_resources_read($1::uuid) as data",[subject]);
   const raw=r.rows?.[0]?.data,rows=typeof raw==="string"?JSON.parse(raw):raw;
   if(!Array.isArray(rows)||rows.length>500||rows.some(x=>typeof x?.resource_key!=="string"||!["en","es"].includes(x.language)||typeof x.title!=="string"||!Number.isSafeInteger(x.source_page_count)||typeof x.updated_at!=="string"||!["enabled","license_owner_confirmed","adaptation_reviewed","copy_access_verified"].every(k=>typeof x[k]==="boolean")))return json({error:"library_unavailable"},503);
   return json({rows});
  }
  if(kind==="creative_freebies"){
   if([...url.searchParams.keys()].some(k=>k!=="kind")||url.searchParams.getAll("kind").length!==1)return json({error:"invalid_page"},400);
   const q=queryFactory(env),r=await q("select public.pp_studio_creative_freebies_read($1::uuid) as data",[subject]);
   const raw=r.rows?.[0]?.data,data=typeof raw==="string"?JSON.parse(raw):raw;
   if(!data||!Array.isArray(data.resources)||data.resources.length>500||!Array.isArray(data.requests)||data.requests.length>50||!Number.isSafeInteger(data.total_requests)||data.total_requests<data.requests.length||data.resources.some(x=>typeof x?.product!=="string"||!["en","es"].includes(x.language)||!Number.isSafeInteger(x.request_count)||!Number.isSafeInteger(x.delivered_count))||data.requests.some(x=>typeof x?.id!=="string"||typeof x.email!=="string"))return json({error:"library_unavailable"},503);
   return json(data);
  }
  if(!["stickers","collections","shop_categories","shop_catalog","shop_packs","shop_pack_members"].includes(kind)||!/^\d{1,7}$/.test(offsetText)||!/^\d{1,3}$/.test(limitText))return json({error:"invalid_page"},400);
  const offset=Number(offsetText),limit=Number(limitText);
  if(offset>1000000||limit<1||limit>500)return json({error:"invalid_page"},400);
  const q=queryFactory(env);
  const r=await q("select public.pp_studio_library_list($1::uuid,$2::text,$3::integer,$4::integer) as data",[subject,kind,offset,limit]);
  const data=r.rows?.[0]?.data,rows=typeof data==="string"?JSON.parse(data):data;
  if(!Array.isArray(rows)||rows.length>limit)return json({error:"library_unavailable"},503);
  return json({rows});
 }catch(e){const status=e?.code==="23505"?409:e?.code==="42501"?403:e?.code==="22023"?400:503;return json({error:status===409?"already_exists":status===403?"forbidden":status===400?"invalid_values":"library_unavailable"},status);}
}

// Retain staging for retries; only the exact import namespace is eligible.
// Signed upload URLs expire in five minutes, well before this retention window.
export async function cleanupIncoming(bucket, now=Date.now()){
 const cutoff=now-48*60*60*1000;
 const pattern=/^_incoming\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{64}\.png$/;
 let cursor,deleted=0;
 // Bound each invocation; later daily runs continue draining the prefix.
 for(let page=0;page<20;page++){
  const result=await bucket.list({prefix:"_incoming/",limit:500,...(cursor?{cursor}:{})});
  const expired=result.objects.filter(o=>pattern.test(o.key)&&Number.isFinite(new Date(o.uploaded).getTime())&&new Date(o.uploaded).getTime()<cutoff).map(o=>o.key);
  if(expired.length){await bucket.delete(expired);deleted+=expired.length;}
  if(!result.truncated||!result.cursor)break;
  cursor=result.cursor;
 }
 return deleted;
}

export default {async scheduled(event,env,ctx){
 if(event.cron==="*/2 * * * *"){
  ctx.waitUntil(runPurchaseFollowups(env).catch(()=>console.error("Pop & Peel purchase follow-up processing failed")));
  ctx.waitUntil(runCardGifts(env).catch(()=>console.error("Pop & Peel card gift processing failed")));
  ctx.waitUntil(runMarketingCampaigns(env).catch(()=>console.error("Pop & Peel marketing processing requires review")));
  return;
 }
 if(env.PP_NEON_TARGET!=="preproduction")ctx.waitUntil(cleanupIncoming(env.ASSETS));
 ctx.waitUntil(logNeonConnectivity(env));
},async fetch(request,env,ctx){
 const url=new URL(request.url);
 if(url.pathname==="/contact")return handlePublicContact(request,env);
 if(url.pathname==="/freebies/starter-pack"||url.pathname==="/freebies/starter-pack/status")return handleStarterPack(request,env);
 if(url.pathname==="/studio/api/v1/inquiry-delivery"||url.pathname==="/studio/api/v1/inquiry-delivery/owner-preview"||url.pathname==="/studio/api/v1/inquiry-delivery/list"||url.pathname==="/studio/api/v1/inquiry-delivery/state"||url.pathname==="/studio/api/v1/inquiry-delivery/history")return handleInquiryDelivery(request,env);
 if(url.pathname==="/marketing/health")return handleMarketingHealth(request,env);
 if(url.pathname==="/marketing/owner-preview")return handleMarketingOwnerPreview(request,env);
 if(url.pathname==="/marketing/unsubscribe")return handleMarketingUnsubscribe(request,env);
 if(url.pathname==="/marketing/verify")return handleSubscriberVerification(request,env);
 if(url.pathname.startsWith("/email-visuals/"))return handleEmailVisuals(request,env);
 if(url.pathname==="/freebies/mini-planner")return handleMiniPlannerAccess(request,env);
 if(url.pathname==="/freebies/creative-starter-kit"||url.pathname==="/freebies/creative-starter-kit/status")return handleCreativeStarterKit(request,env);
 if(url.pathname==='/surprise/claim')return handleBusinessSurprise(request,env);
 const pricingAuth=await handleStudioPricingAuth(request,env);if(pricingAuth)return pricingAuth;
 const studioPricing=await handleStudioPricing(request,env);if(studioPricing)return studioPricing;
 const studioCommerceAdmin=await handleStudioCommerceAdmin(request,env);if(studioCommerceAdmin)return studioCommerceAdmin;
 const cardReplacement=await handleStudioCardReplacement(request,env);if(cardReplacement)return cardReplacement;
 const cardPublish=await handleStudioCardPublish(request,env);if(cardPublish)return cardPublish;
 const cardDraftUpload=await handleStudioCardDraftUpload(request,env);if(cardDraftUpload)return cardDraftUpload;
 const plannerIngest=await handleApprovedPlannerIngest(request,env);if(plannerIngest)return plannerIngest;
 const studioUpload=await handleStudioStickerUpload(request,env);if(studioUpload)return studioUpload;
 const studioOriginal=await handleStudioPrivateOriginal(request,env);if(studioOriginal)return studioOriginal;
 const studioLibrary=await handleStudioLibrary(request,env);if(studioLibrary)return studioLibrary;
 const cartActivity=await handleCartActivity(request,env);if(cartActivity)return cartActivity;
 const marketingSettings=await handleMarketingSettings(request,env);if(marketingSettings)return marketingSettings;
 const mascot=await handlePublicMascot(request,env);if(mascot)return mascot;
 const publicPreview=await handlePublicPreview(request,env);if(publicPreview)return publicPreview;
 const plannerFile=await handlePrivatePlannerFile(request,env);if(plannerFile)return plannerFile;
 // Versioned planner engine and sticker routes remain fail-closed until explicit feature activation.
 if(url.pathname==='/commerce/everyday/recover')return handleEverydayRecovery(request,env,{waitUntil:ctx?.waitUntil?.bind(ctx)});
 const plannerEngine=await handlePlannerEngine(request,env);if(plannerEngine)return plannerEngine;
 const personalStickers=await handlePlannerPersonalStickers(request,env);if(personalStickers)return personalStickers;
 const plannerStickers=await handlePlannerOwnedStickers(request,env);if(plannerStickers)return plannerStickers;
 const gameAsset=await handlePrivateGameAsset(request,env);if(gameAsset)return gameAsset;
 const questRewards=await handlePrivateQuestRewards(request,env);if(questRewards)return questRewards;
 const mixedLibrary=await handlePrivateMixedLibrary(request,env);if(mixedLibrary)return mixedLibrary;
 const nataliaPlayback=await handlePrivateNataliaPlayback(request,env);if(nataliaPlayback)return nataliaPlayback;
 // Commercial card metadata and pinned artwork are handled before generic private downloads.
 const commerce=await handlePopPeelCommerce(request,env);
 if(commerce)return commerce;
 if(url.pathname==='/stripe/webhook')return env.PP_NEON_TARGET==='production'?handlePopPeelLiveWebhook(request,env):handleStripeTestWebhook(request,env);
 const headers=responseHeaders(request);
 const json=(data,status=200)=>Response.json(data,{status,headers});
 if(request.method==="OPTIONS"){
  if(!allowedOrigins.has(request.headers.get("Origin"))||!["GET","HEAD"].includes(request.headers.get("Access-Control-Request-Method"))||request.headers.get("Access-Control-Request-Headers"))return json({error:"cors_not_allowed"},403);
  headers.set("Access-Control-Max-Age","600");
  return new Response(null,{status:204,headers});
 }
 // Preview-only Stripe configuration diagnostic; reuse authenticated Neon probe.
 if(url.pathname==="/internal/stripe-test-readiness" && request.method==="GET"){
  if(env.PP_NEON_TARGET!=="preproduction")return json({error:"not_found"},404);
  const bearer=request.headers.get("Authorization")?.replace(/^Bearer /,"")||"";
  const identity=await verifyGitHubActionsIdentity(bearer);
  if(!identity.ok)return json({error:"forbidden",reason:identity.reason},403);
  let neonDiagnostic="connection_or_driver_error";
  const result=await logNeonConnectivity(env,{detailed:true,log:line=>{
   neonDiagnostic=line.slice("pp_neon_connectivity: ".length);
   console.log(line);
  }});
  if(!result)return json({service:"pop-peel",database:"unavailable",diagnostic:neonDiagnostic},503);
  const missing=[];
  if(env.PP_COMMERCE_MODE!=="TEST")missing.push("commerce_mode");
  if(env.PP_DATABASE_IS_STAGING!=="true")missing.push("staging_database");
  if(env.PP_STAGING_WEBHOOK!=="true")missing.push("staging_webhook");
  if(!/^whsec_[A-Za-z0-9_+-]+$/.test(env.STRIPE_TEST_WEBHOOK_SECRET||""))missing.push("stripe_test_signing_secret");
  return json({service:"pop-peel",database:"connected",configuration:missing.length?"incomplete":"ready",missing},missing.length?503:200);
 }
 // Diagnostic is opt-in, Preview-only, and authenticated by the existing readiness endpoint.
 if(env.PP_NEON_TARGET==="preproduction" && env.PP_NEON_READINESS_ENABLED==="true" && url.pathname==="/internal/neon-readiness" && request.method==="GET"){
  const result=await neonReadiness(request,env,json);
  // Log only the outcome of an authenticated query; never log headers, URLs, or errors.
  if(result.status===200)console.log("pp_neon_connectivity: connected");
  else if(result.status===503)console.log("pp_neon_connectivity: unavailable");
  return result;
 }
 if(env.PP_NEON_TARGET==="preproduction" && url.pathname==="/health" && ["GET","HEAD"].includes(request.method))return json({service:"Pop & Peel Studio",status:"online",environment:"preview",storage:"disabled"});
 if(env.PP_NEON_TARGET==="preproduction" && url.pathname!=="/internal/neon-readiness")return json({error:"preview_storage_disabled"},503);
 if(url.pathname==="/internal/verify-import"&&request.method==="POST")return verifyImport(request,env,json);
 if(url.pathname==="/internal/neon-readiness"&&request.method==="GET")return neonReadiness(request,env,json);
 if(url.pathname==="/internal/commercial-r2-readiness"&&request.method==="GET")return commercialR2Readiness(request,env,json);
 if(url.pathname==="/internal/commercial-provider-readiness"&&request.method==="GET")return commercialProviderReadiness(request,env,json);
 if(!["GET","HEAD"].includes(request.method)) return json({error:"method_not_allowed"},405);
 if(url.pathname==="/health"){
  try{await env.ASSETS.list({limit:1});return json({service:"Pop & Peel Studio",status:"online",storage:"connected"});}
  catch{return json({status:"storage_unavailable"},503);}
 }
 if(url.pathname!=="/download") return json({error:"authorization_required"},403);
 if(!env.DOWNLOAD_SIGNING_SECRET || env.DOWNLOAD_SIGNING_SECRET.length<32) return json({error:"unavailable"},503);
 const token=url.searchParams.get("token")||"";
 if(token.length>8192 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) return json({error:"authorization_required"},403);
 let claims;
 try{
  const [payload,sig]=token.split(".");
  const key=await crypto.subtle.importKey("raw",enc.encode(env.DOWNLOAD_SIGNING_SECRET),{name:"HMAC",hash:"SHA-256"},false,["verify"]);
  if(!await crypto.subtle.verify("HMAC",key,decode(sig),enc.encode(payload))) throw Error();
  claims=JSON.parse(new TextDecoder().decode(decode(payload)));
  const now=Math.floor(Date.now()/1000);
  if(claims.aud!=="pop-peel-downloads" || !Number.isSafeInteger(claims.exp) || claims.exp<=now || claims.exp>now+3600 || typeof claims.key!=="string" || claims.key.length>1024 || !claims.key || /[\x00-\x1f\x7f]/.test(claims.key)) throw Error();
 }catch{return json({error:"invalid_or_expired_authorization"},403);}
 try{
  const object=request.method==="HEAD"?await env.ASSETS.head(claims.key):await env.ASSETS.get(claims.key);
  if(!object) return json({error:"not_found"},404);
  const name=(claims.key.split("/").pop()||"download").replace(/[^a-zA-Z0-9._-]/g,"_");
  headers.set("Content-Type","application/octet-stream");
  headers.set("Content-Disposition",'attachment; filename="'+name+'"');
  headers.set("Content-Length",String(object.size));
  return new Response(request.method==="HEAD"?null:object.body,{status:200,headers});
 }catch{return json({error:"storage_unavailable"},503);}
}};
