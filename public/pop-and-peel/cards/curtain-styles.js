(function(global){'use strict';
const styles=Object.freeze([
 ['rose','Rose Velvet','Terciopelo rosa','#482238','#d19aaa','#824a65','#381629'],
 ['burgundy','Wine Velvet','Terciopelo borgoña','#310c20','#a95069','#72243f','#220c18'],
 ['ivory','Champagne Satin','Satén champán','#8e7355','#fff5dc','#d1b895','#a68a65'],
 ['blue','Midnight Blue','Azul medianoche','#172541','#718bb7','#344e78','#101d34'],
 ['emerald','Emerald Velvet','Terciopelo esmeralda','#12382d','#76a98b','#32674f','#102e24'],
 ['gold','Golden Theater','Teatro dorado','#71451f','#f5d993','#ba8846','#64401d']
].map(Object.freeze));const get=id=>styles.find(x=>x[0]===id)||styles[0];
const fabric=id=>{const s=get(id);return 'linear-gradient(180deg,#15091c55,transparent 24%,#ffffff0d 62%,#170a1666),repeating-linear-gradient(90deg,'+s[3]+' 0%,'+s[5]+' 5%,'+s[4]+' 11%,'+s[5]+' 17%,'+s[6]+' 25%)'};
function preview(host,id,opened=false){const s=get(id);host.replaceChildren();host.style.cssText='position:relative;isolation:isolate;height:150px;overflow:hidden;border-radius:12px;background:radial-gradient(ellipse at 50% 30%,#fff8e9,#dcc5ac);border:1px solid #c6a88a';const env=document.createElement('div');env.style.cssText='position:absolute;left:50%;top:52%;transform:translate(-50%,-50%);width:50%;height:49%;background:#eedbc6;border:1px solid #cdb49b;border-radius:3px;box-shadow:0 6px 12px #59364830';const flap=document.createElement('div');flap.style.cssText='position:absolute;inset:0;background:linear-gradient(145deg,#f7e8d9,#d6b99c);clip-path:polygon(0 0,100% 0,50% 65%)';const seal=document.createElement('span');seal.textContent='✿';seal.style.cssText='position:absolute;left:50%;top:54%;transform:translate(-50%,-50%);background:#9d5770;color:#f8e3ce;border:2px double #d79daf;border-radius:50%;width:23px;height:23px;display:grid;place-items:center;font-size:13px';env.append(flap,seal);host.append(env);for(const side of ['left','right']){const d=document.createElement('div');d.style.cssText='position:absolute;inset:0 '+(side==='left'?'auto 0 0':'0 0 auto')+';width:50.5%;background:'+fabric(id)+';box-shadow:inset 0 0 14px #29172945;transition:transform 1.85s cubic-bezier(.52,.02,.25,1);transform:'+(opened?'translateX('+(side==='left'?'-105':'105')+'%)':'none');host.append(d)}return Array.from(host.children).slice(1)}
global.PopPeelCurtains={styles,get,fabric,preview};
})(window);