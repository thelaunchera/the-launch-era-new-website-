// Read-only checks for games moved out of the public repository into protected R2.
// Run: node scripts/qa-private-christmas-games.mjs
// No network, checkout, email, token, or customer data is used.
import assert from 'node:assert/strict';
import {Script} from 'node:vm';
import {existsSync, readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const root=new URL('../',import.meta.url);
const read=path=>readFileSync(fileURLToPath(new URL(path,root)),'utf8');
const shop=read('public/pop-and-peel/index.html');
const delivery=read('public/pop-and-peel/download/index.html');
const planners=read('public/pop-and-peel/planners/index.html');
const studio=read('public/pop-peel-studio/index.html');
const manager=read('public/pop-peel-studio/games-manager.js');
// Cache busting may advance; require the current same-origin script and independently test its behavior.
const managerScriptLoaded=/<script\b[^>]*\bsrc=["']\/pop-peel-studio\/games-manager\.js\?v=[0-9]{8}[-a-zA-Z0-9]+["'][^>]*>/.test(studio);
const analytics=read('public/pop-and-peel/analytics.js');
const analyticsEndpoint=read('supabase/functions/pop-peel-analytics/index.ts');
const stickerChallenge=read('private-games/sticker-quest/index.html');
const weddingQuest=read('public/play/wedding-guest-quest-preview/index.html');
const stickerRoute=read('public/play/sticker-studio-challenge/index.html');
const feedback=read('public/pop-and-peel/assets/game-feedback.js');
const weddingPreview=read('public/play/wedding-guest-quest-preview/index.html');
const weddingRoute=read('public/play/wedding-guest-quest/index.html');
const commerce=read('supabase/functions/pop-peel-commerce/index.ts');
// Execute the classifier used by Studio analytics, then verify conversion uses only visitor orders.
let commercialConversionSafe=false;
try{
 const source=studio.match(/function studioCommercialOrders\(orders,attempts\)\{[\s\S]*?\n\}/)?.[0];
 assert.ok(source);
 const classify=new Script('('+source+')').runInNewContext();
 const classes=['visitor','internal','test','bot',null,'visitor','visitor','visitor'];
 const orders=classes.map((kind,i)=>({id:'order'+i,status:i===7?'refunded':'paid',is_test:i===5,total_cents:89}));
 const attempts=classes.map((kind,i)=>({order_id:'order'+i,analytics_traffic_class:kind,payment_confirmed_at:i===6?null:'2026-12-06T12:00:00Z',stripe_session_id:'cs_'+i}));
 const result=classify(orders,attempts);
 commercialConversionSafe=result.visitor.length===1&&result.visitor[0].id==='order0'&&result.paid.length===5&&['internal','test','bot','unclassified'].every(k=>result[k].length===1);
}catch{}
const checks=[
  ['Retired Wedding bundle is not advertised in the public planner shop',!planners.includes("$(\x27products\x27).append(wedding)")&&!planners.includes('weddingAddButton')&&planners.includes("sku='everyday-full'")],
  ['Historical Wedding artwork remains available while public shop displays Everyday artwork',existsSync(fileURLToPath(new URL('public/pop-and-peel/planners/previews/wedding-preview-approved.jpg',root)))&&planners.includes("img.src='/pop-and-peel/planners/previews/everyday-preview-approved.jpg'")],
  ['Single planner includes bilingual current product description',planners.includes('15 recipes, grocery lists, 15 guided workouts and 80 stickers')&&planners.includes('15 recetas, listas de compras, 15 rutinas guiadas y 80 stickers')],
  ['Planner SEO describes Everyday and does not recreate a Wedding sales page',planners.includes('content="My Everyday V3 — one interactive planner for your whole life."')&&!existsSync(fileURLToPath(new URL('public/pop-and-peel/wedding-guest-quest/index.html',root)))],
  ['Everyday price is formatted dynamically from the authoritative catalog',planners.includes('price=d.prices[sku]')&&planners.includes("usd(price)")&&!planners.includes('weddingBundlePrice')],
  ['Everyday CTA uses the shared bag without bypassing checkout',planners.includes('bag.planners=[sku]')&&planners.includes('sessionStorage.setItem(key,JSON.stringify(bag))')&&planners.includes("button.onclick=add")&&!planners.includes("add('wedding-party-bundle')")],
  ['Shared cart checkout submits the Wedding bundle SKU and validates the total server-side',shop.includes('planners:bag.planners')&&shop.includes('expected_total:cartTotal()')&&shop.includes("COMMERCE+'/checkout'")&&commerce.includes('shop_prepare_wedding_bundle_checkout')&&commerce.includes('p_expected_total:d.expected_total')&&commerce.includes('wedding-party-bundle')],
  ['Only one paid planner card and one purchase control are rendered',planners.includes("$('products').replaceChildren(article)")&&planners.includes('button.dataset.plannerSku=sku')&&!planners.includes('id="bundle"')],

  ['games section appears after Freebies',shop.indexOf('id="games"')>shop.indexOf('id="pp-freebies"')],
  ['side drawer links to Games in both languages',shop.includes('data-menu-target="games"')&&shop.includes("games:['Games','Juegos']")],
  ['desktop navigation links to the same Games section in both languages',shop.includes('href="#games" data-pp-en="Games" data-pp-es="Juegos"')],
  ['storefront reads live game prices',shop.includes("COMMERCE+'/game-prices'")&&shop.includes('d.checkout_enabled===true')],
  ['both game languages and descriptions are rendered',shop.includes('p.name_en')&&shop.includes('p.name_es')&&shop.includes('p.description_en')&&shop.includes('p.description_es')],
  ['game SKUs persist in the shared cart',shop.includes('games:Array.isArray(v.games)')&&shop.includes('if(!gamesChanged)bag.games=current.games')],
  ['game prices contribute to the displayed total',shop.includes('function gameSubtotal()')&&shop.includes('+gameSubtotal()')],
  ['checkout sends games to server-side mixed checkout',shop.includes('games:[...bag.games]')&&shop.includes('expected_total:cartTotal()')],
  ['game purchase controls and cart removal are present',shop.includes('data-add-game')&&shop.includes('data-remove-game')],
  ['buyer library renders purchased games through private launch URLs',delivery.includes('renderGames()')&&delivery.includes('v.launch_url')&&delivery.includes('game-launch')&&delivery.includes('ticket=')],
  ['paid game HTML is not present in public/games',!existsSync(fileURLToPath(new URL('public/games/missing-christmas-star/index.html',root)))&&!existsSync(fileURLToPath(new URL('public/games/navidad/index.html',root)))],
  ['storefront does not link directly to public paid game source',!shop.includes('src="/games/')&&!shop.includes('href="/games/')],
  ['Studio keeps its internal sales-readiness gate without restoring the removed status panel',manager.includes('const salesReady=')&&!manager.includes('LISTOS PARA VENTA · CHECKOUT ACTIVO')&&!manager.includes('VENTAS BLOQUEADAS · REVISAR CONFIGURACIÓN')],
  ['Studio creates authenticated private game preview links',manager.includes('game-preview')&&manager.includes('sb.auth.getSession')&&manager.includes('Jugar y probar')&&manager.includes('launchUrl.toString()')],
  ['Studio previews use the real game cover endpoint',manager.includes('game-cover?slug=')],
  ['Studio launches the signed game from the authenticated preview action',manager.includes("sb.auth.getSession()")&&manager.includes("game-preview")&&manager.includes("window.location.assign(launchUrl.toString())")],
  ['Studio extracts only a signed preview ticket and rebuilds the canonical trusted launch route',manager.includes('(!result.url&&!result.ticket)')&&manager.includes('result.ticket')&&manager.includes("searchParams.get('ticket')")&&manager.includes('ticketPattern.test(ticket)')&&manager.includes("new URL('/functions/v1/pop-peel-commerce/game-launch','https://ulmjngflopipcradglno.supabase.co')")&&manager.includes("launchUrl.searchParams.set('ticket',ticket)")],
  ['Studio preview avoids the legacy modal and iframe flow',!manager.includes('dialog.showModal()')&&!manager.includes('frame.src=launchUrl.toString()')&&!manager.includes("frame.src='about:blank'")],
  ['Studio launches in the current tab without popup fallbacks',manager.includes('window.location.assign(launchUrl.toString())')&&!manager.includes('window.open(')],
  ['Storefront game cards render the real cover URLs',shop.includes('pp-game-cover-img')&&shop.includes('p.cover_url')],
  ['Owner mode classifies device visits as internal instead of discarding them',analytics.includes('ppAnalyticsTrafficClass')&&analytics.includes('traffic_class:trafficClass')&&analytics.includes('pp_owner')],
  ['Studio admin login marks the owner browser as internal',(()=>{const guard=studio.slice(studio.indexOf('async function guard(interactive=false)'),studio.indexOf('const navIcons='));const authorized=guard.indexOf("if(!verified.ok)throw"),proof=guard.indexOf("if(!Array.isArray(proof.rows))throw"),mark=guard.indexOf("localStorage.setItem('ppAnalyticsOptOut','1')"),open=guard.indexOf('app.hidden=false');return authorized>=0&&proof>authorized&&mark>proof&&open>mark&&guard.includes("Authorization:'Bearer '+session.token");})()],
  ['Studio shows visitor-only traffic and labels legacy daily archives as unclassified',studio.includes("migratedStudioResult('analytics_archive')")&&studio.includes("migratedStudioResult('analytics_events')")&&read('workers/pop-peel-downloads/worker.mjs').includes('public.pp_studio_migrated_read($1::uuid,$2::text)')&&read('docs/pop-peel/commerce-r2/20261225-neon-studio-migrated-reads.sql').includes('public.pp_analytics_daily_archive')&&studio.includes('Visitas reales hoy · ET')&&studio.includes('Historial anterior · sin clasificación fiable')&&studio.includes('sin clasificar')],
  ['Product selection clicks are distinct from successful product-detail views',analytics.includes('track("select_item"')&&analytics.includes('pp-product-view')&&shop.includes("new CustomEvent('pp-product-view'")],
  ['Analytics endpoint stores traffic class and anonymous visitor IDs',analyticsEndpoint.includes('trafficClass')&&analyticsEndpoint.includes('visitor_id: visitorId')&&analyticsEndpoint.includes('detectedBot')],
  ['Checkout persists anonymous visitor/session attribution on the attempt',commerce.includes('checkoutAnalytics(d.analytics_context)')&&commerce.includes('analytics_visitor_id')&&commerce.includes('analytics_session_id')],
  ['Only signed Stripe webhook writes deduplicated purchase events',commerce.includes('if(route==="stripe-webhook")')&&commerce.includes('shop_confirm_payment')&&commerce.includes('source_event_id')&&commerce.includes('resolution=ignore-duplicates,return=minimal')],
  ['Studio customer conversion excludes internal, test, bot and unclassified orders',commercialConversionSafe&&studio.includes("paidCustomer=commercial.visitor")&&studio.includes("paidInternal=commercial.internal")&&studio.includes("paidTest=commercial.test")&&studio.includes("paidBots=commercial.bot")&&studio.includes("paidUnclassified=commercial.unclassified")&&studio.includes("const paid30=paidCustomer.filter")&&studio.includes("100*paid30.length/sessions")],
  ['Studio loads the updated iPhone direct-launch Games Manager script',managerScriptLoaded],
  ['both game players have compact controls and a device-help guide',read('public/play/missing-christmas-star/index.html').includes('help-panel')&&read('public/play/great-christmas-game/index.html').includes('help-panel')&&read('public/play/missing-christmas-star/index.html').includes('fullscreen')&&read('public/play/great-christmas-game/index.html').includes('fullscreen')],
  ['Studio integrates dedicated artwork for both Christmas games',manager.includes("game-missing-christmas-star&v=20261201-3")&&manager.includes("great-christmas-game-cover.svg?v=20261201-3")&&manager.includes("img.src=product.cover")&&manager.includes("img.alt=(product.name_en||'Game')+' cover'")],
  ['both Christmas players keep the inline bootstrap intact while injecting shared feedback', ['public/play/missing-christmas-star/index.html','public/play/great-christmas-game/index.html'].every(path=>read(path).split('\n').some(line=>line.includes('game-feedback.js')&&line.includes('></scr"+"ipt>')&&!line.includes('></script>')))],
  ['Games Manager library cards are responsive and visually upgraded',manager.includes('grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr))')&&manager.includes('width:144px;height:108px')],
  ['Games Manager includes clear iPhone/iPad and Android Home Screen steps',manager.includes('iPhone or iPad · Safari')&&manager.includes('Android · Chrome')&&manager.includes('Add to Home Screen')],
  ['both branded game routes load first-party analytics',read('public/play/missing-christmas-star/index.html').includes('analytics.js')&&read('public/play/great-christmas-game/index.html').includes('analytics.js')],
  ['both protected game routes fetch verified HTML as JSON and execute it in the first-party player',read('public/play/missing-christmas-star/index.html').includes("method:'POST'")&&read('public/play/great-christmas-game/index.html').includes("method:'POST'")&&read('public/play/missing-christmas-star/index.html').includes('frame.srcdoc=payload.html')&&read('public/play/great-christmas-game/index.html').includes('frame.srcdoc=payload.html')],
  ['protected game routes show a safe error instead of exposing raw HTML source',read('public/play/missing-christmas-star/index.html').includes('We could not open this game')&&read('public/play/great-christmas-game/index.html').includes('We could not open this game')&&!read('public/play/missing-christmas-star/index.html').includes('state.textContent=payload.html')&&!read('public/play/great-christmas-game/index.html').includes('state.textContent=payload.html')],
  ['game analytics records visits and successful private launches',analytics.includes('game_opened')&&analytics.includes('entity_type:entityType')&&analytics.includes('wedding-guest-quest')],
  ['Studio analytics includes Wedding Guest Quest and The Sticker Quest',studio.includes("'wedding-guest-quest'")&&studio.includes("'sticker-studio-challenge'")&&studio.includes('Digital games · últimos 30 días')],
  ['Studio reports game views, sessions and successful opens',studio.includes('Digital games · últimos 30 días')&&studio.includes('gameStats')],
  ['The Sticker Quest is linked from the private Games Manager through signed admin preview',manager.includes('The Sticker Quest')&&manager.includes("slug:'game-sticker-quest'")&&manager.includes('game-preview')&&manager.includes("20,1200}\\.[A-Za-z0-9_-]{20,100}$/")],
  ['The Sticker Quest player uses the same direct signed-ticket launch flow as approved games',stickerRoute.includes("const params=new URLSearchParams(location.hash.slice(1)),ticket=params.get('ticket')")&&stickerRoute.includes("body:JSON.stringify({ticket})")&&stickerRoute.includes('frame.srcdoc=payload.html')&&!stickerRoute.includes('game-access')],
  ['The Sticker Quest contains twelve sequential stops across three themed worlds',stickerChallenge.includes('const levels=[')&&stickerChallenge.includes("world:0")&&stickerChallenge.includes("world:1")&&stickerChallenge.includes("world:2")&&stickerChallenge.includes('position>=12')],
  ['The Sticker Quest has four playable puzzle mechanics: find, match, pattern and place',stickerChallenge.includes("type:'find'")&&stickerChallenge.includes("type:'match'")&&stickerChallenge.includes("type:'pattern'")&&stickerChallenge.includes("type:'place'")&&stickerChallenge.includes('function flipCard')],
  ['The Sticker Quest rewards solved puzzles and completes only after all twelve keepsakes',stickerChallenge.includes('function completeStop')&&stickerChallenge.includes('stickerBook.push(reward)')&&stickerChallenge.includes('position>=12')&&stickerChallenge.includes('function finishGame')],
  ['The Sticker Quest loads first-party analytics and emits game events',stickerChallenge.includes('/pop-and-peel/analytics.js')&&stickerChallenge.includes("new CustomEvent('pp-game-opened')")&&stickerChallenge.includes("new CustomEvent('pp-game-completed')")&&analytics.includes('sticker-studio-challenge')],
  ['The Sticker Quest is responsive and supports reduced motion on small screens',stickerChallenge.includes('@media(max-width:520px)')&&stickerChallenge.includes('prefers-reduced-motion:reduce')&&stickerChallenge.includes('aria-live')],
  ['The Sticker Quest restores its versioned twelve-sticker collection after reload',stickerChallenge.includes('ppStickerQuestProgressV2')&&stickerChallenge.includes('ppStickerQuestProgressV1')&&stickerChallenge.includes('localStorage.setItem')&&stickerChallenge.includes('x.position<=12')&&stickerChallenge.includes('complete=position>=12')&&stickerChallenge.includes('stickerIds.includes(k)')&&stickerChallenge.includes('stickerIds.slice(0,position)')],
  ['The Sticker Quest awards its configured real catalog sticker after both matching pairs are solved',stickerChallenge.includes('completeStop(reward)')&&stickerChallenge.includes('flipCard(b,k,i,level.reward)')&&stickerChallenge.includes('if(matched.length===2)')],
  ['shared feedback asset has success confetti and gentle failure shake',feedback.includes('pp-feedback-particle')&&feedback.includes('pp-feedback-shake')&&feedback.includes("effect('success'")&&feedback.includes("effect('error'")],
  ['shared feedback asset respects reduced-motion preferences',feedback.includes('prefers-reduced-motion: reduce')&&feedback.includes('if(reduced())return')],
  ['shared feedback asset handles English and Spanish feedback plus clue/game completion events',feedback.includes("lang()==='es'")&&feedback.includes('pp-game-clue-found')&&feedback.includes('pp-game-completed')&&feedback.includes('wrong!?')],
  ['Wedding Guest Quest preview loads shared feedback',weddingPreview.includes('game-feedback.js?v=20261201-2')],
  ['private Sticker Quest and its protected route load shared feedback',stickerChallenge.includes('game-feedback.js?v=20261201-2')&&stickerRoute.includes('game-feedback.js?v=20261201-2')],
  ['both Christmas game routes load shared feedback',read('public/play/missing-christmas-star/index.html').includes('game-feedback.js?v=20261201-2')&&read('public/play/great-christmas-game/index.html').includes('game-feedback.js?v=20261201-2')],
  ['protected Wedding Guest Quest route loads shared feedback',weddingRoute.includes('game-feedback.js?v=20261201-2')],
  ['Wedding Guest Quest remains bundle-only with no standalone game price or sale toggle',manager.includes('bundle_only:true')&&manager.includes('bundle_price_cents:799')&&manager.includes('INCLUDED IN THE WEDDING & PARTY COLLECTION. This game is not sold separately.')&&manager.includes('price_cents:bundleOnly?0:Math.round(price*100)')],
  ['Studio lets the owner edit and save the Wedding bundle price internally',manager.includes("field('Bundle price · USD'")&&manager.includes('bundlePrice=bundleOnly?Number(f.bundlePrice.input.value):null')&&manager.includes('bundle_price_cents:bundleOnly?Math.round(bundlePrice*100):p.bundle_price_cents')],
  ['Public game-prices endpoint exposes the internal bundle price without enabling the bundle game',commerce.includes('bundle_price_cents:bundlePrice')&&commerce.includes('bundle_only===true')&&commerce.includes('products:ready?safe:[]')],
  ['Planner shop uses the Neon Worker availability and price endpoint',planners.includes("https://downloads.thelaunchera.com/commerce/")&&planners.includes("fetch(base+'planner-prices'")&&planners.includes('d.available_skus.includes(sku)')&&!planners.includes('supabase.co/functions/v1/')],
  ['Studio includes an authenticated Wedding Bundle delivery verification action without enabling sales',manager.includes('pop-peel-wedding-bundle-admin')&&manager.includes('Verify Wedding Bundle files')&&manager.includes('Sales remain OFF')&&manager.includes('sb.auth.getSession()')],
  ['Wedding Bundle verification reports the 20 stickers, both 28-page PDFs and the protected game',manager.includes('result.sticker_count')&&manager.includes('result.planner_files.map')&&manager.includes('Wedding Guest Quest in private R2')],
  ['Studio can create a no-charge full Wedding bundle test order and expose its private library link',manager.includes('create-test-order')&&manager.includes('test_only!==true')&&manager.includes('result.email_message_id')&&manager.includes('result.sales_enabled!==true')&&manager.includes('Open private test library')],
  ['Retired Wedding bundle SKU cannot be added to a new public cart',shop.includes("const validPlanner=v=>v==='everyday-full';")&&!planners.includes('wedding-party-bundle')],
  ['Private library recognizes the Wedding bundle and offers both 28-page PDFs',delivery.includes('renderWeddingBundle')&&delivery.includes("const filename='wedding-party-planner-'+edition+'.pdf'")&&delivery.includes('weddingBundle=d.wedding_bundle===true')],
  ['Commerce authorizes both Wedding PDFs only for orders with the Wedding planner entitlement',commerce.includes('wedding-party-planner-digital.pdf')&&commerce.includes('wedding-party-planner-printable.pdf')&&commerce.includes('edition===\"wedding-party-planner\"&&x.format===\"pdf\"')&&commerce.includes('planner-delivery/\"+objectPath')],
  ['Commerce creates Wedding bundle entitlements and attaches all verified stickers',commerce.includes('shop_prepare_wedding_bundle_checkout')&&commerce.includes('shop_order_assets')&&commerce.includes('wedding-party-bundle')],
  ['Private R2 download allowlist includes the Wedding planner PDF key prefix',commerce.includes('planner-delivery/wedding-party-planner/v1/')],
  ['Wedding bundle checkout creates the protected game, the planner-library entitlement and all 20 sticker entitlements',commerce.includes('shop_prepare_wedding_bundle_checkout')&&commerce.includes('planners.includes(\"wedding-party-bundle\")')&&read('supabase/migrations/20261201130000_wedding_bundle_delivery_and_studio_realtime.sql').includes("values(v_order_id,'wedding-party-planner','pdf',false)")&&read('supabase/migrations/20261201130000_wedding_bundle_delivery_and_studio_realtime.sql').includes('insert into public.shop_order_assets')],
  ['Planner price endpoint exposes the editable Wedding bundle price and a separate sales gate',commerce.includes('prices[\"wedding-party-bundle\"]=weddingPrice')&&commerce.includes('wedding_bundle_enabled:weddingBundleEnabled===true')],
  ['Private order library identifies Wedding bundle entitlements and exposes both protected PDFs',commerce.includes('wedding_bundle:ent.some')&&delivery.includes('weddingBundle=d.wedding_bundle===true')&&delivery.includes('renderWeddingBundle')],
  ['Wedding verification and no-charge test remain inside the collapsible bundle card with no oversized live-status panel',manager.includes('action:\'verify-and-copy\'')&&manager.includes('create-test-order')&&manager.includes("el('details','item pp-game-tile')")&&!manager.includes('WEDDING & PARTY BUNDLE · LIVE STATUS')&&!manager.includes('VENTAS BLOQUEADAS · REVISAR CONFIGURACIÓN')&&!manager.includes('LISTOS PARA VENTA · CHECKOUT ACTIVO')],
  ['Sticker Quest preview errors render in their own notice and Wedding cover uses the live Supabase cover endpoint',manager.includes('creativePreviewNotice')&&manager.includes("cover:'https://ulmjngflopipcradglno.supabase.co/functions/v1/pop-peel-commerce/game-cover?slug=game-wedding-guest-quest'")],
  ['Studio Games Manager refreshes its authorized Neon catalog without a secondary login',manager.includes('Actualizar catálogo')&&manager.includes('await getCatalog()')&&manager.includes('await saveCatalog(expected,edits)')&&!manager.includes('postgres_changes')&&managerScriptLoaded],
  ['Studio settings are published for authenticated-admin realtime updates',read('supabase/migrations/20261201130000_wedding_bundle_delivery_and_studio_realtime.sql').includes('alter publication supabase_realtime add table public.studio_settings')],
  ['Authenticated no-charge Wedding test records success and enables sales only after the complete test email and library delivery pass',read('supabase/functions/pop-peel-wedding-bundle-admin/index.ts').includes('edition: \"wedding-party-planner\"')&&read('supabase/functions/pop-peel-wedding-bundle-admin/index.ts').includes('test_order_passed: true')&&read('supabase/functions/pop-peel-wedding-bundle-admin/index.ts').includes('sales_enabled: true')&&read('supabase/functions/pop-peel-wedding-bundle-admin/index.ts').includes('email_message_id')],

  ['Wedding Guest Quest has no standalone sales page while its protected player remains',!existsSync(fileURLToPath(new URL('public/pop-and-peel/wedding-guest-quest/index.html',root)))&&existsSync(fileURLToPath(new URL('public/play/wedding-guest-quest/index.html',root)))],
  ['old standalone Wedding Guest Quest selections are removed from returning customer carts',shop.includes("x!=='game-wedding-guest-quest'")&&shop.includes('games:Array.isArray(v.games)')],
  ['public Games cards no longer link to a separate Wedding Guest Quest sales page',!shop.includes('/pop-and-peel/wedding-guest-quest/')&&!shop.includes('isWedding')],
  ['Wedding Guest Quest player does not prematurely close its inline script while injecting feedback',weddingRoute.includes('></scr"+"ipt>')&&weddingRoute.includes('frame.srcdoc=payload.html')],
  ['private R2 game delivery injects shared feedback for all protected games',commerce.includes("feedbackScript='<script defer src=\"'+origin+'/pop-and-peel/assets/game-feedback.js?v=20261201-2")&&commerce.includes("if(!html.includes('game-feedback.js'))")],
  ['The Sticker Quest includes optional sound and dice-based token rewards',stickerChallenge.includes('sound-btn')&&stickerChallenge.includes('function beep')&&stickerChallenge.includes('pendingTokens=2+die')],
  ['Sticker Quest rewards use twelve real Pop & Peel catalog PNGs',stickerChallenge.includes('creator-blue-pencil-girl')&&stickerChallenge.includes('creator-camera-girl')&&stickerChallenge.includes('creator-coffee-on-the-go')&&stickerChallenge.includes('creator-laptop-girl')&&stickerChallenge.includes('creator-hello-creative-girl')&&stickerChallenge.includes('creator-pink-goal')&&stickerChallenge.includes('creator-lavender-idea')&&stickerChallenge.includes('creator-podcast-microphone')&&stickerChallenge.includes('creator-cream-bunny')&&stickerChallenge.includes('creator-creative-wolf')&&stickerChallenge.includes('creator-lavender-kitten')&&stickerChallenge.includes('creator-playful-puppy')&&stickerChallenge.includes('loadStickerCatalog()')&&!stickerChallenge.includes('const sticker=(art)=>')],
  ['Sticker Quest provides an individual original PNG download for every earned sticker',stickerChallenge.includes("searchParams.set('download','1')")&&stickerChallenge.includes('Download PNG')&&stickerChallenge.includes('sticker-book-panel')],
  ['Sticker Quest rewards twelve distinct catalog assets',stickerChallenge.match(/reward:'([^']+)'/g)?.length===12&&new Set([...stickerChallenge.matchAll(/reward:'([^']+)'/g)].map(m=>m[1])).size===12],
  ['Sticker Quest inline JavaScript passes syntax validation',(()=>{try{const script=stickerChallenge.match(/<script>\s*([\s\S]*?)<\/script>/);if(!script)return false;new Function(script[1]);return true}catch{return false}})()],
  ['Sticker Quest image delivery requires a valid game ticket and verified catalog originals',commerce.includes('async function serveGameStickers(req:Request)')&&commerce.includes('verifyGameTicket(ticket)')&&commerce.includes('original_verified=eq.true')&&commerce.includes('review_state=eq.qualified')&&commerce.includes('inventory.mime_type!=="image/png"')],
  ['Sticker Quest live launch serves the latest private game source and injects its ticket',commerce.includes('const stickerQuestHtml=')&&commerce.includes('window.PP_STICKER_QUEST_TICKET')&&commerce.includes('html=stickerQuestHtml')],
  ['Sticker Quest completion directs players to the existing private Pop & Peel purchase library',stickerChallenge.includes('Your 12 original Pop & Peel stickers are ready!')&&stickerChallenge.includes('window.PP_STICKER_QUEST_LIBRARY_URL')&&stickerChallenge.includes('Open My Sticker Library')&&stickerChallenge.includes('window.top.location.href=libraryUrl')&&commerce.includes('issuePrivateLibraryToken(data.order_id)')],
  ['Sticker Quest library access is a signed order token and still checks paid order plus non-revoked purchase access',commerce.includes('pop-peel-private-library')&&commerce.includes('resolvePrivateLibraryOrder(d.token)')&&commerce.includes('access_revoked_at=is.null&payment_confirmed_at=not.is.null')],
  ['Existing purchase library combines purchased products with the twelve earned Sticker Quest catalog PNGs',commerce.includes('const questRewards=(games||[]).some')&&commerce.includes('loadStickerQuestCatalog()).map')&&delivery.includes('Your digital order')],
  ['Private purchase library accepts signed game-reward links and downloads reward PNGs through the existing verified R2 delivery',delivery.includes('A-Za-z0-9_-]{16,1200}')&&commerce.includes('questOwned')&&commerce.includes('issueR2Download(req,"pop-peel-originals",objectKey,d.sticker_id+".png")')],
  ['Sticker Quest original PNG responses use ticket-private browser caching and attachment headers',commerce.includes('"Cache-Control":"private, max-age=3600"')&&commerce.includes('Content-Disposition')],
  ['Wedding Guest Quest initializes answer slots for the first word',weddingQuest.includes('placed=Array(wordData[0].answer.length).fill(null)')],
  ['Wedding Guest Quest clears the current word without breaking letter placement',weddingQuest.includes("$('clearWord').onclick=()=>{placed=Array(wordData[wordIndex].answer.length).fill(null);")],
  ['Wedding Guest Quest resets answer slots to the next word length',weddingQuest.includes('placed=wordIndex<wordData.length?Array(wordData[wordIndex].answer.length).fill(null):[]')],
  ['Wedding Guest Quest resets to a playable first word after replay',weddingQuest.includes('function reset(){round=0;score=0;matched=[];selected=null;wordIndex=0;placed=Array(wordData[0].answer.length).fill(null);')],
];
for(const [name,ok] of checks)console.log((ok?'PASS ':'FAIL ')+name);
const failures=checks.filter(([,ok])=>!ok).length;
console.log((checks.length-failures)+'/'+checks.length+' private-game checks passed');
if(failures)process.exitCode=1;

if(!manager.includes('cover:gameCovers[p.sku]')||!manager.includes("'game-sticker-quest':'https://")||!manager.includes('Portada no disponible'))throw new Error('Games Manager must normalize legacy cover paths and report unavailable images');
