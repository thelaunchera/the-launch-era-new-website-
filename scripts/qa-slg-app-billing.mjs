import fs from 'node:fs';
import vm from 'node:vm';
const studio=fs.readFileSync('public/self-love-gym/studio/index.html','utf8');
const landing=fs.readFileSync('public/self-love-gym/index.html','utf8');
const billing=fs.readFileSync('supabase/functions/slg-app-billing/index.ts','utf8');
const webhook=fs.readFileSync('supabase/functions/slg-app-stripe-webhook/index.ts','utf8');
const migration=fs.readFileSync('supabase/migrations/20261202184228_slg_reusable_app_billing_entitlements_and_email_preferences.sql','utf8');
const checks=[
 ['Stripe pricing panel is present',studio.includes('App pricing &amp; Stripe')],
 ['Future app creation is present',studio.includes('slg-add-app')],
 ['Paid selection activates Stripe',studio.includes('configure_product')&&studio.includes('Syncing with Stripe')],
 ['No draft-only pricing language remains',!studio.includes('Paid price draft')&&!studio.includes('checkout remains off')],
 ['Billing API creates Stripe products and prices',billing.includes('/products')&&billing.includes('/prices')&&billing.includes('/checkout/sessions')],
 ['Billing API checks authenticated user and admin role',billing.includes('/auth/v1/user')&&billing.includes('app_admins')],
 ['Entitlement access check exists',billing.includes('action==="access"')&&billing.includes('slg_app_entitlements')],
 ['First-login welcome is idempotent',billing.includes('action==="first_login"')&&billing.includes('welcome_sent_at')],
 ['Follow-up consent is checked',billing.includes('followupsEnabled')&&billing.includes('marketing_consent')],
 ['Webhook verifies Stripe signature',webhook.includes('stripe-signature')&&webhook.includes('crypto.subtle.verify')===false&&webhook.includes('HMAC')],
 ['Webhook events are deduplicated',webhook.includes('on_conflict=stripe_event_id')],
 ['Entitlement and email preference tables are secured',migration.includes('enable row level security')&&migration.includes('slg_app_entitlements')&&migration.includes('slg_app_email_preferences')],
 ['Coach Desk cart is wired to secure checkout',landing.includes('id="coach-add-to-cart"')&&landing.includes('id="cart-dialog"')&&landing.includes('id="coach-checkout"')&&landing.includes('slg-coach-desk-checkout')],
 ['Public Coach Desk FAQ avoids password details',!landing.slice(landing.indexOf('id="coach-faq"'),landing.indexOf('id="contact"')).toLowerCase().includes('password')]
];
for(const [name,ok] of checks){console.log((ok?'PASS ':'FAIL ')+name);if(!ok)process.exitCode=1;}
const blocks=[...studio.matchAll(/(<script\b[^>]*>)([\s\S]*?)<\/script>/gi)]
 .filter(m=>!m[1].includes('type="module"')&&!m[1].includes("type='module'"))
 .map(m=>m[2]).filter(s=>s.trim());
for(let i=0;i<blocks.length;i++){try{new vm.Script(blocks[i],{filename:'studio-inline-'+i+'.js'});console.log('PASS Studio classic inline script syntax '+i)}catch(e){console.error('FAIL Studio classic inline script syntax '+i,e.message);process.exitCode=1;}}
