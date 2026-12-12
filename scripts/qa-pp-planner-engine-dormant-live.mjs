// Non-mutating live checks: active routes require authorization; unpublished routes stay disabled.
const active=new Set(['read','save','included-stickers','included-sticker-image']);
const origin='https://thelaunchera.com',base='https://downloads.thelaunchera.com/commerce/planner-engine/';
const names=['read','save','included-stickers','included-sticker-image','my-stickers','sticker-image'];
let checked=0,failed=0;
for(const name of names){
 for(const spec of [
  {label:'preflight',method:'OPTIONS',headers:{Origin:origin,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'authorization,content-type'},status:204,cors:origin},
  {label:active.has(name)?'anonymous-denied':'disabled',method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},status:active.has(name)?401:503,error:active.has(name)?'authorization_required':'unavailable',cors:origin},
  {label:'foreign-origin',method:'POST',headers:{Origin:'https://untrusted.example','Content-Type':'application/json'},status:404,error:'not_found',cors:null}
 ]){
  checked++;
  try{
   const res=await fetch(base+name,{method:spec.method,headers:spec.headers,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000),...(spec.method==='POST'?{body:JSON.stringify({edition:'everyday',version:'2027.1'})}:{})});
   const data=spec.error?await res.json().catch(()=>null):null;
   const pass=res.status===spec.status&&res.headers.get('Access-Control-Allow-Origin')===spec.cors&&(!spec.error||data?.error===spec.error)&&res.headers.get('Cache-Control')==='private, no-store';
   console.log(name+' '+spec.label+' HTTP '+res.status+' '+(pass?'PASS':'FAIL'));
   if(!pass)failed++;
  }catch{console.log(name+' '+spec.label+' transport FAIL');failed++}
 }
}
console.log('Private planner route checks: '+(checked-failed)+'/'+checked);
if(failed)process.exitCode=1;
