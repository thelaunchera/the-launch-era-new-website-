// Produce the same bounded alpha-weighted decorative PNG as the historical card editor.
// Source originals are never returned and no cache writes occur during a purchase read.
const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),n=>n.toString(16).padStart(2,"0")).join("");
const validPlacement=v=>v&&typeof v.id==="string"&&/^[a-z0-9][a-z0-9_-]{0,159}$/.test(v.id)&&[["x",0,100],["y",0,100],["size",8,60],["rotation",-180,180]].every(([k,min,max])=>typeof v[k]==="number"&&Number.isFinite(v[k])&&v[k]>=min&&v[k]<=max);
export async function reduce(bucket,a){
 const size=Number(a.bytes);
 if(typeof a.key!=="string"||!/^originals\/[a-zA-Z0-9_./-]+\.png$/.test(a.key)||a.key.includes("..")||a.key.includes("//")||a.mime!=="image/png"||!Number.isSafeInteger(size)||size<33||size>5242880||!/^[a-f0-9]{64}$/.test(a.sha256||""))throw Error("Invalid decoration manifest");
 const head=await bucket.head(a.key);
 if(!head?.etag||head.size!==size||head.httpMetadata?.contentType!=="image/png")throw Error("Decoration source unavailable");
 const obj=await bucket.get(a.key,{onlyIf:{etagMatches:head.etag}});
 if(!obj?.body||obj.etag!==head.etag||obj.size!==size||obj.httpMetadata?.contentType!=="image/png"){await obj?.body?.cancel();throw Error("Decoration source changed")}
 const b=new Uint8Array(await obj.arrayBuffer());
 if(b.length!==size||[137,80,78,71,13,10,26,10].some((v,i)=>b[i]!==v)||await hash(b)!==a.sha256)throw Error("Invalid decoration source");
 const h=new DataView(b.buffer,b.byteOffset,b.byteLength),w=h.getUint32(16),height=h.getUint32(20);
 if(!w||!height||w*height>12000000)throw Error("Invalid dimensions");
 const {PNG}=await import("pngjs"),src=PNG.sync.read(Buffer.from(b));
 if(src.width!==w||src.height!==height||!src.data.some((v,i)=>i%4===3&&v<255))throw Error("Invalid transparency");
 const ratio=Math.min(1,320/Math.max(w,height)),dw=Math.max(1,Math.round(w*ratio)),dh=Math.max(1,Math.round(height*ratio)),dst=new PNG({width:dw,height:dh});
 for(let y=0;y<dh;y++)for(let x=0;x<dw;x++){const x0=Math.floor(x*w/dw),x1=Math.max(x0+1,Math.floor((x+1)*w/dw)),y0=Math.floor(y*height/dh),y1=Math.max(y0+1,Math.floor((y+1)*height/dh));let red=0,green=0,blue=0,alpha=0,n=0;for(let sy=y0;sy<y1;sy++)for(let sx=x0;sx<x1;sx++){const j=(sy*w+sx)*4,a=src.data[j+3];red+=src.data[j]*a;green+=src.data[j+1]*a;blue+=src.data[j+2]*a;alpha+=a;n++}const j=(y*dw+x)*4;dst.data[j]=alpha?Math.round(red/alpha):0;dst.data[j+1]=alpha?Math.round(green/alpha):0;dst.data[j+2]=alpha?Math.round(blue/alpha):0;dst.data[j+3]=Math.round(alpha/n)}
 const bytes=PNG.sync.write(dst);if(bytes.length>1048576)throw Error("Decoration too large");
 return "data:image/png;base64,"+bytes.toString("base64");
}
export async function readCardDecorations({env,query,params,stickers}){
 if(stickers===undefined)return [];
 if(!Array.isArray(stickers)||stickers.length>2||!stickers.every(validPlacement)||new Set(stickers.map(v=>v.id)).size!==stickers.length)throw Error("Invalid decorations");
 if(!stickers.length)return [];
 if(env.PP_NEON_TARGET!=="production"||env.PP_CARD_PERSONALIZATION_ENABLED!=="true"||!env.ASSETS)throw Error("Decoration unavailable");
 const r=await query("select public.pp_private_card_decor_manifest($1::uuid,$2::text,$3::text) as manifest",params);
 if(r.rows?.length!==1)throw Error("Decoration unavailable");
 const raw=r.rows[0].manifest,m=typeof raw==="string"?JSON.parse(raw):raw;
 if(!Array.isArray(m)||m.length!==stickers.length||!m.every((a,i)=>a?.id===stickers[i].id))throw Error("Decoration authorization failed");
 const out=[];
 for(let i=0;i<stickers.length;i++){const {id,x,y,size,rotation}=stickers[i];out.push({id,x,y,size,rotation,src:await reduce(env.ASSETS,m[i])});}
 return out;
}
