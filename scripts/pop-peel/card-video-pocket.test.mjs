import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const source=readFileSync(new URL("../../public/pop-and-peel/cards/renderer.js",import.meta.url),"utf8");
const timeline=source.match(/const ratio=nativeEnvelope\?a\.canvasSize\[0\]\/a\.canvasSize\[1\]:1200\/888,ew=[\s\S]*?const cardRect=\[[^\n]+\];/)?.[0];
assert.ok(timeline,"Video timeline geometry is present");
const frame=Function("nativeEnvelope","a","cover","t", "const W=720,rect=[88,198,544,850],phase=(t,a,b)=>Math.max(0,Math.min(1,(t-a)/(b-a))),lerp=(a,b,p)=>a+(b-a)*p;"+timeline+"return {ew,eh,mouth,bottom,cw,ch,fw,fh,cardRect,lift,extract,expand,clearY};");
test("portrait and landscape cards fit pocket before extraction, clear mouth before enlarging",()=>{
 for(const dims of [[1200,888],[1000,1000],[1000,650],[650,1000]])for(const size of [[540,850],[850,540],[700,700]]){
  const f=t=>frame(true,{canvasSize:dims},{width:size[0],height:size[1]},t);
  const start=f(4),middle=f(4.65),clear=f(5.35),end=f(6.55);
  assert.ok(start.cw<=start.ew*.82+.001&&start.ch<=start.eh*.82+.001);
  assert.ok(start.cardRect[1]>=start.mouth&&start.cardRect[1]+start.ch<start.bottom);
  assert.equal(start.lift,1);assert.equal(start.expand,0);
  assert.equal(middle.cardRect[2],start.cw);assert.equal(middle.cardRect[3],start.ch);
  assert.ok(clear.cardRect[1]+clear.ch<clear.mouth);
  assert.equal(clear.expand,0);assert.equal(end.expand,1);
 }
});
test("renderer clips card at envelope bottom and draws extracted card independently",()=>{
 assert.match(source,/ctx\.rect\(0,0,W,envelopeBottom\);ctx\.clip\(\)/);
 assert.match(source,/env\(ey,1,lift,1,cardRect,t>=4\.0\?1:0\)/);
 assert.match(source,/else if\(t<6\.55\)\{env\([\s\S]*?ctx\.drawImage\(cover,x,y,w,h\)/);
});
