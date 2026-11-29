import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import vm from 'node:vm';
const read=p=>readFileSync(p,'utf8');
const paths=['supabase/functions/pop-peel-card-extras/index.ts','supabase/functions/pop-peel-commerce/paid-extras.ts','supabase/functions/pop-peel-card-gift/paid-extras.ts'];
const validators=paths.map(p=>{const s=read(p),start=s.indexOf('const accessoryIds:'),end=s.indexOf('\n',s.indexOf('return out;}',start));assert(start>=0&&end>start,p);return s.slice(start,end)});
assert(validators.every(s=>s===validators[0]),'all three services must agree on catalog IDs');
const api=vm.runInNewContext(stripTypeScriptTypes(validators[0])+'\n({ids:accessoryIds,check:checkedAccessories})');
const wax=['royal','princess','classic'].flatMap(cat=>JSON.parse(read('public/pop-and-peel/cards/accessories/wax-'+cat+'.json')).items.map(x=>x.id));
assert.equal(wax.length,25);assert.equal(new Set(wax).size,25);
assert.deepEqual([...api.ids.waxId].sort(),['',...wax].sort());
for(const id of wax){assert.equal(api.check({waxId:id,waxTint:'emerald'}).waxId,id)}
for(const p of api.ids.paperTone){assert.equal(api.check({paperTone:p}).paperTone,p)}
for(const w of api.ids.sealTone){assert.equal(api.check({sealTone:w}).sealTone,w)}
for(const a of api.ids.atelierDesign.filter(Boolean)){assert.equal(api.check({atelierDesign:a,atelierPaper:'navy',atelierSeal:'ruby'}).atelierDesign,a);assert(JSON.parse(read('public/pop-and-peel/cards/envelopes/atelier/'+a+'.json')).closed)}
for(const x of [{waxId:'https://evil.example/x'},{waxId:'classic-fake'},{atelierDesign:'sweet-coquette'},{atelierPaper:'rose'},{waxTint:'emerald'},{paperTone:'url(x)'},{extra:'x'},[]])assert.throws(()=>api.check(x));
const editor=read('public/pop-and-peel/cards/index.html'),extras=read('public/pop-and-peel/cards/extras-preview.js'),renderer=read('public/pop-and-peel/cards/renderer.js');
assert(editor.includes('accessorySaleReady=d.accessories_ready===true')&&editor.includes("await ex.stage(v.key,v.bonusIds,v.format,v.format==='animated'?selectedAccessories():null)"));
assert(extras.includes('Accessory personalization not confirmed')&&extras.includes('return s.accessories||null'));
assert(renderer.includes('await envelopeArt(v,extra)')&&renderer.includes('await paidWaxArt(saved.waxId)')&&renderer.includes('extra.accessories?.paperTone'));
for(const p of paths.slice(1))assert(read(p).includes('accessories:checkedAccessories(s.accessories)'));
console.log('PASS: exact approved catalog IDs, safe validation, stage acknowledgement, paid recipient and export contracts');
