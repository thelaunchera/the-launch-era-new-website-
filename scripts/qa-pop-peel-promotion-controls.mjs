// Read-only source checks for reusable Pop & Peel promotion controls.
// Run: node scripts/qa-pop-peel-promotion-controls.mjs
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {Script} from 'node:vm';
const root=new URL('../',import.meta.url);
const studio=readFileSync(fileURLToPath(new URL('public/pop-peel-studio/business-tools.js',root)),'utf8');
const html=readFileSync(fileURLToPath(new URL('public/pop-peel-studio/index.html',root)),'utf8');
const routeMap=readFileSync(fileURLToPath(new URL('skills/the-launch-era-qa/ROUTE_MAP.md',root)),'utf8');
const checks=[];
const test=(name,ok)=>checks.push({name,ok:!!ok});
try{new Script(studio,{filename:'business-tools.js'});test('Studio business tools JavaScript parses',true)}catch(e){test('Studio business tools JavaScript parses: '+e.message,false)}
const start=studio.indexOf('async function renderPromotionDesk(run){');
const end=studio.indexOf('\nasync function renderGrowthDesk(run,mode){',start);
const fn=start>=0&&end>start?studio.slice(start,end):'';
test('Promotion desk function is present',!!fn);
test('Bulk activate and pause controls are present',fn.includes("button('Activar todas'")&&fn.includes("button('Pausar todas'"));
test('Bulk controls update every non-archived record only',fn.includes("latest.filter(x=>!x.voided)")&&fn.includes("latest.map(x=>x.voided?x:{...x,status})"));
test('Individual promotion toggle supports active and paused states',fn.includes("x.status==='active'?'paused':'active'"));
test('Archived promotion can be restored without losing its configuration',fn.includes("updatePromotion(x.id,{voided:false,status:'paused'}")&&fn.includes("latest.map(y=>y.id===id?{...y,...patch}:y)"));
test('Restore rejects a duplicate active code',fn.includes("y.id!==id&&!y.voided&&y.code===current.code")&&fn.includes('No se restauró para evitar duplicados'));
test('Archive is reversible and does not delete records',fn.includes("updatePromotion(x.id,{voided:true,status:'paused'}")&&!/delete\s+from|\.delete\(/i.test(fn));
test('New promotions still start as drafts',fn.includes("status:'draft'"));
test('UI clearly warns that checkout discounts are not live',fn.includes('todavía no se aplican al carrito ni a Stripe'));
test('Studio loads the versioned promotion controls script',html.includes('business-tools.js?v=20261202-promotion-controls1'));
test('Route map documents the private Pop & Peel Studio boundary',routeMap.includes('Pop & Peel reusable promotion controls')&&routeMap.includes('Studio management states only'));
for(const x of checks)console.log((x.ok?'PASS ':'FAIL ')+x.name);
console.log(checks.filter(x=>x.ok).length+'/'+checks.length+' checks passed');
if(checks.some(x=>!x.ok))process.exitCode=1;
