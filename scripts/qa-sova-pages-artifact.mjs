import assert from 'node:assert/strict';
import {readFileSync,existsSync,statSync,readdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
const root=resolve(process.argv[2]||'.output/public');
const demo=join(root,'demos','sova');
const html=readFileSync(join(demo,'index.html'),'utf8');
assert.match(html,/data-tle-one-motion="sova"/);
assert.match(html,/<title>SOVA Headphones<\/title>/);
for(const match of html.matchAll(/\b(?:href|src)=["']([^"']+)["']/g)){
 const url=new URL(match[1],'https://thelaunchera.com/demos/sova/');
 if(url.hostname!=='thelaunchera.com'||url.hash)continue;
 const target=join(root,decodeURIComponent(url.pathname));
 assert.ok(existsSync(target)&&statSync(target).isFile(),'Missing SOVA artifact dependency: '+url.pathname);
}
assert.deepEqual(readdirSync(join(root,'demos')).sort(),['self-love-gym-coach-desk','sova']);
assert.ok(!readFileSync(join(root,'sitemap.xml'),'utf8').includes('/demos/sova/'));
assert.ok(existsSync(join(demo,'resources'))&&existsSync(join(demo,'media')));
console.log('SOVA published artifact: entry, local dependencies, original media and demo isolation verified.');
