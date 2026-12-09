import {authenticatedAdmin} from "./studio-neon-admin-auth.mjs";
import {createPopPeelNeonQuery} from "./neon.mjs";
const origins=new Set(["https://thelaunchera.com","https://www.thelaunchera.com","https://qa-pp-d1-inventory-20261208-the-launch-era-new-website.thelaunchera.workers.dev"]);
export function createStudioPricing({authorize=authenticatedAdmin,queryFactory=createPopPeelNeonQuery}={}){
 return async function(request,env){
 const url=new URL(request.url);
 if(url.pathname!=="/studio/api/v1/pricing")return null;
 const origin=request.headers.get("Origin"),headers={"Cache-Control":"private, no-store","Vary":"Origin","X-Content-Type-Options":"nosniff"};
 const json=(body,status=200)=>Response.json(body,{status,headers});
 if(!origins.has(origin))return json({error:"origin_denied"},403);
 headers["Access-Control-Allow-Origin"]=origin;
 headers["Access-Control-Allow-Methods"]="GET, POST, OPTIONS";
 headers["Access-Control-Allow-Headers"]="Authorization, Content-Type";
 if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(env.PP_STUDIO_PRICING_ENABLED!=="true")return json({error:"pricing_disabled"},503);
 if(!["GET","POST"].includes(request.method))return json({error:"method_not_allowed"},405);
 try{
 if(!await authorize(request,undefined,env,queryFactory))return json({error:"forbidden"},403);
 // The subject is read only after the existing verifier validates the very same JWT.
 const encoded=request.headers.get("Authorization").split(".")[1];
 const subject=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(encoded.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(encoded.length/4)*4,"=")),c=>c.charCodeAt(0)))).sub;
 const q=queryFactory(env);
 if(request.method==="GET"){
 const kind=url.searchParams.get("kind");
 if(!["size","pack"].includes(kind))return json({error:"invalid_kind"},400);
 const r=await q("select public.pp_studio_price_list($1::uuid,$2::text) as data",[subject,kind]);
 const data=r.rows[0]?.data;const rows=typeof data==="string"?JSON.parse(data):data;
 if(!Array.isArray(rows))return json({error:"pricing_unavailable"},503);
 return json({rows});
 }
 const raw=await request.text();if(raw.length>2048)return json({error:"body_too_large"},413);
 let b;try{b=JSON.parse(raw)}catch{return json({error:"invalid_json"},400)}
 if(!b||!["size","pack"].includes(b.kind)||typeof b.key!=="string"||!Number.isSafeInteger(b.previous)||!Number.isSafeInteger(b.price)||b.price<89||b.price>100000||!(b.kind==="size"?/^[1-9][0-9]{0,5}$/:/^[a-z0-9][a-z0-9_-]{0,159}$/).test(b.key))return json({error:"invalid_price"},400);
 const r=await q("select public.pp_studio_price_update($1::uuid,$2::text,$3::text,$4::integer,$5::integer) as data",[subject,b.kind,b.key,b.previous,b.price]);
 const data=r.rows[0]?.data;const row=typeof data==="string"?JSON.parse(data):data;
 if(!row)return json({error:"price_changed_refresh"},409);
 if(row.price_cents!==b.price)return json({error:"write_unverified"},503);
 return json({ok:true,row});
 }catch(e){return json({error:e?.code==="42501"?"forbidden":"pricing_unavailable"},e?.code==="42501"?403:503);}
 };
}
export const handleStudioPricing=createStudioPricing();
