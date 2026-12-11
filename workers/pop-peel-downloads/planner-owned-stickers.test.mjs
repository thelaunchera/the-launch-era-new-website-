import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {handlePlannerOwnedStickers as handle} from './planner-owned-stickers.mjs';
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const token='Q'.repeat(43),src='S'.repeat(43),origin='https://thelaunchera.com';
const list={edition:'everyday',version:'2027.1',source_token:src,after:'',limit:2},image={edition:'everyday',version:'2027.1',source_token:src,asset_id:'owned-1'};
const key='originals/catalog/fixture.png',bytes=new Uint8Array([137,80,78,71,13,10,26,10,3,4]),sha256=Buffer.from(await crypto.subtle.digest('SHA-256',bytes)).toString('hex');
const asset={key,bytes:bytes.length,sha256,mime:'image/png'};
const req=(mode='my-stickers',body=list,headers={})=>new Request('https://downloads.thelaunchera.com/commerce/planner-engine/'+mode,{method:'POST',headers:{Origin:origin,Authorization:'Bearer '+token,'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
function fixture(record,options={}){
 const calls=[],reads=[],meta={etag:'fixture',size:bytes.length,httpMetadata:{contentType:'image/png'}};
 const env={PP_NEON_TARGET:'production',PP_PLANNER_ENGINE_ENABLED:'true',PP_PLANNER_OWNED_STICKERS_ENABLED:'true',ASSETS:{async head(k){reads.push(k);return options.noHead?null:meta},async get(k,opts){reads.push(k);assert.equal(opts.onlyIf.etagMatches,'fixture');const data=options.corrupt?new Uint8Array([...bytes.slice(0,9),99]):bytes;return {...meta,body:new Response(data).body,arrayBuffer:async()=>data.buffer}}}};
 return {env,deps:{queryFactory:()=>async(sql,args)=>{calls.push({sql,args});return {rows:[{result:record}]}}},calls,reads};
}
test('bounded list returns no token, R2 key or customer information',async()=>{const record={items:[{id:'owned-1',title:'One'}],next:null},f=fixture(record),res=await handle(req(),f.env,f.deps);assert.equal(res.status,200);assert.deepEqual(await res.json(),record);assert.deepEqual(f.calls[0].args,[token,'everyday','2027.1',src,'',2]);assert.equal(f.reads.length,0);assert.equal(res.headers.get('cache-control'),'private, no-store')});
test('requires both proofs, allowed origin and enabled production',async()=>{const f=fixture(null);for(const [q,e,status] of [[req('my-stickers',list,{Authorization:''}),f.env,401],[req('my-stickers',{...list,source_token:'bad'}),f.env,400],[req('my-stickers',{...list,edition:'wedding'}),f.env,400],[req('my-stickers',{...list,limit:51}),f.env,400],[req('my-stickers',list,{Origin:'https://evil.invalid'}),f.env,404],[req(),{...f.env,PP_PLANNER_OWNED_STICKERS_ENABLED:'false'},503]])assert.equal((await handle(q,e,f.deps)).status,status);assert.equal(f.calls.length,0);assert.equal((await handle(req('sticker-image',image),f.env,f.deps)).status,404);assert.equal(f.reads.length,0)});
test('image verified against immutable ledger before bytes returned',async()=>{const f=fixture(asset),res=await handle(req('sticker-image',image),f.env,f.deps);assert.equal(res.status,200);assert.equal(res.headers.get('content-type'),'image/png');assert.deepEqual(new Uint8Array(await res.arrayBuffer()),bytes);assert.deepEqual(f.reads,[key,key]);assert.deepEqual(f.calls[0].args,[token,'everyday','2027.1',src,'owned-1'])});
test('unsafe key, missing object or changed hash fail closed',async()=>{for(const [r,o] of [[{...asset,key:'../secret.png'},{}],[asset,{noHead:true}],[asset,{corrupt:true}],[{...asset,sha256:'b'.repeat(64)},{}]]){const f=fixture(r,o),res=await handle(req('sticker-image',image),f.env,f.deps);assert.equal(res.status,503);assert.deepEqual(await res.json(),{error:'unavailable'})}});
test('malformed response never leaks secret fields',async()=>{const f=fixture({items:[{id:'owned-1',title:'One',key}],next:null});assert.equal((await handle(req(),f.env,f.deps)).status,503)});
