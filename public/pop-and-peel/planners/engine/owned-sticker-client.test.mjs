import assert from 'node:assert/strict';
import {createOwnedStickerClient,createIncludedStickerClient} from './owned-sticker-client.mjs';
const token='Q'.repeat(43),source='S'.repeat(43),calls=[],revoked=[];
assert.throws(()=>createOwnedStickerClient({edition:'wedding',plannerToken:token,sourceToken:source}));
const client=createOwnedStickerClient({edition:'everyday',plannerToken:token,sourceToken:source,fetcher:async(url,opts)=>{calls.push({url,opts});return url.endsWith('my-stickers')?Response.json({items:[{id:'owned-1',title:'One'}],next:null}):new Response(new Uint8Array([137,80,78,71,13,10,26,10]),{headers:{'Content-Type':'image/png'}})},urlAPI:{createObjectURL:()=> 'blob:fixture',revokeObjectURL:x=>revoked.push(x)}});
assert.deepEqual(await client.list(),{items:[{id:'owned-1',title:'One'}],next:null});
assert.ok(!calls[0].url.includes(token)&&!calls[0].url.includes(source));
assert.equal(calls[0].opts.headers.Authorization,'Bearer '+token);
assert.equal(JSON.parse(calls[0].opts.body).source_token,source);
assert.equal(calls[0].opts.redirect,'error');assert.equal(calls[0].opts.cache,'no-store');
assert.equal(await client.image('owned-1'),'blob:fixture');
client.close();assert.deepEqual(revoked,['blob:fixture']);assert.equal(calls[0].opts.signal.aborted,true);
await assert.rejects(()=>client.list());await assert.rejects(()=>client.image('../bad'));
console.log('Owned sticker client checks passed');

const all=Array.from({length:35},(_,i)=>({id:'planner-2027-wellness-'+String(i+1).padStart(2,'0'),title:'Approved '+(i+1)}));
const includedCalls=[],includedRevoked=[];
const included=createIncludedStickerClient({edition:'wellness',plannerToken:token,fetcher:async(url,opts)=>{includedCalls.push({url,opts});return url.endsWith('included-stickers')?Response.json({items:all}):new Response(new Uint8Array(40),{headers:{'Content-Type':'image/png'}})},urlAPI:{createObjectURL:()=> 'blob:included',revokeObjectURL:x=>includedRevoked.push(x)}});
assert.deepEqual(await included.list(),{items:all,next:null});
assert.deepEqual(JSON.parse(includedCalls[0].opts.body),{edition:'wellness',version:'2027.1'});
await assert.rejects(()=>included.image('planner-2027-money-01'));await assert.rejects(()=>included.image('planner-2027-wellness-86'));assert.equal(includedCalls.length,1);
assert.equal(await included.image(all[0].id),'blob:included');
assert.ok(includedCalls.every(x=>!x.url.includes(token)&&x.opts.cache==='no-store'));
included.close();assert.deepEqual(includedRevoked,['blob:included']);
const broken=createIncludedStickerClient({edition:'wellness',plannerToken:token,fetcher:async()=>Response.json({items:all.slice(1)})});await assert.rejects(()=>broken.list());broken.close();
console.log('Included sticker client checks passed');

// Explicit regression: invalid proofs fail before any network call, for either mode.
let deniedCalls=0;const deniedFetch=async()=>{deniedCalls++;throw Error('Unexpected network call')};
for(const bad of [undefined,null,42,'','Q'.repeat(42),'Q'.repeat(44),'!'.repeat(43)]){
 assert.throws(()=>createOwnedStickerClient({edition:'everyday',plannerToken:bad,sourceToken:source,fetcher:deniedFetch}),{name:'TypeError',message:'Missing purchase authorization'});
 assert.throws(()=>createOwnedStickerClient({edition:'everyday',plannerToken:token,sourceToken:bad,fetcher:deniedFetch}),{name:'TypeError',message:'Missing purchase authorization'});
 assert.throws(()=>createIncludedStickerClient({edition:'everyday',plannerToken:bad,fetcher:deniedFetch}),{name:'TypeError',message:'Missing purchase authorization'});
}
assert.equal(deniedCalls,0);

const expanded=Array.from({length:85},(_,i)=>({id:'planner-2027-wellness-'+String(i+1).padStart(2,'0'),title:'Sticker '+i}));
const bonus=createIncludedStickerClient({edition:'wellness',plannerToken:token,fetcher:async(url)=>url.endsWith('included-stickers')?Response.json({items:expanded}):new Response(new Uint8Array(2650419),{headers:{'Content-Type':'image/png'}}),urlAPI:{createObjectURL:()=> 'blob:bonus',revokeObjectURL:()=>{}}});
assert.equal((await bonus.list()).items.length,85);assert.equal(await bonus.image(expanded.at(-1).id),'blob:bonus');bonus.close();
