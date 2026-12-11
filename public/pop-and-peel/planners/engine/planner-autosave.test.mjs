import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlannerAutosave} from './planner-autosave.mjs';
const token='a'.repeat(43),id='11111111-1111-4111-8111-111111111111';
const make=(n=0)=>({preferences:{theme:'light',cover:'linen',language:'en',weekStart:1},pages:{'day:2027-01-01':{text:String(n),tasks:[],elements:[{id:'a',kind:'sticker',assetId:'planner-2027-everyday-01',x:.2,y:.3,scale:1,rotation:0}]}}});
const response=(data,status=200)=>new Response(JSON.stringify(data),{status});
function fixture(edition='everyday'){
 let revision=0,value=null,fail=false,hold=null;const calls=[];
 const fetcher=async(url,options)=>{
  assert.equal(options.headers.Authorization,'Bearer '+token);assert.equal(options.credentials,'omit');assert.equal(options.cache,'no-store');assert.equal(options.redirect,'error');assert.ok(!url.includes(token));
  const body=JSON.parse(options.body);assert.equal(body.edition,edition);assert.equal(body.version,'2027.1');calls.push({url,body});
  if(url.endsWith('/read'))return response({instance_id:id,edition,version:'2027.1',revision,payload:value});
  assert.equal(body.instance_id,id);
  if(hold){const gate=hold;hold=null;await gate}
  if(fail){fail=false;return response({},503)}
  if(body.expected_revision!==revision)return response({status:'conflict',revision},409);
  value=body.payload;return response({status:'saved',revision:++revision});
 };
 return {calls,client:()=>createPlannerAutosave({edition,plannerToken:token,fetcher,delay:60000}),fail:()=>{fail=true},hold:gate=>{hold=gate}};
}
test('all four editions load and read back private snapshots',async()=>{
 for(const e of ['everyday','wellness','creative','money']){
  const f=fixture(e),a=f.client(),b=f.client();assert.equal((await a.load()).revision,0);
  const p=make(1);p.pages['day:2027-01-01'].elements[0].assetId='planner-2027-'+e+'-01';
  a.schedule(p);p.pages['day:2027-01-01'].text='mutated';assert.equal(await a.flush(),'saved');
  const read=await b.load();assert.equal(read.revision,1);assert.equal(read.payload.pages['day:2027-01-01'].text,'1');
  a.close();b.close();
 }
});
test('stale device stops without overwriting and preserves draft until explicit discard',async()=>{
 const f=fixture(),a=f.client(),b=f.client();await a.load();await b.load();
 a.schedule(make(1));await a.flush();b.schedule(make(2));assert.equal(await b.flush(),'conflict');
 assert.equal(b.getUnsaved().pages['day:2027-01-01'].text,'2');assert.throws(()=>b.schedule(make(3)));await assert.rejects(b.load());assert.equal(await b.flush(),'conflict');
 assert.equal((await b.load({discard:true})).payload.pages['day:2027-01-01'].text,'1');a.close();b.close();
});
test('in-flight editing is serialized using server revisions, with latest snapshot',async()=>{
 const f=fixture(),a=f.client();await a.load();let release;f.hold(new Promise(r=>release=r));
 a.schedule(make(1));const save=a.flush();await Promise.resolve();a.schedule(make(2));a.schedule(make(3));release();await save;
 const saves=f.calls.filter(c=>c.url.endsWith('/save'));assert.deepEqual(saves.map(c=>c.body.expected_revision),[0,1]);assert.equal(saves[1].body.payload.pages['day:2027-01-01'].text,'3');assert.equal(a.getStatus().dirty,false);a.close();
});
test('network failure does not report saved or blindly retry',async()=>{
 const f=fixture(),a=f.client();await a.load();f.fail();a.schedule(make());assert.equal(await a.flush(),'error');assert.equal(a.getStatus().dirty,true);assert.ok(a.getUnsaved());assert.equal(await a.flush(),'error');assert.equal(f.calls.length,2);a.close();
});
test('invalid token and pre-load edits denied; debounce actually saves',async()=>{
 assert.throws(()=>createPlannerAutosave({edition:'everyday',plannerToken:'bad'}));
 const f=fixture(),a=f.client();assert.throws(()=>a.schedule(make()));a.close();
 let done;const saved=new Promise(r=>done=r);const b=createPlannerAutosave({edition:'everyday',plannerToken:token,delay:0,onStatus:s=>{if(s.status==='saved')done()},fetcher:async(url)=>url.endsWith('/read')?response({instance_id:id,edition:'everyday',version:'2027.1',revision:0,payload:null}):response({status:'saved',revision:1})});
 await b.load();b.schedule(make());await saved;assert.equal(b.getStatus().revision,1);b.close();
});
