// Isolated Cloudflare Pages staging artifact. Never copies the entire public/ directory.
import {cpSync,copyFileSync,existsSync,mkdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
const out='dist-client-bookings';
// The existing Pages project uses this output directory for every branch.
// Give the Studio integration branch its own static preview without copying booking data.
if (process.env.CF_PAGES === '1' &&
    process.env.CF_PAGES_BRANCH === 'integrate/pp-studio-neon-uploads-20261209' &&
    !process.env.BOOKING_CLIENT) {
 rmSync(out, {recursive:true, force:true});
 cpSync('public/pop-peel-studio', out+'/pop-peel-studio', {recursive:true});
 for (const file of [
  'pop-and-peel/assets/studio-favicon.svg',
  'pop-and-peel/assets/logo.svg',
  'pop-and-peel/cards/paper-catalog.js',
  'pop-and-peel/cards/approved-preview-catalog.js',
  'command-center/vendor/supabase-js-v2.57.0.umd.js',
 ]) {
  mkdirSync(out+'/'+file.slice(0,file.lastIndexOf('/')), {recursive:true});
  copyFileSync('public/'+file, out+'/'+file);
 }
 const studio = readFileSync(out+'/pop-peel-studio/index.html','utf8');
 if (!studio.includes('Activate version') || !studio.includes('card-artwork-replacement')) {
  throw new Error('Studio preview is missing the artwork activation interface');
 }
 const loginForm = '<form id="loginform">';
 if (!studio.includes(loginForm)) throw new Error('Studio preview login form missing');
 const previewLogin = '<p>La verificación por correo está disponible en el dominio oficial del Studio.</p><a href="https://thelaunchera.com/pop-peel-studio/">Abrir el Studio oficial</a><form id="loginform" hidden>';
 writeFileSync(out+'/pop-peel-studio/index.html', studio.replace(loginForm, previewLogin));
 writeFileSync(out+'/index.html','<!doctype html><html lang="en"><meta name="robots" content="noindex,nofollow"><title>Pop &amp; Peel Studio Preview</title><a href="/pop-peel-studio/">Open Pop &amp; Peel Studio</a></html>');
 writeFileSync(out+'/_headers','/*\n  X-Robots-Tag: noindex, nofollow\n  X-Content-Type-Options: nosniff\n');
 console.log('Pop & Peel Studio preview generated at '+out);
 process.exit(0);
}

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
writeFileSync(out+'/index.html',"<!doctype html>\n<html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><meta name=\"robots\" content=\"noindex,nofollow\"><meta name=\"theme-color\" content=\"#FAF8F3\"><title>The Launch Era · Find your page</title><style>\n*{box-sizing:border-box}body{margin:0;background:#FAF8F3;color:#191919;font:16px/1.6 Arial,sans-serif;min-height:100svh;display:grid;place-items:center;padding:24px}main{width:min(100%,620px)}header{font-size:12px;letter-spacing:.2em;font-weight:bold;border-bottom:1px solid #d9d5cc;padding-bottom:24px}h1{font:500 clamp(38px,7vw,64px)/1.08 Georgia,serif;margin:28px 0 16px}p{color:#555}nav{display:grid;gap:12px;margin:28px 0}a{display:block;padding:15px 20px;border:1px solid #191919;border-radius:12px;color:inherit;text-decoration:none;font-weight:bold}a:first-child{background:#F2D85B}a:focus-visible,button:focus-visible{outline:3px solid #317AA4;outline-offset:4px}button{float:right;border:1px solid #ccc;background:white;border-radius:20px;padding:8px 14px;cursor:pointer}footer{font-size:12px;color:#666}</style></head><body><main><header>THE LAUNCH ERA <button id=\"language\" type=\"button\" lang=\"es\">Español</button></header><h1 id=\"heading\">Find your next creative moment.</h1><p id=\"intro\">You are visiting our separate service host. Explore the official website or open Card Club directly.</p><nav><a id=\"club\" href=\"https://thelaunchera.com/pop-and-peel/cards/\">Open Card Club</a><a id=\"shop\" href=\"https://thelaunchera.com/pop-and-peel/\">Explore Pop &amp; Peel Studio</a><a id=\"home\" href=\"https://thelaunchera.com/\">The Launch Era website</a></nav><footer id=\"note\">For appointments, please use the personal link shared by your service provider.</footer></main><script>\nconst copy={en:['Find your next creative moment.','You are visiting our separate service host. Explore the official website or open Card Club directly.','Open Card Club','Explore Pop & Peel Studio','The Launch Era website','For appointments, please use the personal link shared by your service provider.'],es:['Encuentra tu próximo momento creativo.','Estás en nuestro servidor independiente de servicios. Visita la web oficial o abre Card Club directamente.','Abrir Card Club','Explorar Pop & Peel Studio','Web de The Launch Era','Para citas, utiliza el enlace personal que te compartió tu proveedor.']};let lang=new URLSearchParams(location.search).get('lang')==='es'?'es':'en';function render(){document.documentElement.lang=lang;['heading','intro','club','shop','home','note'].forEach((id,i)=>document.getElementById(id).textContent=copy[lang][i]);document.getElementById('language').textContent=lang==='en'?'Español':'English';document.getElementById('language').lang=lang==='en'?'es':'en'}document.getElementById('language').onclick=()=>{lang=lang==='en'?'es':'en';render()};render();\n</script></body></html>");
// Unknown routes on this isolated host show the same safe navigation, never a booking tenant.
copyFileSync(out+'/index.html',out+'/404.html');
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
