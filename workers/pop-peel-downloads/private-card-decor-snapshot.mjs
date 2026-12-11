import {reduce} from "./private-card-decor.mjs";
const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),n=>n.toString(16).padStart(2,"0")).join("");
async function readExact(bucket,key,a){
 const h=await bucket.head(key);
 if(!h)return null;
 if(!h.etag||h.size!==a.bytes||h.httpMetadata?.contentType!=="image/png")throw Error("Snapshot integrity");
 const o=await bucket.get(key,{onlyIf:{etagMatches:h.etag}});
 if(!o?.body||o.etag!==h.etag||o.size!==a.bytes||o.httpMetadata?.contentType!=="image/png"){await o?.body?.cancel();throw Error("Snapshot integrity");}
 const b=new Uint8Array(await o.arrayBuffer());
 if(b.length!==a.bytes||await hash(b)!==a.sha256||![137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v))throw Error("Snapshot integrity");
 return b;
}
export async function freezeCardDecorations(bucket,query,key,ref,stickers){
 if(!stickers?.length)return;
 const q=await query("select public.pp_reserve_card_decor_snapshots($1::uuid,$2::uuid) as manifest",[key,ref]);
 const raw=q.rows?.[0]?.manifest,items=typeof raw==="string"?JSON.parse(raw):raw;
 if(q.rows?.length!==1||!Array.isArray(items)||items.length!==stickers.length||items.length>2)throw Error("Snapshot reservation");
 for(let i=0;i<items.length;i++){
  const a=items[i];
  if(a?.id!==stickers[i].id)throw Error("Snapshot manifest");
  await ensureCardDecorVersion(bucket,a);
  const done=await query("select public.pp_verify_card_decor_snapshot($1::uuid,$2::uuid,$3::text,$4::text) as ready",[key,ref,a.id,a.sha256]);
  if(done.rows?.length!==1||done.rows[0].ready!==true)throw Error("Snapshot finalization");
 }
}

export async function ensureCardDecorVersion(bucket,a){
 if(typeof a?.key!=="string"||!/^originals\/[a-zA-Z0-9_./-]+\.png$/.test(a.key)||a.key.includes("..")||a.key.includes("//")||a.key.startsWith("originals/card-decor-versions/")||a.mime!=="image/png"||!Number.isSafeInteger(a.bytes)||a.bytes<33||a.bytes>5242880||!/^[a-f0-9]{64}$/.test(a.sha256||"")||a.destination!=="originals/card-decor-versions/"+a.sha256+".png")throw Error("Snapshot manifest");
 const existing=await readExact(bucket,a.destination,a);
 if(!existing){
  const source=await readExact(bucket,a.key,a);
  if(!source)throw Error("Snapshot source missing");
  await bucket.put(a.destination,source,{onlyIf:{etagDoesNotMatch:"*"},sha256:a.sha256,httpMetadata:{contentType:"image/png"}});
 }
 await reduce(bucket,{...a,key:a.destination});
 return existing?"reused":"verified";
}
