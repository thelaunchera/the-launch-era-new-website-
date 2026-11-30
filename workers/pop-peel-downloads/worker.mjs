const enc = new TextEncoder();
const headers = {"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"};
const json = (data,status=200)=>Response.json(data,{status,headers});
const decode = s => Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")), c=>c.charCodeAt(0));
export default {async fetch(request,env){
 const url=new URL(request.url);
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
  const object=await env.ASSETS.get(claims.key);
  if(!object) return json({error:"not_found"},404);
  const name=(claims.key.split("/").pop()||"download").replace(/[^a-zA-Z0-9._-]/g,"_");
  return new Response(request.method==="HEAD"?null:object.body,{headers:{...headers,"Content-Type":"application/octet-stream","Content-Disposition":'attachment; filename="'+name+'"',"Content-Length":String(object.size)}});
 }catch{return json({error:"storage_unavailable"},503);}
}};
