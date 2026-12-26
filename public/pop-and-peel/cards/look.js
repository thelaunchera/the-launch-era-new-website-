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
 /* sample card: the same animated envelope a recipient opens */
 const intro=document.querySelector('.intro');if(!intro)return;
 const wrap=document.createElement('div');wrap.className='pc-try';const demo=document.createElement('div');demo.className='stage pc-demo';wrap.append(demo);
 for(const s of ['jstar','butterfly','bowcharm','puppy']){const i=document.createElement('img');i.src=base+s+'.webp';i.alt='';wrap.append(i)}
 const cta=document.createElement('button');cta.type='button';cta.className='pc-cta';cta.onclick=()=>{setDesignPanel(false);$('designs').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})};
 intro.append(wrap,cta);
 const words={en:['Choose my design','Sofia','Another year of you is a gift to me too. Have the sweetest day.','With love, Camila'],es:['Elegir mi diseño','Sofía','Otro año contigo cerca también es un regalo para mí. Que tengas un día precioso.','Con cariño, Camila']};
 let shown='';const play=async()=>{const l=lang==='es'?'es':'en',w=words[l];cta.textContent=w[0];if(shown===l)return;shown=l;
  try{const art=(await loadVintage(l)).birthday;if(!isArt(art)||shown!==l)return;
   await PopPeelCards.show(demo,{id:'vintage-birthday',lang:l,format:'animated',bg:'original~rose~rose',to:w[1],from:w[3],message:w[2]},true,{preview:true,previewArtwork:art,previewExtras:{}});demo.style.background='';
   const scene=demo.querySelector('.pp-card-scene');if(scene){const sync=()=>wrap.classList.toggle('is-open',scene.dataset.state!=='closed');new MutationObserver(sync).observe(scene,{attributes:true,attributeFilter:['data-state']});sync()}
  }catch{shown='';wrap.hidden=true}};
 new MutationObserver(play).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});play();
})();
