import test from 'node:test';
import assert from 'node:assert/strict';
import {createPrivatePlannerSession} from './private-planner-session.mjs';
const token='a'.repeat(43),id='11111111-1111-4111-8111-111111111111',page='day:2027-01-01';
function fixture(edition){
 let revision=0,payload=null;
 const fetcher=async(url,opts)=>{
  const b=JSON.parse(opts.body);assert.equal(b.edition,edition);
  if(url.endsWith('/read'))return Response.json({edition,version:'2027.1',instance_id:id,revision,payload});
  if(b.expected_revision!==revision)return Response.json({status:'conflict',revision},{status:409});
  payload=b.payload;return Response.json({status:'saved',revision:++revision});
 };
 return {session:()=>createPrivatePlannerSession({edition,plannerToken:token,fetcher,delay:60000}),set:p=>{payload=p;revision=1}};
}
const sticker=(edition,id='s1')=>({id,kind:'sticker',assetId:'planner-2027-'+edition+'-01',x:.5,y:.5,scale:1,rotation:0});
test('editor commands persist and restore in order across all editions',async()=>{
 for(const edition of ['everyday','wellness','creative','money']){
  const f=fixture(edition),a=f.session(),b=f.session();
  assert.equal(a.apply({type:'text',page,text:'before login'}),false);
  await a.open();
  assert.equal(a.apply({type:'text',page,text:'note'}),true);
  assert.equal(a.apply({type:'task-upsert',page,task:{id:'task',text:'goal',done:true}}),true);
  assert.equal(a.apply({type:'element-upsert',page,element:sticker(edition)}),true);
  assert.equal(a.apply({type:'element-upsert',page,element:{...sticker(edition,'s2'),scale:2,rotation:45}}),true);
  assert.equal(a.apply({type:'element-layer',page,id:'s2',index:0}),true);
  assert.equal(a.apply({type:'element-upsert',page,element:{...sticker(edition,'s3'),assetId:'demo-heart'}}),false);
  assert.equal(a.apply({type:'element-upsert',page,element:{...sticker(edition,'s3'),kind:'photo'}}),false);
  assert.equal(await a.flush(),'saved');
  const s=await b.open();assert.deepEqual(s.pages[page].elements.map(e=>e.id),['s2','s1']);assert.equal(s.pages[page].elements[0].rotation,45);assert.equal(s.pages[page].text,'note');assert.equal(s.pages[page].tasks[0].done,true);
  a.close();b.close();assert.equal(a.getState(),null);
 }
});
test('stale session retains changes and cannot continue writing until reconciliation',async()=>{
 const f=fixture('everyday'),a=f.session(),b=f.session();await a.open();await b.open();
 a.apply({type:'text',page,text:'first'});await a.flush();b.apply({type:'text',page,text:'second'});
 assert.equal(await b.flush(),'conflict');assert.equal(b.getUnsaved().pages[page].text,'second');
 assert.equal(b.apply({type:'text',page,text:'third'}),false);await assert.rejects(b.open());assert.equal((await b.open({discard:true})).pages[page].text,'first');a.close();b.close();
});
test('malformed restored state cannot be edited',async()=>{
 const f=fixture('everyday');f.set({preferences:{theme:'light',cover:'linen',language:'en',weekStart:1},pages:{[page]:{text:'',tasks:[],elements:[sticker('money')]}}});
 const a=f.session();await assert.rejects(a.open());assert.equal(a.getStatus().sessionError,true);assert.equal(a.apply({type:'text',page,text:'blocked'}),false);a.close();
});
