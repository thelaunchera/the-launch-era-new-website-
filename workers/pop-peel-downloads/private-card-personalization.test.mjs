import test from "node:test";
import assert from "node:assert/strict";
import {readCardPersonalization} from "./private-card-personalization.mjs";
const uuid="11111111-1111-4111-8111-111111111111",photoKey="card-delivery/photo/"+uuid,audioKey="card-delivery/audio/"+uuid,coverKey="card-delivery/photo/22222222-2222-4222-8222-222222222222";
const jpeg=new Uint8Array(128);jpeg.set([255,216]);jpeg.set([255,217],126);
const wav=new Uint8Array(32);wav.set(new TextEncoder().encode("RIFF"),0);wav.set(new TextEncoder().encode("WAVE"),8);
const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),n=>n.toString(16).padStart(2,"0")).join("");
const entry=async(key,b,mime)=>({key,bytes:b.length,mime,sha256:await hash(b)});
async function fixture(){
 const media={photo:await entry(photoKey,jpeg,"image/jpeg"),audio:await entry(audioKey,wav,"audio/wav"),cover:await entry(coverKey,jpeg,"image/jpeg")};
 const items=new Map([[photoKey,jpeg],[coverKey,jpeg],[audioKey,wav]]);
 const manifest={kind:"personalized",settings:{frontText:{text:"Hello",size:8},back:{paper:"paper-blush-floral",photo:"untrusted",panX:40},audioKind:"voice",curtain:"rose",stickers:[]},media};
 const calls=[],params=[null,"T".repeat(43),uuid];
 const metadata=key=>({etag:"fixture-etag",size:items.get(key).length,httpMetadata:{contentType:key===audioKey?"audio/wav":"image/jpeg"}});
 const env={PP_NEON_TARGET:"production",PP_CARD_PERSONALIZATION_ENABLED:"true",ASSETS:{head:async key=>{calls.push(key);return metadata(key)},get:async(key,opts)=>{assert.deepEqual(opts,{onlyIf:{etagMatches:"fixture-etag"}});return {...metadata(key),body:new ReadableStream(),arrayBuffer:async()=>items.get(key).slice().buffer}}}};
 let reads=0;const query=async(sql,args)=>{reads++;assert.match(sql,/pp_private_card_personalization_manifest/);assert.deepEqual(args,params);return {rows:[{manifest}]}};
 return {env,manifest,items,calls,params,query,card:{id:"vintage-new-personal-cover"},get reads(){return reads}};
}
test("authorized buyer receives verified media and normalized settings without any private references",async()=>{const f=await fixture();const d=await readCardPersonalization(f);assert.equal(d.art_jpeg,"data:image/jpeg;base64,"+Buffer.from(jpeg).toString("base64"));assert.equal(d.extras.back.photo,d.art_jpeg);assert.equal(d.extras.audioData,"data:audio/wav;base64,"+Buffer.from(wav).toString("base64"));assert.equal(d.extras.audioUrl,d.extras.audioData);assert.equal(d.extras.frontText.text,"Hello");assert.equal(d.extras.back.panX,40);assert.equal(f.reads,1);assert.equal(f.calls.length,3);assert.doesNotMatch(JSON.stringify(d),/card-delivery|fixture-etag|untrusted|sha256/);});
test("recipient uses the same authenticated manifest and front-only cover",async()=>{const f=await fixture();f.params.splice(0,3,uuid,null,null);delete f.manifest.media.audio;delete f.manifest.media.photo;f.manifest.settings.frontOnly=true;const d=await readCardPersonalization(f);assert.deepEqual(Object.keys(d.extras),["frontText"]);assert.deepEqual(f.calls,[coverKey]);});
test("standard card with personal back preserves no custom artwork",async()=>{const f=await fixture();delete f.manifest.media.cover;f.card.id="birthday";const d=await readCardPersonalization(f);assert.equal(d.art_jpeg,undefined);assert.ok(d.extras.back.photo);});
test("authorization denial and disabled gate never read R2",async()=>{const f=await fixture();await assert.rejects(readCardPersonalization({...f,query:async()=>({rows:[{manifest:null}]})}));assert.equal(f.calls.length,0);f.env.PP_CARD_PERSONALIZATION_ENABLED="false";await assert.rejects(readCardPersonalization(f));assert.equal(f.reads,0);assert.equal(f.calls.length,0);});
test("hash mismatch, incorrect metadata, malformed key and unsupported signature fail closed",async()=>{for(const variant of ["hash","mime","key","signature"]){const f=await fixture();if(variant==="hash")f.manifest.media.photo.sha256="a".repeat(64);if(variant==="mime")f.manifest.media.photo.mime="text/html";if(variant==="key")f.manifest.media.photo.key="originals/secret.png";if(variant==="signature"){const b=new Uint8Array(128);f.items.set(photoKey,b);f.manifest.media.photo.sha256=await hash(b)}await assert.rejects(readCardPersonalization(f));}});
test("personal cover mismatch and unmigrated decoration fail closed rather than silently losing content",async()=>{const f=await fixture();f.manifest.settings.stickers=[{id:"rose"}];await assert.rejects(readCardPersonalization(f));assert.equal(f.calls.length,0);f.manifest.settings.stickers=[];delete f.manifest.media.cover;await assert.rejects(readCardPersonalization(f));assert.equal(f.calls.length,0);});
