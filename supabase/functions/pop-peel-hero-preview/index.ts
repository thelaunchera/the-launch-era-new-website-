import { AwsClient } from "npm:aws4fetch@1.0.20";
import { Buffer } from "node:buffer";
import { PNG } from "npm:pngjs@7.0.0";
import jpeg from "npm:jpeg-js@0.4.4";
const project=Deno.env.get("SUPABASE_URL")!,key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const auth={apikey:key,Authorization:"Bearer "+key};
const slug=/^[a-z0-9][a-z0-9_-]{0,160}$/;
const cors={"Access-Control-Allow-Origin":"*","X-Content-Type-Options":"nosniff","Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"GET, OPTIONS"};
const reply=(v:unknown,status=200)=>new Response(JSON.stringify(v),{status,headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}});
const privatePath=(bucket:string,path:string)=>project+"/storage/v1/object/"+bucket+"/"+path.split("/").map(encodeURIComponent).join("/");
const api=async(path:string,method="GET",body?:unknown)=>{const r=await fetch(project+"/rest/v1/"+path,{method,headers:{...auth,"Content-Type":"application/json","Prefer":"return=representation"},body:body===undefined?undefined:JSON.stringify(body)});if(!r.ok)throw Error("database "+r.status);return r.json()};

const heroIds=new Set(["creator-podcast-microphone","cuban-caramel-flan-sticker","pet-cat-loaf-sunbeam","studio-a8a1f17e-3a2d-482d-a573-ebbeb60c6088","lab-recovered-1d93c8421adbfd139d21706c0582e2e2f01467a3beb99434be9866f83323883e","lab-recovered-8ac85f03d35a0327a1f74a9aa272e7621c712b5011c2657687ee479719d56e52","lab-recovered-85f7390e20e65046ddf76ddd3a7d94a61120fcda441d62b69efc6823bbd48aee"]);
const expectedBucket = "pop-peel-assets";
function cleanSecret(value: string) {
  return value.trim().replace(/^["']|["']$/g, "").trim();
}

function r2Config() {
  const accessKeyId = cleanSecret(Deno.env.get("R2_ACCESS_KEY_ID") || "");
  const secretAccessKey = cleanSecret(Deno.env.get("R2_SECRET_ACCESS_KEY") || "");
  const configuredBucket = cleanSecret(Deno.env.get("R2_BUCKET") || "");
  let raw = cleanSecret(Deno.env.get("R2_ENDPOINT") || "");
  if (!accessKeyId || !secretAccessKey || !raw) throw new Error("r2_credentials_missing");
  if (/^[a-f0-9]{32}$/i.test(raw)) raw = `https://${raw}.r2.cloudflarestorage.com`;
  else if (!/^https?:\/\//i.test(raw)) raw = `https://${raw}`;
  const parsed = new URL(raw);
  if (
    parsed.protocol !== "https:" ||
    !/^[a-f0-9]{32}(?:\.(?:eu|us|fedramp))?\.r2\.cloudflarestorage\.com$/i.test(parsed.hostname) ||
    parsed.port || parsed.username || parsed.password || parsed.search || parsed.hash
  ) throw new Error("r2_endpoint_invalid");
  const suppliedPath = parsed.pathname.replace(/^\/+|\/+$/g, "");
  if (suppliedPath && suppliedPath !== expectedBucket) throw new Error("r2_endpoint_path_invalid");
  const aws = new AwsClient({ accessKeyId, secretAccessKey, service: "s3", region: "auto", retries: 1 });
  return {
    aws,
    base: `${parsed.origin}/${expectedBucket}`,
    configuredBase: /^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/i.test(configuredBucket) ? `${parsed.origin}/${configuredBucket}` : "",
    configuredBucket,
    bucketSecretCorrect: configuredBucket === expectedBucket,
    endpoint: parsed.origin,
  };
}

function r2Url(base: string, key = "", query = "") {
  return `${base}${key ? `/${encodePath(key)}` : ""}${query}`;
}

async function r2Get(key: string) {
  const { aws, base } = r2Config();
  return aws.fetch(r2Url(base, key), { signal: AbortSignal.timeout(30_000) });
}

async function r2Put(key: string, bytes: Uint8Array, contentType: string, metadata: Record<string, string>) {
  const { aws, base } = r2Config();
  const headers: Record<string, string> = {
    "Content-Type": contentType,
    "Cache-Control": "private, max-age=0, no-store",
  };
  for (const [name, value] of Object.entries(metadata)) headers[`x-amz-meta-${name}`] = value;
  const response = await aws.fetch(r2Url(base, key), {
    method: "PUT",
    headers,
    body: bytes,
    signal: AbortSignal.timeout(45_000),
  });
  if (!response.ok) {
    const detail = await response.text();
    const code = detail.match(/<Code>([A-Za-z0-9]+)<\/Code>/)?.[1] || "unknown";
    throw new Error(`r2_put_${response.status}_${code}`);
  }
  await response.body?.cancel();
}

const n=180;
const imageHeaders={...cors,"Content-Type":"image/jpeg","Cache-Control":"public,max-age=86400"};
Deno.serve(async req=>{try{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method!=="GET")return reply({error:"Not found"},404);
 const url=new URL(req.url),id=url.pathname.split("/").filter(Boolean).at(-1)||"";
 if(!heroIds.has(id))return reply({error:"Not found"},404);
 const rows=await api("shop_catalog?public_id=eq."+encodeURIComponent(id)+"&published=eq.true&sale_enabled=eq.true&original_verified=eq.true&review_state=eq.qualified&preview_qa=eq.passed&select=storage_path,stickers!shop_catalog_sticker_id_fkey(status)");
 const row=rows?.[0],source=row?.storage_path;
 if(!row||row.stickers?.status==="archived"||! /^(?:catalog\/[a-zA-Z0-9_-]+|recovered-lab\/[0-9a-f]{64})\.png$/.test(source||""))return reply({error:"Not found"},404);
 const dst=privatePath("pop-peel-previews","hero-v1/180/"+id+".jpg");
 const key="previews/hero-v1/180/"+id+".jpg";
 const r2Cached=await r2Get(key).catch(()=>null);
 if(r2Cached?.ok)return new Response(r2Cached.body,{headers:{...imageHeaders,"X-Asset-Source":"R2"}});
 await r2Cached?.body?.cancel();
 const cached=await fetch(dst,{headers:auth});
 if(cached.ok){
  const bytes=new Uint8Array(await cached.arrayBuffer());
  if(bytes.length>4&&bytes[0]===255&&bytes[1]===216&&bytes.at(-2)===255&&bytes.at(-1)===217){
   await r2Put(key,bytes,"image/jpeg",{}).catch(()=>{});
  }
  return new Response(bytes,{headers:imageHeaders});
 }
 await cached.body?.cancel();
 const original=await r2Get("originals/"+source).catch(()=>null);
 if(original&&!original.ok)await original.body?.cancel();
 const r=original?.ok?original:await fetch(privatePath("pop-peel-originals",source),{headers:auth});
 if(!r.ok)return reply({error:"Original unavailable"},404);
 const len=Number(r.headers.get("content-length")||0);if(len>6000000){await r.body?.cancel();return reply({error:"Image too large"},422)}
 const bytes=new Uint8Array(await r.arrayBuffer());if(bytes.length<33||bytes.length>6000000||bytes[0]!==137||bytes[1]!==80||bytes[2]!==78||bytes[3]!==71)return reply({error:"Invalid PNG"},422);
 const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),w=dv.getUint32(16),h=dv.getUint32(20);if(w<64||h<64||w>4096||h>4096||w*h>12000000)return reply({error:"Invalid dimensions"},422);
 const img=PNG.sync.read(Buffer.from(bytes));let transparent=0,visible=0,minx=w,miny=h,maxx=-1,maxy=-1;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const a=img.data[(y*w+x)*4+3];if(a<16)transparent++;if(a>20){visible++;minx=Math.min(minx,x);maxx=Math.max(maxx,x);miny=Math.min(miny,y);maxy=Math.max(maxy,y)}}
 if(transparent<w*h*.005||visible<64){return reply({error:"Transparent PNG required"},422)}
 const out=new Uint8Array(n*n*4);for(let p=0;p<out.length;p+=4){out[p]=250;out[p+1]=247;out[p+2]=243;out[p+3]=255}
 const bw=maxx-minx+1,bh=maxy-miny+1;
 if(Math.max(bw,bh)<500){return reply({error:"Original artwork has insufficient resolution"},422)}
 const scale=Math.min(1,(n-Math.round(n*.1125))/bw,(n-Math.round(n*.1125))/bh),tw=Math.max(1,Math.round(bw*scale)),th=Math.max(1,Math.round(bh*scale)),ox=Math.floor((n-tw)/2),oy=Math.floor((n-th)/2);
 for(let y=0;y<th;y++)for(let x=0;x<tw;x++){
 const fx=Math.max(0,Math.min(bw-1,(x+.5)*bw/tw-.5)),fy=Math.max(0,Math.min(bh-1,(y+.5)*bh/th-.5)),x0=Math.floor(fx),y0=Math.floor(fy),x1=Math.min(bw-1,x0+1),y1=Math.min(bh-1,y0+1),dx=fx-x0,dy=fy-y0;
 const p0=((miny+y0)*w+minx+x0)*4,p1=((miny+y0)*w+minx+x1)*4,p2=((miny+y1)*w+minx+x0)*4,p3=((miny+y1)*w+minx+x1)*4;
 const a0=img.data[p0+3]*(1-dx)*(1-dy)/255,a1=img.data[p1+3]*dx*(1-dy)/255,a2=img.data[p2+3]*(1-dx)*dy/255,a3=img.data[p3+3]*dx*dy/255,alpha=a0+a1+a2+a3,di=((y+oy)*n+x+ox)*4;
 for(let k=0;k<3;k++)out[di+k]=Math.round(img.data[p0+k]*a0+img.data[p1+k]*a1+img.data[p2+k]*a2+img.data[p3+k]*a3+out[di+k]*(1-alpha));
 }

 const jpg=jpeg.encode({data:Buffer.from(out),width:n,height:n},80).data;
 await r2Put(key,jpg,"image/jpeg",{}).catch(()=>{});
 return new Response(jpg,{headers:imageHeaders});
 }catch(e){console.error("Hero preview unavailable",e instanceof Error?e.message:"unknown");return reply({error:"Preview unavailable"},503)}});
