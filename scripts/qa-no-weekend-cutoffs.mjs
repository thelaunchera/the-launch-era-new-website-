/** Guard public TLE service pages against obsolete weekend purchase cutoffs.
 * No network calls, customer records, checkout changes or bookings.
 * Actual buyer-set calendar weekdays remain available and are intentionally excluded. */
import {strict as assert} from 'node:assert';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {join,relative,sep} from 'node:path';
const root=process.cwd();
const read=path=>readFileSync(join(root,path),'utf8');
function files(path){
 if(!existsSync(join(root,path)))return [];
 return readdirSync(join(root,path),{withFileTypes:true}).flatMap(entry=>{
  const nested=join(path,entry.name);
  return entry.isDirectory()?files(nested):entry.isFile()?[nested.split(sep).join('/')]:[];
 });
}
const marketing=[
 ...files('src/routes').filter(path=>/\.(tsx?|jsx?)$/.test(path)),
 ...files('src/components').filter(path=>/\.(tsx?|jsx?)$/.test(path)),
 ...files('public').filter(path=>/\.html$/.test(path)&&
   !/^public\/(?:command-center|cb-depot|demos)\//.test(path)),
 'public/command-center/buyer-account-preview.html'
];
// Do NOT ban customers selecting "During business hours" for a cleaning.
// That is a valid booking-window preference, not TLE production availability.
const cutoff=/(?:\bclosed\s+(?:on\s+)?saturdays?\b|\bunavailable\s+(?:on\s+)?saturdays?\b|\bno\s+service\s+(?:on\s+)?saturdays?\b|\b(?:saturdays?|weekends?)\s+(?:are\s+)?(?:closed|unavailable|not\s+available)\b|\b(?:orders|purchases|requests|bookings)\s+(?:made\s+)?on\s+saturdays?\s+(?:will\s+be\s+)?(?:processed|handled)\s+(?:on\s+)?monday\b|\bnext business day\b|\bnext working period\b|\bstarting in our next working period\b|\bduring our available working periods\b|\bpróximo día hábil\b|\bsiguiente día hábil\b|\bsábados?\s+(?:cerrado|no disponible)\b|\bno hay servicio los fines de semana\b)/i;
for(const path of marketing){
 const source=read(path);
 assert(!cutoff.test(source),'Outdated weekend/production restriction in marketing: '+path);
}
const pairs=[
 ['src/routes/virtual-assistant.tsx','src/routes/es.virtual-assistant.tsx',
  '/service-checkout/?offer=va&lang=en','/service-checkout/?offer=va&lang=es'],
 ['src/routes/website-automation.tsx','src/routes/es.website-automation.tsx',
  '/service-checkout/?offer=website-automation&lang=en','/service-checkout/?offer=website-automation&lang=es'],
 // WhatsApp is not for sale yet; its preview intentionally has no delivery estimate.
];
for(const [en,es,enLink,esLink] of pairs){
 const enText=read(en),esText=read(es);
 assert(/48.hour|48 hours/i.test(enText),en+' must keep the 48-hour estimate');
 assert(/48 horas/i.test(esText),es+' must keep the 48-hour estimate');
 assert(!/production.{0,160}during business hours/i.test(enText),en+' production should not be limited to office hours');
 assert(!/producci[oó]n.{0,180}(horario laborable|horario laboral)/i.test(esText),es+' production should not be limited to office hours');
 if(enLink)assert(enText.includes(enLink),en+' checkout link changed');
 if(esLink)assert(esText.includes(esLink),es+' checkout link changed');
}
for(const path of ['public/whatsapp-ai-agent/index.html','public/es/whatsapp-ai-agent/index.html']){
 const source=read(path);
 assert(/COMING SOON/.test(source),'WhatsApp preview must clearly say coming soon: '+path);
 assert(!/\$48|\$78|\$14\.99/.test(source),'WhatsApp preview must not advertise unreleased prices: '+path);
}
assert(/Estimated 48(?:-hour| hours).{0,100}(?:review|kickoff).{0,80}(?:confirmation|email)/i.test(read('src/components/editorial-sections.tsx')),'Production estimate and kickoff review must remain visible');
assert(read('src/components/home-sales.tsx').includes('The estimated 48-hour production period starts then.'),'Booking FAQ estimate missing');
const preview=read('public/command-center/buyer-account-preview.html');
assert(preview.includes('Availability · Editable anytime'),'Availability mockup must not imply fixed operating days');
const operational=read('public/command-center/assets/command-center-app.js');
assert(operational.includes("['Sunday','Domingo']") && operational.includes("['Saturday','Sábado']"),'Customer-specific weekly availability editor must stay functional');
console.log('[TLE NO-WEEKEND-CUTOFF QA PASSED] '+marketing.length+' EN/ES public marketing files; 48-hour estimates, service checkouts and editable availability preserved.');
