import {authenticatedAdmin} from "./studio-neon-admin-auth.mjs";
import {createPopPeelNeonQuery} from "./neon.mjs";
const route="/studio/api/v1/card-draft-upload";
const origins=new Set(["https://thelaunchera.com","https://www.thelaunchera.com"]);
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const categories=new Set(["birthday","friendship","thanks","love","encourage","holiday","baby","graduation","wedding","anniversary","housewarming","invitation","royal"]);
const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),b=>b.toString(16).padStart(2,"0")).join("");
const fail=(status,message)=>{throw Object.assign(Error(message),{status});};
function validImage(b,mime){
 if(mime==="image/jpeg")return b[0]===255&&b[1]===216&&b[2]===255&&b[b.length-2]===255&&b[b.length-1]===217;
 const sig=[137,80,78,71,13,10,26,10],end=[0,0,0,0,73,69,78,68,174,66,96,130];
 if(b.length<33||!sig.every((v,i)=>b[i]===v)||!end.every((v,i)=>b[b.length-12+i]===v))return false;
 const d=new DataView(b.buffer,b.byteOffset,b.byteLength);
 return d.getUint32(8)===13&&d.getUint32(12)===0x49484452&&d.getUint32(16)>0&&d.getUint32(20)>0&&d.getUint32(16)*d.getUint32(20)<=40000000;
}
function metadata(form){
 const card={};for(const k of ["design_id","title_en","title_es","category","collection","bg","ink"]){const values=form.getAll(k);if(values.length!==1||typeof values[0]!=="string")fail(400,"invalid_card_metadata");card[k]=values[0].trim();}
 card.design_id="vintage-new-studio-"+card.design_id.toLowerCase().replace(/^vintage-new-studio-/,"").replace(/^vintage-new-/,"");
 if(!/^vintage-new-studio-[a-z0-9]+(-[a-z0-9]+)*$/.test(card.design_id)||card.design_id.length>96||[card.title_en,card.title_es].some(t=>t.length<2||t.length>100)||card.collection.length<2||card.collection.length>80||!categories.has(card.category)||![card.bg,card.ink].every(c=>/^#[0-9a-fA-F]{6}$/.test(c)))fail(400,"invalid_card_metadata");
 return card;
}
async function inspect(form,card){
 const receipts=[];
 for(const language of ["en","es"])for(const kind of ["original","preview"]){
  const entries=form.getAll((kind==="original"?"art_":"preview_")+language);
  const file=entries[0];if(entries.length!==1||!file||typeof file==="string"||typeof file.arrayBuffer!=="function")fail(400,"four_files_required");
  const mime_type=file.type,size=file.size;
  if(size<10000||size>(kind==="preview"?1048576:20971520)||!(kind==="preview"?mime_type==="image/jpeg":["image/png","image/jpeg"].includes(mime_type)))fail(422,"invalid_image_size_or_type");
  const bytes=new Uint8Array(await file.arrayBuffer());if(bytes.length!==size||!validImage(bytes,mime_type))fail(422,"invalid_image");
  const sha256=await hash(bytes),ext=mime_type==="image/png"?"png":"jpg";
  const r2_key=kind==="original"?"card-delivery/vintage/"+language+"/"+card.design_id.slice(8)+"/"+sha256+"."+ext:"previews/card-catalog/"+card.design_id+"/"+language+"/"+sha256+".jpg";
  receipts.push({file,receipt:{language,kind,mime_type,size,sha256,r2_key}});
 }
 return receipts;
}
async function persist(assets,file,receipt){
 const {r2_key,size,sha256,mime_type}=receipt;
 const bytes=await file.arrayBuffer();
 if(bytes.byteLength!==size||await hash(bytes)!==sha256)fail(422,"upload_changed");
 await assets.put(r2_key,bytes,{onlyIf:{etagDoesNotMatch:"*"},sha256,httpMetadata:{contentType:mime_type,cacheControl:"private, no-store"}});
 const saved=await assets.get(r2_key);
 if(!saved||saved.size!==size||saved.httpMetadata?.contentType!==mime_type){await saved?.body?.cancel();fail(409,"r2_verification_failed");}
 const actual=await saved.arrayBuffer();
 if(actual.byteLength!==size||await hash(actual)!==sha256)fail(409,"r2_verification_failed");
}
export async function handleStudioCardDraftUpload(request,env,{authorize=authenticatedAdmin,queryFactory=createPopPeelNeonQuery}={}){
 if(new URL(request.url).pathname!==route)return null;
 const origin=request.headers.get("Origin"),headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Vary":"Origin"};
 const json=(body,status=200)=>Response.json(body,{status,headers});
 if(!origins.has(origin))return json({error:"origin_denied"},403);
 Object.assign(headers,{"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"Authorization, Content-Type"});
 if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(request.method!=="POST")return json({error:"method_not_allowed"},405);
 // Explicit opt-in; preview must never reach production R2.
 if(env.PP_NEON_TARGET!=="production"||env.PP_STUDIO_CARD_UPLOAD_ENABLED!=="true"||!env.ASSETS)return json({error:"upload_unavailable"},503);
 try{
  if(!await authorize(request,undefined,env))return json({error:"forbidden"},403);
  const subject=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(request.headers.get("Authorization").split(".")[1].replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0)))).sub;
  if(!uuid.test(subject||""))return json({error:"forbidden"},403);
  if(!/^multipart\/form-data;\s*boundary=/i.test(request.headers.get("Content-Type")||"")||!request.body)return json({error:"multipart_required"},415);
  const limit=2*20971520+2*1048576+65536,declared=request.headers.get("Content-Length");
  if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>limit))return json({error:"upload_too_large"},413);
  let total=0;const bounded=request.body.pipeThrough(new TransformStream({transform(chunk,controller){total+=chunk.byteLength;if(total>limit)fail(413,"upload_too_large");controller.enqueue(chunk);}}));
  const form=await new Response(bounded,{headers:{"Content-Type":request.headers.get("Content-Type")}}).formData();
  const allowed=new Set(["design_id","title_en","title_es","category","collection","bg","ink","art_en","art_es","preview_en","preview_es"]);
  for(const k of form.keys())if(!allowed.has(k))fail(400,"unexpected_form_field");
  const card=metadata(form),files=await inspect(form,card),q=queryFactory(env);
  // Every file is verified before any receipt is registered. Immutable keys permit safe retries.
  for(const entry of files)await persist(env.ASSETS,entry.file,entry.receipt);
  for(const {receipt} of files){
   const result=await q("SELECT public.pp_studio_card_register_verified_file($1::uuid,$2::text,$3::jsonb) AS data",[subject,card.design_id,JSON.stringify(receipt)]);
   if(result.rows?.length!==1||result.rows[0].data?.registered!==true)fail(503,"receipt_registration_failed");
  }
  const result=await q("SELECT public.pp_studio_card_create_draft($1::uuid,$2::jsonb,$3::jsonb) AS data",[subject,JSON.stringify(card),JSON.stringify(files.map(x=>x.receipt))]);
  const draft=result.rows?.[0]?.data;if(result.rows?.length!==1||draft?.design_id!==card.design_id||draft.status!=="draft"||draft.verified!==true||draft.file_count!==4)fail(503,"draft_registration_failed");
  return json({success:true,design_id:card.design_id,status:"draft",verified:true,file_count:4});
 }catch(e){const status=e?.status|| (e?.code==="23505"?409:e?.code==="42501"?403:e?.code==="22023"?400:503);return json({error:e?.status?e.message:status===409?"card_conflict":status===403?"forbidden":status===400?"invalid_card":"card_upload_unavailable"},status);}
}

export async function handleStudioCardPublish(request,env,{authorize=authenticatedAdmin,queryFactory=createPopPeelNeonQuery}={}){
 if(new URL(request.url).pathname!=="/studio/api/v1/card-publish")return null;
 const origin=request.headers.get("Origin"),headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Vary":"Origin"};
 const json=(body,status=200)=>Response.json(body,{status,headers});
 if(!origins.has(origin))return json({error:"origin_denied"},403);
 Object.assign(headers,{"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"Authorization, Content-Type"});
 if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(request.method!=="POST")return json({error:"method_not_allowed"},405);
 if(env.PP_NEON_TARGET!=="production"||env.PP_STUDIO_CARD_PUBLISH_ENABLED!=="true"||!env.ASSETS)return json({error:"publish_unavailable"},503);
 try{
  if(!await authorize(request,undefined,env))return json({error:"forbidden"},403);
  const subject=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(request.headers.get("Authorization").split(".")[1].replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0)))).sub;
  if(!uuid.test(subject||""))return json({error:"forbidden"},403);
  if(!/^application\/json(?:;|$)/i.test(request.headers.get("Content-Type")||"")||!request.body)return json({error:"json_required"},415);
  let total=0;const bounded=request.body.pipeThrough(new TransformStream({transform(chunk,controller){total+=chunk.byteLength;if(total>2048)fail(413,"request_too_large");controller.enqueue(chunk);}}));
  let payload;try{payload=await new Response(bounded).json();}catch(e){if(e?.status)throw e;fail(400,"invalid_json");}
  const id=payload?.design_id;
  if(!payload||Object.keys(payload).length!==1||typeof id!=="string"||id.length>96||!/^vintage-new-studio-[a-z0-9]+(-[a-z0-9]+)*$/.test(id))fail(400,"invalid_card");
  const q=queryFactory(env);
  const src=await q("SELECT public.pp_studio_card_publish_source($1::uuid,$2::text) AS data",[subject,id]);
  const files=src.rows?.[0]?.data;
  if(src.rows?.length!==1||!Array.isArray(files)||files.length!==4)fail(409,"four_verified_files_required");
  const slots=new Set();
  for(const f of files){
   if(!f||!["en","es"].includes(f.language)||!["original","preview"].includes(f.kind)||typeof f.sha256!=="string"||!/^[a-f0-9]{64}$/.test(f.sha256)||!Number.isSafeInteger(f.size)||f.size<10000||f.size>(f.kind==="preview"?1048576:20971520)||!(f.kind==="preview"?f.mime_type==="image/jpeg":["image/png","image/jpeg"].includes(f.mime_type)))fail(409,"invalid_file_receipt");
   const slot=f.kind+":"+f.language;if(slots.has(slot))fail(409,"duplicate_file_slot");slots.add(slot);
   const ext=f.mime_type==="image/png"?"png":"jpg";
   const key=f.kind==="original"?"card-delivery/vintage/"+f.language+"/"+id.slice(8)+"/"+f.sha256+"."+ext:"previews/card-catalog/"+id+"/"+f.language+"/"+f.sha256+".jpg";
   if(f.r2_key!==key)fail(409,"invalid_file_key");
   const saved=await env.ASSETS.get(key);
   if(!saved||saved.size!==f.size||saved.httpMetadata?.contentType!==f.mime_type){await saved?.body?.cancel();fail(409,"r2_verification_failed");}
   const bytes=new Uint8Array(await saved.arrayBuffer());
   if(bytes.length!==f.size||!validImage(bytes,f.mime_type)||await hash(bytes)!==f.sha256)fail(409,"r2_verification_failed");
  }
  const result=await q("SELECT public.pp_studio_card_publish($1::uuid,$2::text,$3::jsonb) AS data",[subject,id,JSON.stringify(files)]);
  const published=result.rows?.[0]?.data;
  if(result.rows?.length!==1||published?.design_id!==id||published.status!=="published")fail(503,"publication_not_confirmed");
  return json({success:true,design_id:id,status:"published",file_count:4,verified:true});
 }catch(e){const status=e?.status||(e?.code==="23505"?409:e?.code==="42501"?403:e?.code==="22023"?409:503);return json({error:e?.status?e.message:status===403?"forbidden":status===409?"publication_conflict":"publication_unavailable"},status);}
}

export async function handleStudioCardReplacement(request,env,{authorize=authenticatedAdmin,queryFactory=createPopPeelNeonQuery}={}){
 const url=new URL(request.url);if(url.pathname!=="/studio/api/v1/card-artwork-replacement")return null;
 const origin=request.headers.get("Origin"),headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Vary":"Origin"};
 const json=(body,status=200)=>Response.json(body,{status,headers});
 if(!origins.has(origin))return json({error:"origin_denied"},403);
 Object.assign(headers,{"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Allow-Headers":"Authorization, Content-Type"});
 if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(!["GET","POST"].includes(request.method))return json({error:"method_not_allowed"},405);
 if(env.PP_NEON_TARGET!=="production"||env.PP_STUDIO_CARD_REPLACEMENT_ENABLED!=="true"||!env.ASSETS)return json({error:"replacement_unavailable"},503);
 try{
  if(!await authorize(request,undefined,env))return json({error:"forbidden"},403);
  const subject=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(request.headers.get("Authorization").split(".")[1].replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0)))).sub;
  if(!uuid.test(subject||""))return json({error:"forbidden"},403);
  if(request.method==="POST" && /^application\/json(?:;|$)/i.test(request.headers.get("Content-Type")||"")){
   if(!request.body)fail(400,"invalid_activation");
   let total=0;
   const bounded=request.body.pipeThrough(new TransformStream({transform(chunk,controller){
    total+=chunk.byteLength;
    if(total>2048)fail(413,"request_too_large");
    controller.enqueue(chunk);
   }}));
   let payload;
   try{payload=await new Response(bounded).json();}catch(e){if(e?.status)throw e;fail(400,"invalid_json");}
   const {design_id:id,language,expected_active:expected,target_version:target,confirm}=payload||{};
   if(Object.keys(payload||{}).length!==5||confirm!==true||typeof id!=="string"||id.length>96||
    !/^vintage-new-[a-z0-9]+(-[a-z0-9]+)*$/.test(id)||!["en","es"].includes(language)||
    !Number.isInteger(expected)||expected<1||!Number.isInteger(target)||target<=expected||target>2147483647)fail(400,"invalid_activation");
   const q=queryFactory(env);
   const source=await q("SELECT public.pp_studio_card_activation_source($1::uuid,$2::text,$3::text,$4::integer) AS data",[subject,id,language,target]);
   const receipt=source.rows?.[0]?.data;
   if(source.rows?.length!==1||!receipt||!["image/png","image/jpeg"].includes(receipt.mime_type)||
    !Number.isSafeInteger(receipt.size)||receipt.size<10000||receipt.size>20971520||
    !/^[a-f0-9]{64}$/.test(receipt.sha256||""))fail(409,"invalid_file_receipt");
   const ext=receipt.mime_type==="image/png"?"png":"jpg";
   const key="card-delivery/vintage/"+language+"/"+id.slice(8)+"/"+receipt.sha256+"."+ext;
   if(receipt.r2_key!==key)fail(409,"invalid_file_key");
   const saved=await env.ASSETS.get(key);
   if(!saved||saved.size!==receipt.size||saved.httpMetadata?.contentType!==receipt.mime_type){
    await saved?.body?.cancel();
    fail(409,"r2_verification_failed");
   }
   const bytes=new Uint8Array(await saved.arrayBuffer());
   if(bytes.length!==receipt.size||!validImage(bytes,receipt.mime_type)||await hash(bytes)!==receipt.sha256)fail(409,"r2_verification_failed");
   const result=await q("SELECT public.pp_studio_card_activate_version($1::uuid,$2::text,$3::text,$4::integer,$5::integer,$6::text) AS data",
    [subject,id,language,expected,target,receipt.sha256]);
   const active=result.rows?.[0]?.data;
   if(result.rows?.length!==1||active?.design_id!==id||active.language!==language||
    active.previous_version!==expected||active.active_version!==target)fail(503,"activation_not_confirmed");
   return json({success:true,design_id:id,language,active_version:target});
  }
  let id,language,expected,file;
  if(request.method==="GET"){id=url.searchParams.get("design_id");language=url.searchParams.get("language");}
  else{
   if(!/^multipart\/form-data;\s*boundary=/i.test(request.headers.get("Content-Type")||"")||!request.body)fail(415,"multipart_required");
   const limit=20971520+65536,declared=request.headers.get("Content-Length");
   if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>limit))fail(413,"upload_too_large");
   let total=0;const bounded=request.body.pipeThrough(new TransformStream({transform(chunk,controller){total+=chunk.byteLength;if(total>limit)fail(413,"upload_too_large");controller.enqueue(chunk);}}));
   const form=await new Response(bounded,{headers:{"Content-Type":request.headers.get("Content-Type")}}).formData();
   const allowed=["design_id","language","expected_version","file"];
   if(Array.from(form.keys()).some(k=>!allowed.includes(k))||allowed.some(k=>form.getAll(k).length!==1))fail(400,"invalid_fields");
   id=form.get("design_id");language=form.get("language");const raw=form.get("expected_version");file=form.get("file");
   if(typeof raw!=="string"||!/^\d{1,9}$/.test(raw)||Number(raw)<1)fail(400,"invalid_version");expected=Number(raw);
  }
  if(typeof id!=="string"||id.length>96||!/^vintage-new-[a-z0-9]+(-[a-z0-9]+)*$/.test(id)||!["en","es"].includes(language))fail(400,"invalid_card_slot");
  const q=queryFactory(env),src=await q("SELECT public.pp_studio_card_replacement_state($1::uuid,$2::text,$3::text) AS data",[subject,id,language]),state=src.rows?.[0]?.data;
  if(src.rows?.length!==1||state?.design_id!==id||state.language!==language||!Number.isSafeInteger(state.latest_version)||state.latest_version<1||!Number.isSafeInteger(state.active_version)||state.active_version<1||state.active_version>state.latest_version||!["image/png","image/jpeg"].includes(state.mime_type))fail(409,"verified_baseline_required");
  if(request.method==="GET")return json({success:true,design_id:id,language,latest_version:state.latest_version,active_version:state.active_version,mime_type:state.mime_type});
  if(expected!==state.latest_version)fail(409,"version_conflict");
  if(!file||typeof file.arrayBuffer!=="function"||file.type!==state.mime_type||file.size<10000||file.size>20971520)fail(422,"invalid_image_size_or_type");
  const bytes=new Uint8Array(await file.arrayBuffer());if(bytes.length!==file.size||!validImage(bytes,file.type))fail(422,"invalid_image");
  const sha256=await hash(bytes),ext=file.type==="image/png"?"png":"jpg",r2_key="card-delivery/vintage/"+language+"/"+id.slice(8)+"/"+sha256+"."+ext;
  const receipt={language,kind:"original",mime_type:file.type,size:file.size,sha256,r2_key};
  await persist(env.ASSETS,file,receipt);
  const result=await q("SELECT public.pp_studio_card_register_replacement($1::uuid,$2::text,$3::text,$4::integer,$5::jsonb) AS data",[subject,id,language,expected,JSON.stringify(receipt)]);
  const v=result.rows?.[0]?.data;if(result.rows?.length!==1||v?.registered!==true||v.design_id!==id||v.language!==language||!Number.isSafeInteger(v.version_no)||v.version_no<1||v.active!==false)fail(503,"replacement_not_confirmed");
  return json({success:true,verified:true,design_id:id,language,version_no:v.version_no,active:false,reused:v.reused===true});
 }catch(e){const status=e?.status||(e?.code==="23505"?409:e?.code==="42501"?403:["22023","23514"].includes(e?.code)?409:503);return json({error:e?.status?e.message:status===403?"forbidden":status===409?"replacement_conflict":"replacement_unavailable"},status);}
}
