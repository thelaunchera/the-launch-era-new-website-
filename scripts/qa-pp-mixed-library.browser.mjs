// Offline browser contract QA. All network requests intercepted; no live orders or emails.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {rewardIds} from '../public/play/shared/private-game-client.mjs';
const {chromium,webkit}=createRequire(process.env.PP_PLAYWRIGHT_PACKAGE_JSON)('playwright');
const origin='https://thelaunchera.com',worker='https://downloads.thelaunchera.com',legacy='https://ulmjngflopipcradglno.supabase.co',path='/pop-and-peel/download/',token='T'.repeat(43),old='A'.repeat(20)+'.'+'B'.repeat(43);
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a/f8AAAAASUVORK5CYII=','base64');
const card={key:'qa-card',id:'fixture',format:'digital',lang:'en',to:'QA'};
const data={stickers:[{id:'qa-sticker',title:'Purchased sticker',quantity:1}],cards:[card],planners:[{edition:'wellness',format:'full',is_gift:false,title:'Wellness'}],games:[{slug:'game-sticker-quest',title:'Sticker Quest'}],quest_rewards:rewardIds.map(id=>({id,title:id,category:'creator',source_bytes:png.length})),wedding_bundle:true,bonus:{resource_key:'qa',title:'QA bonus',delivery_url:'https://canva.com/qa'},sticker_count:1,other_product_count:4};
for(const [label,engine] of [['Chromium',chromium],['WebKit',webkit]]){
 const browser=await engine.launch();
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},locale:'en-US',acceptDownloads:true});
  const page=await context.newPage();let mode='worker',cardAvailable=false,legacyReads=0,cardReads=0,rewardReads=0,mixedReads=0;const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.route('**/*',async route=>{
   const req=route.request(),u=new URL(req.url());
   if(u.origin===origin){
    if(u.pathname===path)return route.fulfill({contentType:'text/html',body:read('public'+path+'index.html')});
    if(u.pathname===path+'mixed-library-client.mjs')return route.fulfill({contentType:'text/javascript',body:read('public'+u.pathname)});
    if(u.pathname.endsWith('/renderer.js'))return route.fulfill({contentType:'text/javascript',body:'window.PopPeelCards={valid:()=>true,show:(node)=>{node.textContent="Fixture card opened"}};'});
    if(/\.(?:js|mjs)$/.test(u.pathname))return route.fulfill({contentType:'text/javascript',body:''});
    if(/\.(?:png|jpg|svg|webp)$/.test(u.pathname))return route.fulfill({contentType:'image/png',body:png});
    return route.abort();
   }
   const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type'};
   const json=(body,status=200)=>route.fulfill({headers,status,contentType:'application/json',body:JSON.stringify(body)});
   if(req.method()==='OPTIONS'&&[worker,legacy].includes(u.origin))return route.fulfill({headers,status:204});
   if(u.origin===worker){
    assert.equal(req.headers().authorization,'Bearer '+token);assert.ok(!u.href.includes(token));
    if(u.pathname==='/commerce/mixed-library'){mixedReads++;return mode==='denied'?json({error:'not_found'},404):mode==='unavailable'?json({error:'unavailable'},503):mode==='legacy'?json({error:'legacy_required'},404):json(data);}
    if(u.pathname==='/commerce/card-delivery'){cardReads++;return cardAvailable?json({card,share_id:'12345678-1234-4234-8234-123456789abc'}):json({error:'card_customization_unavailable'},409);}
    if(u.pathname==='/commerce/game-rewards'){rewardReads++;assert.ok(rewardIds.includes(u.searchParams.get('sticker')));return route.fulfill({headers,contentType:'image/png',body:png});}
    if(u.pathname==='/commerce/asset')return route.fulfill({headers,contentType:'image/png',body:png});
    return route.abort();
   }
   if(u.origin===legacy&&u.pathname.endsWith('/pop-peel-commerce/download')){
    legacyReads++;const body=req.postDataJSON();assert.equal(body.token,mode==='legacy'?token:old);
    return json(body.card_key?{card}:{stickers:[],cards:[card],planners:[],games:[]});
   }
   return route.abort();
  });
  await page.goto(origin+path+'?lang=en#'+token);
  await page.locator('#questRewards button').last().waitFor({state:'visible'});
  assert.equal(await page.locator('#questRewards button').count(),12);
  assert.equal(await page.locator('#stickers li').count(),1);
  assert.equal(await page.locator('#games a').getAttribute('href'),'/play/sticker-studio-challenge/#purchase='+token);
  assert.equal(await page.locator('#planners article').count(),2);
  assert.equal(await page.locator('#purchaseBonus a').getAttribute('href'),'https://canva.com/qa');
  await page.locator('#questRewards button').first().click();
  await page.waitForFunction(()=>document.querySelector('#questRewards small')?.textContent==='Download ready.');
  assert.equal(rewardReads,1);
  await page.getByRole('button',{name:'Open my card',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('.paid-card-note')?.textContent.includes('open your card'));
  assert.equal(cardReads,1);assert.equal(legacyReads,0);
  cardAvailable=true;
  await page.getByRole('button',{name:'Open my card',exact:true}).click();
  await page.getByText('Fixture card opened').waitFor();
  assert.equal(cardReads,2);assert.equal(legacyReads,0);
  await page.locator('#lang').click();await page.getByRole('heading',{name:'Recompensas de Sticker Quest'}).waitFor();
  for(const invalidMode of ['denied','unavailable']){
   mode=invalidMode;await page.reload();await page.locator('#orderRecovery').waitFor({state:'visible'});
   assert.equal(await page.locator('#questRewards').isVisible(),false);assert.equal(legacyReads,0);
  }
  mode='legacy';await page.reload();await page.getByRole('button',{name:'Open my card',exact:true}).click();
  await page.getByText('Fixture card opened').waitFor();assert.equal(legacyReads,2);assert.equal(cardReads,2);
  mode='historical';const before=mixedReads;
  await page.goto(origin+path+'?lang=en#'+old);await page.reload();await page.getByRole('button',{name:'Open my card',exact:true}).click();
  await page.getByText('Fixture card opened').waitFor();assert.equal(legacyReads,4);assert.equal(mixedReads,before);assert.equal(cardReads,2);
  assert.deepEqual(errors,[]);console.log(label+': mixed library, reward download, language, fail-closed card and legacy routing passed (renderer fixture)');
  await context.close();
 }finally{await browser.close();}
}
