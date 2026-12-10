// Public-facing Card Club metadata and reduced previews only. Never expose original R2 keys.
const idPattern=/^vintage-new-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const studioPattern=/^vintage-new-studio-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const language=x=>x==="en"||x==="es";
const validId=x=>typeof x==="string"&&x.length<=96&&idPattern.test(x);
const color=x=>typeof x==="string"&&/^#[a-f0-9]{6}$/i.test(x);
const title=(x,max=100)=>typeof x==="string"&&x.length>0&&x.length<=max;
const category=new Set(["birthday","friendship","thanks","love","encourage","holiday","baby","graduation","wedding","anniversary","housewarming","invitation","royal"]);
const parse=(r,k)=>{if(r?.rows?.length!==1)throw Error("Card catalog unavailable");const d=r.rows[0]?.[k];return typeof d==="string"?JSON.parse(d):d;};
export async function publicCardClubCatalog(query){
 const d=parse(await query("select public.pp_public_card_club_catalog() as data",[]),"data");
 if(!d||typeof d.vintage_ready!=="boolean"||!Array.isArray(d.new_cards_ready)||d.new_cards_ready.length>1000||!Array.isArray(d.catalog)||d.catalog.length>500)throw Error("Invalid card catalog");
 const ready=new Set();
 for(const x of d.new_cards_ready){if(!validId(x?.id)||!language(x.lang))throw Error("Invalid card readiness");const k=x.id+"|"+x.lang;if(ready.has(k))throw Error("Duplicate card readiness");ready.add(k);}
 const seen=new Set(),catalog=[];
 for(const x of d.catalog){
  if(!validId(x?.id)||!studioPattern.test(x.id)||seen.has(x.id)||!ready.has(x.id+"|en")||!ready.has(x.id+"|es")||!title(x.en)||!title(x.es)||!title(x.collection,80)||!category.has(x.cat)||!color(x.bg)||!color(x.ink))throw Error("Invalid card metadata");
  seen.add(x.id);
  const url=lang=>"https://downloads.thelaunchera.com/commerce/card-preview?"+new URLSearchParams({design_id:x.id,lang});
  catalog.push({id:x.id,en:x.en,es:x.es,cat:x.cat,collection:x.collection,bg:x.bg,ink:x.ink,catalogPreview:true,previewUrlEn:url("en"),previewUrlEs:url("es")});
 }
 return {vintage_ready:d.vintage_ready,new_cards_ready:d.new_cards_ready.map(x=>({id:x.id,lang:x.lang})),catalog};
}
export async function publicCardClubPreview(url,env,query,headers){
 const response=(error,status)=>Response.json({error},{status,headers});
 const id=url.searchParams.get("design_id"),lang=url.searchParams.get("lang");
 if([...url.searchParams.keys()].some(k=>!["design_id","lang"].includes(k))||url.searchParams.getAll("design_id").length!==1||url.searchParams.getAll("lang").length!==1||!validId(id)||!studioPattern.test(id)||!language(lang))return response("not_found",404);
 if(env.PP_NEON_TARGET!=="production"||env.PP_PUBLIC_CATALOG_ENABLED!=="true"||!env.ASSETS)return response("preview_unavailable",503);
 const v=parse(await query("select public.pp_public_card_preview_source($1::text,$2::text) as data",[id,lang]),"data");
 if(!v||!/^[a-f0-9]{64}$/.test(v.sha256||"")||!Number.isSafeInteger(Number(v.size))||Number(v.size)<10000||Number(v.size)>1048576||v.r2_key!=="previews/card-catalog/"+id+"/"+lang+"/"+v.sha256+".jpg")return response("not_found",404);
 const o=await env.ASSETS.get(v.r2_key);
 if(!o||o.size!==Number(v.size)||o.httpMetadata?.contentType!=="image/jpeg"){await o?.body?.cancel();return response("not_found",404);}
 const bytes=await o.arrayBuffer(),b=new Uint8Array(bytes);
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
 if(b.length!==Number(v.size)||hash!==v.sha256||b[0]!==255||b[1]!==216||b.at(-2)!==255||b.at(-1)!==217)return response("not_found",404);
 const h=new Headers(headers);h.set("Content-Type","image/jpeg");h.set("Content-Length",String(b.length));h.set("Cache-Control","private, no-store");
 return new Response(bytes,{status:200,headers:h});
}
