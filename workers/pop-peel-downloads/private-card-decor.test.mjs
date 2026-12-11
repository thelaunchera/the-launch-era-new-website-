import test from "node:test";
import assert from "node:assert/strict";
import {PNG} from "pngjs";
import {readCardDecorations} from "./private-card-decor.mjs";
const key="originals/catalog/fixture.png",id="fixture-decor",params=[null,"T".repeat(43),"fixture-card"];
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),n=>n.toString(16).padStart(2,"0")).join("");
async function fixture({opaque=false}={}){
 const image=new PNG({width:640,height:480});
 for(let y=0;y<480;y++)for(let x=0;x<640;x++){let j=(y*640+x)*4;image.data.set([220,90,140,opaque||x>80?255:0],j)}
 const bytes=PNG.sync.write(image),manifest=[{id,key,bytes:bytes.length,mime:"image/png",sha256:await digest(bytes)}];
 const stickers=[{id,x:12,y:75,size:30,rotation:-25,src:"untrusted",secret:"ignore"}],calls=[];
 const metadata={etag:"fixture",size:bytes.length,httpMetadata:{contentType:"image/png"}};
 const env={PP_NEON_TARGET:"production",PP_CARD_PERSONALIZATION_ENABLED:"true",ASSETS:{head:async k=>{calls.push(k);assert.equal(k,key);return metadata},get:async(k,o)=>{assert.equal(k,key);assert.deepEqual(o,{onlyIf:{etagMatches:"fixture"}});return {...metadata,body:new ReadableStream(),arrayBuffer:async()=>Uint8Array.from(bytes).buffer}}}};
 const query=async(sql,p)=>{assert.match(sql,/pp_private_card_decor_manifest/);assert.deepEqual(p,params);return {rows:[{manifest}]}};
 return {env,query,params,stickers,manifest,calls,bytes};
}
test("transparent decoration is reduced to 320px with original placement and no storage references",async()=>{const f=await fixture(),[d]=await readCardDecorations(f);assert.deepEqual(Object.keys(d),["id","x","y","size","rotation","src"]);assert.deepEqual([d.x,d.y,d.size,d.rotation],[12,75,30,-25]);const p=PNG.sync.read(Buffer.from(d.src.split(",")[1],"base64"));assert.equal(p.width,320);assert.equal(p.height,240);assert.equal(p.data[3],0);assert.equal(p.data[(319*4)+3],255);assert.doesNotMatch(JSON.stringify(d),/originals|fixture\.png|untrusted|secret/);assert.equal(f.calls.length,1);});
test("no stickers means no database or storage access",async()=>{assert.deepEqual(await readCardDecorations({stickers:[]}),[]);assert.deepEqual(await readCardDecorations({}),[]);});
test("denied, mismatched, duplicate and invalid placements never read R2",async()=>{for(const mode of ["denied","mismatch","duplicate","position","disabled"]){const f=await fixture();if(mode==="denied")f.query=async()=>({rows:[{manifest:null}]});if(mode==="mismatch")f.manifest[0].id="other";if(mode==="duplicate")f.stickers.push({...f.stickers[0]});if(mode==="position")f.stickers[0].size=100;if(mode==="disabled")f.env.PP_CARD_PERSONALIZATION_ENABLED="false";await assert.rejects(readCardDecorations(f));assert.equal(f.calls.length,0);}});
test("corrupted original, opaque image or invalid path is rejected rather than exposed",async()=>{for(const mode of ["hash","opaque","path"]){const f=await fixture({opaque:mode==="opaque"});if(mode==="hash")f.manifest[0].sha256="0".repeat(64);if(mode==="path")f.manifest[0].key="card-delivery/private.png";await assert.rejects(readCardDecorations(f));}});
