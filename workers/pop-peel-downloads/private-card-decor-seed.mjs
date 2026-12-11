import {createPopPeelNeonQuery} from "./neon.mjs";
import {ensureCardDecorVersion} from "./private-card-decor-snapshot.mjs";
const enc=new TextEncoder();
async function authorized(header,secret){
 const token=header?.match(/^Bearer ([^\s]{32,256})$/)?.[1];
 if(!token||typeof secret!=="string"||secret.length<32||secret.length>256)return false;
 const [a,b]=await Promise.all([token,secret].map(x=>crypto.subtle.digest("SHA-256",enc.encode(x))));
 let diff=0;const x=new Uint8Array(a),y=new Uint8Array(b);for(let i=0;i<x.length;i++)diff|=x[i]^y[i];return diff===0;
}
// Explicit authenticated POST only. Caller may select a numbered audit entry, never a key.
// No customer records, draft reservations, checkout or catalog updates.
export async function handleCardDecorVersionSeed(req,env,{queryFactory=createPopPeelNeonQuery}={}){
 const u=new URL(req.url);if(u.pathname!=="/internal/card-decor-version-seed")return null;
 const reply=(body,status)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
 if(env.PP_NEON_TARGET!=="production"||env.PP_NEON_READINESS_ENABLED!=="true"||!env.ASSETS)return reply({error:"not_found"},404);
 if(!await authorized(req.headers.get("Authorization"),env.PP_NEON_PROBE_TOKEN))return reply({error:"forbidden"},403);
 if(req.method!=="POST")return reply({error:"method_not_allowed"},405);
 const raw=u.searchParams.get("offset");
 if(req.headers.has("Origin"))return reply({error:"invalid_origin"},400);
 if([...u.searchParams].length!==1||!/^(0|[1-9][0-9]{0,3})$/.test(raw||""))return reply({error:"invalid_offset"},400);
 // Cloudflare can represent a zero-length POST as a non-null readable stream.
 // Reject declared or actual payload bytes; never buffer an arbitrary body.
 const length=req.headers.get("Content-Length");
 if(length!==null&&length!=="0")return reply({error:"invalid_body"},400);
 if(req.body!==null){
  const reader=req.body.getReader();
  try{
   const first=await reader.read();
   if(!first.done){await reader.cancel();return reply({error:"invalid_body"},400);}
  }catch{return reply({error:"invalid_body"},400);}
  finally{reader.releaseLock();}
 }
 const offset=Number(raw);
 try{
  const q=await queryFactory(env)("select public.pp_card_physical_audit_page($1::integer) as page",[offset]);
  const p0=q.rows?.[0]?.page,p=typeof p0==="string"?JSON.parse(p0):p0;
  if(q.rows?.length!==1||!Number.isSafeInteger(p?.total)||p.total<0||p.total>10000||!Array.isArray(p.items)||p.items.length!==Math.min(1,Math.max(0,p.total-offset)))throw Error("Invalid audit page");
  const a=p.items[0];
  if(!a||a.kind!=="decor")return reply({error:"not_decoration"},422);
  if(a.certified!==true)throw Error("Uncertified source");
  const outcome=await ensureCardDecorVersion(env.ASSETS,{...a,destination:"originals/card-decor-versions/"+a.sha256+".png"});
  return reply({scope:"card-decor-version",offset,total:p.total,verified:1,outcome},200);
 }catch{return reply({error:"version_unavailable"},503);}
}
