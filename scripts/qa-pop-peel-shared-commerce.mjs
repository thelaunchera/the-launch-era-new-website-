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
  "extras": "public/pop-and-peel/cards/extras-preview.js",
  "curtains": "public/pop-and-peel/cards/curtain-styles.js",
  "studio": "public/pop-peel-studio/index.html",
  "mini": "public/pop-and-peel/planners/mini/index.html"
};
function check(s){
 const out=[];const test=(name,ok)=>out.push({name,ok:!!ok});
 const key="popPeelSessionCartV2";
 for(const page of ["shop","cards","planners"]){const k=page==="planners"?"key":"BAG_KEY";test(page+" shares the session cart storage key",s[page].includes(key)&&s[page].includes("sessionStorage.getItem("+k+")")&&s[page].includes("sessionStorage.setItem("+k+",")&&!s[page].includes("popPeelSelectionV1"));}
 test("shop lists both freebie sections",s.shop.includes('id="starter-pack"')&&s.shop.includes('id="mini-planner-freebie"'));
 test("Christmas games are linked in the shop drawer and placed below Freebies",s.shop.includes('data-menu-target="games"')&&s.shop.indexOf('id="games"')>s.shop.indexOf('id="pp-freebies"'));
 test("studio lists both freebies",s.studio.includes("Freebie · Fitness Sticker Pack")&&s.studio.includes("Freebie · Mini Planner"));
 test("private purchase activity excludes test orders",s.studio.includes("if(!o||o.is_test||!a.stripe_session_id"));
 // Exercise the actual shared classifier instead of requiring the retired inline filter.
 const classifierSource=s.studio.match(/function studioCommercialOrders\(orders,attempts\)\{[\s\S]*?\n\}/)?.[0];
 let safeClassification=false;
 try{
  const classify=new Script('('+classifierSource+')').runInNewContext();
  const fixture=[['visitor','paid',false,true,true],['internal','paid',false,true,true],['test','paid',false,true,true],['bot','paid',false,true,true],[null,'paid',false,true,true],['visitor','paid',true,true,true],['visitor','pending',false,true,true],['visitor','refunded',false,true,true],['visitor','paid',false,false,true],['visitor','paid',false,true,false],['visitor','fulfilled',false,true,true]];
  const orders=fixture.map((v,i)=>({id:'order'+i,status:v[1],is_test:v[2],total_cents:89}));
  const attempts=fixture.map((v,i)=>({order_id:'order'+i,analytics_traffic_class:v[0],payment_confirmed_at:v[3]?'2026-12-06T12:00:00Z':null,stripe_session_id:v[4]?'cs_'+i:null}));
  const result=classify(orders,attempts);
  safeClassification=result.paid.length===6&&result.visitor.map(o=>o.id).join(',')==='order0,order10'&&['internal','test','bot','unclassified'].every(k=>result[k].length===1);
 }catch{}
 test("dashboard paid totals and pending checkouts exclude test orders",safeClassification&&s.studio.includes("studioCommercialOrders(orders,checkoutAttempts),paid=commercial.visitor")&&s.studio.includes("orders.filter(o=>!o.is_test&&o.status==='pending')"));
 test("today sales and marketing buyer exclusion ignore test orders",safeClassification&&s.studio.includes("commercial=studioCommercialOrders(orders,attempts);const sales=commercial.visitor.filter(o=>easternDay(commercial.confirmed.get(o.id).payment_confirmed_at)===today)")&&s.studio.includes("orders.filter(o=>!o.is_test&&['paid','fulfilled'].includes(o.status)).map(o=>o.customer_id)"));
 // Preserve the ten approved designs, but allow unique additional preview-only entries.
 let catalog=[];try{catalog=JSON.parse(s.cards.match(/\bconst D=(\[[^\n]*?\]);/)?.[1]||'[]')}catch{}
 const approved=['birthday','love','coffee','thanks','bloom','celebration','merci','mindful','swans','sweet'].map(id=>'vintage-'+id);
 const ids=catalog.map(d=>d.id);
 test("card selector retains approved vintage designs, unique ids and safe preview additions",approved.every(id=>catalog.some(d=>d.id===id&&d.previewOnly!==true))&&new Set(ids).size===ids.length&&catalog.every(d=>typeof d.id==='string'&&d.id.startsWith('vintage-')&&(approved.includes(d.id)||d.previewOnly===true))&&!s.cards.includes('data-pick="birthday"'));
 test("vintage preview loads protected artwork in live renderer",s.cards.includes("previewArtwork:art")&&s.renderer.includes("options.previewArtwork"));
 test("vintage sales start disabled until server readiness is known",/\blet\s+vintageSaleReady\s*=\s*false\b/.test(s.cards));
 // Both the visible CTA and the action must fail closed, including during extras staging/restoration.
 const requiredGate=['!vintageSaleReady','!cardPricesReady','!cardCheckoutReady','savingExtras','restoringExtras'];
 const reason=s.cards.match(/function purchaseBlockReason\(\)\{([^\n]+)\}/)?.[1]||'';
 const update=s.cards.match(/function updatePurchaseAvailability\(\)\{([^\n]+)\}/)?.[1]||'';
 const handler=s.cards.match(/async function saveCardToBag\(buyNow=false\)\{([\s\S]*?)(?=const ex=window\.PopPeelExtras)/)?.[1]||'';
 const sharedGuard=update.includes('reason=purchaseBlockReason()')&&update.includes("$('add').disabled=!!reason")&&update.includes("$('buyNow').disabled=!!reason")&&handler.includes('if(purchaseBlockReason()){updatePurchaseAvailability();return}')&&s.cards.includes('syncOwnCoverPurchase()};function drawDrafts')&&s.cards.includes('const active=ownCoverActive();updatePurchaseAvailability();');
 test("vintage purchase UI and add handler require originals, validated prices, checkout and idle extras",sharedGuard&&requiredGate.every(term=>reason.includes(term)));
 test("both purchase actions use the shared guarded save and readiness state",sharedGuard&&s.cards.includes("$('add').onclick=()=>saveCardToBag(false)")&&s.cards.includes("$('buyNow').onclick=()=>saveCardToBag(true)"));
 test("private cover readiness blocks both CTAs and direct purchase",sharedGuard&&reason.includes('ownCoverActive()&&!ppCustomCoverReady')&&reason.includes('ppCoverBusy')&&reason.includes('ppCoverAwaiting'));
 test("preview-only cards cannot be purchased through UI or direct handler",sharedGuard&&reason.includes('!ownCoverActive()&&!canBuyDesign(card(),lang)'));
 // Execute the exact shared guard with isolated booleans, not merely a source substring.
 const evaluateGate=(overrides={})=>{
   const x={savingExtras:false,ppCoverBusy:false,restoringExtras:false,ppCoverAwaiting:false,cardPricesReady:true,cardCheckoutReady:true,vintageSaleReady:true,ppCustomCoverReady:true,own:false,designReady:true,...overrides};
   return Function('x','const {savingExtras,ppCoverBusy,restoringExtras,ppCoverAwaiting,cardPricesReady,cardCheckoutReady,vintageSaleReady,ppCustomCoverReady}=x; const ownCoverActive=()=>x.own,canBuyDesign=()=>x.designReady,card=()=>({}),lang="en";'+reason)(x);
 };
 test("shared purchase gate permits eligible cards and fails closed for every blocked state",!!reason&&evaluateGate()===''&&evaluateGate({own:true,designReady:false})===''&&evaluateGate({own:true,ppCustomCoverReady:false})==='cover'&&evaluateGate({designReady:false})==='design'&&evaluateGate({savingExtras:true})==='saving'&&evaluateGate({ppCoverBusy:true})==='saving'&&evaluateGate({restoringExtras:true})==='restoring'&&evaluateGate({ppCoverAwaiting:true})==='restoring'&&evaluateGate({cardPricesReady:false})==='prices'&&evaluateGate({cardCheckoutReady:false})==='checkout'&&evaluateGate({vintageSaleReady:false})==='artwork');
 test("checkout forwards all five product families and server quote",["singles:","packs:","cards:","planners:","games:","expected_total:"].every(x=>s.shop.includes(x)));
 test("game prices are loaded from the server and checkout fails closed",s.shop.includes("COMMERCE+'/game-prices'")&&s.shop.includes("d.checkout_enabled===true")&&s.shop.includes("gameSubtotal()")&&s.shop.includes("gameCheckoutReady"));
 test("game selection has add/remove controls and a shared-cart line",s.shop.includes("data-add-game")&&s.shop.includes("data-remove-game")&&s.shop.includes("bag.games.map"));
 test("storefront preserves other product selections on save",s.shop.includes("if(!cardsChanged)")&&s.shop.includes("if(!plannersChanged)")&&s.shop.includes("if(!gamesChanged)"));
 test("card editor retains planner selections",/planners\s*:\s*Array\.isArray/.test(s.cards));
 test("planner shop links to shared bag",s.planners.includes("bag=1"));
 test("order library supports all four delivery families",["d.stickers","d.cards","d.planners","d.games"].every(x=>s.delivery.includes(x)));
 test("order token is removed from URL fragment",s.delivery.includes("history.replaceState")&&s.delivery.includes("location.hash"));
 test("recipient link calls isolated gift endpoint",s.receive.includes("pop-peel-card-gift")&&s.receive.includes("location.hash"));
 test("paid planner path passes token to entitlement endpoint",s.access.includes("purchase_token:")&&s.access.includes("pop-peel-planner-app"));
 test("paid planner path removes fragment",s.access.includes("history.replaceState")&&s.access.includes("location.hash"));
 test("card renderer provides PNG, PDF, HTML",/window\.PopPeelCards\s*=\s*\{[^}]*\bpng\b[^}]*\bpdf\b[^}]*\bhtml\b/.test(s.renderer));
 test("animated cards stage the private photo and restore the saved back",s.extras.includes("back:window.PopPeelBack.normalize(s.back)")&&s.extras.includes("back=window.PopPeelBack.normalize(s.back)")&&!s.extras.includes("if(recording||hasPhotoChanges()"));
 test("paid recipient and library load the private back renderer",s.receive.includes("back-customizer.js?v=20261128papers1")&&s.delivery.includes("back-customizer.js?v=20261128papers1")&&s.renderer.includes("if(window.PopPeelBack&&extra.back)"));
 test("editor and recipient library load the recovered paper catalog",s.cards.includes("paper-catalog.js?v=20261128papers1")&&s.receive.includes("paper-catalog.js?v=20261128papers1")&&s.delivery.includes("paper-catalog.js?v=20261128papers1"));
 test("paid paper backgrounds stage normalized settings, restore from private draft, and render in video",s.extras.includes("back:window.PopPeelBack.normalize(s.back)")&&s.extras.includes("back=window.PopPeelBack.normalize(s.back)")&&!s.extras.includes("||window.PopPeelBack.normalize(back).paper")&&!s.cards.includes("if(ex.get()?.back?.paper)")&&s.renderer.includes("personalBack.paperZoom")&&s.renderer.includes("personalBack.paperX")&&s.renderer.includes("Saved background unavailable"));
 test("curtain selector includes seven textured colors and ornate lavender",s.curtains.includes("['lavender','Lavender Fairytale'")&&s.curtains.includes("['burgundy','Wine Velvet'")&&s.curtains.includes("['emerald','Emerald Velvet'")&&s.curtains.includes("function texture(id)"));
 test("velvet reveal adds falling flowers and sparkles outside the message",s.receive.includes("data-flower")&&s.receive.includes("@keyframes ppOrnateFall")&&s.receive.includes(".pp-valance:before"));
 test("mini planner requires email and sends a private activation request without unlocking",/id="signupEmail"[^>]*required/.test(s.mini)&&s.mini.includes("downloads.thelaunchera.com/freebies/mini-planner")&&/action:'request'[\s\S]*?verification_pending!==true/.test(s.mini)&&!s.mini.includes("pop-peel-mini-local-profile-v1"));
 test("mini planner validates confirmed access and keeps marketing optional",/action:'confirm'[\s\S]*?planner_ready!==true[\s\S]*?localStorage\.setItem\(accessKey,access\)/.test(s.mini)&&/action:'validate'[\s\S]*?planner_ready!==true[\s\S]*?unlocked=true/.test(s.mini)&&/id="signupConsent"/.test(s.mini)&&!/id="signupConsent"[^>]*(required|checked)/.test(s.mini));
 for(const [page,source] of Object.entries(s))test(page+" has no unresolved merge markers",!/^<{7} |^={7}$|^>{7} /m.test(source));
 return out;
}
const root=new URL('../',import.meta.url);
const s=Object.fromEntries(Object.entries(paths).map(([key,path])=>[key,readFileSync(fileURLToPath(new URL(path,root)),'utf8')]));
const results=check(s);

 // Exercise the actual readiness refresh with isolated server fixtures, not a live purchase.
 const refresh=s.cards.match(/let cardPriceRefreshRun=0,cardCatalogSignature='';\s*async function refreshCardPrices\(\)\{[\s\S]*?(?=const usd=)/)?.[0];
 const valid={currency:'usd',prices:{digital:100,print:200,animated:300},checkout_enabled:true,vintage_ready:true,new_cards_ready:[],catalog:[]};
 const fixtures=[
  ['ready originals and enabled checkout permit purchase',valid,true,true],
  ['missing originals block purchase',{...valid,vintage_ready:false},true,false],
  ['missing readiness flag blocks purchase',{...valid,vintage_ready:undefined},true,false],
  ['non-boolean readiness cannot enable purchase',{...valid,vintage_ready:'true'},true,false],
  ['disabled checkout blocks purchase',{...valid,checkout_enabled:false},true,false],
  ['missing catalog blocks purchase',{...valid,catalog:undefined},true,false],
  ['missing language readiness list blocks purchase',{...valid,new_cards_ready:undefined},true,false],
  ['invalid server price blocks purchase',{...valid,prices:{...valid.prices,digital:0}},true,false],
  ['HTTP failure blocks purchase',valid,false,false],
  ['network failure blocks purchase',null,true,false]
 ];
 for(const [name,payload,httpOk,expected] of fixtures){
  try{
   if(!refresh)throw Error('Card readiness refresh not found');
   const code="(async()=>{const prices={digital:null,print:null,animated:null};let vintageSaleReady=false,cardPricesReady=false,cardCheckoutReady=false;const readyNewCards=new Set(),vintageCache=new Map(),D=[];let ppCustomCoverReady=false;const drawFormats=()=>{},drawBag=()=>{},updateVintageNotice=()=>{},drawGallery=()=>{};"+refresh+";await refreshCardPrices();const initial=vintageSaleReady&&cardPricesReady&&cardCheckoutReady;await refreshCardPrices();return {initial,after:vintageSaleReady&&cardPricesReady&&cardCheckoutReady};})()";
   let calls=0;
   const actual=await new Script(code).runInNewContext({URLSearchParams,fetch:async(url)=>{if(url!=='https://downloads.thelaunchera.com/commerce/card-prices')throw Error('unexpected endpoint');calls++;if(calls===2||payload===null)throw Error('mock network failure');return {ok:httpOk,json:async()=>payload};}});
   results.push({name:'mock: '+name+'; subsequent failure revokes access',ok:actual.initial===expected&&actual.after===false&&calls===2});
  }catch(e){results.push({name:'mock: '+name+': '+e.message,ok:false});}
 }

// A catalog entry never becomes purchasable from a client-side flag alone.
const readiness = s.cards.match(/const canBuyDesign=([^;]+);/)?.[1];
try {
 const code = "(()=>{const readyNewCards=new Set();const canBuyDesign="+readiness+";const d={id:'vintage-new-royal-queen',previewOnly:true};const initial=canBuyDesign(d,'en');readyNewCards.add(d.id+'|en');const en=canBuyDesign(d,'en'),es=canBuyDesign(d,'es');readyNewCards.clear();return !initial&&en&&!es&&!canBuyDesign(d,'en')})()";
 results.push({name:'new card purchase gate requires server-approved exact language',ok:!!readiness&&new Script(code).runInNewContext()===true});
}catch(e){results.push({name:'new card readiness gate: '+e.message,ok:false})}

// The only new paid planner SKU is Everyday full. Historical delivery paths remain independent.
const plannerRefresh=s.planners.match(/async function refresh\(\)\{[\s\S]*?(?=\n\$\('lang'\)\.onclick)/)?.[0];
for(const [name,payload,expected] of [
 ['current planner', {currency:'usd',available_skus:['everyday-full'],prices:{'everyday-full':799},checkout_enabled:true},true],
 ['retired catalog',{currency:'usd',available_skus:['wellness-full'],prices:{'everyday-full':799},checkout_enabled:true},false],
 ['missing availability',{currency:'usd',prices:{'everyday-full':799},checkout_enabled:true},false],
 ['disabled checkout',{currency:'usd',available_skus:['everyday-full'],prices:{'everyday-full':799},checkout_enabled:false},false],
 ['invalid price',{currency:'usd',available_skus:['everyday-full'],prices:{'everyday-full':0},checkout_enabled:true},false]
]){
 try{
 if(!plannerRefresh)throw Error('Planner price refresh not found');
 const code="(async()=>{const base='https://downloads.thelaunchera.com/commerce/',sku='everyday-full';let ready=false,status='loading',request=0,price=null,gifts=[];const draw=()=>{};"+plannerRefresh+";await refresh();return ready})()";
 const actual=await new Script(code).runInNewContext({fetch:async url=>{if(url!=='https://downloads.thelaunchera.com/commerce/planner-prices')throw Error('wrong endpoint');return {ok:true,json:async()=>payload}}});
 results.push({name:'planner sale gate: '+name,ok:actual===expected});
 }catch(e){results.push({name:'planner sale gate: '+name+': '+e.message,ok:false})}
}
const plannerPredicate=s.shop.match(/const validPlanner=([^;]+);/)?.[1];
try{
 const code="(()=>{const validPlanner="+plannerPredicate+";return validPlanner('everyday-full')&&['everyday-pdf','wellness-full','creative-full','money-full','collection','wedding-party-bundle'].every(v=>!validPlanner(v))})()";
 results.push({name:'shared cart rejects all retired planner SKUs',ok:!!plannerPredicate&&new Script(code).runInNewContext()===true});
}catch(e){results.push({name:'shared cart retirement: '+e.message,ok:false})}
results.push({name:'only one paid planner purchase control; free mini remains',ok:s.planners.includes("button.dataset.plannerSku=sku")&&s.planners.includes("sku='everyday-full'")&&!s.planners.includes('id="bundle"')&&!s.planners.includes('weddingAddButton')&&s.planners.includes('/pop-and-peel/planners/mini/')});

for(const [key,source] of Object.entries(s)){
 const snippets=paths[key].endsWith('.js')?[source]:[...source.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)].filter(m=>! /\bsrc\s*=/.test(m[1])&&! /\btype\s*=\s*['"](?:application\/ld\+json|application\/json|module)['"]/i.test(m[1])).map(m=>m[2]);
 for(const [i,code] of snippets.entries()){try{new Script(code,{filename:paths[key]+':script-'+i});results.push({name:key+' script '+i+' parses',ok:true})}catch(e){results.push({name:key+' script '+i+' parses: '+e.message,ok:false})}}
}
for(const {name,ok} of results)console.log((ok?'PASS ':'FAIL ')+name);
const failures=results.filter(x=>!x.ok).length;
console.log((results.length-failures)+'/'+results.length+' source checks passed');
if(failures)process.exitCode=1;
