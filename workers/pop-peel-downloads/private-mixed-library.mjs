import {createPopPeelNeonQuery} from "./neon.mjs";
import {questRewardIds} from "./private-quest-rewards.mjs";
const origins=new Set(["https://thelaunchera.com","https://www.thelaunchera.com"]);
const gameSlugs=new Set(["game-missing-christmas-star","game-great-christmas-game","game-wedding-guest-quest","game-sticker-quest"]);
const editions=new Set(["everyday","wellness","creative","money"]);
const text=(v,n=200)=>typeof v==="string"&&v.length>0&&v.length<=n;
const count=v=>Number.isSafeInteger(v)&&v>=0;
const stickerId=v=>typeof v==="string"&&/^[a-z0-9][a-z0-9_-]{0,159}$/.test(v);
export function sanitizeMixedLibrary(d){
 if(!d||!["stickers","cards","planners","games","quest_rewards"].every(k=>Array.isArray(d[k]))||!count(d.sticker_count)||!count(d.other_product_count)||typeof d.wedding_bundle!=="boolean")return null;
 if(d.stickers.length!==d.sticker_count||d.cards.length+d.planners.length+d.games.length+Number(d.wedding_bundle)!==d.other_product_count||d.sticker_count+d.other_product_count===0)return null;
 if(d.stickers.some(s=>!stickerId(s?.id)||!text(s.title)||!count(s.quantity)||s.quantity===0))return null;
 if(d.cards.some(c=>!text(c?.key)||!text(c.id)||!["digital","print","animated"].includes(c.format)||!["en","es"].includes(c.lang)||(c.to!==null&&c.to!==undefined&&typeof c.to!=="string")))return null;
 if(d.planners.some(p=>!editions.has(p?.edition)||!["pdf","full"].includes(p.format)||typeof p.is_gift!=="boolean"||!text(p.title)))return null;
 if(d.games.some(g=>!gameSlugs.has(g?.slug)||!text(g.title)))return null;
 const quest=d.games.some(g=>g.slug==="game-sticker-quest");
 if(quest?d.quest_rewards.length!==12||!questRewardIds.every((id,i)=>d.quest_rewards[i]?.id===id):d.quest_rewards.length!==0)return null;
 if(d.quest_rewards.some(s=>!text(s.title)||!text(s.category)||!count(Number(s.source_bytes))||Number(s.source_bytes)<8))return null;
 let bonus=null;
 if(d.bonus!==null){
  if(!d.bonus||!text(d.bonus.resource_key)||!text(d.bonus.title)||typeof d.bonus.delivery_url!=="string")return null;
  let u;try{u=new URL(d.bonus.delivery_url);}catch{return null;}
  if(u.protocol!=="https:"||!["canva.link","www.canva.com","canva.com"].includes(u.hostname)||u.username||u.password||u.port)return null;
  bonus={resource_key:d.bonus.resource_key,title:d.bonus.title,delivery_url:u.href};
 }
 return {stickers:d.stickers.map(({id,title,quantity})=>({id,title,quantity})),
 cards:d.cards.map(({key,id,format,lang,to})=>({key,id,format,lang,to:to||""})),
 planners:d.planners.map(({edition,format,is_gift,title})=>({edition,format,is_gift,title})),
 games:d.games.map(({slug,title})=>({slug,title})),
 quest_rewards:d.quest_rewards.map(({id,title,category,source_bytes})=>({id,title,category,source_bytes:Number(source_bytes)})),
 wedding_bundle:d.wedding_bundle,bonus,sticker_count:d.sticker_count,other_product_count:d.other_product_count};
}
export async function handlePrivateMixedLibrary(request,env,{queryFactory=createPopPeelNeonQuery}={}){
 const url=new URL(request.url);
 if(url.pathname!=="/commerce/mixed-library")return null;
 const headers=new Headers({"Cache-Control":"private, no-store","Vary":"Origin","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"});
 const fail=(error,status)=>Response.json({error},{status,headers});
 const origin=request.headers.get("Origin");
 if(!origins.has(origin))return fail("not_found",404);
 headers.set("Access-Control-Allow-Origin",origin);
 headers.set("Access-Control-Allow-Methods","GET, OPTIONS");
 headers.set("Access-Control-Allow-Headers","Authorization");
 if(request.method==="OPTIONS"){
  if(request.headers.get("Access-Control-Request-Method")!=="GET"||!(request.headers.get("Access-Control-Request-Headers")||"").split(",").every(x=>!x.trim()||x.trim().toLowerCase()==="authorization"))return fail("not_found",404);
  return new Response(null,{status:204,headers});
 }
 if(request.method!=="GET")return fail("method_not_allowed",405);
 if(env.PP_NEON_TARGET!=="production"||env.PP_MIXED_LIBRARY_ENABLED!=="true"||env.PP_GAME_ASSET_DELIVERY_ENABLED!=="true"||env.PP_PLANNER_FILE_DELIVERY_ENABLED!=="true"||env.PP_CARD_HISTORICAL_DELIVERY_ENABLED!=="true"||!env.ASSETS)return fail("unavailable",503);
 if(url.search)return fail("not_found",404);
 const token=request.headers.get("Authorization")?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
 if(!token)return fail("authorization_required",401);
 try{
  const result=await queryFactory(env)("select public.pp_private_mixed_library_route($1::text) as dispatch",[token]);
  if(result.rows?.length!==1)return fail("unavailable",503);
  const raw=result.rows[0].dispatch,d=typeof raw==="string"?JSON.parse(raw):raw;
  if(d?.route==="legacy"&&Object.keys(d).length===1)return fail("legacy_required",404);
  if(d?.route==="denied")return fail("not_found",404);
  if(d?.route!=="worker")return fail("unavailable",503);
  const library=sanitizeMixedLibrary(d.library);
  if(!library)return fail("unavailable",503);
  return Response.json(library,{headers});
 }catch{return fail("unavailable",503);}
}
