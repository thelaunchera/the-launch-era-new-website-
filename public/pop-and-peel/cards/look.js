/* Card Club look: dresses the existing category buttons and shows one working sample card. Reads page state; never writes cart, prices or drafts. */
(()=>{
 const base='/pop-and-peel/cards/look/',$=id=>document.getElementById(id);
 const paper={all:'marfil',love:'rosa',birthday:'mantequilla',friendship:'cielo',thanks:'salvia',encourage:'lila',baby:'cielo',graduation:'marino',royal:'vino',anniversary:'frambuesa',invitation:'noche',invitations:'noche',wedding:'salvia',mother:'rosa',housewarming:'mantequilla'},dark=new Set(['marino','vino','noche','frambuesa']);
 const tabs=$('tabs'),isArt=s=>typeof s==='string'&&s.startsWith('data:image/jpeg;base64,');
 const sample=(c,l,data)=>{const own=availableDesigns(l).filter(d=>c==='all'||d.cat===c);const lead={love:'-03',all:'swans'}[c],list=lead?[...own].sort((a,b)=>Number(b.id.endsWith(lead))-Number(a.id.endsWith(lead))):own;return list.map(d=>data[d.id.slice(8)]).find(isArt)};
 let run=0;const dress=async()=>{const n=++run,l=lang,buttons=[...tabs.querySelectorAll('[data-filter]')];
  for(const b of buttons){const p=paper[b.dataset.filter]||'rosa';b.style.backgroundImage='url('+base+p+'.webp)';b.classList.toggle('pc-dark',dark.has(p))}
  try{const data=await loadVintage(l);if(n!==run||l!==lang)return;for(const b of buttons){const src=sample(b.dataset.filter,l,data);if(!src||b.querySelector('img'))continue;const i=document.createElement('img');i.src=src;i.alt='';i.width=420;i.height=591;i.decoding='async';b.append(i)}}catch{}};
 if(tabs){new MutationObserver(dress).observe(tabs,{childList:true});dress()}
 /* picture on the "Card" view button follows the chosen design */
 const formats=$('formats'),picture=()=>{const i=formats.querySelector('.pp-format-art img');if(i&&!i.hidden&&i.src)$('editor').style.setProperty('--pc-art','url("'+i.src+'")')};
 if(formats){new MutationObserver(picture).observe(formats,{childList:true,subtree:true,attributes:true,attributeFilter:['src','hidden']});picture()}
 /* envelopes: photos of the real designs, shown under the preview when "Envelope" is open */
 const envelopes=$('atelierDesigns'),envBtn=$('envBtn'),stage=$('stage');
 if(envelopes&&envBtn&&stage){
  const photo=id=>id?'/pop-and-peel/cards/envelopes/atelier/thumbs/'+id+'.webp':base+'sobre-clasico.webp',rail=document.createElement('div');rail.id='pcEnvelopes';rail.setAttribute('role','group');rail.setAttribute('aria-labelledby','envelopeHeading');stage.after(rail);
  let drawn='';const sync=()=>{const list=[...envelopes.querySelectorAll('[data-atelier]')],key=lang+list.map(b=>b.dataset.atelier).join();
   if(key!==drawn){drawn=key;rail.replaceChildren(...list.map(b=>{const n=document.createElement('button'),i=document.createElement('img'),t=document.createElement('span'),id=b.dataset.atelier;n.type='button';n.dataset.pcEnvelope=id;i.alt='';i.width=480;i.height=346;i.decoding='async';i.src=photo(id);i.onerror=()=>{i.onerror=null;const own=envelopes.querySelector('[data-atelier="'+id+'"] img');if(own)i.src=own.src};t.textContent=b.lastElementChild.textContent;n.append(i,t);n.onclick=()=>{const own=[...envelopes.children].find(x=>x.dataset.atelier===id);if(own)own.click()};return n}))}
   for(const n of rail.children){const on=list.some(b=>b.dataset.atelier===n.dataset.pcEnvelope&&b.getAttribute('aria-pressed')==='true');n.setAttribute('aria-pressed',String(on));if(on)$('editor').style.setProperty('--pc-envelope','url("'+photo(n.dataset.pcEnvelope)+'")')}
   rail.hidden=envBtn.hidden||envBtn.getAttribute('aria-pressed')!=='true'};
  new MutationObserver(sync).observe(envelopes,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-pressed']});new MutationObserver(sync).observe(envBtn,{attributes:true,attributeFilter:['aria-pressed','hidden']});sync();$('envelopeOptions').open=true;
 }
 /* one step at a time: groups the existing editor sections, never moves or resets their values */
 const editor=$('editor'),settings=editor&&editor.querySelector('.panel:not(.previewpanel)'),tools=$('ppEasyTools');
 if(settings&&tools){
  const stepOf={ppFormatChoice:2,ppEasyMessageAnchor:3,backgrounds:4,envelopeOptions:4,ppFrontSettings:4,ppCardExtras:4,ppOwnCoverControls:4,ppLayers:4},always=new Set(['ppEasyTools','notice']);
  const text={en:{2:['Format',''],3:['Message','Write your message'],4:['Decorate','Decorate your card'],5:['Send','Ready to send'],next:'Next: ',back:'Back',nav:'Card steps'},es:{2:['Formato',''],3:['Mensaje','Escribe tu mensaje'],4:['Decora','Decora tu tarjeta'],5:['Enviar','Lista para enviar'],next:'Siguiente: ',back:'Anterior',nav:'Pasos de la tarjeta'}};
  const make=(tag,cls)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(tag==='button')n.type='button';return n};
  let step=2;const nav=make('nav','pc-steps'),title=make('h3','pc-step-title'),foot=make('div','pc-step-foot'),back=make('button','pc-back'),next=make('button','pc-next');
  const tabsFor=[2,3,4,5].map(n=>{const b=make('button');b.dataset.pcStep=n;b.append(make('b'),make('span'));b.firstChild.textContent=n;b.onclick=()=>show(n,true);nav.append(b);return b});
  tools.prepend(nav);tools.after(title);foot.append(back,next);settings.append(foot);always.add(tools);
  back.onclick=()=>show(step-1,true);next.onclick=()=>show(step+1,true);
  const words=()=>{const t=text[lang==='es'?'es':'en'];nav.setAttribute('aria-label',t.nav);tabsFor.forEach(b=>b.lastChild.textContent=t[b.dataset.pcStep][0]);title.textContent=t[step][1];title.hidden=!t[step][1];back.textContent=t.back;next.textContent=step<5?t.next+t[step+1][0]:''};
  const paint=()=>{for(const n of settings.children){if(n===title||n===foot||always.has(n.id))continue;n.classList.toggle('pc-off',(stepOf[n.id]||5)!==step)}};
  function show(n,move){step=Math.min(5,Math.max(2,n));settings.dataset.pcStep=step;paint();words();tabsFor.forEach(b=>{const on=Number(b.dataset.pcStep)===step;if(on)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')});back.hidden=step===2;foot.hidden=step===5;
   if(!move)return;const view=$(step===3?'ppBackBtn':'frontBtn');if(view&&!view.hidden)view.click();
   if(tools.getBoundingClientRect().top<90||settings.getBoundingClientRect().top>innerHeight*.75)Element.prototype.scrollIntoView.call(settings,{block:'start',behavior:'auto'})}
  /* the page already scrolls to a section when something needs attention: open its step first */
  for(const n of settings.children){if(n===title||n===foot||always.has(n.id)||n.classList.contains('pp-step-label'))continue;n.scrollIntoView=function(o){show(stepOf[n.id]||5);Element.prototype.scrollIntoView.call(n,o)}}
  $('ppFrontSettings').open=false;
  new MutationObserver(paint).observe(settings,{childList:true});new MutationObserver(words).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});show(2);
 }
 /* sample card: the same animated envelope a recipient opens */
 const intro=document.querySelector('.intro');if(!intro)return;
 const wrap=document.createElement('div');wrap.className='pc-try';const demo=document.createElement('div');demo.className='stage pc-demo';wrap.append(demo);
 const cta=document.createElement('button');cta.type='button';cta.className='pc-cta';cta.onclick=()=>{setDesignPanel(false);$('designs').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})};
 intro.append(wrap,cta);
 const words={en:['Choose my design','Sofia','Another year of you is a gift to me too. Have the sweetest day.','With love, Camila'],es:['Elegir mi diseño','Sofía','Otro año contigo cerca también es un regalo para mí. Que tengas un día precioso.','Con cariño, Camila']};
 let shown='';const play=async()=>{const l=lang==='es'?'es':'en',w=words[l];cta.textContent=w[0];if(shown===l)return;shown=l;
  try{const art=(await loadVintage(l)).birthday;if(!isArt(art)||shown!==l)return;
   await PopPeelCards.show(demo,{id:'vintage-birthday',lang:l,format:'animated',bg:'original~rose~rose',to:w[1],from:w[3],message:w[2]},true,{preview:true,previewArtwork:art,previewExtras:{}});demo.style.background='';
  }catch{shown='';wrap.hidden=true}};
 new MutationObserver(play).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});play();
})();
/* The peel card: its own editor lives at /cards/peel/. Shown only while it is on sale; ?peel=1 lets the owner look before that. */
(()=>{
 const intro=document.querySelector('main .intro');if(!intro)return;
 const list=[['cumple','rosa','heartcake','Birthday','Cumpleaños'],['boda','salvia','ringbox','Wedding','Boda'],['baby','cielo','caballo','Baby shower','Baby shower'],['genero','mantequilla','globo','Gender reveal','Gender reveal'],['navidad','vino','campanas','Christmas','Navidad'],['nuevo','noche','disco','New Year','Año Nuevo'],['quince','lila','perfume','Quinceañera','Quinceañera'],['grado','marino','birrete','Graduation','Graduación']];
 const box=document.createElement('section');box.id='pcPeel';box.hidden=true;box.setAttribute('aria-labelledby','pcPeelTitle');
 box.innerHTML='<div class="pc-peel-head"><h2 id="pcPeelTitle"></h2><p></p><strong></strong></div><div class="pc-peel-row"></div>';intro.after(box);
 const row=box.lastChild,[title,line,cost]=box.firstChild.children;
 row.append(...list.map(([k,p,s])=>{const a=document.createElement('a'),i=document.createElement('img'),b=document.createElement('b');a.dataset.occ=k;a.style.backgroundImage='url(/pop-and-peel/cards/peel/img/t/'+p+'.webp)';if(['vino','noche','marino'].includes(p))a.className='pc-dark';i.src='/pop-and-peel/cards/peel/img/s/'+s+'.webp';i.alt='';i.loading='lazy';i.decoding='async';a.append(b,i);return a}));
 const draw=()=>{const es=lang==='es',peek=new URLSearchParams(location.search).get('peel')==='1';box.hidden=ppPeelPrice===null&&!peek;if(box.hidden)return;
  title.textContent=es?'La tarjeta que se despega':'The card you peel open';line.textContent=es?'Despega la portada, descubre los mensajes escondidos y lee la carta.':'Peel off the cover, find the hidden messages and read the letter.';cost.textContent=ppPeelPrice===null?(es?'Próximamente':'Coming soon'):usd(ppPeelPrice);
  [...row.children].forEach((a,n)=>{a.firstChild.textContent=list[n][es?4:3];a.href='/pop-and-peel/cards/peel/?lang='+(es?'es':'en')+'&occ='+list[n][0]})};
 document.addEventListener('pp-card-prices',draw);new MutationObserver(draw).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});draw();
})();
