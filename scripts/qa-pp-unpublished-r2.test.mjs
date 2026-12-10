import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {commercialR2Readiness} from '../workers/pop-peel-downloads/neon.mjs';
const bytes=Uint8Array.from([137,80,78,71,13,10,26,10,1]);
const sha256=createHash('sha256').update(bytes).digest('hex');
const token='x'.repeat(40);
const item={r2_key:'originals/catalog/example.png',source_bytes:bytes.length,sha256};
function setup({items=[item],total=1,missing=false,wrongSize=false,wrongHash=false}={}){
 const calls=[];
 const env={PP_NEON_TARGET:'production',PP_NEON_READINESS_ENABLED:'true',PP_NEON_PROBE_TOKEN:token,PP_NEON_DATABASE_URL:'postgresql://pp_worker:fake@ep-mute-hall-be5h4hlz.c-9.us-east-2.aws.neon.tech/neondb?sslmode=require',ASSETS:{head:async()=>missing?null:{size:wrongSize?99:bytes.length},get:async()=>({size:bytes.length,arrayBuffer:async()=>wrongHash?Uint8Array.from([...bytes.slice(0,8),2]).buffer:bytes.buffer})}};
 const options={neonFactory:()=>({query:async(sql,args)=>{calls.push({sql,args});return [{page:{total,items}}]}})};
 const invoke=(query='',auth=token)=>commercialR2Readiness(new Request('https://example.invalid/internal/commercial-r2-readiness?'+query,{headers:{Authorization:'Bearer '+auth}}),env,(body,status)=>({body,status}),options);
 return {invoke,calls};
}
test('commercial default unchanged',async()=>{const x=setup();assert.equal((await x.invoke()).status,200);assert.deepEqual(x.calls[0].args,[0]);});
test('unpublished scope uses parameterized overload',async()=>{const x=setup();const r=await x.invoke('scope=unpublished');assert.equal(r.status,200);assert.equal(r.body.verified,1);assert.deepEqual(x.calls[0].args,[0,'unpublished']);});
test('reject unauthorized and invalid scope',async()=>{const x=setup();assert.equal((await x.invoke('scope=unpublished','bad')).status,403);assert.equal((await x.invoke('scope=other')).status,400);assert.equal(x.calls.length,0);});
for(const key of ['missing','wrongSize','wrongHash'])test('fails closed: '+key,async()=>{const x=setup({[key]:true});const r=await x.invoke('scope=unpublished');assert.equal(r.status,503);assert.equal(r.body.failed,1);});
test('all 32 pages including last page',async()=>{for(let offset=0;offset<320;offset+=10){const x=setup({total:320,items:Array(10).fill(item)});const r=await x.invoke('scope=unpublished&offset='+offset);assert.equal(r.status,200);assert.equal(r.body.verified,10);assert.equal(r.body.next,offset===310?null:offset+10);}});
