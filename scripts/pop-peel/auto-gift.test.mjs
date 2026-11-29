import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8');
const contacts=read('public/pop-and-peel/cards/gift-contact.js');
test('explicit automatic email opt-in persists, older contact does not authorize',()=>{
 const data=new Map(),sessionStorage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 const sandbox={window:{},sessionStorage,Date};vm.runInNewContext(contacts,sandbox);
 const api=sandbox.window.PopPeelGiftContact,key='12345678-1234-4234-9234-123456789abc';
 assert.equal(api.save(key,{email:'gift@example.invalid'}),true);assert.equal(api.read(key).autoEmail,false);
 assert.equal(api.save(key,{email:'gift@example.invalid',autoEmail:true}),true);assert.equal(api.read(key).autoEmail,true);
 assert.equal(api.normalize({email:'not-email',autoEmail:true}).autoEmail,false);
 api.forget(key);assert.equal(api.read(key).email,'');
});
test('checkout passes recipient outside payment selection and validates matched card',()=>{
 const commerce=read('scripts/pop-peel/auto-gift-commerce/index.ts');
 assert.match(commerce,/keys\.has\(g\.card_key\)/);
 assert.match(commerce,/g\.confirm!==true/);
 assert.match(commerce,/shop_stage_auto_gift/);
 assert.match(commerce,/selection_json:JSON\.stringify\(selection\)/);
 assert.ok(!commerce.includes('selection.auto_gifts'));
 const shop=read('public/pop-and-peel/index.html');
 assert.ok(shop.includes('v?.autoEmail===true'));
 const editor=read('public/pop-and-peel/cards/index.html');
 assert.ok(editor.includes('autoGiftAvailable&&$(\'autoGiftEmail\').checked'));
});
test('worker shares manual delivery ledger idempotency and paid guard',()=>{
 const worker=read('scripts/pop-peel/auto-gift-edge/index.ts');
 assert.ok(worker.includes('"Idempotency-Key":"pp-gift-"+j.share_id'));
 assert.ok(worker.includes('!await paid(j)'));
 assert.ok(worker.includes('access_revoked_at=is.null'));
 assert.ok(worker.includes('is_test=eq.false'));
 const sql=read('scripts/pop-peel/auto-gift-schema.sql');
 assert.match(sql,/enabled boolean not null default false/);
 assert.match(sql,/on conflict do nothing/);
 assert.match(sql,/for update of i skip locked/);
});
