
import { Buffer } from "node:buffer";
import { AwsClient } from "npm:aws4fetch@1.0.20";
import { PNG } from "npm:pngjs@7.0.0";
import jpeg from "npm:jpeg-js@0.4.4";
const project=Deno.env.get("SUPABASE_URL")!,key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const auth={apikey:key,Authorization:"Bearer "+key};
const slug=/^[a-z0-9][a-z0-9_-]{0,160}$/;
const cors={"Access-Control-Allow-Origin":"*","X-Content-Type-Options":"nosniff","Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"GET, OPTIONS","Access-Control-Expose-Headers":"X-Asset-Source, X-Asset-Input-Source, X-Asset-Trace"};
const reply=(v:unknown,status=200)=>new Response(JSON.stringify(v),{status,headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}});
const privatePath=(bucket:string,path:string)=>project+"/storage/v1/object/"+bucket+"/"+path.split("/").map(encodeURIComponent).join("/");
const r2Client=()=>{const accessKeyId=(Deno.env.get("R2_ACCESS_KEY_ID")||"").trim(),secretAccessKey=(Deno.env.get("R2_SECRET_ACCESS_KEY")||"").trim();let endpoint=(Deno.env.get("R2_ENDPOINT")||"").trim();if(!accessKeyId||!secretAccessKey||!endpoint)return null;if(/^[a-f0-9]{32}$/i.test(endpoint))endpoint="https://"+endpoint+".r2.cloudflarestorage.com";const u=new URL(endpoint);if(u.protocol!=="https:"||!/^[a-f0-9]{32}(?:\.(?:eu|us|fedramp))?\.r2\.cloudflarestorage\.com$/i.test(u.hostname))return null;return {aws:new AwsClient({accessKeyId,secretAccessKey,service:"s3",region:"auto",retries:0}),base:u.origin+"/pop-peel-assets"}};
async function verifiedR2Read(bucket:string,path:string){const rows=await api("pop_peel_r2_objects?bucket_id=eq."+bucket+"&object_path=eq."+encodeURIComponent(path)+"&status=eq.verified&select=r2_key");const expected=(bucket==="pop-peel-originals"?"originals/":"previews/")+path;if(!rows.some((x:any)=>x.r2_key===expected))return null;const cfg=r2Client();if(!cfg)return null;const r=await cfg.aws.fetch(cfg.base+"/"+expected.split("/").map(encodeURIComponent).join("/"),{signal:AbortSignal.timeout(12000)});if(!r.ok){await r.body?.cancel();return null}return new Uint8Array(await r.arrayBuffer())}

const api=async(path:string,method="GET",body?:unknown)=>{const r=await fetch(project+"/rest/v1/"+path,{method,headers:{...auth,"Content-Type":"application/json","Prefer":"return=representation"},body:body===undefined?undefined:JSON.stringify(body)});if(!r.ok)throw Error("database "+r.status);return r.json()};
const audit=async(trace:string,path:string,source:string,input:string,outcome:string,bytes:number,statusCode=200)=>{try{await api("pop_peel_asset_delivery_audit","POST",{trace_id:trace,consumer:"catalog-preview",asset_path:path,source,input_source:input,outcome,bytes,status_code:statusCode})}catch(e){console.error("asset-audit-write-failed",trace)}};
const glyph:Record<string,string[]>={P:["1110","1001","1110","1000","1000"],O:["0110","1001","1001","1001","0110"],E:["1111","1000","1110","1000","1111"],L:["1000","1000","1000","1000","1111"],S:["0111","1000","0110","0001","1110"],T:["111","010","010","010","010"],U:["1001","1001","1001","1001","0110"],D:["1110","1001","1001","1001","1110"],I:["111","010","010","010","111"],V:["1001","1001","1001","1001","0110"],R:["1110","1001","1110","1010","1001"],W:["10001","10001","10101","10101","01010"]};
function watermark(out:Uint8Array,n:number){
 const label="POP PEEL STUDIO",s=Math.max(2,Math.round(n/320)),angle=-Math.PI/9,co=Math.cos(angle),si=Math.sin(angle);
 const width=[...label].reduce((v,ch)=>v+(glyph[ch]?(glyph[ch][0].length+1)*s:4*s),0);
 const spacingX=width+Math.round(n*.12),spacingY=Math.round(n*.20);
 const ink=(x:number,y:number,t:number[],a:number)=>{if(x<0||y<0||x>=n||y>=n)return;const p=(y*n+x)*4;for(let k=0;k<3;k++)out[p+k]=Math.round(out[p+k]*(1-a)+t[k]*a)};
 for(let y=-n;y<n*2;y+=spacingY){for(let x=-n;x<n*2;x+=spacingX){let cursor=x+(Math.round(y/spacingY)%2===0?0:Math.round(spacingX/2));for(const ch of label){const g=glyph[ch];if(!g){cursor+=4*s;continue}for(let dy=0;dy<g.length;dy++)for(let dx=0;dx<g[dy].length;dx++)if(g[dy][dx]==="1")for(let sy=0;sy<s;sy++)for(let sx=0;sx<s;sx++){const u=cursor+dx*s+sx-n/2,v=y+dy*s+sy-n/2,px=Math.round(n/2+u*co-v*si),py=Math.round(n/2+u*si+v*co);ink(px+1,py+1,[255,255,255],.58);ink(px,py,[92,45,75],.49)}cursor+=(g[0].length+1)*s;}}}
}
Deno.serve(async req=>{try{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method!=="GET")return reply({error:"Not found"},404);
 const url=new URL(req.url),id=url.pathname.split("/").filter(Boolean).at(-1)||"";
 if(!slug.test(id))return reply({error:"Not found"},404);
 const adminCheck=url.searchParams.get("review")==="1";
 if(adminCheck){
  const bearer=req.headers.get("Authorization")||"";
  if(!bearer.startsWith("Bearer "))return reply({error:"Unauthorized"},401);
  const ar=await fetch(project+"/auth/v1/user",{headers:{apikey:key,Authorization:bearer}});
  if(!ar.ok)return reply({error:"Unauthorized"},401);
  const user=await ar.json();
  if(typeof user.id!=="string"||!/^[0-9a-f-]{36}$/i.test(user.id))return reply({error:"Unauthorized"},401);
  const admins=await api("studio_admins?select=user_id&user_id=eq."+encodeURIComponent(user.id));
  if(!admins.length)return reply({error:"Forbidden"},403);
 }
 const scope=adminCheck?"&review_state=eq.pending":"&published=eq.true";
 const rows=await api("shop_catalog?public_id=eq."+encodeURIComponent(id)+scope+"&select=public_id,preview_path,preview_chunk,storage_path,category,preview_qa,preview_width,preview_height,stickers!shop_catalog_sticker_id_fkey(storage_path,status)");
 const row=rows?.[0];const source=row?.storage_path||row?.stickers?.storage_path;
 if(!row||row.preview_qa==="rejected"||row.stickers?.status==="archived"||(!row.preview_chunk&&row.preview_path!==id+".jpg")||! /^(?:catalog\/[a-zA-Z0-9_-]+|recovered-lab\/[0-9a-f]{64})\.png$/.test(source||""))return reply({error:"Not found"},404);
 const hd=false,n=640;
 const dst=privatePath("pop-peel-previews","v5/thumb/"+id+".jpg");
 const r2CacheKey="previews/catalog-r2/v5/thumb/"+id+".jpg";
 const cfg=r2Client();
 const cacheUrl=cfg?cfg.base+"/"+r2CacheKey:"";
 const saveR2Cache=async(bytes:Uint8Array)=>{
  if(!cfg)return false;
  const saved=await cfg.aws.fetch(cacheUrl,{method:"PUT",headers:{"Content-Type":"image/jpeg","Cache-Control":"private, no-store"},body:bytes,signal:AbortSignal.timeout(8000),redirect:"error"}).catch(()=>null);
  await saved?.body?.cancel();
  return saved?.ok===true;
 };
 const r2Redirect=async(objectKey:string,trace:string,assetSource:string,inputSource:string)=>{
  if(!cfg)return null;
  const objectUrl=cfg.base+"/"+objectKey.split("/").map(encodeURIComponent).join("/");
  const head=await cfg.aws.fetch(objectUrl,{method:"HEAD",signal:AbortSignal.timeout(5000),redirect:"error"}).catch(()=>null);
  if(!head?.ok){await head?.body?.cancel();return null;}
  const contentType=head.headers.get("content-type")||"";
  await head.body?.cancel();
  if(!contentType.startsWith("image/jpeg"))return null;
  const signed=await cfg.aws.sign(new Request(objectUrl+"?X-Amz-Expires=300"),{aws:{signQuery:true}});
  await audit(trace,id,assetSource,inputSource,"delivered",0,302);
  return new Response(null,{status:302,headers:{...cors,Location:signed.url,"Cache-Control":"private, max-age=240","Referrer-Policy":"no-referrer","X-Asset-Source":assetSource,"X-Asset-Input-Source":inputSource,"X-Asset-Trace":trace}});
 };
 if(cfg&&!adminCheck){
  const cached=await cfg.aws.fetch(cacheUrl,{method:"HEAD",signal:AbortSignal.timeout(5000),redirect:"error"}).catch(()=>null);
  if(cached?.ok&&cached.headers.get("content-type")?.startsWith("image/jpeg")){
   await cached.body?.cancel();
   const trace=crypto.randomUUID();
   if(url.searchParams.get("check")==="1"){
    await audit(trace,id,"cloudflare-r2-preview-cache","none","delivered",0);
    return reply({ready:true,format:"jpeg",cached:true,source:"cloudflare-r2-preview-cache",input_source:"none",trace,width:n,height:n,original_width:row.preview_width,original_height:row.preview_height,version:5});
   }
   const redirect=await r2Redirect(r2CacheKey,trace,"cloudflare-r2-preview-cache","none");
   if(redirect)return redirect;
  }else await cached?.body?.cancel();
 }
 const cached=await fetch(dst,{headers:auth});
 if(cached.ok&&!adminCheck){
  const trace=crypto.randomUUID(),data=await cached.arrayBuffer(),bytes=new Uint8Array(data);
  const copied=bytes.length>4&&bytes[0]===255&&bytes[1]===216&&bytes.at(-2)===255&&bytes.at(-1)===217&&await saveR2Cache(bytes);
  if(url.searchParams.get("check")==="1"){
   await audit(trace,id,copied?"supabase-preview-cache-copied-to-r2":"supabase-preview-cache","none","delivered",0);
   return reply({ready:true,format:"jpeg",cached:true,source:copied?"supabase-preview-cache-copied-to-r2":"supabase-preview-cache",input_source:"none",trace,width:n,height:n,original_width:row.preview_width,original_height:row.preview_height,version:5});
  }
  if(copied){
   const redirect=await r2Redirect(r2CacheKey,trace,"supabase-preview-cache-copied-to-r2","none");
   if(redirect)return redirect;
  }
  await audit(trace,id,"supabase-preview-cache","none","delivered",data.byteLength,200);
  return new Response(data,{headers:{...cors,"Content-Type":"image/jpeg","Cache-Control":"public,max-age=3600","X-Asset-Source":"supabase-preview-cache","X-Asset-Input-Source":"none","X-Asset-Trace":trace}});
 }
 await cached.body?.cancel();
 const legacyPath="v4/thumb/"+id+".jpg";
 const legacyRows=await api("pop_peel_r2_objects?bucket_id=eq.pop-peel-previews&object_path=eq."+encodeURIComponent(legacyPath)+"&status=eq.verified&select=r2_key");
 const legacyKey="previews/"+legacyPath;
 if(legacyRows.some((x:any)=>x.r2_key===legacyKey)){
  const trace=crypto.randomUUID();
  if(adminCheck||url.searchParams.get("check")==="1"){
   const legacyBytes=await verifiedR2Read("pop-peel-previews",legacyPath);
   if(!legacyBytes)return reply({error:"Verified legacy preview temporarily unavailable"},503);
   await audit(trace,id,"cloudflare-r2-legacy-preview","none","delivered",0);
   return reply({ready:true,format:"jpeg",cached:true,source:"cloudflare-r2-legacy-preview",input_source:"none",trace,width:n,height:n,original_width:row.preview_width,original_height:row.preview_height,version:5});
  }
  const redirect=await r2Redirect(legacyKey,trace,"cloudflare-r2-legacy-preview","none");
  if(redirect)return redirect;
  const legacyBytes=await verifiedR2Read("pop-peel-previews",legacyPath);
  if(!legacyBytes)return reply({error:"Verified legacy preview temporarily unavailable"},503);
  await audit(trace,id,"cloudflare-r2-legacy-preview","none","delivered",legacyBytes.length,200);
  return new Response(legacyBytes,{headers:{...cors,"Content-Type":"image/jpeg","Cache-Control":"public, max-age=3600","X-Asset-Source":"cloudflare-r2-legacy-preview","X-Asset-Input-Source":"none","X-Asset-Trace":trace}});
 }
 let originalBytes=await verifiedR2Read("pop-peel-originals",source);let inputSource=originalBytes?"cloudflare-r2":"supabase-storage";if(!originalBytes){const fallback=await fetch(privatePath("pop-peel-originals",source),{headers:auth});if(!fallback.ok)return reply({error:"Original unavailable"},404);originalBytes=new Uint8Array(await fallback.arrayBuffer())}
 const bytes=originalBytes;if(bytes.length<33||bytes[0]!==137||bytes[1]!==80||bytes[2]!==78||bytes[3]!==71)return reply({error:"Invalid PNG"},422);
 const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),w=dv.getUint32(16),h=dv.getUint32(20);if(!w||!h)return reply({error:"Invalid dimensions"},422);
 const img=PNG.sync.read(Buffer.from(bytes));let transparent=0,visible=0,minx=w,miny=h,maxx=-1,maxy=-1;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const a=img.data[(y*w+x)*4+3];if(a<16)transparent++;if(a>20){visible++;minx=Math.min(minx,x);maxx=Math.max(maxx,x);miny=Math.min(miny,y);maxy=Math.max(maxy,y)}}
 if(transparent<w*h*.005||visible<64){await api("shop_catalog?public_id=eq."+encodeURIComponent(id)+scope,"PATCH",{published:false,sale_enabled:false,preview_qa:"rejected"});return reply({error:"Transparent PNG required"},422)}
 const out=new Uint8Array(n*n*4);for(let p=0;p<out.length;p+=4){out[p]=250;out[p+1]=247;out[p+2]=243;out[p+3]=255}
 const bw=maxx-minx+1,bh=maxy-miny+1;
 // Normalize artwork size in the 640px preview, upscaling small source artwork when needed. Original PNG bytes remain unchanged.
 const scale=Math.min((n-Math.round(n*.1125))/bw,(n-Math.round(n*.1125))/bh),tw=Math.max(1,Math.round(bw*scale)),th=Math.max(1,Math.round(bh*scale)),ox=Math.floor((n-tw)/2),oy=Math.floor((n-th)/2);
 for(let y=0;y<th;y++)for(let x=0;x<tw;x++){
 const fx=Math.max(0,Math.min(bw-1,(x+.5)*bw/tw-.5)),fy=Math.max(0,Math.min(bh-1,(y+.5)*bh/th-.5)),x0=Math.floor(fx),y0=Math.floor(fy),x1=Math.min(bw-1,x0+1),y1=Math.min(bh-1,y0+1),dx=fx-x0,dy=fy-y0;
 const p0=((miny+y0)*w+minx+x0)*4,p1=((miny+y0)*w+minx+x1)*4,p2=((miny+y1)*w+minx+x0)*4,p3=((miny+y1)*w+minx+x1)*4;
 const a0=img.data[p0+3]*(1-dx)*(1-dy)/255,a1=img.data[p1+3]*dx*(1-dy)/255,a2=img.data[p2+3]*(1-dx)*dy/255,a3=img.data[p3+3]*dx*dy/255,alpha=a0+a1+a2+a3,di=((y+oy)*n+x+ox)*4;
 for(let k=0;k<3;k++)out[di+k]=Math.round(img.data[p0+k]*a0+img.data[p1+k]*a1+img.data[p2+k]*a2+img.data[p3+k]*a3+out[di+k]*(1-alpha));
 }
 watermark(out,n);const jpg=jpeg.encode({data:Buffer.from(out),width:n,height:n},88).data;
 const cacheSource=await saveR2Cache(jpg)?"cloudflare-r2-preview-cache":"supabase-preview-cache";
 if(cacheSource==="supabase-preview-cache"){
  const save=await fetch(dst,{method:"POST",headers:{...auth,"Content-Type":"image/jpeg","x-upsert":"true","Cache-Control":"max-age=3600"},body:jpg});
  if(!save.ok)throw Error("preview save "+save.status);
  await save.body?.cancel();
 }
 await api("shop_catalog?public_id=eq."+encodeURIComponent(id)+scope,"PATCH",{preview_qa:"passed",preview_width:w,preview_height:h});
 const trace=crypto.randomUUID();
 if(adminCheck||url.searchParams.get("check")==="1"){
  await audit(trace,id,cacheSource,inputSource,"delivered",0);
  return reply({ready:true,format:"jpeg",width:n,height:n,original_width:w,original_height:h,alpha_verified:true,source:cacheSource,input_source:inputSource,trace,version:5});
 }
 if(cacheSource==="cloudflare-r2-preview-cache"){
  const redirect=await r2Redirect(r2CacheKey,trace,cacheSource,inputSource);
  if(redirect)return redirect;
 }
 await audit(trace,id,cacheSource,inputSource,"delivered",jpg.length,200);
 return new Response(jpg,{headers:{...cors,"Content-Type":"image/jpeg","Cache-Control":"public,max-age=3600","X-Asset-Source":cacheSource,"X-Asset-Input-Source":inputSource,"X-Asset-Trace":trace}});
 }catch(e){console.error("Preview generation failed",e instanceof Error?e.message:"unknown");return reply({error:"Preview unavailable"},503)}});
