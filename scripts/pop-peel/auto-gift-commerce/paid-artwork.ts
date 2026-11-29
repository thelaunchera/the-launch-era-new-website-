import {cardArtwork} from "./card-art.ts";
const ids=/^vintage-(birthday|love|coffee|thanks|bloom|celebration|merci|mindful|swans|sweet)$/;
const newCards: Record<string,string>={"vintage-new-baby-miracle-01":"en","vintage-new-baby-shower-teddy":"en","vintage-new-birthday-gold-cake":"en","vintage-new-graduation-navy":"es","vintage-new-graduation-next-chapter":"en","vintage-new-housewarming-navy":"en","vintage-new-mothers-day-01":"en","vintage-new-mothers-day-02":"en","vintage-new-mothers-day-03":"en","vintage-new-thank-you-teacup":"en","vintage-new-wedding-anniversary-gold":"es","vintage-new-royal-te-amo":"es","vintage-new-royal-princess":"en","vintage-new-royal-king":"en","vintage-new-royal-queen":"en","vintage-new-royal-birthday":"en","vintage-new-royal-make-a-wish":"en","vintage-new-royal-anniversary":"en","vintage-new-royal-with-love":"en","vintage-new-royal-gracias":"es","vintage-new-royal-con-amor":"es","vintage-new-royal-muchas-felicidades":"es","vintage-new-royal-feliz-aniversario":"es","vintage-new-royal-feliz-cumpleanos":"es","vintage-new-royal-graduacion-burgundy":"es","vintage-new-royal-dia-de-las-madres":"es","vintage-new-invitation-graduation-navy":"en","vintage-new-invitation-birthday-blush":"en","vintage-new-invitation-baby-vintage":"en","vintage-new-graduation-congratulations-gold":"en","vintage-new-invitation-wedding-lilies":"en","vintage-new-invitation-baby-pink":"en","vintage-new-invitation-housewarming-terracotta":"en","vintage-new-anniversary-romantic-terracotta":"en","vintage-new-invitation-birthday-floral":"en","vintage-new-invitation-quinceanera-lavender":"en","vintage-new-invitation-botanical-terracotta":"en","vintage-new-invitation-lavender-garden":"en","vintage-new-invitation-peony-blush":"en","vintage-new-invitation-spring-wildflowers":"en"};
export async function paidArtwork(id:string,lang:string){
 if(Object.hasOwn(newCards,id)){if(newCards[id]!==lang)throw Error('Invalid card language');}else if(!ids.test(id))return cardArtwork(id,lang);
 if(lang!=="en"&&lang!=="es")throw Error("Invalid card language");
 const project=Deno.env.get("SUPABASE_URL")||"",key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
 if(!key||!project)throw Error("Artwork unavailable");
 const headers={apikey:key,Authorization:"Bearer "+key},basePath="vintage/"+lang+"/"+id.slice(8);
 const r=await fetch(project+"/rest/v1/shop_vintage_card_artwork?design_id=eq."+encodeURIComponent(id)+"&language=eq."+lang+"&select=expected_bytes,verified_sha256,verified_at,object_path",{headers,signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error("Artwork unavailable");const a=(await r.json())?.[0];
 const path=a?.object_path;const png=Object.hasOwn(newCards,id)&&path===basePath+".png";if(!a?.verified_at||(!png&&path!==basePath+".jpg")||!/^([a-f0-9]{64})$/.test(a.verified_sha256||""))throw Error("Artwork unavailable");
 const f=await fetch(project+"/storage/v1/object/authenticated/pop-peel-card-delivery/"+path,{headers,signal:AbortSignal.timeout(15000)});
 if(!f.ok)throw Error("Artwork unavailable");const b=new Uint8Array(await f.arrayBuffer());
 if(b.length!==Number(a.expected_bytes)||b.length>20971520||(png?![137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v):b[0]!==255||b[1]!==216))throw Error("Artwork invalid");
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
 if(sha!==a.verified_sha256)throw Error("Artwork verification failed");
 let binary="";for(let i=0;i<b.length;i+=32768)binary+=String.fromCharCode(...b.subarray(i,i+32768));
 return {art_jpeg:"data:image/"+(png?"png":"jpeg")+";base64,"+btoa(binary)};
}
