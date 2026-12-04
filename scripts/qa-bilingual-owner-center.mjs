/**
 * Static bilingual demo contract: reusable Owner Centers, a growing portfolio,
 * Spanish/English navigation and full-price local-only presentation.
 * No network, no real orders, no writes to customer records.
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
const file=p=>readFileSync(p,'utf8');
const library=file('public/demos/index.html');
const locale=file('public/assets/tle-demo-locale-20261108.js');
const en=file('public/website-for-your-business/index.html');
const es=file('public/es/website-for-your-business/index.html');
new Script(locale,{filename:'tle-demo-locale-20261108.js'});
for(const [name,html] of [['library',library],['website EN',en],['website ES',es]]){
 let ix=0;
 for(const match of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)){
  new Script(match[1],{filename:name+' inline script '+(++ix)});
 }
}
assert.match(library,/TLELocale\?\.init\("library"\)/);
assert.match(library,/src="\/assets\/tle-demo-locale-20261108\.js"/);
assert.match(locale,/lang=es enables Spanish/);
assert.match(locale,/query\.get\("lang"\)==="es"/);
assert.match(locale,/window\.TLELocale=/);
assert.match(locale,/MutationObserver/);
assert.match(locale,/Editar producto/);
assert.match(locale,/Volver a la vista del sitio web/);
assert.match(locale,/DEMOSTRACIÓN INTERACTIVA/);
const cards=[...library.matchAll(/<article\b[^>]*data-brand="([^"]+)"[^>]*>[\s\S]*?<\/article>/g)];
assert.ok(cards.length>0,'Public gallery must contain demo cards');
assert.equal(new Set(cards.map(([,brand])=>brand)).size,cards.length,'Every gallery demo needs a unique slug');
for(const slug of ['velmora','sneekiefs','freska','nail-room'])assert.ok(cards.some(([,brand])=>brand===slug),'Missing live demo card: '+slug);

assert.doesNotMatch(library,/<a\b[^>]*href="[^"]*\/demos\/owner-center\//,'Retired owner route must not return');
console.log(`PASS: ${cards.length} unique bilingual portfolio cards`);
