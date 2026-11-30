import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync('public/pop-and-peel/cards/index.html','utf8');
const renderer=readFileSync('public/pop-and-peel/cards/renderer.js','utf8');
const section=html.match(/<details id="envelopeOptions"[\s\S]*?<\/details>/)?.[0];
assert.ok(section,'Envelope section exists');
assert.match(section,/id="atelierDesigns"/);
for(const id of ['envelopeColors','sealColors','ppWaxArt','paperSwatch','sealSwatch'])assert.ok(!html.includes('id="'+id+'"'),id+' must not be selectable');
assert.ok(!html.includes('src="/pop-and-peel/cards/wax-picker.js'));
const runtime=html.slice(html.indexOf('const D='));
for(const old of ['PopPeelWax','previewEnv','previewSeal','atelierPaper','atelierSeal','customWaxTint','waxDraft','previewPaletteDraft','envelopeColor','sealColor'])assert.ok(!runtime.includes(old),'Obsolete customization: '+old);
assert.ok(runtime.includes("[bg,'rose','rose'].join('~')"));
assert.ok(runtime.includes('atelierDraft:{id:atelierDesign}'));
assert.ok(renderer.includes('const useOriginal=a.atelier&&!a.customWax&&!a.atelierPaper&&!a.atelierSeal'));
for(const id of ['ivory-lace','royal-romance','botanical-garden','sweet-coquette','french-toile','daisy-sunshine','christmas-wishes']){
 const a=JSON.parse(readFileSync('public/pop-and-peel/cards/envelopes/atelier/'+id+'.json','utf8'));
 assert.equal(a.id,id);
 for(const k of ['closed','seal','back','flap','pocket'])assert.match(a[k],/^data:image\/webp;base64,/);
}
for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(m[1]);
console.log('Original envelope selector, legacy state removal, original assets and JS syntax: PASS');
