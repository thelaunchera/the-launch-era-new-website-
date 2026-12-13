// Buyer-only, in-memory media client. R2 originals are never public or persisted in browser storage.
import {plannerEngine as E} from './core.mjs';
import {INKS,WIDTHS} from './everyday-review/drawing-model.mjs';
const endpoint='https://downloads.thelaunchera.com/commerce/planner-engine/';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const copy=v=>JSON.parse(JSON.stringify(v)),range=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b,rev=v=>Number.isSafeInteger(v)&&v>=0;
const validPage=id=>E.validPage(id)&&id!=='notes:review-cover-settings';
function validStrokes(v){if(!Array.isArray(v)||v.length>60)return false;let n=0;return v.every(s=>exact(s,['tool','color','width','points'])&&['pen','marker'].includes(s.tool)&&INKS.includes(s.color)&&WIDTHS.includes(s.width)&&Array.isArray(s.points)&&s.points.length>=1&&s.points.length<=400&&(n+=s.points.length)<=6000&&s.points.every(p=>Array.isArray(p)&&p.length===2&&range(p[0],0,1000)&&range(p[1],0,500)))}
function validPhoto(p){return p===null||exact(p,['asset_id','ratio','x','y','w'])&&uuid.test(p.asset_id)&&range(p.ratio,.0001,12000)&&range(p.x,0,1)&&range(p.y,0,1)&&range(p.w,.03,1)}
export function createPrivatePlannerMedia({edition,plannerToken,fetcher=fetch,urlAPI=URL,delay=350,onStatus=()=>{}}){
 if(!E.editions.includes(edition)||typeof plannerToken!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(plannerToken)||!Number.isFinite(delay)||delay<0)throw TypeError('Invalid media access');
 const records=new Map(),urls=new Map(),listeners=new Set(),controller=new AbortController();let active=null,closed=false,epoch=0;
 const notify=()=>{try{onStatus(summary())}catch{}for(const fn of listeners)try{fn()}catch{}};
 function summary(){const all=[...records.values()];return {dirty:all.some(r=>r.saved!==r.pending),status:all.some(r=>r.status==='conflict')?'conflict':all.some(r=>r.status==='error')?'error':all.some(r=>r.status==='saving')?'saving':all.some(r=>r.status==='pending')?'pending':'ready'}}
 function release(id){const v=urls.get(id);if(v){urlAPI.revokeObjectURL(v.url);urls.delete(id)}}
 function attach(id,asset,blob){release(id);const url=urlAPI.createObjectURL(blob);urls.set(id,{asset,url});return url}
 async function request(path,body){if(closed)throw Error('Closed');const r=await fetcher(endpoint+path,{method:'POST',headers:{Authorization:'Bearer '+plannerToken,'Content-Type':'application/json'},body:JSON.stringify({edition,version:'2027.1',...body}),credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal});if(closed)throw Error('Closed');return r}
 async function readImage(id,asset){const r=await request('photo-read',{page:id,asset_id:asset});if(!r.ok||!['image/png','image/jpeg'].includes(r.headers.get('Content-Type')))throw Error('Photo unavailable');const b=await r.blob();if(b.size<33||b.size>600000)throw Error('Invalid photo');return b}
 async function open(id){
  if(closed||!validPage(id))throw Error('Invalid page');
  const generation=++epoch;if(active!==id&&active!==null){const old=active;release(old);void flush(old)}active=id;
  let r=records.get(id);
  if(!r){r={revision:0,saved:null,pending:null,status:'loading',timer:null,flight:null,loading:null};records.set(id,r)}
  if(!r.saved){
   if(!r.loading)r.loading=(async()=>{const response=await request('media-read',{page:id});if(!response.ok)throw Error('Media unavailable');const v=await response.json();if(!exact(v,['page','revision','strokes','photo'])||v.page!==id||!rev(v.revision)||!validStrokes(v.strokes)||!validPhoto(v.photo)||(v.revision===0&&(v.strokes.length||v.photo!==null)))throw Error('Invalid media state');r.revision=v.revision;r.saved=r.pending=JSON.stringify({strokes:v.strokes,photo:v.photo});r.status='ready'})().catch(e=>{r.status='error';throw e}).finally(()=>{r.loading=null;notify()});
   await r.loading;
  }
  if(closed||generation!==epoch||active!==id)throw Error('Page changed');
  const v=JSON.parse(r.pending);let photo=null;
  if(v.photo){let src=urls.get(id)?.asset===v.photo.asset_id?urls.get(id).url:null;if(!src){const blob=await readImage(id,v.photo.asset_id);if(closed||generation!==epoch||active!==id)throw Error('Page changed');src=attach(id,v.photo.asset_id,blob)}photo={...v.photo,src}}
  return {strokes:v.strokes,photo};
 }
 function clearTimer(r){if(r.timer!==null){clearTimeout(r.timer);r.timer=null}}
 function set(id,{strokes,photo}){
  const r=records.get(id);if(closed||id!==active||!r?.saved||['error','conflict','loading'].includes(r.status)||!validStrokes(strokes))return false;
  const p=photo===null?null:{asset_id:photo.asset_id,ratio:photo.ratio,x:photo.x,y:photo.y,w:photo.w};
  if(!validPhoto(p)||p&&urls.get(id)?.asset!==p.asset_id)return false;
  const next=JSON.stringify({strokes,photo:p});if(new TextEncoder().encode(next).length>200000)return false;
  r.pending=next;clearTimer(r);
  if(!r.flight){if(r.saved===next)r.status=r.revision>0?'saved':'ready';else{r.status='pending';r.timer=setTimeout(()=>{r.timer=null;void flush(id)},delay)}}notify();return true;
 }
 function flush(id){
  const r=records.get(id);if(!r||closed)return Promise.resolve('closed');clearTimer(r);
  if(!r.saved||['error','conflict','loading'].includes(r.status))return Promise.resolve(r.status);if(r.flight)return r.flight;
  if(r.saved===r.pending)return Promise.resolve('saved');
  r.flight=Promise.resolve().then(async()=>{while(!closed&&r.pending!==r.saved){
   const target=r.pending,expected=r.revision;r.status='saving';notify();
   try{const response=await request('media-save',{page:id,expected_revision:expected,...JSON.parse(target)}),v=await response.json();
    if(response.status===409&&exact(v,['status','revision'])&&v.status==='conflict'&&rev(v.revision)){r.status='conflict';notify();return r.status}
    if(!response.ok||!exact(v,['status','revision'])||v.status!=='saved'||v.revision!==expected+1)throw Error('Unconfirmed media save');
    r.revision=v.revision;r.saved=target;
   }catch{r.status='error';notify();return r.status}
  }r.status='saved';notify();return r.status}).finally(()=>{r.flight=null});return r.flight;
 }
 async function upload(id,blob,ratio){
  const r=records.get(id);if(closed||id!==active||!r?.saved||['error','conflict','loading'].includes(r.status)||!blob||!['image/png','image/jpeg'].includes(blob.type)||blob.size<33||blob.size>600000||!range(ratio,.0001,12000))throw Error('Invalid photo');
  const b=new Uint8Array(await blob.arrayBuffer());let bin='';for(let i=0;i<b.length;i+=8192)bin+=String.fromCharCode(...b.subarray(i,i+8192));
  const response=await request('photo-upload',{page:id,mime:blob.type,data:btoa(bin)});if(!response.ok)throw Error('Photo upload not confirmed');const v=await response.json();if(!exact(v,['asset_id'])||!uuid.test(v.asset_id)||closed||id!==active)throw Error('Photo unavailable');
  return {asset_id:v.asset_id,src:attach(id,v.asset_id,blob),ratio,x:.5,y:.5,w:.38};
 }
 return Object.freeze({open,set,upload,flush,flushAll:()=>Promise.all([...records.keys()].map(flush)),summary,status:id=>records.get(id)?.status||'loading',release,subscribe:fn=>listeners.add(fn),close(){if(closed)return;closed=true;controller.abort();for(const r of records.values())clearTimer(r);for(const id of [...urls.keys()])release(id);records.clear();listeners.clear();plannerToken=null;active=null}});
}
