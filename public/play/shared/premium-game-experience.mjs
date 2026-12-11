// Port of the existing production premium game appearance and interactions (2026-12-11).
// Only image sources change; verified images are supplied by the parent player.
export function premiumGameExperience(gameSlug,sceneUrls,coverUrl){
  const isBoard=gameSlug==="game-great-christmas-game";
  return `<style id="pp-premium-game-experience">
:root{color-scheme:light;--pp-ink:#20252b;--pp-shadow:0 24px 70px rgba(31,42,52,.10)}
*{box-sizing:border-box}
html,body{min-height:100%;background:radial-gradient(ellipse at 12% 0%,#fff 0%,transparent 42%),linear-gradient(145deg,#f7f5f0,#edf0ed)!important;color:var(--pp-ink)!important;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display","Segoe UI",sans-serif!important}
body{padding:clamp(12px,2.5vw,32px)!important;-webkit-font-smoothing:antialiased}
[hidden]{display:none!important}
#app{width:min(100%,1120px);min-height:calc(100dvh - 24px);margin:0 auto;padding:clamp(18px,3.8vw,42px);border:1px solid rgba(255,255,255,.8);border-radius:clamp(22px,3vw,34px);background:rgba(255,254,250,.92);box-shadow:var(--pp-shadow);overflow:hidden}
#app h1,#app h2,#app h3,#setupOverlay h1,#setupOverlay h2{letter-spacing:-.045em;line-height:1.04;color:#20252b}
#app p,#setupOverlay p{line-height:1.65;color:#687078}
#app button,#setupOverlay button,button{min-height:44px;border:1px solid rgba(32,37,43,.12)!important;border-radius:999px!important;padding:11px 19px!important;background:#fff!important;color:#20252b!important;font:650 14px/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif!important;box-shadow:0 4px 12px rgba(30,40,48,.06)!important;transition:transform .2s ease,box-shadow .2s ease,background .2s ease!important;touch-action:manipulation}
#app button:hover,#setupOverlay button:hover,button:hover{transform:translateY(-2px);box-shadow:0 9px 22px rgba(30,40,48,.11)!important}
#app button:active,#setupOverlay button:active,button:active{transform:scale(.975)}
#app button:focus-visible,#setupOverlay button:focus-visible,button:focus-visible,input:focus-visible{outline:3px solid #a7c8bd!important;outline-offset:3px}
#app input,#setupOverlay input{min-height:46px;border:1px solid #dce1dd!important;border-radius:14px!important;background:#fff!important;padding:11px 14px!important;font:500 16px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif!important}
#setupOverlay,#eventOverlay,#winOverlay{backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px)}
#setupOverlay{background:rgba(26,37,39,.42)!important}
#setupOverlay>div,#eventOverlay>div,#winOverlay>div{border:1px solid rgba(255,255,255,.82)!important;border-radius:28px!important;box-shadow:0 28px 90px rgba(18,30,34,.24)!important}
#rollBtn,.primary,#startBtn{background:#202b2b!important;color:#fff!important;border-color:#202b2b!important}
#app .player-list .player{border:1px solid rgba(32,37,43,.10);border-radius:16px;padding:10px 13px;background:#fff}
#app .token{filter:drop-shadow(0 3px 4px rgba(0,0,0,.18));transition:transform .28s cubic-bezier(.2,.8,.2,1)}
#app .board,#app .game-board,#app #board,#app .board-wrap{border-radius:24px;overflow:hidden;box-shadow:0 12px 32px rgba(31,42,52,.10)}
#app .game-language button,#setupOverlay .game-language button{min-width:42px;padding-inline:13px!important}
img[src*="cover.webp"]{display:block;width:100%;max-height:min(43vh,390px);object-fit:cover;object-position:center;border-radius:24px;box-shadow:0 18px 42px rgba(31,42,52,.14);margin:0 auto 22px}
.pp-game-cover-hero{width:100%;margin:0 auto 22px;overflow:hidden;border-radius:24px;background:#173b39;box-shadow:0 18px 42px rgba(31,42,52,.14);aspect-ratio:16/8;max-height:300px}
.pp-game-cover-hero img{display:block;width:100%;height:100%;object-fit:cover}
@media(max-width:640px){body{padding:8px!important}#app{min-height:calc(100dvh - 16px);padding:16px;border-radius:22px}img[src*="cover.webp"]{max-height:34vh;border-radius:18px}.pp-game-cover-hero{aspect-ratio:4/3;border-radius:18px;max-height:240px}#setupOverlay>div,#eventOverlay>div,#winOverlay>div{width:min(94vw,560px)!important;max-height:90dvh;overflow:auto;border-radius:22px!important}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{scroll-behavior:auto!important;animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}}
/* Accessibility contrast pass: make every instructional/control label readable on light surfaces */
#app{color:#20252b!important}
#app h1,#app h2,#app h3,#app h4,#setupOverlay h1,#setupOverlay h2,#setupOverlay h3,#eventOverlay h1,#eventOverlay h2,#winOverlay h1,#winOverlay h2{color:#20252b!important;text-shadow:none!important}
#app p,#app label,#app small,#app li,#app legend,#app .muted,#app .hint,#app .help-text,#app .description,#app .subtitle,#app .instructions,#app .status,#setupOverlay p,#setupOverlay label,#setupOverlay small,#setupOverlay li,#eventOverlay p,#eventOverlay label,#eventOverlay small,#winOverlay p,#winOverlay label,#winOverlay small{color:#454d55!important;opacity:1!important;text-shadow:none!important}
#app button:not(.primary):not(#rollBtn):not(#startBtn),#setupOverlay button:not(.primary):not(#rollBtn):not(#startBtn),#eventOverlay button:not(.primary),#winOverlay button:not(.primary){color:#20252b!important;background:#fff!important;border-color:#aeb8b3!important}
#app button.primary,#app #rollBtn,#app #startBtn,#setupOverlay button.primary,#setupOverlay #rollBtn,#setupOverlay #startBtn,#eventOverlay button.primary,#winOverlay button.primary{color:#fff!important;background:#202b2b!important;border-color:#202b2b!important}
#app input,#setupOverlay input,#app select,#setupOverlay select,#app textarea,#setupOverlay textarea{color:#20252b!important;background:#fff!important;border-color:#9daaa4!important}
#app input::placeholder,#setupOverlay input::placeholder,#app textarea::placeholder,#setupOverlay textarea::placeholder{color:#66716d!important;opacity:1!important}
#app :focus-visible,#setupOverlay :focus-visible,#eventOverlay :focus-visible,#winOverlay :focus-visible{outline:3px solid #245f50!important;outline-offset:3px}
.pp-game-start-guide{margin:14px auto!important;padding:16px 18px!important;border:1px solid #cbd8d0!important;border-radius:18px!important;background:#f1f6f1!important;color:#263a32!important;max-width:760px!important}
.pp-game-start-guide strong{display:block;color:#203c32!important;font-size:17px!important;font-weight:800!important;margin-bottom:5px!important}
.pp-game-start-guide p{color:#3d4b44!important;font-size:15px!important;line-height:1.65!important;margin:0!important}
.pp-game-language{border-color:#b9c6bf!important;background:#fff!important}
.pp-game-language button{color:#26352f!important;border:1px solid #a9b8af!important;background:#fff!important}
.pp-game-language button[aria-pressed=true]{color:#fff!important;background:#24483d!important;border-color:#24483d!important}
.pp-game-scene-gallery figcaption{color:#263b33!important;background:#fff!important;font-weight:750!important}
#setupOverlay>div,#eventOverlay>div,#winOverlay>div{background:#fffdf8!important;color:#26302c!important}
#setupOverlay>div :is(p,label,small,li),#eventOverlay>div :is(p,label,small,li),#winOverlay>div :is(p,label,small,li){color:#46514b!important;opacity:1!important}
html[lang='en'] [lang='es'],html[lang='en'] [data-lang='es'],html[lang='en'] .lang-es,html[lang='es'] [lang='en'],html[lang='es'] [data-lang='en'],html[lang='es'] .lang-en{display:none!important}</style>
<script id="pp-premium-game-interactions">
(function(){
  document.documentElement.classList.add("pp-premium-game");
  var isBoard=${isBoard};
  var sceneUrls=${JSON.stringify(sceneUrls)};
  var coverUrl=${JSON.stringify(coverUrl)};
  function enhance(){
    var setup=document.querySelector("#setupOverlay");
    if(setup&&!setup.querySelector(".pp-game-language")){
      var language=document.createElement("div");language.className="pp-game-language";language.setAttribute("role","group");language.setAttribute("aria-label","Choose your language");
      ["en","es"].forEach(function(code){var b=document.createElement("button");b.type="button";b.textContent=code==="en"?"English":"Español";b.setAttribute("aria-pressed",String((document.documentElement.lang||"en").startsWith(code)));b.addEventListener("click",function(){
        language.querySelectorAll("button").forEach(function(x){x.setAttribute("aria-pressed",String(x===b))});document.documentElement.lang=code;try{localStorage.setItem("ppGameLanguage",code)}catch{};document.querySelectorAll("[data-en][data-es]").forEach(function(n){if(n.children.length===0)n.textContent=n.getAttribute("data-"+code)||n.textContent});document.querySelectorAll("[lang=en],[lang=es],[data-lang=en],[data-lang=es],.lang-en,.lang-es").forEach(function(n){var tag=(n.getAttribute("lang")||n.getAttribute("data-lang")||(n.classList.contains("lang-es")?"es":n.classList.contains("lang-en")?"en":"")).toLowerCase();if(tag==="en"||tag==="es")n.hidden=tag!==code});
        var candidates=Array.from(document.querySelectorAll(".game-language button,[data-lang],button[lang],button[aria-label]")).filter(function(x){return !x.closest(".pp-game-language")});
        var target=candidates.find(function(x){var s=((x.textContent||"")+" "+(x.getAttribute("data-lang")||"")+" "+(x.getAttribute("lang")||"")+" "+(x.getAttribute("aria-label")||"")).toLowerCase();return code==="en"?/english|\\ben\\b/.test(s):/español|espanol|spanish|\\bes\\b/.test(s)});if(target)target.click();
        ["setLanguage","changeLanguage","setLang","changeLang","switchLanguage"].forEach(function(name){try{if(typeof window[name]==="function")window[name](code)}catch{}});window.dispatchEvent(new CustomEvent("pp-game-language-change",{detail:{language:code}}));
      });language.appendChild(b)});(setup.firstElementChild||setup).insertBefore(language,(setup.firstElementChild||setup).firstChild);
    }
    if(setup&&!setup.querySelector(".pp-game-start-guide")){var guide=document.createElement("section");guide.className="pp-game-start-guide";guide.innerHTML=isBoard?'<strong>Before you play</strong><p>Add your players, choose your settings, roll the dice and take turns following the Christmas prompts.</p>':'<strong>Your Christmas mission</strong><p>Explore each illustrated room, inspect the clues, solve the four puzzles and use what you discover to unlock the final star.</p>';var hero=setup.querySelector(".pp-game-cover-hero");if(hero)hero.after(guide);else (setup.firstElementChild||setup).appendChild(guide)}
    if(setup&&!isBoard&&!setup.querySelector(".pp-game-scene-gallery")){
      var gallery=document.createElement("div");gallery.className="pp-game-scene-gallery";gallery.setAttribute("aria-label","Christmas story scenes");
      [["cookie-kitchen.webp","Cookie kitchen"],["mailroom.webp","North Pole mailroom"],["star-door.webp","The star door"],["toy-bench.webp","Toy workshop"],["winter-sky.webp","Winter sky"]].forEach(function(scene){var figure=document.createElement("figure"),img=document.createElement("img"),caption=document.createElement("figcaption");img.loading="lazy";img.alt=scene[1];img.src=sceneUrls[scene[0]];caption.textContent=scene[1];figure.append(img,caption);gallery.appendChild(figure)});
      var guide=setup.querySelector(".pp-game-start-guide");if(guide)guide.after(gallery);else (setup.firstElementChild||setup).appendChild(gallery);
    }
    var setup=document.querySelector("#setupOverlay");
    if(setup&&!setup.querySelector(".pp-game-cover-hero")){
      var hero=document.createElement("div");hero.className="pp-game-cover-hero";var cover=document.createElement("img");cover.src=coverUrl;cover.alt="Original game cover";hero.appendChild(cover);(setup.firstElementChild||setup).insertBefore(hero,(setup.firstElementChild||setup).firstChild);
    }
    document.querySelectorAll("#app button,#setupOverlay button,#eventOverlay button,#winOverlay button").forEach(function(button){
      if(button.dataset.ppEnhanced)return;button.dataset.ppEnhanced="1";
      button.addEventListener("click",function(){if(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;if(navigator.vibrate)navigator.vibrate(7);});
    });
  }
  enhance();
  if(window.MutationObserver){var observer=new MutationObserver(enhance);observer.observe(document.documentElement,{childList:true,subtree:true});}
})();
</script>`;
}
