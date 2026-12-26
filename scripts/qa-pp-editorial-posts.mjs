import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const js=fs.readFileSync('public/pop-peel-studio/editorial-posts.js','utf8');
const html=fs.readFileSync('public/pop-peel-studio/index.html','utf8');
const ctx={window:{},Map};vm.runInNewContext(js,ctx);
const {templates,defaults,slideTexts,media}=ctx.window.ppEditorialPosts;
assert.equal(templates.length,20);
assert.equal(new Set(templates.map(t=>t.id)).size,20);
for(const t of templates){
 for(const lang of ['en','es']){
  const s=defaults(t,lang);assert.ok(s.headline&&s.sub&&s.caption,t.id+' '+lang);
  assert.ok(slideTexts(s).length>=(s.format==='carousel'?3:1));
  assert.ok(s.palette>=0&&s.palette<6);
 }
}
for(const season of ['January','February','March'])assert.ok(templates.some(t=>t.campaign===season));
assert.equal(new Set(templates.map(t=>t.format)).size,3);
assert.ok(html.includes('editorial-posts.js?v=')&&html.includes('editorial-posts.css?v='));
assert.ok(html.includes('window.ppEditorialPosts.mount')&&html.includes('rows.filter(studioSellable).map(({public_id,title})'));
assert.ok(html.includes("metricool_approve")&&html.includes("Aprobaciones y sincronización"));
assert.ok(!/method:\s*['"](?:POST|PUT|PATCH|DELETE)['"]|XMLHttpRequest|\.sendBeacon\(/.test(js),'editor does not mutate external systems');
assert.ok(js.includes('localStorage.setItem(storageKey')&&js.includes("pp.editorial.v1.'+owner"));
for(const [,src] of media)if(fs.existsSync('public/pop-and-peel/planners/previews'))assert.ok(fs.existsSync('public'+src),'existing brand artwork '+src);
console.log('20 bilingual templates, campaign and format coverage, owner-local drafts, published catalog adapter, existing approvals preserved');
