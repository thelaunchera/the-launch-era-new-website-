const encoder = new TextEncoder();
const decoder = new TextDecoder();
const prefixes = ["originals/", "planner-delivery/", "card-delivery/"];
const mime = {pdf:"application/pdf",png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",webp:"image/webp",mp3:"audio/mpeg",m4a:"audio/mp4",wav:"audio/wav",mp4:"video/mp4",gif:"image/gif",zip:"application/zip"};
const common = {"Cache-Control":"private, no-store", "Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, nofollow"};
const fail = (status=404) => new Response(status===503?"Service unavailable":"Not found",{status,headers:{...common,"Content-Type":"text/plain; charset=utf-8"}});
function decode64(s) {
  if(!/^[A-Za-z0-9_-]+$/.test(s)||s.length%4===1)throw Error("encoding");
  return Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));
}
async function authorize(token, secret, now=Date.now()) {
  if(typeof secret!=="string"||secret.length<32||token.length>3000)return null;
  const parts=token.split(".");
  if(parts.length!==2)return null;
  try{
    const [payload,sig]=parts;
    const signature=decode64(sig);
    if(signature.length!==32)return null;
    const key=await crypto.subtle.importKey("raw",encoder.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["verify"]);
    if(!await crypto.subtle.verify("HMAC",key,signature,encoder.encode("pp-download-v1:"+payload)))return null;
    const data=JSON.parse(decoder.decode(decode64(payload)));
    const t=Math.floor(now/1000);
    if(data.aud!=="pop-peel-downloads"||!Number.isSafeInteger(data.exp)||data.exp<=t||data.exp>t+86400)return null;
    if(typeof data.key!=="string"||data.key.length>1024||!prefixes.some(p=>data.key.startsWith(p))||data.key.split("/").some(p=>!p||p==="."||p==="..")||/[\\\x00-\x1f\x7f]/.test(data.key))return null;
    return data;
  }catch{return null}
}
function parseRange(value,size){
  if(!value)return null;
  const m=/^bytes=(\d*)-(\d*)$/.exec(value);
  if(!m||(!m[1]&&!m[2])||size<=0)return false;
  let start,end;
  if(!m[1]){const n=Number(m[2]);if(!Number.isSafeInteger(n)||n<=0)return false;start=Math.max(0,size-n);end=size-1}
  else{start=Number(m[1]);end=m[2]?Number(m[2]):size-1;if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>=size||end<start)return false;end=Math.min(end,size-1)}
  return {offset:start,length:end-start+1,end};
}
export default {async fetch(request,env){
  const url=new URL(request.url);
  if(request.method!=="GET"&&request.method!=="HEAD")return new Response(null,{status:405,headers:{...common,Allow:"GET, HEAD"}});
  if(url.pathname==="/health")return new Response(JSON.stringify({service:"pop-peel-downloads",ready:!!env.ASSETS&&typeof env.DOWNLOAD_SIGNING_SECRET==="string"&&env.DOWNLOAD_SIGNING_SECRET.length>=32}),{headers:{...common,"Content-Type":"application/json"}});
  if(url.pathname==="/")return new Response("Pop & Peel Studio — private downloads",{headers:{...common,"Content-Type":"text/plain; charset=utf-8"}});
  if(!url.pathname.startsWith("/d/")||url.search)return fail();
  const data=await authorize(url.pathname.slice(3),env.DOWNLOAD_SIGNING_SECRET);
  if(!data)return fail();
  if(!env.ASSETS)return fail(503);
  try{
    const meta=await env.ASSETS.head(data.key);
    if(!meta)return fail();
    const range=parseRange(request.headers.get("Range"),meta.size);
    if(range===false)return new Response(null,{status:416,headers:{...common,"Content-Range":"bytes */"+meta.size}});
    const rawName=data.key.split("/").at(-1);
    const ext=rawName.split(".").at(-1).toLowerCase();
    const name=rawName.replace(/[^A-Za-z0-9._-]/g,"_").slice(0,180)||"download";
    const type=mime[ext]||"application/octet-stream";
    const inline=["pdf","png","jpg","jpeg","webp","gif","mp3","m4a","wav","mp4"].includes(ext);
    const headers={...common,"Content-Type":type,"Content-Disposition":(inline?"inline":"attachment")+'; filename="'+name+'"',"Accept-Ranges":"bytes","Content-Length":String(range?range.length:meta.size),"Content-Security-Policy":"default-src 'none'; sandbox"};
    if(range)headers["Content-Range"]="bytes "+range.offset+"-"+range.end+"/"+meta.size;
    if(request.method==="HEAD")return new Response(null,{status:range?206:200,headers});
    const obj=await env.ASSETS.get(data.key,range?{range:{offset:range.offset,length:range.length}}:undefined);
    if(!obj)return fail();
    return new Response(obj.body,{status:range?206:200,headers});
  }catch{return fail(503)}
}};
