import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {getPrivatePlannerFile} from '../public/pop-and-peel/download/planner-file-client.mjs';
const token='X'.repeat(43),legacy='a'.repeat(20)+'.'+'b'.repeat(43);
const worker='https://downloads.thelaunchera.com/commerce/planner-file';
const old='https://ulmjngflopipcradglno.supabase.co/functions/v1/pop-peel-commerce/download';
const signed='https://ulmjngflopipcradglno.supabase.co/functions/v1/pop-peel-commerce/?download=fixture';
const blob=(mime)=>new Response(new Blob(['fixture'],{type:mime}));
const reply=(body,status=200)=>Response.json(body,{status});
function fake(responses){
 const calls=[];
 return {calls,fetcher:async(url,opts)=>{calls.push({url,opts});assert.ok(responses.length,'unexpected fallback/request');const value=responses.shift();if(value instanceof Error)throw value;return value;}};
}
test('all 18 supported filenames use Worker bearer auth, no token in URL',async()=>{
 const names=['wedding-party-planner-digital.pdf','wedding-party-planner-printable.pdf'];
 for(const e of ['everyday','wellness','creative','money'])for(const l of ['en','es'])names.push(e+'_planner_'+l+'.pdf',e+'_stickers_'+l+'.png');
 for(const name of names){
  const mime=name.endsWith('.pdf')?'application/pdf':'image/png';
  const f=fake([blob(mime)]);
  assert.equal((await getPrivatePlannerFile(name,token,f.fetcher)).type,mime);
  assert.equal(f.calls.length,1);
  assert.equal(f.calls[0].url,worker+'?file='+name);
  assert.equal(f.calls[0].opts.headers.Authorization,'Bearer '+token);
  assert.equal(f.calls[0].opts.credentials,'omit');
  assert.equal(f.calls[0].opts.redirect,'error');
 }
});
test('explicit legacy classification and old signed tickets preserve legacy delivery',async()=>{
 for(const t of [token,legacy]){
  const f=fake([...(t===token?[reply({error:'legacy_required'},404)]:[]),reply({url:signed}),blob('application/pdf')]);
  assert.equal((await getPrivatePlannerFile('everyday_planner_en.pdf',t,f.fetcher)).type,'application/pdf');
  assert.equal(f.calls.length,t===token?3:2);
  const post=f.calls.find(c=>c.url===old);
  assert.deepEqual(JSON.parse(post.opts.body),{token:t,planner_file:'everyday_planner_en.pdf'});
 }
});
test('denials, transport errors and unexpected bodies never trigger fallback',async()=>{
 for(const response of [reply({error:'not_found'},404),reply({error:'legacy_required',extra:true},404),reply({error:'authorization_required'},401),reply({error:'unavailable'},503),reply({error:'legacy_required'},500),new Error('network'),blob('text/html'),new Response(null,{headers:{'Content-Type':'application/pdf'}})]){
  const f=fake([response]);await assert.rejects(getPrivatePlannerFile('everyday_planner_en.pdf',token,f.fetcher));assert.equal(f.calls.length,1);
 }
});
test('invalid filenames/tokens and external signed links are rejected',async()=>{
 const f=fake([]);await assert.rejects(getPrivatePlannerFile('../test.pdf',token,f.fetcher));await assert.rejects(getPrivatePlannerFile('everyday_planner_en.pdf','bad',f.fetcher));assert.equal(f.calls.length,0);
 const g=fake([reply({url:'https://invalid.example/?download=fixture'})]);await assert.rejects(getPrivatePlannerFile('everyday_planner_en.pdf',legacy,g.fetcher));assert.equal(g.calls.length,1);
});
test('both buyer button paths call the private client; legacy checkout and card code untouched by this check',()=>{
 const html=readFileSync(new URL('../public/pop-and-peel/download/index.html',import.meta.url),'utf8');
 assert.match(html,/save\(await getPlannerFile\(name\),name\)/);
 assert.match(html,/save\(await getPlannerFile\(filename\),filename\)/);
 assert.match(html,/planner-file-client\.mjs\?v=20261211/);
});
