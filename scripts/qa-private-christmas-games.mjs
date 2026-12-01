// Read-only checks for games moved out of the public repository into protected R2.
// Run: node scripts/qa-private-christmas-games.mjs
// No network, checkout, email, token, or customer data is used.
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const root=new URL('../',import.meta.url);
const read=path=>readFileSync(fileURLToPath(new URL(path,root)),'utf8');
const shop=read('public/pop-and-peel/index.html');
const delivery=read('public/pop-and-peel/download/index.html');
const studio=read('public/pop-peel-studio/index.html');
const manager=read('public/pop-peel-studio/games-manager.js');
const analytics=read('public/pop-and-peel/analytics.js');
const escapePreview=read('public/play/escape-the-room/index.html');
const stickerChallenge=read('public/play/sticker-studio-challenge/index.html');
const checks=[
  ['games section appears after Freebies',shop.indexOf('id="games"')>shop.indexOf('id="pp-freebies"')],
  ['side drawer links to Christmas games',shop.includes('data-menu-target="games"')&&shop.includes("games:['Christmas games','Juegos de Navidad']")],
  ['desktop navigation links to the same games section in both languages',shop.includes('href="#games" data-pp-en="Christmas games" data-pp-es="Juegos de Navidad"')],
  ['storefront reads live game prices',shop.includes("COMMERCE+'/game-prices'")&&shop.includes('d.checkout_enabled===true')],
  ['both game languages and descriptions are rendered',shop.includes('p.name_en')&&shop.includes('p.name_es')&&shop.includes('p.description_en')&&shop.includes('p.description_es')],
  ['game SKUs persist in the shared cart',shop.includes('games:Array.isArray(v.games)')&&shop.includes('if(!gamesChanged)bag.games=current.games')],
  ['game prices contribute to the displayed total',shop.includes('function gameSubtotal()')&&shop.includes('+gameSubtotal()')],
  ['checkout sends games to server-side mixed checkout',shop.includes('games:[...bag.games]')&&shop.includes('expected_total:cartTotal()')],
  ['game purchase controls and cart removal are present',shop.includes('data-add-game')&&shop.includes('data-remove-game')],
  ['buyer library renders purchased games through private launch URLs',delivery.includes('renderGames()')&&delivery.includes('v.launch_url')&&delivery.includes('game-launch')&&delivery.includes('ticket=')],
  ['paid game HTML is not present in public/games',!existsSync(fileURLToPath(new URL('public/games/missing-christmas-star/index.html',root)))&&!existsSync(fileURLToPath(new URL('public/games/navidad/index.html',root)))],
  ['storefront does not link directly to public paid game source',!shop.includes('src="/games/')&&!shop.includes('href="/games/')],
  ['Studio marks both configured games as ready for sale',manager.includes('LISTOS PARA VENTA')&&manager.includes('salesReady')&&manager.includes('R2 privado')],
  ['Studio creates authenticated private game preview links',manager.includes('game-preview')&&manager.includes('sb.auth.getSession')&&manager.includes('Jugar y probar')&&manager.includes('launchUrl.toString()')],
  ['Studio previews use the real game cover endpoint',manager.includes('game-cover?slug=')],
  ['Studio launches the signed game from the authenticated preview action',manager.includes("sb.auth.getSession()")&&manager.includes("game-preview")&&manager.includes("window.location.assign(launchUrl.toString())")],
  ['Studio extracts only a signed preview ticket and rebuilds the canonical trusted launch route',manager.includes('(!result.url&&!result.ticket)')&&manager.includes('result.ticket')&&manager.includes("searchParams.get('ticket')")&&manager.includes('ticketPattern.test(ticket)')&&manager.includes("new URL('/functions/v1/pop-peel-commerce/game-launch','https://ulmjngflopipcradglno.supabase.co')")&&manager.includes("launchUrl.searchParams.set('ticket',ticket)")],
  ['Studio preview avoids the legacy modal and iframe flow',!manager.includes('dialog.showModal()')&&!manager.includes('frame.src=launchUrl.toString()')&&!manager.includes("frame.src='about:blank'")],
  ['Studio launches in the current tab without popup fallbacks',manager.includes('window.location.assign(launchUrl.toString())')&&!manager.includes('window.open(')],
  ['Storefront game cards render the real cover URLs',shop.includes('pp-game-cover-img')&&shop.includes('p.cover_url')],
  ['Owner opt-out prevents this device from adding traffic',analytics.includes('ppAnalyticsOptOut')&&analytics.includes('pp_owner')],
  ['Studio admin login automatically excludes owner traffic',studio.includes("user=u;try{localStorage.setItem('ppAnalyticsOptOut','1')}catch{}")],
  ['Studio shows today-only traffic and a dated daily archive',studio.includes('pp_analytics_daily_archive')&&studio.includes('Visitas hoy · ET')&&studio.includes('Historial archivado por fecha')],
  ['Studio loads the updated iPhone direct-launch Games Manager script',studio.includes('games-manager.js?v=20261201-ios-game-launch4')],
  ['both branded game routes load first-party analytics',read('public/play/missing-christmas-star/index.html').includes('analytics.js')&&read('public/play/great-christmas-game/index.html').includes('analytics.js')],
  ['game analytics records visits and successful private launches',analytics.includes('game_opened')&&analytics.includes('entity_type:entityType')],
  ['Velvet Manor is published as a free one-room bilingual preview only',escapePreview.includes('FREE PREVIEW')&&escapePreview.includes('VISTA PREVIA GRATIS')&&escapePreview.includes('complete four-room adventure is being prepared')],
  ['Velvet Manor preview loads first-party analytics and emits game events',escapePreview.includes('/pop-and-peel/analytics.js')&&escapePreview.includes('pp-game-opened')&&escapePreview.includes('pp-game-clue-found')&&escapePreview.includes('pp-game-completed')&&analytics.includes('escape-the-room')],
  ['Studio analytics includes the new escape-room product',studio.includes('escape-the-room')&&studio.includes('game.completions')&&studio.includes('Digital games · últimos 30 días')],
  ['Studio reports game views, sessions and successful opens',studio.includes('Digital games · últimos 30 días')&&studio.includes('gameStats')],
  ['Sticker Studio Challenge is linked from the private Games Manager',manager.includes('Sticker Studio Challenge')&&manager.includes('/play/sticker-studio-challenge/')],
  ['Sticker Studio Challenge includes three selectable creative briefs',stickerChallenge.includes('The cozy edit')&&stickerChallenge.includes('The birthday note')&&stickerChallenge.includes('The Sunday reset')&&stickerChallenge.includes('data-level')],
  ['Sticker Studio Challenge supports adding, moving, rotating and removing stickers',stickerChallenge.includes('data-sticker')&&stickerChallenge.includes('pointermove')&&stickerChallenge.includes('rotate-btn')&&stickerChallenge.includes('remove-btn')],
  ['Sticker Studio Challenge enforces its checklist before completing each level',stickerChallenge.includes('goals.length-done')&&stickerChallenge.includes('pp-game-completed')],
  ['Sticker Studio Challenge loads first-party analytics and emits game events',stickerChallenge.includes('/pop-and-peel/analytics.js')&&stickerChallenge.includes('pp-game-opened')&&stickerChallenge.includes('pp-game-completed')&&analytics.includes('sticker-studio-challenge')],
  ['Sticker Studio Challenge is responsive and includes touch-friendly sticker placement',stickerChallenge.includes('@media(max-width:520px)')&&stickerChallenge.includes('touch-action:none')&&stickerChallenge.includes('Tap to add · drag to move')],
  ['Sticker Studio Challenge has undo and redo history controls',stickerChallenge.includes('undo-btn')&&stickerChallenge.includes('redo-btn')&&stickerChallenge.includes('function undo()')&&stickerChallenge.includes('function redo()')],
  ['Sticker Studio Challenge supports duplicate, resize and layer ordering',stickerChallenge.includes('duplicate-btn')&&stickerChallenge.includes('smaller-btn')&&stickerChallenge.includes('larger-btn')&&stickerChallenge.includes('backward-btn')&&stickerChallenge.includes('forward-btn')],
  ['Sticker Studio Challenge exports finished compositions as PNG',stickerChallenge.includes('save-btn')&&stickerChallenge.includes('async function savePNG()')&&stickerChallenge.includes('canvas.toDataURL(\'image/png\')')],
  ['Sticker Studio Challenge warns before clearing a design when switching challenges',stickerChallenge.includes('Switch challenge? Your current page will be cleared.')],
];
for(const [name,ok] of checks)console.log((ok?'PASS ':'FAIL ')+name);
const failures=checks.filter(([,ok])=>!ok).length;
console.log((checks.length-failures)+'/'+checks.length+' private-game checks passed');
if(failures)process.exitCode=1;
