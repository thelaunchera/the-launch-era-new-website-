const project=Deno.env.get("SUPABASE_URL")||"",key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const headers={apikey:key,Authorization:"Bearer "+key};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Cache-Control":"no-store","Content-Type":"application/json"}});
const hex=async(b:Uint8Array)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),v=>v.toString(16).padStart(2,"0")).join("");
const api=async(path:string,init:RequestInit={})=>{const r=await fetch(project+"/rest/v1/"+path,{...init,headers:{...headers,...init.headers},signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error("DB "+r.status);return r.status===204?null:r.json()};
const pngAllowed: Record<string,string>={"vintage-new-baby-miracle-01":"en","vintage-new-baby-shower-teddy":"en","vintage-new-birthday-gold-cake":"en","vintage-new-graduation-navy":"es","vintage-new-graduation-next-chapter":"en","vintage-new-housewarming-navy":"en","vintage-new-mothers-day-01":"en","vintage-new-mothers-day-02":"en","vintage-new-mothers-day-03":"en","vintage-new-thank-you-teacup":"en","vintage-new-wedding-anniversary-gold":"es","vintage-new-invitation-graduation-navy":"en","vintage-new-invitation-birthday-blush":"en","vintage-new-invitation-baby-vintage":"en","vintage-new-graduation-congratulations-gold":"en","vintage-new-invitation-wedding-lilies":"en","vintage-new-invitation-baby-pink":"en","vintage-new-invitation-housewarming-terracotta":"en","vintage-new-anniversary-romantic-terracotta":"en","vintage-new-invitation-birthday-floral":"en","vintage-new-invitation-quinceanera-lavender":"en","vintage-new-invitation-botanical-terracotta":"en","vintage-new-invitation-lavender-garden":"en","vintage-new-invitation-peony-blush":"en","vintage-new-invitation-spring-wildflowers":"en"};
Deno.serve(async(req)=>{
 if(req.method!=="POST"||!key)return reply({error:"Not found"},404);
 const supplied=req.headers.get("x-import-token")||"";
 if(!/^[a-f0-9]{64}$/.test(supplied))return reply({error:"Not found"},404);
 try{
 const gate=(await api("shop_vintage_import_gate?id=eq.true&select=token,expires_at"))?.[0];
 if(!gate||Date.parse(gate.expires_at)<=Date.now()||await hex(new TextEncoder().encode(supplied))!==gate.token)return reply({error:"Not found"},404);
 const {id,lang}=await req.json();
 if(typeof id!=="string"||!/^vintage-new-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)||id.length>96||!["en","es"].includes(lang))return reply({error:"Invalid selection"},400);
 const filter="design_id=eq."+id+"&language=eq."+lang;
 const a=(await api("shop_vintage_card_artwork?"+filter+"&select=expected_bytes,object_path,verified_at"))?.[0];
 const root="vintage/"+lang+"/"+id.slice(8),isPng=a?.object_path===root+".png"&&pngAllowed[id]===lang;
 if(!a||a.verified_at||(!isPng&&a.object_path!==root+".jpg")||a.expected_bytes<10000||a.expected_bytes>20971520)return reply({error:"Not pending"},409);
 const chunks=await api("shop_vintage_import_chunks?"+filter+"&select=chunk_no,data&order=chunk_no.asc");
 if(!chunks?.length||chunks.length>101||!chunks.every((x:any,i:number)=>x.chunk_no===i))return reply({error:"Incomplete chunks"},409);
 const raw=atob(chunks.map((x:any)=>x.data).join(""));const bytes=Uint8Array.from(raw,x=>x.charCodeAt(0));
 const pngSig=[137,80,78,71,13,10,26,10],pngEnd=[0,0,0,0,73,69,78,68,174,66,96,130],dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);const goodPng=isPng&&bytes.length>=33&&pngSig.every((v,i)=>bytes[i]===v)&&pngEnd.every((v,i)=>bytes[bytes.length-12+i]===v)&&dv.getUint32(16)>0&&dv.getUint32(20)>0&&dv.getUint32(16)*dv.getUint32(20)<=20000000;
 if(bytes.length!==Number(a.expected_bytes)||(isPng?!goodPng:bytes[0]!==255||bytes[1]!==216||bytes[bytes.length-2]!==255||bytes[bytes.length-1]!==217))return reply({error:"Invalid artwork"},422);
 const digest=await hex(bytes),url=project+"/storage/v1/object/pop-peel-card-delivery/"+a.object_path;
 const upload=await fetch(url,{method:"POST",headers:{...headers,"Content-Type":isPng?"image/png":"image/jpeg","x-upsert":"false"},body:bytes,signal:AbortSignal.timeout(40000)});
 if(!upload.ok&&upload.status!==409&&upload.status!==400)return reply({error:"Storage write failed"},502);
 const read=await fetch(project+"/storage/v1/object/authenticated/pop-peel-card-delivery/"+a.object_path,{headers,signal:AbortSignal.timeout(30000)});
 if(!read.ok)return reply({error:"Storage readback failed"},502);
 const stored=new Uint8Array(await read.arrayBuffer());if(stored.length!==bytes.length||await hex(stored)!==digest)return reply({error:"Storage mismatch"},409);
 await api("shop_vintage_card_artwork?"+filter+"&verified_at=is.null",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({verified_sha256:digest,verified_at:new Date().toISOString()})});
 return reply({id,lang,verified:true,bytes:stored.length});
 }catch{return reply({error:"Import failed"},500)}
});