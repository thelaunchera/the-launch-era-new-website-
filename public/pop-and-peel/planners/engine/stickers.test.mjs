import assert from 'node:assert/strict';
import {sampleStickers,createSticker,moveSticker,rotateSticker,scaleSticker} from './everyday-review/stickers.mjs';
assert.equal(sampleStickers.length,15);
assert.equal(new Set(sampleStickers.map(x=>x.id)).size,15);
const e=createSticker('demo-focus','test');
assert.throws(()=>createSticker('private-asset','test'));
assert.deepEqual(moveSticker(e,100,-100,100,100),{...e,x:1,y:0});
assert.equal(rotateSticker({...e,rotation:170},15).rotation,-175);
assert.equal(scaleSticker(e,100).scale,4);
assert.equal(scaleSticker(e,-100).scale,.1);
assert.equal(e.x,.5);
console.log('Sticker model checks passed');

import {editionCollections,collectionFor,vectorPaths} from './edition-sticker-collections.mjs';
import {getSticker,stickersFor} from './everyday-review/stickers.mjs';
const all=Object.values(editionCollections).flat();assert.equal(all.length,120);assert.equal(new Set(all.map(s=>s.id)).size,120);
for(const edition of ['everyday','wellness','creative','money']){const list=collectionFor(edition);assert.equal(list.length,30);assert.equal(stickersFor(edition).length,45);for(const s of list){assert.equal(s.edition,edition);assert.ok(s.en&&s.es);assert.match(s.id,/^[a-z0-9_-]{1,80}$/);assert.match(s.bg,/^#[a-f0-9]{6}$/);assert.ok(['tag','label','linen','stripe','grid','dot'].includes(s.art)||Object.hasOwn(vectorPaths,s.art));assert.equal(getSticker(s.id,edition),s);assert.equal(createSticker(s.id,'fixture',edition).assetId,s.id);for(const other of Object.keys(editionCollections).filter(x=>x!==edition)){assert.equal(getSticker(s.id,other),undefined);assert.throws(()=>createSticker(s.id,'fixture',other))}}}
assert.deepEqual(collectionFor('wedding'),[]);assert.deepEqual(collectionFor('mini'),[]);console.log('120 edition sticker definitions and cross-edition isolation checks passed');
