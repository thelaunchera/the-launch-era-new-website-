// Read-only public endpoint smoke test. Never create an order or use a customer token.
const url='https://downloads.thelaunchera.com/commerce/planner-file?file=everyday_planner_en.pdf';
const origin='https://thelaunchera.com';
const fake='X'.repeat(43);
const cases=[
 {name:'preflight',method:'OPTIONS',headers:{Origin:origin,'Access-Control-Request-Method':'GET','Access-Control-Request-Headers':'authorization'},status:204,cors:origin},
 {name:'anonymous',headers:{Origin:origin},status:401,cors:origin,error:'authorization_required'},
 {name:'unknown',headers:{Origin:origin,Authorization:'Bearer '+fake},status:404,cors:origin,error:'legacy_required'},
 {name:'foreign-origin',headers:{Origin:'https://invalid.example',Authorization:'Bearer '+fake},status:404,cors:null,error:'not_found'}
];
let failed=0;
for(const item of cases){
 try{
  const response=await fetch(url,{method:item.method||'GET',headers:{...item.headers,'Cache-Control':'no-cache'},redirect:'manual',signal:AbortSignal.timeout(20000)});
  const data=response.status===204?null:await response.json().catch(()=>null);
  const error=['authorization_required','legacy_required','not_found','unavailable','method_not_allowed','cors_not_allowed','forbidden'].includes(data?.error)?data.error:'none_or_unknown';
  const cors=response.headers.get('Access-Control-Allow-Origin');
  const pass=response.status===item.status&&cors===item.cors&&(!item.error||error===item.error);
  console.log(item.name+' HTTP '+response.status+' CORS '+(cors===origin?'official':cors===null?'absent':'unexpected')+' code '+error+' '+(pass?'PASS':'FAIL'));
  if(!pass)failed++;
 }catch{console.log(item.name+' transport_error FAIL');failed++;}
}
if(failed){console.log('Planner live route checks failed: '+failed+'/'+cases.length);process.exitCode=1;}
else console.log('Planner live route checks passed: 4/4');
