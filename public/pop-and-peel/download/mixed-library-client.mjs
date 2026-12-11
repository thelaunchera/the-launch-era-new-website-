const worker='https://downloads.thelaunchera.com/commerce';
const modern=/^[A-Za-z0-9_-]{43}$/;
const historical=/^[A-Za-z0-9_-]{16,1200}\.[A-Za-z0-9_-]{40,100}$/;
const stickerId=/^[a-z0-9][a-z0-9_-]{0,159}$/;
const gamePaths=Object.freeze({'game-missing-christmas-star':'missing-christmas-star','game-great-christmas-game':'great-christmas-game','game-wedding-guest-quest':'wedding-guest-quest','game-sticker-quest':'sticker-studio-challenge'});
const rewardIds=Object.freeze(['creator-blue-pencil-girl','creator-camera-girl','creator-coffee-on-the-go','creator-laptop-girl','creator-hello-creative-girl','creator-pink-goal','creator-lavender-idea','creator-podcast-microphone','creator-cream-bunny','creator-creative-wolf','creator-lavender-kitten','creator-playful-puppy']);
const options={cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'};
const text=(v,n=200)=>typeof v==='string'&&v.length>0&&v.length<=n;
export async function loadMixedLibrary(token,fetcher=fetch){
 if(historical.test(token))return {mode:'legacy'};
 if(!modern.test(token))throw Error('Invalid private credential');
 const response=await fetcher(worker+'/mixed-library',{...options,headers:{Authorization:'Bearer '+token}});
 if(!response.ok){
  const data=await response.json().catch(()=>null);
  if(response.status===404&&data?.error==='legacy_required'&&Object.keys(data).length===1)return {mode:'legacy'};
  throw Error('Private order unavailable');
 }
 const d=await response.json();
 if(!d||!['stickers','cards','planners','games','quest_rewards'].every(k=>Array.isArray(d[k]))||!Number.isSafeInteger(d.sticker_count)||!Number.isSafeInteger(d.other_product_count)||typeof d.wedding_bundle!=='boolean'||d.stickers.length!==d.sticker_count||d.cards.length+d.planners.length+d.games.length+Number(d.wedding_bundle)!==d.other_product_count||d.sticker_count+d.other_product_count<1)throw Error('Invalid library');
 if(d.stickers.some(s=>!stickerId.test(s?.id||'')||!text(s.title)||!Number.isSafeInteger(s.quantity)||s.quantity<1)||d.cards.some(c=>!text(c?.key)||!text(c.id)||!['digital','print','animated'].includes(c.format)||!['en','es'].includes(c.lang))||d.planners.some(p=>!['everyday','wellness','creative','money'].includes(p?.edition)||!['pdf','full'].includes(p.format)||typeof p.is_gift!=='boolean')||d.games.some(g=>!Object.hasOwn(gamePaths,g?.slug)||!text(g.title)))throw Error('Invalid library items');
 const quest=d.games.some(g=>g.slug==='game-sticker-quest');
 if(quest?(d.quest_rewards.length!==12||!rewardIds.every((id,i)=>d.quest_rewards[i]?.id===id&&text(d.quest_rewards[i].title))):d.quest_rewards.length!==0)throw Error('Invalid rewards');
 if(d.bonus!==null){let u;try{u=new URL(d.bonus?.delivery_url)}catch{throw Error('Invalid bonus')};if(u.protocol!=='https:'||!['canva.com','www.canva.com','canva.link'].includes(u.hostname)||u.username||u.password||u.port||!text(d.bonus.title)||!text(d.bonus.resource_key))throw Error('Invalid bonus');}
 return {mode:'worker',data:d};
}
export function privateGameLink(slug,token){
 if(!Object.hasOwn(gamePaths,slug)||!modern.test(token))throw Error('Invalid game');
 return '/play/'+gamePaths[slug]+'/#purchase='+token;
}
export async function getQuestReward(id,token,fetcher=fetch){
 if(!rewardIds.includes(id)||!modern.test(token))throw Error('Invalid reward');
 const res=await fetcher(worker+'/game-rewards?'+new URLSearchParams({sticker:id}),{...options,headers:{Authorization:'Bearer '+token}});
 if(!res.ok||res.headers.get('content-type')?.split(';')[0]!=='image/png')throw Error('Reward unavailable');
 const blob=await res.blob();
 if(blob.type!=='image/png'||blob.size<8||blob.size>20971520)throw Error('Invalid reward');
 const bytes=new Uint8Array(await blob.slice(0,8).arrayBuffer());
 if(![137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v))throw Error('Invalid reward');
 return blob;
}
