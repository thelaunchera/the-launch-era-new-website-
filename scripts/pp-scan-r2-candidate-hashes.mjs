// Read-only scan. Run only with existing authorized probe token.
import {readFileSync} from "node:fs";
const token=process.env.PP_NEON_PRODUCTION_PROBE_TOKEN;
if(!token || token.length<32) throw Error("Missing authorized probe token");
const rows=readFileSync(new URL("../docs/pop-peel/sticker-recovery/2026-12-10-drive-not-in-r2-ledger.csv",import.meta.url),"utf8").trim().split(/\r?\n/).slice(1).map(x=>x.split(","));
const candidates=new Map(rows.map(r=>[r[2],Number(r[3])]));
if(rows.length!==61 || candidates.size!==61 || [...candidates].some(([h,s])=>!/^[a-f0-9]{64}$/.test(h)||!Number.isSafeInteger(s)||s<8||s>25*1024*1024))throw Error("Invalid candidate manifest");
const sizes=[...new Set(candidates.values())].join(",");
const matches=new Map(),seen=new Set();
let cursor=null,listed=0,hashed=0,pages=0;
do{
 const url=new URL("https://downloads.thelaunchera.com/internal/commercial-r2-readiness");
 url.searchParams.set("scope","candidate-scan");url.searchParams.set("sizes",sizes);
 if(cursor)url.searchParams.set("cursor",cursor);
 let page;
 for(let attempt=0;attempt<4;attempt++){
  try{const r=await fetch(url,{headers:{Authorization:"Bearer "+token},redirect:"error",signal:AbortSignal.timeout(60000)});if(!r.ok)throw Error("HTTP "+r.status);page=await r.json();break;}catch(e){if(attempt===3)throw Error("Scan page failed; no absence certified");await new Promise(r=>setTimeout(r,1000*(attempt+1)));}
 }
 if(page.scope!=="candidate-scan"||!Number.isInteger(page.listed)||page.listed<0||page.listed>10||!Array.isArray(page.digests)||page.hashed!==page.digests.length||page.hashed>page.listed||!(page.next===null||typeof page.next==="string"&&page.next.length>0))throw Error("Invalid scan response");
 for(const d of page.digests){if(!/^[a-f0-9]{64}$/.test(d.sha256)||!Number.isSafeInteger(d.size)||!sizes.split(",").includes(String(d.size)))throw Error("Invalid digest");if(candidates.get(d.sha256)===d.size)matches.set(d.sha256,(matches.get(d.sha256)||0)+1);}
 listed+=page.listed;hashed+=page.hashed;pages++;
 cursor=page.next;if(cursor){if(seen.has(cursor)||pages>=100000)throw Error("Cursor cycle or scan limit");seen.add(cursor);}
}while(cursor);
console.log(JSON.stringify({scope:"candidate-scan",pages,listed,hashed,matched:matches.size,unmatched:61-matches.size,matchingHashes:[...matches.keys()],snapshotCertified:false,transferAuthorized:false},null,2));
