// Isolated Cloudflare Pages staging artifact. Never copies the entire public/ directory.
import {cpSync,copyFileSync,existsSync,mkdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
const out='dist-client-bookings';
rmSync(out,{recursive:true,force:true});mkdirSync(out+'/assets',{recursive:true});mkdirSync(out+'/assets/clients/cb-depot',{recursive:true});
for(const f of ['booking-base.css','booking-base.js','booking-smart-welcome.css','booking-smart-welcome.js','booking-template-live.js','booking-template-language.js','cb-depot-experience.js','cb-depot-premium.css'])copyFileSync('public/assets/'+f,out+'/assets/'+f);
cpSync('public/assets/clients/cb-depot',out+'/assets/clients/cb-depot',{recursive:true});
copyFileSync('public/base-booking.html',out+'/base-booking.html');
// The booking template references this image outside the client-specific folder.
const sharedImage='public/assets/images/1200x1200/housekeeper-making-a-bed.jpg';
if(existsSync(sharedImage)){
 mkdirSync(out+'/assets/images/1200x1200',{recursive:true});
 copyFileSync(sharedImage,out+'/assets/images/1200x1200/housekeeper-making-a-bed.jpg');
}
// Publish the existing booking management and legal pages, not placeholder copies.
for(const route of ['booking/return','cb-depot/privacy','cb-depot/terms']){
 mkdirSync(out+'/'+route,{recursive:true});
 copyFileSync('public/'+route+'/index.html',out+'/'+route+'/index.html');
 // Legal pages opened directly must return to CB Depot, not an unkeyed demo.
 if(route.startsWith('cb-depot/')){
  const filename=out+'/'+route+'/index.html';
  const content=readFileSync(filename,'utf8')
   .replaceAll('href="/booking/#cbContact"','href="/cb-depot/#cbContact"')
   .replaceAll('href="/booking/"','href="/cb-depot/"');
  writeFileSync(filename,content);
 }
}
// Stable client-facing link. The booking public key is a public routing identifier,
// never a login token. Keep private preview and owner credentials out of this file.
mkdirSync(out+'/cb-depot',{recursive:true});
const cbDepotBookingKey='05a5f9ae-9b1b-4b1c-9e06-392940e028b1';
writeFileSync(out+'/cb-depot/index.html',`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><title>CB Depot · Book Detailing</title><script>const p=new URLSearchParams(location.search);const u=new URL('/booking/',location.origin);u.searchParams.set('key','${cbDepotBookingKey}');if(p.get('lang')==='es')u.searchParams.set('lang','es');location.replace(u.pathname+u.search+location.hash);<\/script></head><body><p>Opening CB Depot booking page… <a href="/booking/?key=${cbDepotBookingKey}">Continue to CB Depot</a></p></body></html>`);
// Preserve /booking/ links used by CB Depot's policy pages.
mkdirSync(out+'/booking',{recursive:true});
copyFileSync('public/base-booking.html',out+'/booking/index.html');
const fallback="<!doctype html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<meta name=\"robots\" content=\"noindex,nofollow\">\n<meta name=\"referrer\" content=\"no-referrer\">\n<meta name=\"theme-color\" content=\"#FAF8F3\">\n<title>Find your destination · The Launch Era</title>\n<style>\n*{box-sizing:border-box}body{margin:0;background:#FAF8F3;color:#191919;font:16px/1.6 Arial,sans-serif}header{padding:24px clamp(22px,6vw,80px);border-bottom:1px solid #dedbd1;display:flex;justify-content:space-between;align-items:center;gap:16px}.brand{font-size:13px;font-weight:700;letter-spacing:.14em;text-decoration:none;color:inherit}.lang{border:1px solid #b9b5a9;background:transparent;color:inherit;padding:9px 14px;border-radius:99px;cursor:pointer}main{max-width:740px;margin:0 auto;padding:clamp(55px,10vw,125px) 24px}.label{font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:#666}h1{font:400 clamp(42px,8vw,76px)/1.04 Georgia,serif;letter-spacing:-.04em;margin:16px 0}p{max-width:560px;color:#56534e}.actions{display:flex;flex-wrap:wrap;gap:12px;margin:30px 0}.button{display:inline-flex;align-items:center;min-height:50px;padding:12px 20px;border-radius:6px;border:1px solid #191919;color:#191919;text-decoration:none;font-size:14px;font-weight:600}.primary{background:#F2D85B}.secondary{background:white}a:focus-visible,button:focus-visible{outline:3px solid #487998;outline-offset:4px}footer{border-top:1px solid #dedbd1;padding:24px;text-align:center;color:#666;font-size:12px}@media(max-width:480px){.actions{flex-direction:column}.button{justify-content:center}}\n</style>\n</head>\n<body>\n<header><a class=\"brand\" href=\"https://thelaunchera.com/\">THE LAUNCH ERA</a><button class=\"lang\" id=\"language\" type=\"button\" aria-label=\"Change language\">ES</button></header>\n<main><p class=\"label\" id=\"eyebrow\">PRIVATE BOOKING LINKS · SERVICE PORTAL</p><h1 id=\"heading\">Find your destination.</h1><p id=\"description\">This host serves personalized booking pages. If you received a booking link, please use the complete link shared by your service provider. For our creative products, visit the official website.</p><div class=\"actions\"><a class=\"button primary\" id=\"primary\" href=\"https://thelaunchera.com/\">The Launch Era website</a><a class=\"button secondary\" id=\"club\" href=\"https://thelaunchera.com/pop-and-peel/cards/\">Pop &amp; Peel Card Club</a></div><p id=\"note\">This page does not collect personal information or create bookings.</p></main>\n<footer>The Launch Era · Creative Studio</footer>\n<script>\nconst byId=id=>document.getElementById(id);\nconst cardRoute=/^\\/pop-and-peel\\/cards(?:\\/|$)/.test(location.pathname);\nlet es=new URLSearchParams(location.search).get('lang')==='es';\nfunction render(){\n document.documentElement.lang=es?'es':'en';\n byId('language').textContent=es?'EN':'ES';\n byId('eyebrow').textContent=cardRoute?'POP & PEEL · CARD CLUB':es?'ENLACES PRIVADOS · RESERVAS':'PRIVATE BOOKING LINKS · SERVICE PORTAL';\n byId('heading').textContent=cardRoute?(es?'Tu próximo detalle te espera.':'Your next little gift awaits.'):(es?'Encuentra tu destino.':'Find your destination.');\n byId('description').textContent=cardRoute?(es?'Este servidor no contiene el editor de tarjetas. Abre Card Club en el dominio oficial.':'This host does not contain the card editor. Open Card Club on our official website.'):(es?'Este servidor aloja páginas de reservas personalizadas. Utiliza el enlace completo que te compartió tu proveedor. Para nuestros productos creativos, visita el sitio oficial.':'This host serves personalized booking pages. If you received a booking link, please use the complete link shared by your service provider. For our creative products, visit the official website.');\n byId('primary').textContent=es?'Sitio oficial de The Launch Era':'The Launch Era website';\n byId('club').textContent=es?'Abrir Card Club':'Pop & Peel Card Club';\n byId('note').textContent=es?'Esta página no recopila información personal ni crea reservas.':'This page does not collect personal information or create bookings.';\n}\nbyId('language').onclick=()=>{es=!es;render()};render();\n</script></body></html>";
writeFileSync(out+'/index.html',fallback);
writeFileSync(out+'/404.html',fallback);
// An independent Cloudflare Pages project may reuse this exact GitHub repo.
// In THAT project only, set build command to:
// BOOKING_CLIENT=cb-depot node scripts/build-client-bookings-cloudflare.mjs
// This gives cb-depot.pages.dev/ a clean, client-named entry point without
// changing the existing staging host, Command Centers or main website.
if(process.env.BOOKING_CLIENT==='cb-depot'){
 copyFileSync(out+'/cb-depot/index.html',out+'/index.html');
}

writeFileSync(out+'/_headers','/*\n  X-Robots-Tag: noindex, nofollow\n  X-Content-Type-Options: nosniff\n');
console.log('Cloudflare Pages artifact generated at '+out+' ('+(process.env.BOOKING_CLIENT||'shared-staging')+'). Verify origin authorization and independent project domain before sharing.');
