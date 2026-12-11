import test from "node:test";
import assert from "node:assert/strict";
import {PNG} from "pngjs";
import {freezeCardDecorations} from "./private-card-decor-snapshot.mjs";
const image=new PNG({width:2,height:2});image.data.fill(0);image.data.set([200,20,30,255],0);
const bytes=PNG.sync.write(image);
const sha=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),v=>v.toString(16).padStart(2,"0")).join("");
const source="originals/catalog/qa.png",destination="originals/card-decor-versions/"+sha+".png";
const manifest={id:"qa",key:source,destination,bytes:bytes.length,mime:"image/png",sha256:sha};
function fixture(){
 const objects=new Map([[source,bytes]]),writes=[],verified=[];
 const meta=k=>objects.has(k)?{etag:"qa-"+k,size:objects.get(k).length,httpMetadata:{contentType:"image/png"}}:null;
 const bucket={head:async k=>meta(k),get:async(k,o)=>{const h=meta(k);assert.equal(o.onlyIf.etagMatches,h.etag);return {...h,body:new ReadableStream(),arrayBuffer:async()=>Uint8Array.from(objects.get(k)).buffer}},put:async(k,b,o)=>{assert.equal(o.onlyIf.etagDoesNotMatch,"*");assert.equal(o.sha256,sha);writes.push(k);if(!objects.has(k))objects.set(k,Uint8Array.from(b));}};
 const query=async(sql,p)=>{if(sql.includes("pp_reserve"))return {rows:[{manifest:[manifest]}]};assert.match(sql,/pp_verify_card_decor_snapshot/);assert.deepEqual(p,["key","ref","qa",sha]);verified.push(p);return {rows:[{ready:true}]}};
 return {objects,writes,verified,bucket,query};
}
test("immutable copy is verified and reused after original is removed",async()=>{const f=fixture();await freezeCardDecorations(f.bucket,f.query,"key","ref",[{id:"qa"}]);assert.deepEqual(f.writes,[destination]);assert.equal(f.verified.length,1);f.objects.delete(source);await freezeCardDecorations(f.bucket,f.query,"key","ref",[{id:"qa"}]);assert.deepEqual(f.writes,[destination]);assert.equal(f.verified.length,2);});
test("corrupt existing version is never overwritten or finalized",async()=>{const f=fixture();const bad=Uint8Array.from(bytes);bad[20]^=1;f.objects.set(destination,bad);await assert.rejects(freezeCardDecorations(f.bucket,f.query,"key","ref",[{id:"qa"}]));assert.equal(f.writes.length,0);assert.equal(f.verified.length,0);});
test("no decoration requires no storage or database work",async()=>{const f=fixture();await freezeCardDecorations(null,null,"key","ref",[]);assert.equal(f.writes.length,0);});
