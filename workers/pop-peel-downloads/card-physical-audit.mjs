import {mediaData} from "./private-card-personalization.mjs";
import {reduce} from "./private-card-decor.mjs";
// Internal caller authenticates before invoking. Return only aggregate counts and kind, never bytes or references.
export async function auditCardPhysical(env,offset,query){
 if(!env.ASSETS||!Number.isSafeInteger(offset)||offset<0||offset>10000)throw Error("audit_unavailable");
 const r=await query("select public.pp_card_physical_audit_page($1::integer) as page",[offset]);
 if(r.rows?.length!==1)throw Error("audit_unavailable");
 const raw=r.rows[0].page,p=typeof raw==="string"?JSON.parse(raw):raw;
 if(!Number.isSafeInteger(p?.total)||p.total<0||p.total>10000||!Array.isArray(p.items)||p.items.length!==Math.min(1,Math.max(0,p.total-offset)))throw Error("audit_unavailable");
 let verified=0;const results=[];
 for(const a of p.items){
  if(!["photo","audio","decor"].includes(a?.kind))throw Error("audit_unavailable");
  let status="integrity_mismatch";
  try{if(a.certified!==true)throw Error("uncertified");
   if(a.kind==="decor")await reduce(env.ASSETS,a);else await mediaData(env.ASSETS,a,a.kind);
   verified++;status="verified_physical";
  }catch{}
  results.push({kind:a.kind,status});
 }
 return {scope:"card-private-media",total:p.total,offset,checked:p.items.length,verified,failed:p.items.length-verified,results,next:offset+p.items.length<p.total?offset+p.items.length:null};
}
