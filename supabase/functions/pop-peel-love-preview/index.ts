import {PNG} from "npm:pngjs@7.0.0";
import {Buffer} from "node:buffer";
import jpeg from "npm:jpeg-js@0.4.4";
// Only the 14 approved Love designs. Return a small, permanently marked JPEG, never the private original.
const origin="https://thelaunchera.com",cors={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"GET, OPTIONS","Access-Control-Allow-Headers":"content-type, authorization, apikey"};
const fail=(status=404)=>new Response(JSON.stringify({error:"Preview unavailable"}),{status,headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}});
const glyphs:Record<string,string[]>={P:["11110","10001","10001","11110","10000","10000","10000"],R:["11110","10001","10001","11110","10100","10010","10001"],E:["11111","10000","10000","11110","10000","10000","11111"],V:["10001","10001","10001","10001","01010","01010","00100"],I:["11111","00100","00100","00100","00100","00100","11111"],W:["10001","10001","10001","10101","10101","11011","10001"]};
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method!=="GET")return fail(405);
 const key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),project=Deno.env.get("SUPABASE_URL");
 const id=new URL(req.url).searchParams.get("id")||"";
 if(!key||!project||!/^vintage-new-love-20261129-(0[1-9]|1[0-4])$/.test(id))return fail();
 const headers={apikey:key,Authorization:"Bearer "+key};
 const path="vintage/en/"+id.slice(8)+".png",cachePath="preview/love-20261129/"+id+".jpg";
 const base=project+"/storage/v1/object/authenticated/pop-peel-card-delivery/";
 try{
 const a=await fetch(project+"/rest/v1/shop_vintage_card_artwork?design_id=eq."+id+"&language=eq.en&select=expected_bytes,verified_sha256,verified_at,object_path",{headers,signal:AbortSignal.timeout(8000)});
 const row=a.ok?(await a.json())[0]:null;
 if(!row?.verified_at||row.object_path!==path||!/^([a-f0-9]{64})$/.test(row.verified_sha256))return fail();
 const outHeaders={...cors,"Content-Type":"application/json","Cache-Control":"public, max-age=86400","X-Content-Type-Options":"nosniff"};
 const preview=(bytes:Uint8Array)=>{let binary="";for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384));return new Response(JSON.stringify({preview:"data:image/jpeg;base64,"+btoa(binary)}),{headers:outHeaders})};
 const cached=await fetch(base+cachePath,{headers,signal:AbortSignal.timeout(8000)});
 if(cached.ok)return preview(new Uint8Array(await cached.arrayBuffer()));
 const f=await fetch(base+path,{headers,signal:AbortSignal.timeout(10000)});if(!f.ok)return fail();
 const b=new Uint8Array(await f.arrayBuffer());if(b.length!==Number(row.expected_bytes)||b.length>8_000_000||![137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v))return fail();
 const view=new DataView(b.buffer),sw=view.getUint32(16),sh=view.getUint32(20);
 if(!sw||!sh||sw*sh>12_000_000)return fail();
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),v=>v.toString(16).padStart(2,"0")).join("");if(sha!==row.verified_sha256)return fail();
 const png=PNG.sync.read(Buffer.from(b)),factor=Math.min(420/sw,590/sh,1),w=Math.max(1,Math.round(sw*factor)),h=Math.max(1,Math.round(sh*factor)),data=new Uint8Array(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const a=(Math.floor(y*sh/h)*sw+Math.floor(x*sw/w))*4,i=(y*w+x)*4,alpha=png.data[a+3]/255;for(let c=0;c<3;c++)data[i+c]=Math.round(png.data[a+c]*alpha+255*(1-alpha));data[i+3]=255}
 // A permanent repeated preview mark, not just a removable browser overlay.
 const scale=Math.max(2,Math.floor(w/140)),word="PREVIEW",tw=word.length*6*scale;
 for(const center of [.28,.52,.76]){const oy=Math.round(h*center-3.5*scale),ox=Math.round((w-tw)/2);
 for(let k=0;k<word.length;k++)for(let gy=0;gy<7;gy++)for(let gx=0;gx<5;gx++)if(glyphs[word[k]][gy][gx]==="1")for(let dy=0;dy<scale;dy++)for(let dx=0;dx<scale;dx++){const x=ox+(k*6+gx)*scale+dx,y=oy+gy*scale+dy;if(x<0||x>=w||y<0||y>=h)continue;const i=(y*w+x)*4;for(let c=0;c<3;c++)data[i+c]=Math.round(data[i+c]*.52+40*.48)}}
 const jpg=jpeg.encode({data,width:w,height:h},72).data;
 // Cache only the small marked derivative in the same private bucket.
 await fetch(project+"/storage/v1/object/pop-peel-card-delivery/"+cachePath,{method:"POST",headers:{...headers,"Content-Type":"image/jpeg","x-upsert":"true"},body:new Uint8Array(jpg),signal:AbortSignal.timeout(5000)}).catch(()=>{});
 return preview(new Uint8Array(jpg));
 }catch(e){console.error("Love thumbnail processing failed",e instanceof Error?e.message:"unknown");return fail(503)}
});