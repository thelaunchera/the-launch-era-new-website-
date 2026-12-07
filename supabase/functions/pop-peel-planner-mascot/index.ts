
import { AwsClient } from "npm:aws4fetch@1.0.20";
import { Buffer } from "node:buffer";
import { PNG } from "npm:pngjs@7.0.0";
import jpeg from "npm:jpeg-js@0.4.4";
const project=Deno.env.get("SUPABASE_URL")!,key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const auth={apikey:key,Authorization:"Bearer "+key};
const slug=/^[a-z0-9][a-z0-9_-]{0,160}$/;
const cors={"Access-Control-Allow-Origin":"*","X-Content-Type-Options":"nosniff","Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"GET, OPTIONS"};
const reply=(v:unknown,status=200)=>new Response(JSON.stringify(v),{status,headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}});
const encodePath=(path:string)=>path.split("/").map(encodeURIComponent).join("/");
function r2Config(){
 const accessKeyId=(Deno.env.get("R2_WRITE_ACCESS_KEY_ID")||Deno.env.get("R2_ACCESS_KEY_ID")||"").trim().replace(/^["']|["']$/g,"");
 const secretAccessKey=(Deno.env.get("R2_WRITE_SECRET_ACCESS_KEY")||Deno.env.get("R2_SECRET_ACCESS_KEY")||"").trim().replace(/^["']|["']$/g,"");
 let endpoint=(Deno.env.get("R2_ENDPOINT")||"").trim().replace(/^["']|["']$/g,"");
 if(!accessKeyId||!secretAccessKey||!endpoint)throw new Error("R2 configuration unavailable");
 if(/^[a-f0-9]{32}$/i.test(endpoint))endpoint="https://"+endpoint+".r2.cloudflarestorage.com";
 else if(!/^https:\/\//i.test(endpoint))endpoint="https://"+endpoint;
 const parsed=new URL(endpoint);
 if(parsed.protocol!=="https:"||!/^[a-f0-9]{32}(?:\.(?:eu|us|fedramp))?\.r2\.cloudflarestorage\.com$/i.test(parsed.hostname)||parsed.port||parsed.username||parsed.password||parsed.search||parsed.hash)throw new Error("Invalid R2 endpoint");
 const path=parsed.pathname.replace(/^\/+|\/+$/g,"");
 if(path&&path!=="pop-peel-assets")throw new Error("Invalid R2 bucket path");
 return {aws:new AwsClient({accessKeyId,secretAccessKey,service:"s3",region:"auto",retries:1}),base:parsed.origin+"/pop-peel-assets"};
}
function r2Url(base:string,path:string){return base+"/"+encodePath(path)}
async function r2Get(path:string){const c=r2Config();return c.aws.fetch(r2Url(c.base,path),{signal:AbortSignal.timeout(20000),redirect:"error"})}
async function r2Put(path:string,bytes:Uint8Array){
 const c=r2Config();
 const r=await c.aws.fetch(r2Url(c.base,path),{method:"PUT",headers:{"Content-Type":"image/png","Cache-Control":"private, max-age=0, no-store","x-amz-meta-source":"verified-r2-original","x-amz-meta-preview-version":"2"},body:bytes,signal:AbortSignal.timeout(30000),redirect:"error"});
 if(!r.ok){await r.body?.cancel();throw new Error("R2 preview cache write failed: "+r.status)}
 await r.body?.cancel();
 }
const api=async(path:string,method="GET",body?:unknown)=>{const r=await fetch(project+"/rest/v1/"+path,{method,headers:{...auth,"Content-Type":"application/json","Prefer":"return=representation"},body:body===undefined?undefined:JSON.stringify(body)});if(!r.ok)throw Error("database "+r.status);return r.json()};

const heroIds=new Set(["20261128-creator-coffee-and-work-girl","fitness-freebie-yoga","creator-camera-girl","business-leaders-financial-advisor"]);
const standardSize=220,miniPlannerSize=640;
const imageHeaders={...cors,"Content-Type":"image/png","Cache-Control":"public,max-age=86400"};
Deno.serve(async req=>{try{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method!=="GET")return reply({error:"Not found"},404);
 const url=new URL(req.url),id=url.pathname.split("/").filter(Boolean).at(-1)||"";
 if(!heroIds.has(id))return reply({error:"Not found"},404);
 const rows=await api("shop_catalog?public_id=eq."+encodeURIComponent(id)+"&published=eq.true&sale_enabled=eq.true&original_verified=eq.true&review_state=eq.qualified&preview_qa=eq.passed&select=storage_path,stickers!shop_catalog_sticker_id_fkey(status)");
 const row=rows?.[0],source=row?.storage_path;
 if(!row||row.stickers?.status==="archived"||! /^(?:catalog\/[a-zA-Z0-9_-]+|recovered-lab\/[0-9a-f]{64})\.png$/.test(source||""))return reply({error:"Not found"},404);
 const n=id==="20261128-creator-coffee-and-work-girl"?miniPlannerSize:standardSize;
 const responseHeaders={...imageHeaders,"X-Preview-Width":String(n),"X-Preview-Height":String(n),...(n===miniPlannerSize?{"Cache-Control":"public,max-age=300"}:{})};
 const cacheKey="previews/planner-mascot-v2/"+n+"/"+id+".png";
 const cached=await r2Get(cacheKey).catch(()=>null);
 if(cached?.ok){
  const type=cached.headers.get("content-type")||"";
  if(type.startsWith("image/png"))return new Response(cached.body,{headers:{...responseHeaders,"X-Asset-Source":"R2-preview-cache"}});
  await cached.body?.cancel();
 }else await cached?.body?.cancel();
 const inventory=await api("pop_peel_r2_objects?bucket_id=eq.pop-peel-originals&object_path=eq."+encodeURIComponent(source)+"&status=eq.verified&select=r2_key");
 const expectedKey="originals/"+source;
 if(!inventory.some((x:any)=>x.r2_key===expectedKey))return reply({error:"Verified R2 original unavailable"},503);
 const r=await r2Get(expectedKey).catch(()=>null);
 if(!r?.ok){await r?.body?.cancel();return reply({error:"Verified R2 original unavailable"},503);}
 const len=Number(r.headers.get("content-length")||0);if(len>6000000){await r.body?.cancel();return reply({error:"Image too large"},422)}
 const bytes=new Uint8Array(await r.arrayBuffer());if(bytes.length<33||bytes.length>6000000||bytes[0]!==137||bytes[1]!==80||bytes[2]!==78||bytes[3]!==71)return reply({error:"Invalid PNG"},422);
 const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),w=dv.getUint32(16),h=dv.getUint32(20);if(w<64||h<64||w>4096||h>4096||w*h>12000000)return reply({error:"Invalid dimensions"},422);
 const img=PNG.sync.read(Buffer.from(bytes));let transparent=0,visible=0,minx=w,miny=h,maxx=-1,maxy=-1;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const a=img.data[(y*w+x)*4+3];if(a<16)transparent++;if(a>20){visible++;minx=Math.min(minx,x);maxx=Math.max(maxx,x);miny=Math.min(miny,y);maxy=Math.max(maxy,y)}}
 if(transparent<w*h*.005||visible<64){return reply({error:"Transparent PNG required"},422)}
 const out=new Uint8Array(n*n*4);for(let p=0;p<out.length;p+=4){out[p]=0;out[p+1]=0;out[p+2]=0;out[p+3]=0}
 const bw=maxx-minx+1,bh=maxy-miny+1;
 if(Math.max(bw,bh)<500){return reply({error:"Original artwork has insufficient resolution"},422)}
 const scale=Math.min(1,(n-Math.round(n*.1125))/bw,(n-Math.round(n*.1125))/bh),tw=Math.max(1,Math.round(bw*scale)),th=Math.max(1,Math.round(bh*scale)),ox=Math.floor((n-tw)/2),oy=Math.floor((n-th)/2);
 for(let y=0;y<th;y++)for(let x=0;x<tw;x++){
 const fx=Math.max(0,Math.min(bw-1,(x+.5)*bw/tw-.5)),fy=Math.max(0,Math.min(bh-1,(y+.5)*bh/th-.5)),x0=Math.floor(fx),y0=Math.floor(fy),x1=Math.min(bw-1,x0+1),y1=Math.min(bh-1,y0+1),dx=fx-x0,dy=fy-y0;
 const p0=((miny+y0)*w+minx+x0)*4,p1=((miny+y0)*w+minx+x1)*4,p2=((miny+y1)*w+minx+x0)*4,p3=((miny+y1)*w+minx+x1)*4;
 const a0=img.data[p0+3]*(1-dx)*(1-dy)/255,a1=img.data[p1+3]*dx*(1-dy)/255,a2=img.data[p2+3]*(1-dx)*dy/255,a3=img.data[p3+3]*dx*dy/255,alpha=a0+a1+a2+a3,di=((y+oy)*n+x+ox)*4;
 if(alpha>0){for(let k=0;k<3;k++)out[di+k]=Math.round((img.data[p0+k]*a0+img.data[p1+k]*a1+img.data[p2+k]*a2+img.data[p3+k]*a3)/alpha);out[di+3]=Math.round(255*alpha)}
 }

 const jpg=PNG.sync.write({data:Buffer.from(out),width:n,height:n});
 await r2Put(cacheKey,jpg).catch(e=>console.error("R2 preview cache write skipped",e instanceof Error?e.message:"unknown"));
 return new Response(jpg,{headers:{...responseHeaders,"X-Asset-Source":"R2-generated-preview","X-Asset-Input-Source":"R2"}});
 }catch(e){console.error("Hero preview unavailable",e instanceof Error?e.message:"unknown");return reply({error:"Preview unavailable"},503)}});
