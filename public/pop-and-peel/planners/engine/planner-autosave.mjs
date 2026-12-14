// Authorized buyer context only. Never import into public design reviews.
const endpoint='https://downloads.thelaunchera.com/commerce/planner-engine/';
const editions=new Set(['everyday','wellness','creative','money']);
const version='2027.1',uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const exact=(v,keys)=>object(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const rev=v=>Number.isSafeInteger(v)&&v>=0&&v<Number.MAX_SAFE_INTEGER;
const payload=v=>exact(v,['preferences','pages'])&&object(v.preferences)&&object(v.pages);
const snapshot=v=>{if(!payload(v))throw TypeError('Invalid planner payload');const s=JSON.stringify(v);if(new TextEncoder().encode(s).length>524288)throw TypeError('Planner payload too large');return s};
export function createPlannerAutosave({edition,plannerToken,fetcher=fetch,delay=100,onStatus=()=>{}}){
 if(!editions.has(edition)||typeof plannerToken!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(plannerToken))throw TypeError('Missing purchase authorization');
 if(!Number.isFinite(delay)||delay<0)throw TypeError('Invalid delay');
 let status='idle',instance=null,revision=0,pending=null,saved=null,timer=null,flight=null,loading=false,closed=false;
 const controller=new AbortController();
 const report=next=>{status=next;try{onStatus({status,revision,dirty:pending!==saved})}catch{}};
 function clearTimer(){if(timer!==null){clearTimeout(timer);timer=null}}
 async function request(path,body){
  const res=await fetcher(endpoint+path,{method:'POST',headers:{Authorization:'Bearer '+plannerToken,'Content-Type':'application/json'},body:JSON.stringify({edition,version,...body}),credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal,...(path==='save'&&new TextEncoder().encode(JSON.stringify({edition,version,...body})).length<60000?{keepalive:true}:{})});
  if(closed)throw Error('Closed');
  if(!res.ok&&res.status!==409){const error=Error('Request unavailable');if(path==='read'&&[401,403,404].includes(res.status))error.code='planner_access_denied';throw error}
  return {status:res.status,data:await res.json()};
 }
 async function load({discard=false}={}){
  if(closed||loading||flight||(!discard&&pending!==saved))throw Error('Cannot reload with unsaved changes');
  clearTimer();loading=true;report('loading');
  try{
   const {status:code,data:d}=await request('read',{});
   if(closed||code!==200||!exact(d,['instance_id','edition','version','revision','payload'])||!uuid.test(d.instance_id)||d.edition!==edition||d.version!==version||!rev(d.revision)||(d.revision===0?d.payload!==null:!payload(d.payload)))throw Error('Invalid planner response');
   const next=d.payload===null?null:snapshot(d.payload);
   instance=d.instance_id;revision=d.revision;saved=pending=next;report('ready');
   return {instanceId:instance,revision,payload:next===null?null:JSON.parse(next)};
  }catch(e){if(!closed)report('error');const error=Error('Planner read unavailable');if(e?.code==='planner_access_denied')error.code=e.code;throw error}finally{loading=false}
 }
 function schedule(value){
  if(closed||loading||!instance||['conflict','error'].includes(status))throw Error('Planner not writable');
  const next=snapshot(value);pending=next;clearTimer();
  if(!flight){if(pending===saved){report('saved');return}report('pending');timer=setTimeout(()=>{timer=null;void flush()},delay)}
 }
 function flush(){
  clearTimer();
  if(closed||loading||!instance||['conflict','error'].includes(status))return Promise.resolve(status);
  if(flight)return flight;
  if(pending===saved){report('saved');return Promise.resolve(status)}
  // Start in microtask so the flight guard is set before any callback.
  flight=Promise.resolve().then(async()=>{
   while(!closed&&pending!==saved){
    const target=pending,expected=revision;
    report('saving');
    try{
     const {status:code,data:d}=await request('save',{instance_id:instance,expected_revision:expected,payload:JSON.parse(target)});
     if(closed)return 'closed';
     if(code===409&&exact(d,['status','revision'])&&d.status==='conflict'&&rev(d.revision)){report('conflict');return status}
     if(code!==200||!exact(d,['status','revision'])||d.status!=='saved'||d.revision!==expected+1)throw Error('Unconfirmed save');
     revision=d.revision;saved=target;
    }catch{if(!closed)report('error');return status}
   }
   if(!closed)report('saved');return status;
  }).finally(()=>{flight=null});
  return flight;
 }
 return {load,schedule,flush,getStatus:()=>({status,revision,dirty:pending!==saved}),getUnsaved:()=>pending!==saved&&pending!==null?JSON.parse(pending):null,
  close(){clearTimer();closed=true;controller.abort();plannerToken=null;instance=null;pending=saved=null;report('closed')}};
}
