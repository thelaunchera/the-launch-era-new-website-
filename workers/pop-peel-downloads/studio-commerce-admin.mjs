// Pop & Peel private Studio commerce read gateway. No writes, payments or email sends.
import {authenticatedAdmin} from "./studio-neon-admin-auth.mjs";
import {createPopPeelNeonQuery} from "./neon.mjs";
const origins=new Set(["https://thelaunchera.com","https://www.thelaunchera.com"]);
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const allowedParams=new Set(["kind","offset","limit","search","status","customer"]);
const numberInRange=(value,min,max)=>/^(0|[1-9]\d{0,5})$/.test(value||"")&&Number(value)>=min&&Number(value)<=max;
function readSubject(auth){
 const part=auth?.match(/^Bearer [-_A-Za-z0-9]+\.([-_A-Za-z0-9]+)\.[-_A-Za-z0-9]+$/)?.[1];
 if(!part||part.length>4096)return null;
 try{
  const encoded=part.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(part.length/4)*4,"=");
  const data=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))));
  return uuid.test(data?.sub||"")?data.sub:null;
 }catch{return null;}
}
export function createStudioCommerceAdmin({authorize=authenticatedAdmin,queryFactory=createPopPeelNeonQuery}={}){
 return async function(request,env){
  const url=new URL(request.url);
  if(url.pathname!=="/studio/api/v1/commerce-admin")return null;
  const origin=request.headers.get("Origin");
  const headers={"Cache-Control":"private, no-store","Vary":"Origin","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"};
  const json=(data,status=200)=>Response.json(data,{status,headers});
  if(!origins.has(origin))return json({error:"origin_denied"},403);
  headers["Access-Control-Allow-Origin"]=origin;
  headers["Access-Control-Allow-Methods"]="GET, OPTIONS";
  headers["Access-Control-Allow-Headers"]="Authorization";
  if(request.method==="OPTIONS"){
   if(request.headers.get("Access-Control-Request-Method")!=="GET")return json({error:"method_not_allowed"},405);
   return new Response(null,{status:204,headers});
  }
  if(request.method!=="GET")return json({error:"method_not_allowed"},405);
  if(env?.PP_NEON_TARGET!=="production"||env?.PP_STUDIO_PRICING_ENABLED!=="true")return json({error:"commerce_admin_unavailable"},503);
  if([...url.searchParams.keys()].some(k=>!allowedParams.has(k)||url.searchParams.getAll(k).length!==1))return json({error:"invalid_filters"},400);
  const kind=url.searchParams.get("kind")||"orders";
  const offset=url.searchParams.get("offset")||"0",limit=url.searchParams.get("limit")||"50";
  const search=url.searchParams.get("search")||"",status=url.searchParams.get("status")||"all",customer=url.searchParams.get("customer");
  if(!["orders","customers","customer_orders"].includes(kind)||
   !numberInRange(offset,0,100000)||!numberInRange(limit,1,100)||
   search.length>100||!["all","paid","free","pending","failed","fulfilled"].includes(status)||
   (customer!==null&&!uuid.test(customer))||(kind==="customer_orders"&&!customer)||
   (kind==="customers"&&(customer!==null||status!=="all")))return json({error:"invalid_filters"},400);
  try{
   if(!await authorize(request,undefined,env,queryFactory))return json({error:"forbidden"},403);
   const subject=readSubject(request.headers.get("Authorization"));
   if(!subject)return json({error:"forbidden"},403);
   const q=queryFactory(env);
   const result=await q("select public.pp_studio_commerce_read($1::uuid,$2::text,$3::integer,$4::integer,$5::text,$6::text,$7::uuid) as data",
    [subject,kind,Number(offset),Number(limit),search,status,customer]);
   const raw=result?.rows?.[0]?.data;
   const data=typeof raw==="string"?JSON.parse(raw):raw;
   if(!data||data.kind!==kind||data.offset!==Number(offset)||data.limit!==Number(limit)||
     !Number.isSafeInteger(data.total)||data.total<0||!Array.isArray(data.rows)||data.rows.length>Number(limit))
     return json({error:"commerce_admin_unavailable"},503);
   return json(data);
  }catch(e){
   return json({error:e?.code==="42501"?"forbidden":"commerce_admin_unavailable"},e?.code==="42501"?403:503);
  }
 };
}
export const handleStudioCommerceAdmin=createStudioCommerceAdmin();
