// GitHub Pages is static; use the existing downloads Worker for Neon Auth.
// Both public hosts are HTTPS subdomains of the same site; cookies stay host-only.
const origin="https://thelaunchera.com";
const base="https://ep-mute-hall-be5h4hlz.neonauth.c-9.us-east-2.aws.neon.tech/neondb/auth";
const prefix="/studio/pricing-auth";
const methods=new Map([["/email-otp/send-verification-otp","POST"],["/sign-in/email-otp","POST"],["/get-session","GET"],["/sign-out","POST"]]);
export async function handleStudioPricingAuth(request,env){
 const url=new URL(request.url);
 if(!url.pathname.startsWith(prefix+"/"))return null;
 const headers=new Headers({"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Vary":"Origin"});
 const fail=(status,code)=>Response.json({code},{status,headers});
 if(request.headers.get("Origin")!==origin)return fail(403,"ORIGIN_REJECTED");
 headers.set("Access-Control-Allow-Origin",origin);
 headers.set("Access-Control-Allow-Credentials","true");
 headers.set("Access-Control-Allow-Methods","GET, POST, OPTIONS");
 headers.set("Access-Control-Allow-Headers","Content-Type");
 headers.set("Access-Control-Expose-Headers","set-auth-jwt");
 if(env.PP_NEON_TARGET!=="production"||env.PP_STUDIO_PRICING_ENABLED!=="true")return fail(503,"PRICING_DISABLED");
 const path=url.pathname.slice(prefix.length),method=methods.get(path);
 if(!method||url.search)return fail(405,"METHOD_NOT_ALLOWED");
 if(request.method==="OPTIONS"){
  if(request.headers.get("Access-Control-Request-Method")!==method)return fail(405,"METHOD_NOT_ALLOWED");
  return new Response(null,{status:204,headers});
 }
 if(request.method!==method)return fail(405,"METHOD_NOT_ALLOWED");
 const upstreamHeaders=new Headers({Accept:"application/json",Origin:origin});
 const cookies=(request.headers.get("Cookie")||"").split(";").map(v=>v.trim()).filter(v=>/^(?:__Secure-)?(?:better-auth|neon-auth)\.[A-Za-z0-9_.-]+=/.test(v));
 if(cookies.length)upstreamHeaders.set("Cookie",cookies.join("; "));
 let body;
 if(method==="POST"){
  if(!request.headers.get("Content-Type")?.startsWith("application/json"))return fail(415,"INVALID_CONTENT_TYPE");
  body=await request.text();if(body.length>4096)return fail(413,"BODY_TOO_LARGE");
  let data;try{data=JSON.parse(body)}catch{return fail(400,"INVALID_JSON")}
  if(path.includes("email-otp")&&(!data||typeof data.email!=="string"||!/^\S+@\S+\.\S+$/.test(data.email)||data.email.length>254))return fail(400,"INVALID_EMAIL");
  if(path==="/email-otp/send-verification-otp"&&data.type!=="sign-in")return fail(400,"INVALID_OTP_TYPE");
  if(path==="/sign-in/email-otp"&&!/^\d{6}$/.test(data.otp||""))return fail(400,"INVALID_OTP");
  upstreamHeaders.set("Content-Type","application/json");
 }
 try{
  const upstream=await fetch(new Request(base+path,{method,headers:upstreamHeaders,body,redirect:"manual"}));
  if(upstream.status>=300&&upstream.status<400)return fail(502,"UPSTREAM_REDIRECT");
  headers.set("Content-Type","application/json");
  const jwt=upstream.headers.get("set-auth-jwt");if(jwt)headers.set("set-auth-jwt",jwt);
  for(const raw of upstream.headers.getSetCookie()){
   if(!/^(?:__Secure-)?(?:better-auth|neon-auth)\.[A-Za-z0-9_.-]+=/.test(raw))continue;
   const clean=raw.split(";").filter((v,i)=>i===0||!/^\s*(domain|path|samesite|secure|httponly)\s*(=|$)/i.test(v)).join(";");
   headers.append("Set-Cookie",clean+"; Path="+prefix+"; Secure; HttpOnly; SameSite=Lax");
  }
  return new Response(upstream.body,{status:upstream.status,headers});
 }catch{return fail(502,"NEON_AUTH_UNAVAILABLE")}
}
