import {createPopPeelNeonQuery} from "./neon.mjs";

const origin="https://thelaunchera.com";
const tokenPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.[A-Za-z0-9_-]{43}$/;
export async function handleSubscriberVerification(request,env,{queryFactory=createPopPeelNeonQuery}={}){
 const u=new URL(request.url);
 if(u.pathname!=="/marketing/verify")return null;
 const headers={"Cache-Control":"no-store","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff","Vary":"Origin","Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"POST,OPTIONS","Access-Control-Allow-Headers":"Content-Type"};
 const out=(data,status=200)=>Response.json(data,{status,headers});
 if(request.method==="OPTIONS")return request.headers.get("Origin")===origin?new Response(null,{status:204,headers}):out({error:"forbidden"},403);
 if(request.method!=="POST")return out({error:"method"},405);
 if(request.headers.get("Origin")!==origin)return out({error:"forbidden"},403);
 if(u.search||env.PP_NEON_TARGET!=="production"||!env.PP_NEON_DATABASE_URL)return out({error:"unavailable"},503);
 if(request.headers.get("Content-Type")?.split(";")[0]!=="application/json")return out({error:"invalid"},400);
 try{
  const body=await request.text();if(body.length>512)return out({error:"invalid"},400);
  const d=JSON.parse(body);
  if(!d||typeof d!=="object"||Array.isArray(d)||Object.keys(d).length!==1||typeof d.token!=="string"||!tokenPattern.test(d.token))return out({error:"invalid"},400);
  const q=queryFactory(env);
  const result=await q("select public.pp_subscriber_verify($1::text) as ok",[d.token]);
  return result?.rows?.[0]?.ok===true?out({ok:true}):out({error:"invalid_link"},403);
 }catch{return out({error:"unavailable"},503)}
}
