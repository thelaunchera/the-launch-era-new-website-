// Read-only static regression checks; no network, payments, email or customer data.
// Run: node scripts/qa-pop-peel-shared-commerce.mjs
// Source-level guardrails only: browser, provider and entitlement QA remain required.
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {Script} from 'node:vm';
const paths={
  "shop": "public/pop-and-peel/index.html",
  "cards": "public/pop-and-peel/cards/index.html",
  "planners": "public/pop-and-peel/planners/index.html",
  "delivery": "public/pop-and-peel/download/index.html",
  "receive": "public/pop-and-peel/cards/receive/index.html",
  "access": "public/pop-and-peel/planners/planner-access.js",
  "renderer": "public/pop-and-peel/cards/renderer.js",
  "studio": "public/pop-peel-studio/index.html",
  "mini": "public/pop-and-peel/planners/mini/index.html"
};
function check(s){
 const out=[];const test=(name,ok)=>out.push({name,ok:!!ok});
 const key="popPeelSessionCartV2";
 for(const page of ["shop","cards","planners"]){const k=page==="planners"?"key":"BAG_KEY";test(page+" shares the session cart storage key",s[page].includes(key)&&s[page].includes("sessionStorage.getItem("+k+")")&&s[page].includes("sessionStorage.setItem("+k+",")&&!s[page].includes("popPeelSelectionV1"));}
 test("shop lists both freebie sections",s.shop.includes('id="starter-pack"')&&s.shop.includes('id="mini-planner-freebie"'));
 test("studio lists both freebies",s.studio.includes("Freebie · Fitness Sticker Pack")&&s.studio.includes("Freebie · Mini Planner"));
 // Preserve the ten approved designs, but allow unique additional preview-only entries.
 let catalog=[];try{catalog=JSON.parse(s.cards.match(/\bconst D=(\[[^\n]*?\]);/)?.[1]||'[]')}catch{}
 const approved=['birthday','love','coffee','thanks','bloom','celebration','merci','mindful','swans','sweet'].map(id=>'vintage-'+id);
 const ids=catalog.map(d=>d.id);
 test("card selector retains approved vintage designs, unique ids and safe preview additions",approved.every(id=>catalog.some(d=>d.id===id&&d.previewOnly!==true))&&new Set(ids).size===ids.length&&catalog.every(d=>typeof d.id==='string'&&d.id.startsWith('vintage-')&&(approved.includes(d.id)||d.previewOnly===true))&&!s.cards.includes('data-pick="birthday"'));
 test("vintage preview loads protected artwork in live renderer",s.cards.includes("previewArtwork:art")&&s.renderer.includes("options.previewArtwork"));
 test("vintage sales start disabled until server readiness is known",/\blet\s+vintageSaleReady\s*=\s*false\b/.test(s.cards));
 // Both the visible CTA and the action must fail closed, including during extras staging/restoration.
 const requiredGate=['!vintageSaleReady','!cardPricesReady','!cardCheckoutReady','savingExtras','restoringExtras'];
 const disabled=s.cards.match(/\$\('add'\)\.disabled=([^;]+);/)?.[1]||'';
 const handler=s.cards.match(/\$\('add'\)\.onclick=async\(\)=>\{([\s\S]*?)(?=const ex=window\.PopPeelExtras)/)?.[1]||'';
 const earlyGuards=[...handler.matchAll(/if\(([^;\n]+)\)return;/g)].map(m=>m[1]);
 const terms=expr=>expr.replace(/\s/g,'').split('||');
 const hasRequiredGate=expr=>requiredGate.every(term=>terms(expr).includes(term))&&terms(expr).every(term=>requiredGate.includes(term)||['card().previewOnly','!!card().previewOnly','card().previewOnly===true'].includes(term));
 const actionGate=earlyGuards.find(hasRequiredGate)||'';
 test("vintage purchase UI and add handler require originals, validated prices, checkout and idle extras",hasRequiredGate(disabled)&&!!actionGate);
 const previewGuard=expr=>terms(expr).some(term=>['card().previewOnly','!!card().previewOnly','card().previewOnly===true'].includes(term));
 test("preview-only cards cannot be purchased through UI or direct handler",!catalog.some(d=>d.previewOnly===true)||(previewGuard(disabled)&&previewGuard(actionGate)));
 test("checkout forwards all four product families and server quote",["singles:","packs:","cards:","planners:","expected_total:"].every(x=>s.shop.includes(x)));
 test("storefront preserves other product selections on save",s.shop.includes("if(!cardsChanged)")&&s.shop.includes("if(!plannersChanged)"));
 test("card editor retains planner selections",/planners\s*:\s*Array\.isArray/.test(s.cards));
 test("planner shop links to shared bag",s.planners.includes("bag=1"));
 test("order library supports all three delivery families",["d.stickers","d.cards","d.planners"].every(x=>s.delivery.includes(x)));
 test("order token is removed from URL fragment",s.delivery.includes("history.replaceState")&&s.delivery.includes("location.hash"));
 test("recipient link calls isolated gift endpoint",s.receive.includes("pop-peel-card-gift")&&s.receive.includes("location.hash"));
 test("paid planner path passes token to entitlement endpoint",s.access.includes("purchase_token:")&&s.access.includes("pop-peel-planner-app"));
 test("paid planner path removes fragment",s.access.includes("history.replaceState")&&s.access.includes("location.hash"));
 test("card renderer provides PNG, PDF, HTML",/window\.PopPeelCards\s*=\s*\{[^}]*\bpng\b[^}]*\bpdf\b[^}]*\bhtml\b/.test(s.renderer));
 test("mini planner has consent-aware freebie gate",s.mini.includes("mini-planner")&&s.mini.includes("signupConsent")&&s.mini.includes("planner_ready"));
 test("mini planner has local access and no required marketing consent",s.mini.includes("pop-peel-mini-access-v2")&&s.mini.includes("verification_pending")&&s.mini.includes("action:'confirm'")&&s.mini.includes("action:'validate'")&&!/id="signupConsent"[^>]*required/.test(s.mini));
 for(const [page,source] of Object.entries(s))test(page+" has no unresolved merge markers",!/^<{7} |^={7}$|^>{7} /m.test(source));
 return out;
}
const root=new URL('../',import.meta.url);
const s=Object.fromEntries(Object.entries(paths).map(([key,path])=>[key,readFileSync(fileURLToPath(new URL(path,root)),'utf8')]));
const results=check(s);

 // Exercise the actual readiness refresh with isolated server fixtures, not a live purchase.
 const refresh=s.cards.match(/async function refreshCardPrices\(\)\{[\s\S]*?(?=const usd=)/)?.[0];
 const valid={currency:'usd',prices:{digital:100,print:200,animated:300},checkout_enabled:true,vintage_ready:true};
 const fixtures=[
  ['ready originals and enabled checkout permit purchase',valid,true,true],
  ['missing originals block purchase',{...valid,vintage_ready:false},true,false],
  ['missing readiness flag blocks purchase',{...valid,vintage_ready:undefined},true,false],
  ['non-boolean readiness cannot enable purchase',{...valid,vintage_ready:'true'},true,false],
  ['disabled checkout blocks purchase',{...valid,checkout_enabled:false},true,false],
  ['invalid server price blocks purchase',{...valid,prices:{...valid.prices,digital:0}},true,false],
  ['HTTP failure blocks purchase',valid,false,false],
  ['network failure blocks purchase',null,true,false]
 ];
 for(const [name,payload,httpOk,expected] of fixtures){
  try{
   if(!refresh)throw Error('Card readiness refresh not found');
   const code="(async()=>{const prices={digital:null,print:null,animated:null};let vintageSaleReady=false,cardPricesReady=false,cardCheckoutReady=false;const drawFormats=()=>{},drawBag=()=>{},updateVintageNotice=()=>{};"+refresh+";await refreshCardPrices();const initial=vintageSaleReady&&cardPricesReady&&cardCheckoutReady;await refreshCardPrices();return {initial,after:vintageSaleReady&&cardPricesReady&&cardCheckoutReady};})()";
   let calls=0;
   const actual=await new Script(code).runInNewContext({fetch:async()=>{calls++;if(calls===2||payload===null)throw Error('mock network failure');return {ok:httpOk,json:async()=>payload};}});
   results.push({name:'mock: '+name+'; subsequent failure revokes access',ok:actual.initial===expected&&actual.after===false&&calls===2});
  }catch(e){results.push({name:'mock: '+name+': '+e.message,ok:false});}
 }

// Verify the actual layer-repair algorithm does not alter the paper silhouette or untouched artwork.
try{
 const repair=s.renderer.match(/function restorePaperPixels\([\s\S]*?(?=\nfunction decodeAtelierImage)/)?.[0];
 if(!repair)throw Error('Atelier layer repair missing');
 const result=new Script(repair+";(()=>{const w=20,h=20,layer=new Uint8ClampedArray(w*h*4),paper=new Uint8ClampedArray(w*h*4);for(let i=0;i<layer.length;i+=4){layer.set([170,20,25,200],i);paper.set([30,90,55,255],i)}const idx=(10*w+10)*4,edge=(10*w+9)*4;layer[edge+3]=0;restorePaperPixels(layer,paper,w,h,[.5,.5],[.4,.4]);return {center:Array.from(layer.slice(idx,idx+4)),outside:Array.from(layer.slice(0,4)),transparent:Array.from(layer.slice(edge,edge+4))}})()").runInNewContext();
 results.push({name:'Atelier imprint repair preserves alpha and outside pixels',ok:JSON.stringify(result.center)==='[30,90,55,200]'&&JSON.stringify(result.outside)==='[170,20,25,200]'&&result.transparent[3]===0});
 const ids=['ivory-lace','royal-romance','botanical-garden','sweet-coquette','french-toile','daisy-sunshine','christmas-wishes'];
 for(const id of ids){const a=JSON.parse(readFileSync(fileURLToPath(new URL('public/pop-and-peel/cards/envelopes/atelier/'+id+'.json',root)),'utf8'));results.push({name:'Atelier '+id+' has independent closure and paper layers',ok:a.id===id&&['back','pocket','flap','seal','closed'].every(k=>/^data:image\/webp;base64,[A-Za-z0-9+/]+={0,2}$/.test(a[k]))&&[a.sealCenter,a.sealSize].every(v=>Array.isArray(v)&&v.length===2&&v.every(n=>Number.isFinite(n)&&n>0&&n<=1))})}
 results.push({name:'Independent wax design is preview-only and not a paper tint',ok:s.cards.includes('data-wax-design')&&s.cards.includes('previewEnv||previewSeal||atelierDesign||waxDesign')&&s.renderer.includes('originalWaxIds')&&s.renderer.includes('seal:selected?selected.seal:clean.seal')});
}catch(e){results.push({name:'Atelier layer regression: '+e.message,ok:false})}

for(const [key,source] of Object.entries(s)){
 const snippets=paths[key].endsWith('.js')?[source]:[...source.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)].filter(m=>! /\bsrc\s*=/.test(m[1])&&! /\btype\s*=\s*['"](?:application\/ld\+json|application\/json|module)['"]/i.test(m[1])).map(m=>m[2]);
 for(const [i,code] of snippets.entries()){try{new Script(code,{filename:paths[key]+':script-'+i});results.push({name:key+' script '+i+' parses',ok:true})}catch(e){results.push({name:key+' script '+i+' parses: '+e.message,ok:false})}}
}
for(const {name,ok} of results)console.log((ok?'PASS ':'FAIL ')+name);
const failures=results.filter(x=>!x.ok).length;
console.log((results.length-failures)+'/'+results.length+' source checks passed');
if(failures)process.exitCode=1;
