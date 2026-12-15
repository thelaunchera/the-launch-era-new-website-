import {createPopPeelNeonQuery} from "./neon.mjs";
import {authenticatedAdmin} from "./studio-neon-admin-auth.mjs";
const origins=new Set(["https://thelaunchera.com","https://www.thelaunchera.com"]);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,slug=/^[a-z0-9][a-z0-9_-]{0,160}$/;
const subjectOf=req=>JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(req.headers.get("Authorization").split(".")[1].replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0)))).sub;
const parsed=v=>typeof v==="string"?JSON.parse(v):v;
async function boundedBody(req,max){
 const reader=req.body?.getReader();if(!reader)throw Error("invalid_body");
 const chunks=[];let size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();throw Error("too_large")}chunks.push(value)}}finally{reader.releaseLock()}
 const out=new Uint8Array(size);let offset=0;for(const chunk of chunks){out.set(chunk,offset);offset+=chunk.byteLength}return JSON.parse(new TextDecoder().decode(out));
}
export async function handleCartActivity(req,env,{queryFactory=createPopPeelNeonQuery,authorize=authenticatedAdmin}={}){
 const url=new URL(req.url),admin=url.pathname==="/studio/api/v1/cart-activity",publicRoute=url.pathname==="/commerce/cart-activity";
 if(!admin&&!publicRoute)return null;
 const origin=req.headers.get("Origin")||"",headers={"Cache-Control":"private, no-store","Vary":"Origin","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"};
 const reply=(v,status=200)=>Response.json(v,{status,headers});
 if(!origins.has(origin))return reply({ok:false},403);
 Object.assign(headers,{"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":admin?"GET, OPTIONS":"POST, OPTIONS","Access-Control-Allow-Headers":admin?"Authorization":"Content-Type"});
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!==(admin?"GET":"POST"))return reply({ok:false},405);
 if(env.PP_NEON_TARGET!=="production"||!env.PP_NEON_DATABASE_URL)return reply({ok:false},503);
 try{
  if(admin){
   if(!await authorize(req,undefined,env,queryFactory))return reply({ok:false},403);
   if([...url.searchParams.keys()].some(k=>!["cutoff","offset"].includes(k)||url.searchParams.getAll(k).length!==1))return reply({ok:false},400);
   const cutoff=url.searchParams.get("cutoff"),rawOffset=url.searchParams.get("offset"),offset=Number(rawOffset);
   if(!cutoff||!Number.isFinite(Date.parse(cutoff))||!rawOffset||!/^\d+$/.test(rawOffset)||!Number.isSafeInteger(offset)||offset>2147483447)return reply({ok:false},400);
   const r=await queryFactory(env)("select public.pp_studio_neon_cart_read($1::uuid,$2::timestamptz,$3::integer) as data",[subjectOf(req),cutoff,offset]),rows=parsed(r.rows?.[0]?.data);
   if(!Array.isArray(rows)||rows.length>200)return reply({ok:false},503);
   return reply({ok:true,rows,offset,next:rows.length===200?offset+200:null});
  }
  if(url.search||req.headers.get("Content-Type")?.split(";")[0]!=="application/json")return reply({ok:false},400);
  let d;try{d=await boundedBody(req,180000)}catch(e){return reply({ok:false},e.message==="too_large"?413:400)}
  if(!d||typeof d!=="object"||Array.isArray(d)||Object.keys(d).some(k=>!["id","singles","packs","revision","request_id"].includes(k))||!uuid.test(d.id||"")||!Number.isSafeInteger(d.revision)||d.revision<0||d.revision>Date.now()+86400000||!Array.isArray(d.singles)||!Array.isArray(d.packs)||d.singles.length>1000||d.packs.length>100||![...d.singles,...d.packs].every(x=>typeof x==="string"&&slug.test(x))||(d.request_id!=null&&!uuid.test(d.request_id)))return reply({ok:false},400);
  const r=await queryFactory(env)("select public.pp_neon_cart_record($1::uuid,$2::jsonb,$3::jsonb,$4::bigint,$5::uuid) as ok",[d.id,JSON.stringify(d.singles),JSON.stringify(d.packs),d.revision,d.request_id??null]);
  return r.rows?.[0]?.ok===true?reply({ok:true}):reply({ok:false},409);
 }catch(e){return reply({ok:false},e?.code==="42501"?403:e?.code==="22023"?400:e?.code==="P0001"?409:503)}
}
