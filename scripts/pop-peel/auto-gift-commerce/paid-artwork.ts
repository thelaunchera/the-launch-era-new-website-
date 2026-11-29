import {cardArtwork} from "./card-art.ts";
const ids=/^vintage-(birthday|love|coffee|thanks|bloom|celebration|merci|mindful|swans|sweet)$/;
export async function paidArtwork(id:string,lang:string){
 if(!ids.test(id))return cardArtwork(id,lang);
 if(lang!=="en"&&lang!=="es")throw Error("Invalid card language");
 const project=Deno.env.get("SUPABASE_URL")||"",key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
 if(!key||!project)throw Error("Artwork unavailable");
 const headers={apikey:key,Authorization:"Bearer "+key},path="vintage/"+lang+"/"+id.slice(8)+".jpg";
 const r=await fetch(project+"/rest/v1/shop_vintage_card_artwork?design_id=eq."+encodeURIComponent(id)+"&language=eq."+lang+"&select=expected_bytes,verified_sha256,verified_at,object_path",{headers,signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error("Artwork unavailable");const a=(await r.json())?.[0];
 if(!a?.verified_at||a.object_path!==path||!/^([a-f0-9]{64})$/.test(a.verified_sha256||""))throw Error("Artwork unavailable");
 const f=await fetch(project+"/storage/v1/object/authenticated/pop-peel-card-delivery/"+path,{headers,signal:AbortSignal.timeout(15000)});
 if(!f.ok)throw Error("Artwork unavailable");const b=new Uint8Array(await f.arrayBuffer());
 if(b.length!==Number(a.expected_bytes)||b.length>20971520||b[0]!==255||b[1]!==216)throw Error("Artwork invalid");
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
 if(sha!==a.verified_sha256)throw Error("Artwork verification failed");
 let binary="";for(let i=0;i<b.length;i+=32768)binary+=String.fromCharCode(...b.subarray(i,i+32768));
 return {art_jpeg:"data:image/jpeg;base64,"+btoa(binary)};
}
