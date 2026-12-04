/**
 * Static bilingual contract after retirement of the public demo gallery.
 * Keeps the localized owner-preview code parseable without republishing archived demos.
 */
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {Script} from 'node:vm';
const file=p=>readFileSync(p,'utf8');
const locale=file('public/assets/tle-demo-locale-20261108.js');
const en=file('public/website-for-your-business/index.html');
const es=file('public/es/website-for-your-business/index.html');
new Script(locale,{filename:'tle-demo-locale-20261108.js'});
for(const [name,html] of [['website EN',en],['website ES',es]]){
 let ix=0;
 for(const match of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)){
  new Script(match[1],{filename:name+' inline script '+(++ix)});
 }
 assert.match(html,/class="owner-experience-visual"/,name+' owner preview missing');
 assert.match(html,/class="owner-admin-visual"/,name+' admin preview missing');
 assert.doesNotMatch(html,/\/demos\/golden-grid|Golden Grid|Havana 19|SOVA|La Vie in Pink/,'retired public demo references must not return');
}
assert.match(locale,/window\.TLELocale=/);
assert.match(locale,/MutationObserver/);
assert.match(locale,/Editar producto/);
assert.match(locale,/Volver a la vista del sitio web/);
assert.match(locale,/DEMOSTRACIÓN INTERACTIVA/);
assert.equal(existsSync('public/demos/index.html'),false,'Public demo gallery must remain retired');
console.log('PASS: bilingual owner preview scripts parse; retired public demo gallery and brand references stay absent.');
