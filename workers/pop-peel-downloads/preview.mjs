import { Buffer } from "node:buffer";
import pngjs from "pngjs";
import jpeg from "jpeg-js";
const {PNG}=pngjs;
const glyph={P:["1110","1001","1110","1000","1000"],O:["0110","1001","1001","1001","0110"],E:["1111","1000","1110","1000","1111"],L:["1000","1000","1000","1000","1111"],S:["0111","1000","0110","0001","1110"],T:["111","010","010","010","010"],U:["1001","1001","1001","1001","0110"],D:["1110","1001","1001","1001","1110"],I:["111","010","010","010","111"],V:["1001","1001","1001","1001","0110"],R:["1110","1001","1110","1010","1001"],W:["10001","10001","10101","10101","01010"]};
function watermark(out,n){
 const label="POP PEEL STUDIO",s=Math.max(2,Math.round(n/320)),angle=-Math.PI/9,co=Math.cos(angle),si=Math.sin(angle);
 const width=[...label].reduce((v,ch)=>v+(glyph[ch]?(glyph[ch][0].length+1)*s:4*s),0);
 const spacingX=width+Math.round(n*.12),spacingY=Math.round(n*.20);
 const ink=(x,y,t,a)=>{if(x<0||y<0||x>=n||y>=n)return;const p=(y*n+x)*4;for(let k=0;k<3;k++)out[p+k]=Math.round(out[p+k]*(1-a)+t[k]*a)};
 for(let y=-n;y<n*2;y+=spacingY){for(let x=-n;x<n*2;x+=spacingX){let cursor=x+(Math.round(y/spacingY)%2===0?0:Math.round(spacingX/2));for(const ch of label){const g=glyph[ch];if(!g){cursor+=4*s;continue}for(let dy=0;dy<g.length;dy++)for(let dx=0;dx<g[dy].length;dx++)if(g[dy][dx]==="1")for(let sy=0;sy<s;sy++)for(let sx=0;sx<s;sx++){const u=cursor+dx*s+sx-n/2,v=y+dy*s+sy-n/2,px=Math.round(n/2+u*co-v*si),py=Math.round(n/2+u*si+v*co);ink(px+1,py+1,[255,255,255],.58);ink(px,py,[92,45,75],.49)}cursor+=(g[0].length+1)*s;}}}
}

export function renderPreview(bytes,w,h){
 if(w*h>16000000||w>8192||h>8192)throw new Error("PNG exceeds preview processing limit");
 const n=640;
 const img=PNG.sync.read(Buffer.from(bytes));let transparent=0,visible=0,minx=w,miny=h,maxx=-1,maxy=-1;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const a=img.data[(y*w+x)*4+3];if(a<16)transparent++;if(a>20){visible++;minx=Math.min(minx,x);maxx=Math.max(maxx,x);miny=Math.min(miny,y);maxy=Math.max(maxy,y)}}
 if(transparent<w*h*.005||visible<64){throw new Error("Transparent PNG required")}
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

 return jpg;
}
