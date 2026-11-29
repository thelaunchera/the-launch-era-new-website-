(function(global){'use strict';
const styles=Object.freeze([
 ['rose','Rose Velvet','Terciopelo rosa','#482238','#d19aaa','#824a65','#381629'],
 ['burgundy','Wine Velvet','Terciopelo borgoña','#310c20','#a95069','#72243f','#220c18'],
 ['ivory','Champagne Satin','Satén champán','#8e7355','#fff5dc','#d1b895','#a68a65'],
 ['blue','Midnight Blue','Azul medianoche','#172541','#718bb7','#344e78','#101d34'],
 ['emerald','Emerald Velvet','Terciopelo esmeralda','#12382d','#76a98b','#32674f','#102e24'],
 ['gold','Golden Theater','Teatro dorado','#71451f','#f5d993','#ba8846','#64401d'],
 ['lavender','Lavender Fairytale','Cuento lavanda','#342241','#d9c1e8','#806398','#281a33']
].map(Object.freeze));const get=id=>styles.find(x=>x[0]===id)||styles[0];
// Fabric is shaded once and reused by the editor, recipient and video; no repeating flat stripes.
const cache=new Map(),urlCache=new Map(),clamp=x=>Math.min(1,Math.max(0,x));
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
function texture(id){
 const s=get(id);if(cache.has(s[0]))return cache.get(s[0]);
 const c=document.createElement('canvas');c.width=480;c.height=800;const ctx=c.getContext('2d'),im=ctx.createImageData(c.width,c.height),dark=rgb(s[6]),mid=rgb(s[5]),light=rgb(s[4]),W=c.width,H=c.height;
 const folds=[[-.035,.102,1.05],[.085,.065,.74],[.177,.096,1.16],[.315,.075,.92],[.403,.101,1.27],[.552,.056,.74],[.649,.112,1.18],[.796,.072,.89],[.881,.095,1.23],[1.025,.078,1.02]];
 let seed=9182;const rand=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296};
 for(let py=0;py<H;py++){const y=py/(H-1),hang=Math.pow(y,1.6);
  const rows=folds.map(([p,w,h],i)=>{const wave=(.010+.012*(i%3))*Math.sin(y*(3.5+i%3)+i*1.83)+.017*Math.sin(y*6+i*2.4)*hang;return [p+wave,w*(.83+.31*y),h*(1+.07*Math.sin(y*5+i))]});
  for(let px=0;px<W;px++){const x=px/(W-1);let z=0,dz=0;
   for(const [p,w,h] of rows){const t=(x-p)/w,e=Math.exp(-t*t*3.3);z+=h*e;dz+=-6.6*h*t/w*e;}
   const normal=dz*.025,lit=.44+.47*Math.tanh(-normal*1.25),topLight=.13*Math.exp(-Math.pow((y-.16)/.24,2)),ao=.20*(1-clamp(z*1.15)),spot=.11*Math.exp(-Math.pow((x-.66)/.48,2)-Math.pow((y-.34)/.61,2));
   const rim=.08*Math.exp(-Math.pow((y-.08)/.10,2)),hem=.12*Math.exp(-Math.pow((y-.98)/.04,2));const shade=clamp(lit+topLight+spot-ao-.16*Math.pow(y,2.1)+rim-hem);const cloth=(rand()-.5)*3.3+.65*Math.sin(px*2.8+py*.21)+.4*Math.sin(py*2.2+px*.15);
   const color=shade<.48?mix(dark,mid,shade/.48):mix(mid,light,(shade-.48)/.52);
   const k=(py*W+px)*4;for(let ch=0;ch<3;ch++)im.data[k+ch]=Math.max(0,Math.min(255,color[ch]+cloth));im.data[k+3]=255;
  }
 }
 ctx.putImageData(im,0,0);const edge=ctx.createLinearGradient(0,0,W,0);edge.addColorStop(0,'#00000040');edge.addColorStop(.075,'#00000000');edge.addColorStop(.95,'#00000000');edge.addColorStop(1,'#00000040');ctx.fillStyle=edge;ctx.fillRect(0,0,W,H);
 cache.set(s[0],c);return c;
}
function fabric(id){const s=get(id);if(!urlCache.has(s[0]))urlCache.set(s[0],texture(s[0]).toDataURL('image/jpeg',.90));return 'url("'+urlCache.get(s[0])+'") center / 100% 100% no-repeat';}
function valance(id){const s=get(id);return 'radial-gradient(ellipse at 25% -28%, '+s[4]+' 0%, '+s[5]+' 36%, '+s[6]+' 57%, transparent 59%) 0 0/50% 100% repeat-x, linear-gradient(180deg,'+s[3]+' 0%, '+s[5]+' 23%, transparent 65%)'}
function paint(ctx,id,x,y,w,h,mirror=false){ctx.save();ctx.translate(x+(mirror?w:0),y);if(mirror)ctx.scale(-1,1);ctx.drawImage(texture(id),0,0,w,h);ctx.restore();}
function preview(host,id,opened=false){const s=get(id);host.replaceChildren();host.style.cssText='position:relative;isolation:isolate;height:228px;overflow:hidden;border-radius:12px;background:radial-gradient(ellipse at 50% 30%,#fff8e9,#dcc5ac);border:1px solid #c6a88a';const env=document.createElement('div');env.style.cssText='position:absolute;left:50%;top:53%;transform:translate(-50%,-50%);width:47%;height:46%;background:#eedbc6;border:1px solid #cdb49b;border-radius:3px;box-shadow:0 6px 12px #59364830';const flap=document.createElement('div');flap.style.cssText='position:absolute;inset:0;background:linear-gradient(145deg,#f7e8d9,#d6b99c);clip-path:polygon(0 0,100% 0,50% 65%)';const seal=document.createElement('span');seal.textContent='✿';seal.style.cssText='position:absolute;left:50%;top:54%;transform:translate(-50%,-50%);background:#9d5770;color:#f8e3ce;border:2px double #d79daf;border-radius:50%;width:23px;height:23px;display:grid;place-items:center;font-size:13px';env.append(flap,seal);host.append(env);const panes=[];for(const side of ['left','right']){const d=document.createElement('div');d.style.cssText='position:absolute;inset:0 '+(side==='left'?'auto 0 0':'0 0 auto')+';width:50.5%;background:'+fabric(id)+';box-shadow:none;transform-origin:center;transition:transform 2.15s cubic-bezier(.55,.04,.22,1);transform:'+(opened?'translateX('+(side==='left'?'-105':'105')+'%)':'none');host.append(d);panes.push(d)}const trim=document.createElement('div');trim.setAttribute('aria-hidden','true');trim.style.cssText='position:absolute;z-index:4;inset:0 0 auto;height:54px;pointer-events:none;background:radial-gradient(ellipse at 25% -30%,'+s[4]+' 0,'+s[5]+' 48%,transparent 51%) 0 0/50% 100% repeat-x;filter:drop-shadow(0 4px 4px #2c102e55);border-bottom:3px double #d6a94f';const bow=document.createElement('div');bow.textContent='◆';bow.style.cssText='position:absolute;z-index:5;left:50%;top:7px;transform:translateX(-50%);width:56px;height:31px;display:grid;place-items:center;color:#fff1b8;font-size:11px;border:2px solid #d6a94f;border-radius:55% 8% 55% 8%;background:linear-gradient(135deg,'+s[4]+','+s[5]+');box-shadow:0 3px 8px #2c102e55';host.append(trim,bow);for(let i=0;i<8;i++){const f=document.createElement('i');f.textContent=i%3?'✦':'✿';f.style.cssText='position:absolute;z-index:5;color:'+(i%3?'#f8d779':'#f3bdc9')+';text-shadow:0 0 6px #fff;left:'+(3+i*13.4)+'%;top:'+(i%2?9:20)+'px;font-style:normal;font-size:'+(i%3?10:15)+'px;pointer-events:none';host.append(f)}return panes}
global.PopPeelCurtains={styles,get,fabric,texture,paint,preview,valance};
})(window);
