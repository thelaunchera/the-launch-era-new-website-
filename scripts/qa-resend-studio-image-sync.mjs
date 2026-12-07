import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const studio=readFileSync('public/pop-peel-studio/index.html','utf8');
const tools=readFileSync('public/pop-peel-studio/business-tools.js','utf8');
const sender=readFileSync('supabase/functions/pop-peel-email/index.ts','utf8');
const aliases=['pop-peel-postpurchase-day1-en','pop-peel-postpurchase-day1-es','pop-peel-postpurchase-day7-en','pop-peel-postpurchase-day7-es'];
for(const a of aliases){
  assert.ok(tools.includes(a),'Missing original Resend alias '+a);
  assert.ok(sender.includes(a),'Provider whitelist missing '+a);
}
assert.match(studio,/await renderExistingResendTemplateArt\(run\)/,'Email Studio must render existing template editor');
assert.match(tools,/uploadPeelMarketingImage\(selected\)/,'Photos must upload to verified R2');
assert.match(tools,/sync_resend_template_image/,'Studio must use authenticated provider sync');
assert.match(sender,/if\(!await admin\(req\)\)return reply\(\{error:"unauthorized"\},401\);/);
assert.match(sender,/if\(d\.action==="sync_resend_template_image"\)/);
assert.match(sender,/stickerDropImage\(imageUrl\)/,'Provider sync must verify R2 bytes');
assert.match(sender,/resend_template_verification_failed/,'Provider sync must read back published content');
assert.doesNotMatch(sender,/directArt\|\|project\+"\/functions\/v1\/pop-peel-email-art/,'No outgoing email artwork fallback to Supabase');
assert.doesNotMatch(studio,/fallbackArt='https:\/\/ulmjngflopipcradglno\.supabase\.co/,'Studio preview must not rely on Supabase email art');
assert.match(sender,/List-Unsubscribe/,'Unsubscribe functionality must stay present');
assert.match(sender,/Idempotency-Key/,'Resend idempotency must stay present');
assert.match(tools,/pop_peel_sticker_drop_campaign/,'Existing sticker drop remains separate');
console.log('Pop & Peel email Studio R2/Resend contract QA passed; zero real provider calls.');
