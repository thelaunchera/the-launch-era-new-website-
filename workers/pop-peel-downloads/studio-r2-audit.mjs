// Same physical verification model as commercialR2Readiness: bounded HEAD/GET, byte count and SHA-256.
// Additional legacy-preview scope, no writes, no secret or original key disclosure.
const idPattern=/^[a-z0-9][a-z0-9_-]{0,139}$/;
export async function auditStudioR2Page(env,page,offset){
 if(!env.ASSETS||!Number.isSafeInteger(page?.total)||page.total<0||page.total>100000||!/^[a-f0-9]{32}$/.test(page.revision||"")||!Array.isArray(page.items)||page.items.length!==2*Math.min(5,Math.max(0,page.total-offset)))throw Error("Invalid audit page");
 const ids=new Map();
 for(const item of page.items){
  if(!idPattern.test(item?.id||"")||!["original","preview"].includes(item.kind))throw Error("Invalid audit item");
  const kinds=ids.get(item.id)||new Set();
  if(kinds.has(item.kind))throw Error("Duplicate audit item");
  kinds.add(item.kind);ids.set(item.id,kinds);
 }
 if([...ids.values()].some(k=>k.size!==2))throw Error("Incomplete audit pair");
 const results=[];
 for(const item of page.items){
  let status="audit_error";
  const r=item.receipt,original=item.kind==="original",mime=original?"image/png":"image/jpeg";
  const validPath=original?/^(catalog\/[a-zA-Z0-9_-]+|recovered-lab\/[a-f0-9]{64})\.png$/.test(item.path||""):["v5/thumb/"+item.id+".jpg","v4/thumb/"+item.id+".jpg"].includes(item.path);
  if(!r)status="missing_ledger";
  else if(!validPath||r.verified!==true||r.key!==(original?"originals/":"previews/")+item.path||r.mime!==mime||!Number.isSafeInteger(r.size)||r.size<(original?33:4)||r.size>(original?40*1024*1024:5*1024*1024)||!/^[a-f0-9]{64}$/.test(r.sha256||""))status="invalid_ledger";
  else try{
   const head=await env.ASSETS.head(r.key);
   if(!head)status="missing_object";
   else if(head.size!==r.size||head.httpMetadata?.contentType!==mime)status="integrity_mismatch";
   else{
    const object=await env.ASSETS.get(r.key,{onlyIf:{etagMatches:head.etag}});
    if(!object||!object.body||object.etag!==head.etag||object.size!==r.size||object.httpMetadata?.contentType!==mime){await object?.body?.cancel();status="integrity_mismatch";}
    else{
     const bytes=await object.arrayBuffer(),b=new Uint8Array(bytes);
     const signature=original?b.length>=33&&b.slice(0,8).join(",")==="137,80,78,71,13,10,26,10"&&new DataView(bytes).getUint32(8)===13&&new DataView(bytes).getUint32(12)===0x49484452:b.length>=4&&b[0]===255&&b[1]===216&&b.at(-2)===255&&b.at(-1)===217;
     const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
     status=b.length===r.size&&signature&&digest===r.sha256?(!original&&item.path==="v4/thumb/"+item.id+".jpg"?"verified_legacy_v4":"verified_physical"):"integrity_mismatch";
    }
   }
  }catch{status="audit_error";}
  results.push({id:item.id,kind:item.kind,status});
 }
 return {total:page.total,revision:page.revision,offset,checked:results.length,results,next:offset+5<page.total?offset+5:null};
}
