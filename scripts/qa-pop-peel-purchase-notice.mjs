import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync('public/pop-and-peel/purchase-proof.js','utf8');
const html=readFileSync('public/pop-and-peel/index.html','utf8');
assert(html.includes('purchase-proof-20261130-1.css')&&html.includes('purchase-proof-20261130-1.js')&&html.includes('storefront-polish.css?v=20261130-1'));
const css=readFileSync('public/pop-and-peel/purchase-proof-20261130-1.css','utf8');
const publishedScript=readFileSync('public/pop-and-peel/purchase-proof-20261130-1.js','utf8');
assert.equal(css,readFileSync('public/pop-and-peel/purchase-proof.css','utf8'),'versioned CSS must match the approved source');
assert.equal(publishedScript,source,'versioned JS must match the approved source');
assert.match(css,/border-radius:21px/);assert.match(css,/safe-area-inset-bottom/);assert.match(css,/prefers-reduced-motion/);
assert.match(publishedScript,/POP & PEEL STUDIO/);
const css=readFileSync('public/pop-and-peel/purchase-proof.css','utf8');
assert.match(css,/border-radius:21px/);assert.match(css,/safe-area-inset-bottom/);assert.match(css,/prefers-reduced-motion/);
function node(tag){return {tag,children:[],textContent:'',append(...els){this.children.push(...els)},setAttribute(){},addEventListener(){},remove(){this.removed=true}}}
async function scenario({path='/',lang='en',kinds=['stickers'],busy=false,store=true,status=true}={}){
 let now=0,fetches=0;const body=node('body'),timers=[],intervals=[],data=new Map();
 const doc={hidden:false,documentElement:{lang,hasAttribute:()=>false},body,querySelector:()=>busy?{}:null,getElementById:id=>store&&['heroArt','cartDialog'].includes(id)?{}:null,createElement:node};
 const ctx={document:doc,location:{pathname:path},sessionStorage:{getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)},Date:{now:()=>now},AbortController,fetch:async()=>{fetches++;return {ok:status,json:async()=>({kinds})}},setTimeout:(fn,ms)=>{timers.push({fn,ms});return timers.length},clearTimeout(){},setInterval:(fn,ms)=>{intervals.push({fn,ms})}};
 vm.runInNewContext(source,ctx);await new Promise(setImmediate);
 now=8000;intervals.find(i=>i.ms===1000)?.fn();
 return {body,fetches,timers,intervals,setNow:v=>now=v};
}
for(const path of ['/','/es/','/pop-and-peel/']){const t=await scenario({path,lang:path==='/es/'?'es':'en'});assert.equal(t.fetches,1,path);assert.equal(t.body.children.length,1,path);const notice=t.body.children[0];assert.equal(notice.children[1].children[1].textContent,path==='/es/'?'Alguien compró stickers digitales':'Someone purchased digital stickers');
assert.equal(notice.children[1].children[0].textContent,'POP & PEEL STUDIO');
assert.equal(notice.children[1].children[2].children[1].textContent,path==='/es/'?'Compra reciente verificada':'Verified recent purchase');t.timers.find(x=>x.ms===3000).fn();assert(notice.removed);t.setNow(70000);t.intervals.find(x=>x.ms===1000).fn();assert.equal(t.body.children.length,1,'do not repeat same verified category')}
for(const opts of [{path:'/pop-and-peel/cards/'},{path:'/pop-peel-studio/'},{store:false},{kinds:[]},{kinds:['invented']},{status:false},{busy:true}]){const t=await scenario(opts);assert.equal(t.body.children.length,0,JSON.stringify(opts))}
console.log('Pop & Peel verified notice tests passed: all storefront aliases, EN/ES, 3-second duration, no repeated category, no fake or blocked notices.');
