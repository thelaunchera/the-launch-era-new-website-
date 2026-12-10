// Read-only authenticated audit. No keys or file contents are logged.
const token=process.env.PP_NEON_PROBE_TOKEN;
if(!token || token.length<32) throw Error('Probe token unavailable');
const total=320;
let verified=0;
for(let offset=0;offset<total;offset+=10){
 const url=new URL('https://downloads.thelaunchera.com/internal/commercial-r2-readiness');
 url.searchParams.set('scope','unpublished');url.searchParams.set('offset',String(offset));
 let passed=false;
 for(let attempt=0;attempt<6;attempt++){
  try{
   const r=await fetch(url,{headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(60000)});
   const b=await r.json().catch(()=>null);
   if(b?.total!==undefined && b.total!==total) throw new Error('Inventory or deployed scope mismatch');
   if(r.status===200&&b?.total===total&&b.offset===offset&&b.checked===10&&b.verified===10&&b.failed===0&&b.next===(offset===310?null:offset+10)){passed=true;break;}
   if(![200,408,429,500,502,503,504].includes(r.status))throw Error('Authorization or endpoint rejected');
  }catch(e){if(['Inventory or deployed scope mismatch','Authorization or endpoint rejected'].includes(e.message))throw e;}
  if(attempt<5)await new Promise(r=>setTimeout(r,Math.min(30000,2000*2**attempt)));
 }
 if(!passed)throw Error('Uncertified page at offset '+offset);
 verified+=10;console.log('Unpublished R2 verified '+verified+'/'+total);
}
if(verified!==total)throw Error('Incomplete audit');
console.log('Unpublished physical certification passed: '+verified+'/'+total);
