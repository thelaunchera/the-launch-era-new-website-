const origins=new Set(["https://thelaunchera.com","https://www.thelaunchera.com"]);
const base=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),resend=Deno.env.get("RESEND_API_KEY"),secret=Deno.env.get("POP_PEEL_ACCESS_SECRET");
const validUrl=(value,hosts)=>{try{const u=new URL(value);return u.protocol==="https:"&&!u.username&&!u.password&&hosts.includes(u.hostname)&&!/[\s"'<>]/.test(value)}catch{return false}};
const coverOk=v=>validUrl(v,["thelaunchera.com","www.thelaunchera.com"])||(typeof v==="string"&&/^https:\/\/raw\.githubusercontent\.com\/thelaunchera\/the-launch-era-new-website-\/[0-9a-f]{40}\/public\/pop-and-peel\/assets\/[a-z0-9-]+\.png$/.test(v));
const resourceOk=v=>validUrl(v,["www.canva.com","canva.com","canva.link","www.notion.so","notion.so","app.notion.com","thelaunchera.notion.site","thelaunchera.com","www.thelaunchera.com"]);
async function db(path,options={}){const r=await fetch(base+"/rest/v1/"+path,{...options,headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json",...(options.headers||{})}});if(!r.ok)throw Error("database");const text=await r.text();return text?JSON.parse(text):null;}
async function fingerprint(ip){const row=(await db("shop_email_worker_config?select=signing_secret&id=eq.true&limit=1"))?.[0];const signing=secret||row?.signing_secret;if(typeof signing!=="string"||signing.length<32)throw Error("Fingerprint unavailable");const enc=new TextEncoder();const k=await crypto.subtle.importKey("raw",enc.encode("pp-creative-freebie-v1:"+signing),{name:"HMAC",hash:"SHA-256"},false,["sign"]);const sig=await crypto.subtle.sign("HMAC",k,enc.encode("pp-freebie:"+ip));return Array.from(new Uint8Array(sig),x=>x.toString(16).padStart(2,"0")).join("")}
async function mark(id,status,providerId){await db("pp_creative_freebie_requests?id=eq."+encodeURIComponent(id),{method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify({delivery_status:status,updated_at:new Date().toISOString(),...(providerId?{provider_message_id:providerId}:{})})})}
Deno.serve(async req=>{
 const origin=req.headers.get("origin")||"";
 const headers={"Content-Type":"application/json","Cache-Control":"no-store","Vary":"Origin","Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Allow-Headers":"content-type",...(origins.has(origin)?{"Access-Control-Allow-Origin":origin}:{})};
 const out=(status,body)=>new Response(JSON.stringify(body),{status,headers});
 if(req.method==="OPTIONS")return new Response(null,{status:origins.has(origin)?204:403,headers});
 if(origin&&!origins.has(origin))return out(403,{status:"forbidden"});
 if(!base||!key||!resend)return out(503,{status:"unavailable"});
 try{
  if(req.method==="GET"){const rows=await db("pp_creative_freebie_resources?select=product,language,title,description,category,source_url,cover_url,email_template_id&published=eq.true&archived=eq.false&access_verified=eq.true&rights_verified=eq.true");return out(200,{resources:rows.filter(r=>coverOk(r.cover_url)&&resourceOk(r.source_url)&&typeof r.email_template_id==='string'&&r.email_template_id.length>0).map(({product,language,title,description,category,cover_url})=>({product,language,title,description,category,cover_url}))});}
  if(req.method!=="POST")return out(405,{status:"invalid"});
  if(!origins.has(origin))return out(403,{status:"forbidden"});
  if(!(req.headers.get("content-type")||"").includes("application/json"))return out(415,{status:"invalid"});
  const raw=await req.text();if(raw.length>3000)return out(413,{status:"invalid"});
  let body;try{body=JSON.parse(raw)}catch{return out(400,{status:"invalid"})}
  if(!body||typeof body!=="object"||Array.isArray(body)||body.website)return out(400,{status:"invalid"});
  const p=body.product,l=body.language,email=typeof body.email==="string"?body.email.trim().toLowerCase():"";
  if((typeof p!=="string"||!/^[a-z0-9][a-z0-9-]{0,79}$/.test(p))||!["en","es"].includes(l)||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return out(400,{status:"invalid"});
  const ip=(req.headers.get("cf-connecting-ip")||req.headers.get("x-forwarded-for")?.split(",")[0]||"unknown").trim();
  const r=await db("rpc/pp_claim_creative_freebie",{method:"POST",body:JSON.stringify({p_product:p,p_language:l,p_email:email,p_consent:body.marketing_consent===true,p_fingerprint:await fingerprint(ip)})});
  if(r.status==="duplicate")return out(200,{status:"received"});
  if(r.status==="limited")return out(429,{status:"limited"});
  if(r.status!=="claimed")return out(409,{status:"unavailable"});
  if(!resourceOk(r.source_url)||!coverOk(r.cover_url)||typeof r.email_template_id!=='string'||!r.email_template_id){await mark(r.id,"failed");return out(409,{status:"unavailable"})}
  let response;try{response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+resend,"Content-Type":"application/json","Idempotency-Key":"pp-creative-freebie-"+r.id},body:JSON.stringify({from:"Pop & Peel Studio <hello@thelaunchera.com>",to:[email],reply_to:"hello@thelaunchera.com",template:{id:r.email_template_id,variables:{RESOURCE_URL:r.source_url,COVER_URL:r.cover_url}},tags:[{name:"source",value:"pp-creative-freebie"}]}),signal:AbortSignal.timeout(10000)})}catch{await mark(r.id,"unknown");return out(503,{status:"unknown"})}
  let result;try{result=await response.json()}catch{await mark(r.id,"unknown");return out(503,{status:"unknown"})}
  if(!response.ok||typeof result.id!=="string"){await mark(r.id,response.status>=400&&response.status<500?"failed":"unknown");return out(503,{status:"failed"})}
  await mark(r.id,"accepted",result.id);return out(200,{status:"accepted"});
 }catch{return out(503,{status:"unavailable"})}
});