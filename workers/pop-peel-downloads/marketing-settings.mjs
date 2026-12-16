import {createPopPeelNeonQuery} from "./neon.mjs";
import {authenticatedAdmin} from "./studio-neon-admin-auth.mjs";
import {canonicalEmailArt,verifyCanonicalEmailArt} from "./email-visuals.mjs";

const origins=new Set(["https://thelaunchera.com","https://www.thelaunchera.com"]);
const aliases=new Set(["pop-peel-postpurchase-day1-en","pop-peel-postpurchase-day1-es","pop-peel-postpurchase-day7-en","pop-peel-postpurchase-day7-es"]);
const imagePattern=/^https:\/\/pop-peel-previews\.thelaunchera\.workers\.dev\/marketing\/email\/[a-f0-9]{64}\.png$/;
const decode=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(s.length/4)*4,"=")),c=>c.charCodeAt(0));
const parsed=x=>{if(typeof x!=="string")return x;try{return JSON.parse(x)}catch{return x}};
const row=(result,key)=>parsed(result?.rows?.[0]?.[key]);
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==="object"?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
async function verifiedImage(url,http,assets){
 if(canonicalEmailArt(url))return verifyCanonicalEmailArt(url,assets);
 if(!imagePattern.test(url))return false;
 try{const r=await http(url,{headers:{Range:"bytes=0-7"},redirect:"error",signal:AbortSignal.timeout(8000)});if(!r.ok||!r.body)return false;const reader=r.body.getReader();try{const v=(await reader.read()).value;return !!v&&v.length>=8&&[137,80,78,71,13,10,26,10].every((b,i)=>v[i]===b)}finally{await reader.cancel()}}catch{return false}
}
export async function handleMarketingSettings(request,env,{authorize=authenticatedAdmin,queryFactory=createPopPeelNeonQuery,http=fetch}={}){
 const url=new URL(request.url),ops=url.pathname==="/studio/api/v1/operational-settings";if(!ops&&url.pathname!=="/studio/api/v1/marketing-settings")return null;
 const origin=request.headers.get("Origin")||"",headers={"Cache-Control":"private, no-store","Vary":"Origin","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"};
 const reply=(body,status=200)=>Response.json(body,{status,headers});
 if(!origins.has(origin))return reply({error:"origin_denied"},403);
 Object.assign(headers,{"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Allow-Headers":"Authorization, Content-Type"});
 if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(!["GET","POST"].includes(request.method))return reply({error:"method_not_allowed"},405);
 if(env.PP_NEON_TARGET!=="production"||!env.PP_NEON_DATABASE_URL)return reply({error:"unavailable"},503);
 try{
  if(!await authorize(request,undefined,env,queryFactory))return reply({error:"forbidden"},403);
  const subject=JSON.parse(new TextDecoder().decode(decode(request.headers.get("Authorization").split(".")[1]))).sub,q=queryFactory(env);
  if(request.method==="GET"){
   if(!ops&&url.searchParams.get("history")==="sticker-drop"&&[...url.searchParams.keys()].length===1){const data=row(await q("select public.pp_studio_neon_sticker_drop_history($1::uuid) as data",[subject]),"data");return reply(data); }
   if([...url.searchParams.keys()].some(k=>k!=="key"||url.searchParams.getAll(k).length!==1))return reply({error:"invalid_setting"},400);
   const key=url.searchParams.get("key");
   if(ops&&!key)return reply({error:"invalid_setting"},400);
   const data=row(await q(ops?"select public.pp_studio_ops_setting_read($1::uuid,$2::text) as data":"select public.pp_studio_marketing_settings_read($1::uuid,$2::text) as data",[subject,key]),"data");
   return key?reply({key,value:data??null}):reply({rows:Array.isArray(data)?data:[]});
  }
  if(request.headers.get("Content-Type")?.split(";")[0]!=="application/json")return reply({error:"invalid_request"},415);
  const max=ops?410000:40000,reader=request.body?.getReader();if(!reader)return reply({error:"invalid_request"},400);
  const decoder=new TextDecoder(),parts=[];let length=0;try{for(;;){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>max){await reader.cancel();return reply({error:"body_too_large"},413)}parts.push(decoder.decode(value,{stream:true}))}parts.push(decoder.decode())}finally{reader.releaseLock()}const raw=parts.join("");
  let b;try{b=JSON.parse(raw)}catch{return reply({error:"invalid_request"},400)}
  if(b?.action==="write"){
   if(Object.keys(b).some(k=>!["action","key","expected","value"].includes(k))||!Object.hasOwn(b,"expected")||!Object.hasOwn(b,"value"))return reply({error:"invalid_setting"},400);
   let data;try{data=row(await q(ops?"select public.pp_studio_ops_setting_write($1::uuid,$2::text,$3::jsonb,$4::jsonb) as data":"select public.pp_studio_marketing_setting_write($1::uuid,$2::text,$3::jsonb,$4::jsonb) as data",[subject,b.key,b.expected===null?null:JSON.stringify(b.expected),JSON.stringify(b.value)]),"data")}catch(e){if(e?.code==="40001")return reply({error:"setting_changed"},409);if(e?.code==="22023")return reply({error:"invalid_setting"},400);throw e}
   return JSON.stringify(canonical(data))===JSON.stringify(canonical(b.value))?reply({ok:true,value:data}):reply({error:"write_unverified"},503);
  }
  if(ops||b?.action!=="sync_resend_template_image"||Object.keys(b).some(k=>!["action","alias","image_url"].includes(k))||!aliases.has(b.alias)||!(canonicalEmailArt(b.image_url)||imagePattern.test(b.image_url)))return reply({error:"invalid_request"},400);
  if(!await verifiedImage(b.image_url,http,env.ASSETS))return reply({error:"r2_image_not_verified"},422);
  if(!/^re_/.test(env.RESEND_API_KEY||""))return reply({error:"unavailable"},503);
  const auth={Authorization:"Bearer "+env.RESEND_API_KEY,"Content-Type":"application/json"},templateUrl="https://api.resend.com/templates/"+b.alias;
  const current=await http(templateUrl,{headers:auth,redirect:"error",signal:AbortSignal.timeout(12000)});if(!current.ok)return reply({error:"provider_unconfirmed"},502);
  const template=await current.json();if(template.status!=="published"||typeof template.html!=="string")return reply({error:"template_not_published"},409);
  const slot=/<img\b[^>]*\bsrc="(?:https:\/\/ulmjngflopipcradglno\.supabase\.co\/functions\/v1\/pop-peel-email-art\/feature-hd-[^"]+\.jpg|https:\/\/pop-peel-previews\.thelaunchera\.workers\.dev\/marketing\/email\/[a-f0-9]{64}\.png|https:\/\/downloads\.thelaunchera\.com\/email-visuals\/file\/[a-f0-9]{64}\.png|https:\/\/thelaunchera\.com\/pop-and-peel\/assets\/pop-peel-hero\.png)"/g,matches=[...template.html.matchAll(slot)];
  if(matches.length!==1)return reply({error:"template_art_slot_requires_review"},409);
  const next=template.html.replace(matches[0][0],matches[0][0].replace(/src="[^"]+"/,'src="'+b.image_url+'"'));
  if(next!==template.html){
   const update=await http(templateUrl,{method:"PATCH",headers:auth,redirect:"error",body:JSON.stringify({html:next}),signal:AbortSignal.timeout(16000)});if(!update.ok)return reply({error:"provider_unconfirmed"},502);
   const publish=await http(templateUrl+"/publish",{method:"POST",headers:auth,redirect:"error",signal:AbortSignal.timeout(16000)});if(!publish.ok)return reply({error:"provider_unconfirmed"},502);
  }
  const verify=await http(templateUrl,{headers:auth,redirect:"error",signal:AbortSignal.timeout(12000)});if(!verify.ok)return reply({error:"provider_unconfirmed"},502);
  const live=await verify.json();if(live.status!=="published"||typeof live.html!=="string"||!live.html.includes('src="'+b.image_url+'"'))return reply({error:"provider_unconfirmed"},502);
  const key="pop_peel_resend_template_art_"+b.alias,expected=row(await q("select public.pp_studio_marketing_settings_read($1::uuid,$2::text) as data",[subject,key]),"data"),value={image_url:b.image_url,alias:b.alias,verified_at:new Date().toISOString(),status:"published"};
  const saved=row(await q("select public.pp_studio_marketing_setting_write($1::uuid,$2::text,$3::jsonb,$4::jsonb) as data",[subject,key,expected===null?null:JSON.stringify(expected),JSON.stringify(value)]),"data");
  return saved?.image_url===b.image_url?reply({ok:true,alias:b.alias,image_url:b.image_url,published:true}):reply({error:"write_unverified"},503);
 }catch(e){const status=e?.code==="42501"?403:e?.code==="22023"?400:e?.code==="40001"?409:503;return reply({error:status===403?"forbidden":status===400?"invalid_setting":status===409?"setting_changed":"unavailable"},status)}
}
