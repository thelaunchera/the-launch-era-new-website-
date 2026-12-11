// Version-aware routing is separately gated. No redirects or private data in responses.
import {createPopPeelNeonQuery} from './neon.mjs';
const origins=new Set(['https://thelaunchera.com','https://www.thelaunchera.com']),editions=new Set(['everyday','wellness','creative','money']);
export async function handlePlannerRelease(req,env,{queryFactory=createPopPeelNeonQuery}={}){
 const url=new URL(req.url);if(url.pathname!=='/commerce/planner-engine/route')return null;
 const headers=new Headers({'Cache-Control':'private, no-store','Vary':'Origin','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});
 const json=(v,s=200)=>Response.json(v,{status:s,headers}),fail=(e,s)=>json({error:e},s);
 const origin=req.headers.get('Origin');if(!origins.has(origin))return fail('not_found',404);
 headers.set('Access-Control-Allow-Origin',origin);headers.set('Access-Control-Allow-Methods','POST, OPTIONS');headers.set('Access-Control-Allow-Headers','Authorization, Content-Type');
 if(req.method==='OPTIONS'){if(req.headers.get('Access-Control-Request-Method')!=='POST'||!(req.headers.get('Access-Control-Request-Headers')||'').split(',').every(x=>['','authorization','content-type'].includes(x.trim().toLowerCase())))return fail('not_found',404);return new Response(null,{status:204,headers})}
 if(req.method!=='POST')return fail('method_not_allowed',405);
 if(url.search)return fail('not_found',404);
 if(env.PP_NEON_TARGET!=='production'||env.PP_PLANNER_RELEASE_ROUTING_ENABLED!=='true')return fail('unavailable',503);
 const token=req.headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];if(!token)return fail('authorization_required',401);
 if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers.get('Content-Type')||''))return fail('invalid_payload',400);
 let b;try{const reader=req.body?.getReader();if(!reader)throw Error();const chunks=[];let total=0;try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>512){await reader.cancel();return fail('invalid_payload',413)}chunks.push(value)}}finally{reader.releaseLock()}const bytes=new Uint8Array(total);let i=0;for(const c of chunks){bytes.set(c,i);i+=c.length}b=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))}catch{return fail('invalid_payload',400)}
 if(!b||typeof b!=='object'||Object.keys(b).length!==1||!editions.has(b.edition))return fail('invalid_payload',400);
 try{const result=await queryFactory(env)('select public.pp_planner_release_route($1::text,$2::text) as result',[token,b.edition]);if(result.rows?.length!==1)throw Error();const raw=result.rows[0].result,r=typeof raw==='string'?JSON.parse(raw):raw;if(r===null)return fail('not_found',404);if(r?.status==='legacy'&&Object.keys(r).length===1)return json(r);if(r?.status==='engine'&&r.version==='2027.1'&&Object.keys(r).length===2){if(env.PP_PLANNER_ENGINE_ENABLED!=='true'||env.PP_PLANNER_INCLUDED_STICKERS_ENABLED!=='true'||env.PP_PLANNER_ENGINE_CLAIM_ENABLED!=='true'||env.PP_PLANNER_MEDIA_ENABLED!=='true')return fail('unavailable',503);return json(r)}throw Error()}catch{return fail('unavailable',503)}
}
