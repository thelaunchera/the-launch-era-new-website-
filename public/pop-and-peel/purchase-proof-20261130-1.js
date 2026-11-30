(()=>{"use strict";
 const path=location.pathname.replace(/\/+$/,"")||"/";
 if(!new Set(["/","/es","/pop-and-peel"]).has(path)||!document.getElementById("heroArt")||!document.getElementById("cartDialog"))return;
 const url="https://ulmjngflopipcradglno.supabase.co/functions/v1/pop-peel-purchase-proof", allowed=new Set(["stickers","cards","planners"]),seen=new Set();
 const key="pp-verified-purchase-kinds-v1";
 try{for(const k of JSON.parse(sessionStorage.getItem(key)||"[]"))if(allowed.has(k))seen.add(k)}catch{}
 let nextAt=Date.now()+8000,running=false,active=null,kinds=[];
 function busy(){return document.hidden||document.documentElement.hasAttribute("data-pp-boot")||!!document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]:not([hidden]), #quickBag:not([hidden])')}
 function show(kind){
  if(busy()||active||seen.has(kind))return;
  const es=document.documentElement.lang==="es",labels={stickers:es?"Alguien compró stickers digitales":"Someone purchased digital stickers",cards:es?"Alguien compró una tarjeta digital":"Someone purchased a digital card",planners:es?"Alguien compró una agenda digital":"Someone purchased a digital planner"};
  const n=document.createElement("aside");n.className="pp-purchase-notice";n.setAttribute("role","status");n.setAttribute("aria-live","polite");n.setAttribute("aria-atomic","true");n.setAttribute("data-kind",kind);
  const mark=document.createElement("span");mark.className="pp-purchase-icon";mark.setAttribute("aria-hidden","true");mark.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8h14l1 13H4L5 8Z"/><path d="M9 9V6a3 3 0 1 1 6 0v3"/><path d="m9 14 2 2 4-4"/></svg>';
  const copy=document.createElement("div");copy.className="pp-purchase-copy";
  const brand=document.createElement("span");brand.className="pp-purchase-brand";brand.textContent="POP & PEEL STUDIO";
  const title=document.createElement("strong");title.className="pp-purchase-title";title.textContent=labels[kind];
  const meta=document.createElement("span");meta.className="pp-purchase-meta";
  const check=document.createElement("span");check.className="pp-purchase-check";check.setAttribute("aria-hidden","true");check.innerHTML='<svg viewBox="0 0 16 16" fill="none"><path d="m3.5 8.2 2.8 2.7 6.2-6.1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const proof=document.createElement("small");proof.textContent=es?"Compra reciente verificada":"Verified recent purchase";
  meta.append(check,proof);copy.append(brand,title,meta);
  const close=document.createElement("button");close.type="button";close.className="pp-purchase-close";close.textContent="×";close.setAttribute("aria-label",es?"Cerrar aviso":"Dismiss notice");
  n.append(mark,copy,close);document.body.append(n);active=n;seen.add(kind);try{sessionStorage.setItem(key,JSON.stringify([...seen]))}catch{}
  const remove=()=>{if(active!==n)return;n.remove();active=null;nextAt=Date.now()+60000};close.addEventListener("click",remove);setTimeout(remove,3000);
 }
 async function refresh(){if(running||document.hidden)return;running=true;const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6000);try{const r=await fetch(url,{cache:"no-store",signal:controller.signal});if(!r.ok){kinds=[];return}const data=await r.json();kinds=Array.isArray(data.kinds)?[...new Set(data.kinds.filter(k=>allowed.has(k)))]:[]}catch{kinds=[]}finally{clearTimeout(timer);running=false}}
 function tick(){if(active&&busy()){active.remove();active=null;nextAt=Date.now()+60000}if(Date.now()<nextAt||busy()||active)return;const next=kinds.find(k=>!seen.has(k));if(next)show(next)}
 refresh();setInterval(refresh,60000);setInterval(tick,1000);
})();