// Private, signed play-test access is issued only to authenticated Studio admins.
(()=>{
'use strict';
const KEY='pop_peel_games_catalog';
const defaults={version:1,currency:'USD',sales_locked:true,access_ready:false,products:[
{id:'missing-christmas-star',sku:'game-missing-christmas-star',name_en:'The Missing Christmas Star',name_es:'La Estrella de Navidad Perdida',description_en:'A cozy illustrated Christmas escape room with four puzzles, clues and a secret final code.',description_es:'Un escape room navideño ilustrado con cuatro acertijos, pistas y un código secreto final.',price_cents:299,published:true,sale_enabled:false,cover:'https://ulmjngflopipcradglno.supabase.co/functions/v1/pop-peel-commerce/game-cover?slug=game-missing-christmas-star&v=20261201-3',access_mode:'protected_pending'},
{id:'great-christmas-game',sku:'game-great-christmas-game',name_en:'The Great Christmas Game',name_es:'El Gran Juego de Navidad',description_en:'A festive digital family board game with dice, turns, surprises and Christmas questions.',description_es:'Un tablero digital familiar con dados, turnos, sorpresas y preguntas navideñas.',price_cents:299,published:true,sale_enabled:false,cover:'/pop-and-peel/assets/great-christmas-game-cover.svg?v=20261201-3',access_mode:'protected_pending'},
{id:'wedding-guest-quest',sku:'game-wedding-guest-quest',name_en:'The Wedding Guest Quest',name_es:'The Wedding Guest Quest',description_en:'A joyful wedding party game with three rounds: Love Story Match, Wedding Word Scramble and Find the Keepsake.',description_es:'Un juego digital para bodas con tres rondas: Love Story Match, Wedding Word Scramble y Find the Keepsake.',price_cents:0,published:false,sale_enabled:false,bundle_only:true,bundle_price_cents:799,bundle_name_en:'THE WEDDING & PARTY COLLECTION',bundle_name_es:'COLECCIÓN DE BODAS Y FIESTAS',cover:'/functions/v1/pop-peel-commerce/game-cover?slug=game-wedding-guest-quest',access_mode:'protected'}
]};
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=String(txt);return n};
const btn=(txt,fn,primary=false)=>{const b=el('button',primary?'primary':'',txt);b.type='button';b.addEventListener('click',fn);return b};
const field=(label,value,type='text')=>{const wrap=el('label','');wrap.append(el('span','',label));const input=el('input');input.type=type;input.value=value??'';if(type==='number'){input.min='0.50';input.max='999.99';input.step='0.01';input.inputMode='decimal'}wrap.append(input);return {wrap,input}};
const toggle=(label,checked,disabled=false)=>{const l=el('label','');l.style.cssText='display:flex;align-items:center;gap:9px;margin:12px 0;font-size:13px';const i=el('input');i.type='checkbox';i.checked=!!checked;i.disabled=disabled;i.style.cssText='width:18px;height:18px;flex:none';l.append(i,el('span','',label));return {wrap:l,input:i}};
window.ppGamesAdmin=async({sb,view,isCurrent})=>{
 const {data,error}=await sb.from('studio_settings').select('value').eq('key',KEY).maybeSingle();
 if(error)throw error;
 const {data:bundleSettings,error:bundleSettingsError}=await sb.from('studio_settings').select('key,value').in('key',['pop_peel_wedding_bundle_asset_verification','pop_peel_wedding_bundle_sales_enabled']);
 if(bundleSettingsError)throw bundleSettingsError;
 const weddingVerification=bundleSettings?.find(x=>x.key==='pop_peel_wedding_bundle_asset_verification')?.value||{};
 const weddingSalesEnabled=bundleSettings?.find(x=>x.key==='pop_peel_wedding_bundle_sales_enabled')?.value===true;
 const weddingTestPassed=weddingVerification.test_order_passed===true;
 const saved=data?.value&&Array.isArray(data.value.products)?data.value:defaults;
 const merged=defaults.products.map(base=>{const stored=saved.products.find(p=>p.id===base.id)||{};const product={...base,...stored,cover:base.cover};if(base.id==='wedding-guest-quest'){Object.assign(product,{bundle_only:true,published:false,sale_enabled:false,price_cents:799,bundle_price_cents:Number(product.bundle_price_cents)||799,access_mode:'protected'});}return product;});const extras=saved.products.filter(p=>!defaults.products.some(base=>base.id===p.id));const cfg={...defaults,...saved,products:[...merged,...extras]};
 if(!isCurrent())return;
 view.replaceChildren();
 const header=el('div','pp-games-hero');header.append(el('div','eyebrow','Pop & Peel · Digital experiences'),el('h1','','Games Manager'),el('p','muted','Administra tus juegos, descripciones y precios desde aquí. Los cambios de precio se guardan en Supabase y se consultan al iniciar el checkout; no necesitas editar enlaces de Stripe.'));view.append(header);
 const salesReady=cfg.access_ready===true&&cfg.sales_locked===false&&cfg.checkout_enabled===true&&cfg.products.some(p=>p.published===true&&p.sale_enabled===true&&p.access_mode==='protected')&&cfg.products.filter(p=>p.sale_enabled===true).every(p=>p.published===true&&p.access_mode==='protected');
 const status=el('div','panel');status.style.cssText=salesReady?'background:#e5f5e9;border-color:#b9dfc4':'background:#fff5d8;border-color:#eadba4';
 status.append(el('strong','',salesReady?'✓ LISTOS PARA VENTA · CHECKOUT ACTIVO':'VENTAS BLOQUEADAS · REVISAR CONFIGURACIÓN'),el('p','muted',salesReady?'Los juegos publicados tienen entrega protegida en R2 verificada y checkout activo. Puedes abrir cada juego desde aquí para jugarlo, revisarlo y preparar mejoras sin exponer los archivos originales.':'El catálogo está configurado, pero falta completar la verificación de publicación y entrega privada antes de habilitar compras.'));
 const connections=el('div','bar');const stripe=document.createElement('a');stripe.href='https://dashboard.stripe.com/';stripe.target='_blank';stripe.rel='noopener noreferrer';stripe.textContent='Abrir Stripe ↗';const make=document.createElement('a');make.href='https://us2.make.com/';make.target='_blank';make.rel='noopener noreferrer';make.textContent='Abrir Make ↗';connections.append(stripe,make);status.append(connections);view.append(status);
 const weddingVerifyPanel=el('div','panel');
 weddingVerifyPanel.style.cssText='margin-top:14px;background:#fff;border-color:#ead6df';
 weddingVerifyPanel.append(el('strong','','WEDDING & PARTY BUNDLE · LIVE STATUS'));
 const weddingStateLine=el('p','muted','Assets: '+(weddingVerification.bundle_components_verified===true?'20 stickers + 2 PDFs (28 pages) + game verified in private R2':'verification pending')+' · No-charge test: '+(weddingTestPassed?'PASSED':'PENDING')+' · Sales: '+(weddingSalesEnabled?'ON':'OFF')+' · Bundle price: USD '+((Number(cfg.products.find(p=>p.id==='wedding-guest-quest')?.bundle_price_cents)||799)/100).toFixed(2));
 weddingVerifyPanel.append(weddingStateLine);
 const weddingPageLink=document.createElement('a');weddingPageLink.href='https://thelaunchera.com/pop-and-peel/planners/';weddingPageLink.target='_blank';weddingPageLink.rel='noopener noreferrer';weddingPageLink.textContent='Open Wedding & Party planner page ↗';weddingPageLink.style.cssText='display:inline-block;margin:4px 0 12px;font-weight:750';weddingVerifyPanel.append(weddingPageLink);
 weddingVerifyPanel.append(el('p','muted','La colección incluye los dos PDFs de 28 páginas, los 20 stickers y Wedding Guest Quest. El juego no se vende por separado. Ejecuta primero la prueba privada sin cobro; las ventas se activan únicamente después de validar la entrega completa.'));
 const weddingVerifyNotice=el('p','muted','Pendiente de verificación desde una sesión de Studio admin.');
 const weddingVerifyButton=btn('Verify Wedding Bundle files',async()=>{
  weddingVerifyButton.disabled=true;weddingVerifyButton.textContent='Verifying private files…';weddingVerifyNotice.textContent='Comprobando PDFs, stickers y juego. No cierres esta pantalla.';
  try{
   const sessionResult=await sb.auth.getSession(),session=sessionResult?.data?.session;
   if(sessionResult?.error||!session?.access_token)throw Error('Tu sesión del Studio expiró. Vuelve a iniciar sesión.');
   const response=await fetch('https://ulmjngflopipcradglno.supabase.co/functions/v1/pop-peel-wedding-bundle-admin',{method:'POST',headers:{'Content-Type':'application/json','apikey':sb.supabaseKey,'Authorization':'Bearer '+session.access_token},body:JSON.stringify({action:'verify-and-copy'}),cache:'no-store'});
   const result=await response.json().catch(()=>({}));
   if(!response.ok||result.ok!==true)throw Error(result.error||('Verification failed (HTTP '+response.status+').'));
   weddingVerifyNotice.className='ok';
   weddingVerifyNotice.textContent='VERIFIED · '+result.sticker_count+' stickers · '+result.planner_files.map(x=>x.edition+' '+x.pages+' pages').join(' · ')+' · Wedding Guest Quest in private R2. Sales remain OFF until the full test order passes.';
   weddingVerifyButton.textContent='Wedding files verified';
  }catch(error){weddingVerifyNotice.className='error';weddingVerifyNotice.textContent=error.message||'Could not verify Wedding files.';weddingVerifyButton.disabled=false;weddingVerifyButton.textContent='Retry Wedding Bundle verification'}
 },true);
 weddingVerifyButton.style.cssText='min-height:48px;padding:13px 20px;border-radius:999px;font-weight:750';
 const weddingTestButton=btn('Run no-charge Wedding bundle test',async()=>{
  weddingTestButton.disabled=true;weddingTestButton.textContent='Creating private test order…';weddingVerifyNotice.className='muted';weddingVerifyNotice.textContent='Creating a test-only order and checking private library access, both PDFs, all 20 stickers and the game. No payment will be taken.';
  try{
   const sessionResult=await sb.auth.getSession(),session=sessionResult?.data?.session;
   if(sessionResult?.error||!session?.access_token)throw Error('Tu sesión del Studio expiró. Vuelve a iniciar sesión.');
   const response=await fetch('https://ulmjngflopipcradglno.supabase.co/functions/v1/pop-peel-wedding-bundle-admin',{method:'POST',headers:{'Content-Type':'application/json','apikey':sb.supabaseKey,'Authorization':'Bearer '+session.access_token},body:JSON.stringify({action:'create-test-order'}),cache:'no-store'});
   const result=await response.json().catch(()=>({}));
   if(!response.ok||result.ok!==true||result.test_only!==true||result.charged!==false||result.sales_enabled!==true||typeof result.email_message_id!=='string'||typeof result.library_url!=='string'||!result.library_url.startsWith('https://thelaunchera.com/pop-and-peel/download/#'))throw Error(result.error||'The private test order did not pass.');
   const link=el('a','button','Open private test library · 20 stickers · 2 PDFs · game');link.href=result.library_url;link.target='_blank';link.rel='noopener noreferrer';link.style.cssText='display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:13px 20px;border-radius:999px;font-weight:750;text-decoration:none;background:#f2d85b;color:#191919;border:1px solid #191919';
   const prior=weddingVerifyPanel.querySelector('[data-wedding-test-link]');prior?.remove();link.dataset.weddingTestLink='true';weddingVerifyPanel.append(link);
   weddingVerifyNotice.className='ok';weddingVerifyNotice.textContent='TEST PASSED · No charge · '+result.sticker_count+' stickers · '+result.planner_files.map(x=>x.edition+' '+x.pages+' pages').join(' · ')+' · Wedding Guest Quest launch verified. Sales ON · the no-charge test verified the private library, both PDFs, all 20 stickers, the game launch and the order email.';
    weddingStateLine.textContent='Assets: verified · No-charge test: PASSED · Sales: ON · Bundle price: USD '+((Number(cfg.products.find(p=>p.id==='wedding-guest-quest')?.bundle_price_cents)||799)/100).toFixed(2);
   weddingTestButton.textContent='Create another test order';
  }catch(error){weddingVerifyNotice.className='error';weddingVerifyNotice.textContent=error.message||'Could not complete the Wedding bundle test.';weddingTestButton.textContent='Retry no-charge test order'}
  finally{weddingTestButton.disabled=false}
 },true);
 weddingTestButton.style.cssText='min-height:48px;padding:13px 20px;border-radius:999px;font-weight:750;margin-top:8px';
 weddingVerifyPanel.append(weddingVerifyButton,weddingTestButton,weddingVerifyNotice);view.append(weddingVerifyPanel);
 const metrics=el('div','metrics');const activeCount=cfg.products.filter(p=>p.published&&p.sale_enabled&&p.access_mode==='protected').length;const minPrice=cfg.products.filter(p=>p.published&&p.sale_enabled).reduce((m,p)=>Math.min(m,p.price_cents),Infinity);for(const [n,label] of [[String(activeCount),'Juegos listos'],[Number.isFinite(minPrice)?'USD '+(minPrice/100).toFixed(2):'—','Precio más bajo'],[salesReady?'ACTIVO':'PAUSADO','Estado de venta'],['R2 privado','Archivos protegidos']]){const m=el('div','metric');m.append(el('strong','',n),el('small','',label));metrics.append(m)}view.append(metrics);
 const grid=el('div','pp-game-library-grid'),inputs=new Map();grid.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:18px;align-items:stretch';
 const creative=el('article','item');creative.style.cssText='padding:18px;border-radius:24px;box-shadow:0 12px 34px rgba(61,37,49,.07);display:flex;flex-direction:column;gap:8px;min-width:0';
 creative.classList.add('pp-sticker-feature');
 const creativeTop=el('div','');creativeTop.style.cssText='display:flex;align-items:center;gap:12px;margin-bottom:12px';
 const creativeMark=el('div','');creativeMark.textContent='✿';creativeMark.className='pp-sticker-mark';creativeMark.style.cssText='width:58px;height:58px;display:grid;place-items:center;border-radius:18px;background:#f8d4e5;color:#e92572;font-size:30px;flex:none';
 const creativeTitle=el('div','');creativeTitle.append(el('span','status','FREE CREATIVE BOARD GAME'),el('h2','','The Sticker Quest'));
 creativeTop.append(creativeMark,creativeTitle);creative.append(creativeTop);
 creative.append(el('p','muted','Roll through three little worlds, solve twelve sticker puzzles, collect keepsakes and fill your sticker book. Find, match, spot patterns and choose the right pieces as you unlock each stop.'));const tags=el('div','pp-sticker-tags');for(const t of ['✦ 3 little worlds','♡ 12 mini puzzles','✿ Collectible stickers'])tags.append(el('span','',t));creative.append(tags);
 const creativeButton=btn('Play The Sticker Quest',async()=>{
  creativeButton.disabled=true;creativeButton.textContent='Preparing preview…';
  try{
   const sessionResult=await sb.auth.getSession();const session=sessionResult?.data?.session;
   if(sessionResult?.error||!session?.access_token)throw Error('Your Studio session expired. Sign in again.');
   const response=await fetch('https://ulmjngflopipcradglno.supabase.co/functions/v1/pop-peel-commerce/game-preview',{method:'POST',headers:{'Content-Type':'application/json','apikey':sb.supabaseKey,'Authorization':'Bearer '+session.access_token},body:JSON.stringify({slug:'game-sticker-quest'}),cache:'no-store'});
   const result=await response.json().catch(()=>({}));if(!response.ok||(!result.url&&!result.ticket))throw Error(result.error||('Could not prepare the game (HTTP '+response.status+').'));
   const previewUrl=typeof result.url==='string'?result.url:'';let ticket=typeof result.ticket==='string'?result.ticket:'';
   if(!ticket&&previewUrl){try{ticket=new URL(previewUrl,'https://ulmjngflopipcradglno.supabase.co').searchParams.get('ticket')||''}catch{}}
   if(!/^[A-Za-z0-9_-]{20,1200}\.[A-Za-z0-9_-]{20,100}$/.test(ticket))throw Error('Secure preview access was not returned. Try again.');
   const launchUrl=new URL('/functions/v1/pop-peel-commerce/game-launch','https://ulmjngflopipcradglno.supabase.co');launchUrl.searchParams.set('ticket',ticket);window.location.assign(launchUrl.toString());
  }catch(error){previewNotice.textContent=error.message||'Could not open the game.';previewNotice.className='error';creativeButton.disabled=false;creativeButton.textContent='Play The Sticker Quest'}
 },true);
 creativeButton.style.cssText='width:100%;margin-top:8px';creative.append(creativeButton);
 creative.append(el('p','muted','Free to play · 3 worlds · 12 puzzles · Sticker collection'));grid.append(creative);
 for(const product of cfg.products){
  const card=el('article','item pp-game-tile');card.style.cssText='padding:18px;border-radius:24px;box-shadow:0 12px 34px rgba(61,37,49,.07);display:flex;flex-direction:column;gap:8px;min-width:0';const top=el('div','');top.style.cssText='display:flex;align-items:center;gap:14px;margin-bottom:10px';
  const img=el('img','');img.src=product.cover||("https://ulmjngflopipcradglno.supabase.co/functions/v1/pop-peel-commerce/game-cover?slug="+encodeURIComponent(product.sku));img.alt=(product.name_en||'Game')+' cover';img.loading='lazy';img.decoding='async';img.style.cssText='display:block;width:144px;height:108px;object-fit:cover;object-position:center;border-radius:16px;background:#f5eee7;box-shadow:0 8px 20px rgba(0,0,0,.08);flex:none';img.onerror=()=>{img.onerror=null;img.src="https://ulmjngflopipcradglno.supabase.co/functions/v1/pop-peel-commerce/game-cover?slug="+encodeURIComponent(product.sku);};top.append(img);
  const title=el('div','');title.append(el('span','status','DIGITAL GAME'),el('h2','',product.name_en));title.querySelector('h2').style.cssText='font-size:clamp(19px,2vw,25px);line-height:1.12;margin:4px 0 0';top.append(title);card.append(top);
  const f={};
  for(const [k,label] of [['name_en','Nombre · English'],['name_es','Nombre · Español'],['description_en','Descripción · English'],['description_es','Descripción · Español']]){f[k]=field(label,product[k]);if(k.startsWith('description'))f[k].input.style.minHeight='64px';card.append(f[k].wrap)}
  if(product.bundle_only===true){
   f.bundlePrice=field('Bundle price · USD',((Number(product.bundle_price_cents)||799)/100).toFixed(2),'number');card.append(f.bundlePrice.wrap);
   card.append(el('p','muted','INCLUDED IN THE WEDDING & PARTY COLLECTION. This game is not sold separately.'));
  }
  else{
   f.price=field('Precio · USD',((Number(product.price_cents)||299)/100).toFixed(2),'number');card.append(f.price.wrap);
   f.published=toggle('Mostrar en la sección Games del website',product.published!==false);card.append(f.published.wrap);
   f.sale=toggle('Permitir compras',product.sale_enabled===true,cfg.access_ready!==true);card.append(f.sale.wrap);
   card.append(el('p',salesReady?'ok':'muted',salesReady?'LISTO PARA VENTA · USD '+(product.price_cents/100).toFixed(2)+' · Acceso privado protegido.':'La venta está pausada hasta completar las verificaciones de publicación y entrega.'));
  }
  const previewActions=el('div','bar');previewActions.style.cssText='margin:12px 0 0;gap:8px';
  const previewNotice=el('span','studio-mini');
  const previewBtn=btn('▶ Jugar y probar',async()=>{
   previewBtn.disabled=true;previewBtn.textContent='Preparando juego…';
   try{
    const sessionResult=await sb.auth.getSession();const session=sessionResult?.data?.session;
    if(sessionResult?.error||!session?.access_token)throw Error('Tu sesión del Studio expiró. Vuelve a iniciar sesión.');
    const response=await fetch('https://ulmjngflopipcradglno.supabase.co/functions/v1/pop-peel-commerce/game-preview',{method:'POST',headers:{'Content-Type':'application/json','apikey':sb.supabaseKey,'Authorization':'Bearer '+session.access_token},body:JSON.stringify({slug:product.sku}),cache:'no-store'});
    const result=await response.json().catch(()=>({}));if(!response.ok||(!result.url&&!result.ticket))throw Error(result.error||('No se pudo preparar el juego (HTTP '+response.status+').'));
    // Only trust the signed ticket returned by the authenticated preview endpoint.
    // Rebuild the destination on our fixed Supabase origin so URL formatting/host
    // differences in the Edge response cannot block a valid preview on iOS Safari.
    const previewUrl=typeof result.url==='string'?result.url:'';
    let ticket=typeof result.ticket==='string'?result.ticket:'';
    if(!ticket&&previewUrl){try{ticket=new URL(previewUrl,'https://ulmjngflopipcradglno.supabase.co').searchParams.get('ticket')||''}catch{}}
    const ticketPattern=/^[A-Za-z0-9_-]{20,1200}\.[A-Za-z0-9_-]{20,100}$/;
    if(!ticketPattern.test(ticket))throw Error(result.error||'No se recibió un acceso seguro para abrir el juego. Vuelve a intentarlo.');
    const launchUrl=new URL('/functions/v1/pop-peel-commerce/game-launch','https://ulmjngflopipcradglno.supabase.co');
    launchUrl.searchParams.set('ticket',ticket);
    previewNotice.textContent='Abriendo el juego…';previewNotice.className='studio-mini';
    // Navigate directly from the user-initiated action. Avoid iOS popup and nested dialog/iframe failures.
    window.location.assign(launchUrl.toString());
   }catch(error){previewNotice.textContent=error.message||'No se pudo abrir el juego.';previewNotice.className='error';previewBtn.disabled=false;previewBtn.textContent='▶ Jugar y probar'}
  },true);
  previewBtn.style.cssText='min-height:48px;padding:13px 20px;border-radius:999px;font-weight:750';previewActions.append(previewBtn,previewNotice);card.append(previewActions);
  inputs.set(product.id,f);grid.append(card);
 }
 view.append(grid);
const installGuide=el('section','panel');installGuide.style.cssText='margin-top:22px;padding:clamp(18px,3vw,26px);border-radius:22px;background:#fff;border:1px solid #e8e1dc';
installGuide.append(el('div','eyebrow','TAKE THE GAME WITH YOU'),el('h2','','Add a game to your Home Screen'),el('p','muted','Open the game first, then follow the steps for your device. This creates a shortcut so you can return to the game like an app.'));
const installGrid=el('div','grid');installGrid.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr));gap:14px';
const ios=el('div','');ios.style.cssText='padding:16px;border-radius:18px;background:#f8f3ef';ios.append(el('strong','','iPhone or iPad · Safari'),el('p','muted','1. Open the game in Safari. 2. Tap Share (square with an arrow). 3. Scroll and choose “Add to Home Screen”. 4. Tap Add.'));
const android=el('div','');android.style.cssText='padding:16px;border-radius:18px;background:#f0f5f2';android.append(el('strong','','Android · Chrome'),el('p','muted','1. Open the game in Chrome. 2. Tap the three dots. 3. Choose “Add to Home screen” or “Install app”. 4. Confirm.'));
installGrid.append(ios,android);installGuide.append(installGrid,el('p','muted','The shortcut opens the online game, so an internet connection is still needed.'));view.append(installGuide);
 const save=btn('Guardar catálogo y precios',async()=>{
  save.disabled=true;try{
   const products=cfg.products.map(p=>{const f=inputs.get(p.id),bundleOnly=p.bundle_only===true,price=bundleOnly?0:Number(f.price?.input.value),bundlePrice=bundleOnly?Number(f.bundlePrice.input.value):null;if(!bundleOnly&&(!Number.isFinite(price)||price<0.5||price>999.99))throw Error('Cada precio debe estar entre $0.50 y $999.99.');if(bundleOnly&&(!Number.isFinite(bundlePrice)||bundlePrice<0.5||bundlePrice>999.99))throw Error('El precio del bundle debe estar entre $0.50 y $999.99.');return {...p,name_en:f.name_en.input.value.trim(),name_es:f.name_es.input.value.trim(),description_en:f.description_en.input.value.trim(),description_es:f.description_es.input.value.trim(),price_cents:bundleOnly?0:Math.round(price*100),bundle_price_cents:bundleOnly?Math.round(bundlePrice*100):p.bundle_price_cents,published:bundleOnly?false:f.published.input.checked,sale_enabled:bundleOnly?false:cfg.access_ready===true?f.sale.input.checked:false,access_mode:cfg.access_ready===true?'protected':'protected_pending'}});
   if(products.some(p=>!p.name_en||!p.name_es||!p.description_en||!p.description_es))throw Error('Completa los nombres y descripciones en ambos idiomas.');
   const live=cfg.access_ready===true&&products.some(p=>p.sale_enabled);const value={...cfg,version:1,currency:'USD',sales_locked:!live,access_ready:cfg.access_ready===true,checkout_enabled:live,products,updated_at:new Date().toISOString()};
   const {error}=await sb.from('studio_settings').upsert({key:KEY,value},{onConflict:'key'});if(error)throw error;
   notice.textContent='Catálogo y precios guardados. Los cambios se aplicaron al catálogo. El checkout solo se activa cuando la entrega privada está verificada.';notice.className='ok';
  }catch(e){notice.textContent=e.message||'No se pudo guardar.';notice.className='error'}finally{save.disabled=false}
 },true);
 const actions=el('div','bar');actions.append(save);const notice=el('div','');notice.id='games-manager-notice';actions.append(notice);view.append(actions);
 if(window.ppGamesCatalogChannel)sb.removeChannel(window.ppGamesCatalogChannel);
 window.ppGamesCatalogChannel=sb.channel('pp-games-catalog-live-sync').on('postgres_changes',{event:'*',schema:'public',table:'studio_settings'},payload=>{
  const key=payload?.new?.key||payload?.old?.key;
  if([KEY,'pop_peel_wedding_bundle_asset_verification','pop_peel_wedding_bundle_sales_enabled'].includes(key)&&isCurrent()&&!(['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))){
   window.ppGamesAdmin({sb,view,isCurrent}).catch(error=>{if(isCurrent())notice.textContent=error.message||'Could not refresh live catalog.'});
  }
 }).subscribe();
};
})();