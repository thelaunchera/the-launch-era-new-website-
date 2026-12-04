import {AwsClient} from "npm:aws4fetch@1.0.20";
async function signedMedia(path:string,bytes:number,mime:string,sha:string){
 if(!bytes)return "";
 if(!/^vintage\/(en|es)\/[a-z0-9-]+\.(jpg|png)$/.test(path))throw Error("Invalid media");
 const k="card-delivery/"+path;
 const r=await fetch(project+"/rest/v1/pop_peel_r2_objects?bucket_id=eq.pop-peel-card-delivery&status=eq.verified&r2_key=eq."+encodeURIComponent(k)+"&select=r2_key,source_bytes,mime_type,sha256",{headers});
 if(!r.ok||!(await r.json()).some((x:any)=>x.r2_key===k&&Number(x.source_bytes)===bytes&&x.mime_type===mime&&x.sha256===sha))throw Error("Unverified media");
 const clean=(x:string)=>x.trim().replace(/^["']|["']$/g,"");
 let endpoint=clean(Deno.env.get("R2_ENDPOINT")||"");if(/^[a-f0-9]{32}$/i.test(endpoint))endpoint="https://"+endpoint+".r2.cloudflarestorage.com";else if(!endpoint.startsWith("https://"))endpoint="https://"+endpoint;
 const u=new URL(endpoint);if(!/^[a-f0-9]{32}(?:\.(?:eu|us|fedramp))?\.r2\.cloudflarestorage\.com$/i.test(u.hostname)||u.protocol!=="https:"||u.username||u.password||u.port)throw Error("Invalid R2 endpoint");
 const aws=new AwsClient({accessKeyId:clean(Deno.env.get("R2_ACCESS_KEY_ID")||""),secretAccessKey:clean(Deno.env.get("R2_SECRET_ACCESS_KEY")||""),service:"s3",region:"auto"});
 return (await aws.sign(new Request(u.origin+"/pop-peel-assets/"+k+"?X-Amz-Expires=300"),{aws:{signQuery:true}})).url;
}
const project=Deno.env.get("SUPABASE_URL")!,key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,headers={apikey:key,Authorization:"Bearer "+key};

import {cardArtwork} from "./card-art.ts";
const ids=/^vintage-(birthday|love|coffee|thanks|bloom|celebration|merci|mindful|swans|sweet)$/;
const newCards: Record<string,string>={"vintage-new-love-20261129-01":"en","vintage-new-love-20261129-02":"en","vintage-new-love-20261129-03":"en","vintage-new-love-20261129-04":"en","vintage-new-love-20261129-05":"en","vintage-new-love-20261129-06":"en","vintage-new-love-20261129-07":"en","vintage-new-love-20261129-08":"en","vintage-new-love-20261129-09":"en","vintage-new-love-20261129-10":"en","vintage-new-love-20261129-11":"en","vintage-new-love-20261129-12":"en","vintage-new-love-20261129-13":"en","vintage-new-love-20261129-14":"en","vintage-new-baby-miracle-01":"en","vintage-new-baby-shower-teddy":"en","vintage-new-birthday-gold-cake":"en","vintage-new-graduation-navy":"es","vintage-new-graduation-next-chapter":"en","vintage-new-housewarming-navy":"en","vintage-new-mothers-day-01":"en","vintage-new-mothers-day-02":"en","vintage-new-mothers-day-03":"en","vintage-new-thank-you-teacup":"en","vintage-new-wedding-anniversary-gold":"es","vintage-new-royal-te-amo":"es","vintage-new-royal-princess":"en","vintage-new-royal-king":"en","vintage-new-royal-queen":"en","vintage-new-royal-birthday":"en","vintage-new-royal-make-a-wish":"en","vintage-new-royal-anniversary":"en","vintage-new-royal-with-love":"en","vintage-new-royal-gracias":"es","vintage-new-royal-con-amor":"es","vintage-new-royal-muchas-felicidades":"es","vintage-new-royal-feliz-aniversario":"es","vintage-new-royal-feliz-cumpleanos":"es","vintage-new-royal-graduacion-burgundy":"es","vintage-new-royal-dia-de-las-madres":"es","vintage-new-invitation-graduation-navy":"en","vintage-new-invitation-birthday-blush":"en","vintage-new-invitation-baby-vintage":"en","vintage-new-graduation-congratulations-gold":"en","vintage-new-invitation-wedding-lilies":"en","vintage-new-invitation-baby-pink":"en","vintage-new-invitation-housewarming-terracotta":"en","vintage-new-anniversary-romantic-terracotta":"en","vintage-new-invitation-birthday-floral":"en","vintage-new-invitation-quinceanera-lavender":"en","vintage-new-invitation-botanical-terracotta":"en","vintage-new-invitation-lavender-garden":"en","vintage-new-invitation-peony-blush":"en","vintage-new-invitation-spring-wildflowers":"en"};
export async function paidArtwork(id:string,lang:string){
 let dynamicCard=false;if(Object.hasOwn(newCards,id)){if(newCards[id]!==lang)throw Error('Invalid card language');}else if(id.startsWith('vintage-new-studio-')){const catalog=await fetch((Deno.env.get('SUPABASE_URL')||'')+'/rest/v1/shop_card_design_catalog?design_id=eq.'+encodeURIComponent(id)+'&status=in.(published,archived)&select=design_id',{headers:{apikey:Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'',Authorization:'Bearer '+(Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'')}});if(catalog.ok)dynamicCard=(await catalog.json()).some((x:any)=>x.design_id===id);if(!dynamicCard)throw Error('Artwork unavailable');}else if(!ids.test(id))return cardArtwork(id,lang);
 if(lang!=="en"&&lang!=="es")throw Error("Invalid card language");
 const project=Deno.env.get("SUPABASE_URL")||"",key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
 if(!key||!project)throw Error("Artwork unavailable");
 const headers={apikey:key,Authorization:"Bearer "+key},basePath="vintage/"+lang+"/"+id.slice(8);
 const r=await fetch(project+"/rest/v1/shop_vintage_card_artwork?design_id=eq."+encodeURIComponent(id)+"&language=eq."+lang+"&select=expected_bytes,verified_sha256,verified_at,object_path",{headers,signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error("Artwork unavailable");const a=(await r.json())?.[0];
 const path=a?.object_path;const isNew=Object.hasOwn(newCards,id)||dynamicCard;const png=isNew&&path===basePath+".png";if(!a?.verified_at||(!png&&path!==basePath+".jpg")||!/^([a-f0-9]{64})$/.test(a.verified_sha256||""))throw Error("Artwork unavailable");
 if(Number(a.expected_bytes)<=0||Number(a.expected_bytes)>20971520)throw Error("Artwork invalid");
 return {art_url:await signedMedia(path,Number(a.expected_bytes),png?"image/png":"image/jpeg",a.verified_sha256)};
}
