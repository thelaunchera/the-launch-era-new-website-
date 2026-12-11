// Read-only checks against deployed production routes; no real purchase tokens.
import assert from 'node:assert/strict';
const base='https://downloads.thelaunchera.com/commerce/';
const origin='https://thelaunchera.com',fake='X'.repeat(43);
const paths=['mixed-library','game-asset?slug=game-sticker-quest&file=index.html','game-rewards?list=1','game-rewards?sticker=creator-blue-pencil-girl'];
let passed=0,failed=0;
for(const path of paths){
 const cases=[
  ['preflight','OPTIONS',{Origin:origin,'Access-Control-Request-Method':'GET','Access-Control-Request-Headers':'authorization'},204,null,origin],
  ['anonymous','GET',{Origin:origin},401,'authorization_required',origin],
  ['malformed','GET',{Origin:origin,Authorization:'Bearer invalid'},401,'authorization_required',origin],
  ['unknown historical classification','GET',{Origin:origin,Authorization:'Bearer '+fake},404,'legacy_required',origin],
  ['foreign origin','GET',{Origin:'https://invalid.example',Authorization:'Bearer '+fake},404,'not_found',null],
  ['raw credential','GET',{Origin:origin,Authorization:fake},401,'authorization_required',origin],
  ['duplicate/unexpected query','GET',{Origin:origin,Authorization:'Bearer '+fake},404,'not_found',origin],
  ['unsupported method','HEAD',{Origin:origin},405,null,origin]
 ];
 for(const [name,method,headers,status,error,cors] of cases){
  try{
   const url=base+path+(name==='duplicate/unexpected query'?(path.includes('?')?'&':'?')+'unexpected=1':'');
   const r=await fetch(url,{method,headers:{...headers,'Cache-Control':'no-cache'},redirect:'manual',signal:AbortSignal.timeout(20000)});
   assert.equal(r.status,status);
   assert.equal(r.headers.get('Access-Control-Allow-Origin'),cors);
   assert.match(r.headers.get('cache-control')||'',/no-store/);
   assert.equal(r.headers.get('X-Content-Type-Options'),'nosniff');
   if(error){const data=await r.json();assert.deepEqual(data,{error});}
   passed++;console.log(path.split('?')[0]+' '+name+' HTTP '+status+' PASS');
  }catch{failed++;console.log(path.split('?')[0]+' '+name+' FAIL');}
 }
}
console.log('Live private endpoint checks '+passed+'/'+(passed+failed));
if(failed)process.exitCode=1;
