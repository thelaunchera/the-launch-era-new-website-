import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const routes=['public/website-for-your-business/index.html','public/es/website-for-your-business/index.html'];
const photos={
 en:['hero-jaramillo.svg','automated-crm-en-sharp.png','process-choose-en.png','process-brand-en.png','process-build-en.png','process-launch-en.png'],
 es:['hero-jaramillo.svg','automated-crm-original.jpg','process-choose-original.jpg','process-brand-original.jpg','process-build-original.jpg','process-launch-original.jpg']
};
const css=readFileSync('public/assets/tle-website-official.css','utf8');
const galleryCss=readFileSync('public/assets/tle-gallery-hero-20261107.css','utf8');

const heroMedia=readFileSync('public/assets/tle-offer-gallery-hero-media-20261108.js','utf8');

const cleaningVideo='/experience-cleaning/media/cleaning-hero-20261108.mp4';
const cleaningPoster='/experience-cleaning/media/cleaning-hero-poster-20261108.jpg';
assert.ok(existsSync('public'+cleaningVideo)&&existsSync('public'+cleaningPoster),'Approved cleaning video and matching poster must exist');


assert.ok(heroMedia.includes("'experience-cleaning':['"+cleaningVideo+"','"+cleaningPoster+"']"),'Website offers must reuse the Cleaning demo hero, not a static substitute');

assert.ok(galleryCss.includes('prefers-reduced-motion'),'reduced-motion gallery fallback');
assert.ok(galleryCss.includes('scroll-snap-type:x proximity'),'touch gallery must not trap vertical page scrolling');
assert.match(galleryCss,/width:max-content;\s*min-width:100%;\s*justify-content:flex-start/,'tablet rail must start with the first real project rather than center clipped overflow');
assert.ok(galleryCss.includes('flex:0 0 clamp(235px,27vw,295px)'),'tablet demo covers need independent readable sizing');
assert.ok(galleryCss.includes('touch-action:pan-x pan-y'),'gallery must allow horizontal swipe and native vertical page scroll');
assert.ok(galleryCss.includes('flex:0 0 min(72vw,292px);height:245px'),'phone cards should be slightly larger');
assert.ok(css.includes('max-width:780px'),'phone CTA rules');
assert.ok(css.includes('hero>img'),'hero photo');
for(const [language,paths] of Object.entries(photos))
 for(const filename of paths)
  assert.ok(existsSync('public/assets/website-packages-20261105/'+filename),language+': missing photo '+filename);
for(const r of routes){
 const html=readFileSync(r,'utf8');

 assert.ok(html.includes('data-gg-offer-video'),r+': customer video frame missing');
 assert.ok(html.includes('data-src="'+goldenOfferMovie+'"'),r+': approved Golden Grid film missing');
 assert.ok(html.includes('<img src="'+goldenOfferPoster+'"'),r+': original image fallback missing');
 assert.ok(html.includes('/assets/tle-golden-offer-film-20261109.css?v=2'),r+': Golden Grid styling missing');
 assert.ok(html.includes('/assets/tle-golden-offer-film-20261109.js?v=2'),r+': in-app video playback missing');

 const language=r.includes('/es/')?'es':'en';
 for(const filename of photos[language])assert.ok(html.includes(filename),language+': missing photo '+filename+' at '+r);
 assert.ok(html.includes('class="hero hero-gallery"'),'gallery hero not on '+language);
 assert.match(html, /\/assets\/tle-gallery-hero-20261107\.css\?v=\d+/, 'gallery styles not linked on '+language);
 const gallerySlugs=[];
 assert.doesNotMatch(html,/hero-gallery-card|data-demo=|\/demos\//,'retired demo gallery must not return to official offer');
 for(const filename of photos[language==='es'?'en':'es'].slice(1))
  assert.ok(!html.includes(filename),language+': photo from other language leaked '+filename);
 assert.match(html,/id="website-basic"/);
 if(language==='en')assert.match(html,/<article class="plan" id="website-basic"><img class="plan-photo" src="\/assets\/website-packages-20261105\/hero-jaramillo\.svg"/,'EN Package 1 should feature Jaramillo photo');
 assert.match(html,/id="website-plus"/);
 assert.doesNotMatch(html,/class="app-section"|\/custom-app\/\?lang=|optional-app-original/,'the redundant app offer must be hidden');
 assert.match(html,/\$29/);
 assert.match(html,/\$59/);
 assert.match(html,/\/website-checkout\/\?offer=website-basic&lang=/);
 assert.match(html,/\/website-checkout\/\?offer=website-plus&lang=/);
 assert.doesNotMatch(html,/offer=website-ai-crm/,'retired AI subscription not sold in current package');
 assert.doesNotMatch(html,/<p class="fine" data-key="termsNote">/,'no long pricing disclaimer');
 assert.match(html,/\/terms\.html/);
 assert.doesNotMatch(html,/\/service-checkout\//,'do not route to incomplete legacy checkout');
 assert.ok(html.includes('href="#paquetes"'),'package anchor');
 assert.ok(html.includes('href="#proceso"'),'process anchor');
 assert.ok(html.includes('href="#preguntas"'),'FAQ anchor');
}
console.log('[TLE OFFICIAL LANDING] Independent ES/EN package photos, pricing/checkout preserved, responsive CSS checked');
