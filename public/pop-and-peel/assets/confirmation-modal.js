(() => {
  'use strict';
  if (window.PPConfirm) return;

  const styles = `
    dialog.pp-confirmation {
      width: min(calc(100% - 32px), 440px);
      max-width: 440px;
      max-height: min(86dvh, 620px);
      margin: auto;
      padding: 0;
      overflow: auto;
      border: 1px solid #ead3df;
      border-radius: 26px;
      background: #fffdfa;
      color: #242021;
      box-shadow: 0 24px 80px rgba(36,32,33,.22);
      text-align: center;
    }
    dialog.pp-confirmation::backdrop {
      background: rgba(36,32,33,.48);
      backdrop-filter: blur(5px);
      -webkit-backdrop-filter: blur(5px);
    }
    .pp-confirmation-panel { padding: 32px 26px 27px; }
    .pp-confirmation-mark {
      display: grid;
      place-items: center;
      width: 54px;
      height: 54px;
      margin: 0 auto 18px;
      border: 1px solid #e8c5d4;
      border-radius: 50%;
      background: #fff0f5;
      color: #79425c;
      font: 700 15px/1 Georgia,serif;
      letter-spacing: -.06em;
    }
    .pp-confirmation-kicker {
      margin: 0 0 8px;
      color: #79425c;
      font: 900 10px/1.4 Futura,"Trebuchet MS",Arial,sans-serif;
      letter-spacing: .18em;
      text-transform: uppercase;
    }
    .pp-confirmation-title {
      margin: 0 0 12px;
      color: #242021;
      font: normal clamp(29px,7vw,36px)/1.12 Georgia,serif;
      letter-spacing: -.03em;
    }
    .pp-confirmation-message {
      margin: 0;
      color: #654e58;
      font: 14px/1.75 Futura,"Trebuchet MS",Arial,sans-serif;
      overflow-wrap: anywhere;
    }
    .pp-confirmation-close {
      width: 100%;
      min-height: 48px;
      margin-top: 24px;
      padding: 11px 18px;
      border: 1px solid #242021;
      border-radius: 999px;
      background: #ef8cb3;
      color: #242021;
      font: 900 14px/1.3 Futura,"Trebuchet MS",Arial,sans-serif;
      box-shadow: 0 3px 0 #242021;
      cursor: pointer;
    }
    .pp-confirmation-close:focus-visible {
      outline: 3px solid #b76d8c;
      outline-offset: 3px;
    }
    .pp-confirmation-panel { position:relative; padding:54px 26px 30px; }
    .pp-confirmation-x { position:absolute; top:12px; right:12px; width:44px; height:44px; border-radius:50%; border:1px solid #ead3df; background:#fffdfa; color:#242021; font:24px/1 Arial; cursor:pointer; }
    .pp-confirmation-mark { width:84px; height:84px; border-radius:24px; background:#fbe9ef; }
    .pp-confirmation-mark svg { width:62px; height:62px; }
    .pp-confirmation-x:focus-visible { outline:3px solid #b76d8c; }
    @media (prefers-reduced-motion:no-preference) { dialog.pp-confirmation[open] .pp-confirmation-mark { animation:pp-confirm-reveal .36s ease both; } @keyframes pp-confirm-reveal { from {opacity:0;transform:translateY(6px)} to {opacity:1;transform:translateY(0)} } }
    @media (prefers-reduced-motion: reduce) {
      dialog.pp-confirmation, .pp-confirmation-close { transition: none !important; }
    }
  `;

  const style = document.createElement('style');
  style.id = 'pp-confirmation-styles';
  style.textContent = styles;
  document.head.append(style);

  const dialog = document.createElement('dialog');
  dialog.className = 'pp-confirmation';
  dialog.setAttribute('aria-labelledby', 'pp-confirmation-title');
  dialog.setAttribute('aria-describedby', 'pp-confirmation-message');
  dialog.innerHTML = `
    <section class="pp-confirmation-panel"><button type="button" class="pp-confirmation-x" aria-label="Close">×</button>
      <div class="pp-confirmation-mark" aria-hidden="true">P&amp;P</div>
      <p class="pp-confirmation-kicker" id="pp-confirmation-kicker"></p>
      <h2 class="pp-confirmation-title" id="pp-confirmation-title"></h2>
      <p class="pp-confirmation-message" id="pp-confirmation-message"></p>
      <button class="pp-confirmation-close" id="pp-confirmation-close" type="button"></button>
    </section>`;
  document.body.append(dialog);

  let timer, returnFocus;
  const kicker = dialog.querySelector('#pp-confirmation-kicker');
  const title = dialog.querySelector('#pp-confirmation-title');
  const message = dialog.querySelector('#pp-confirmation-message');
  const close = dialog.querySelector('#pp-confirmation-close');

  const mark=dialog.querySelector('.pp-confirmation-mark'), x=dialog.querySelector('.pp-confirmation-x');
  x.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{if(dialog.open)return;clearTimeout(timer);if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});});
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });

  window.PPConfirm = Object.freeze({
    show(options = {}) {
      clearTimeout(timer);
      if(!dialog.open)returnFocus=document.activeElement;
      x.setAttribute('aria-label',options.closeLabel||'Close');
      mark.textContent='P&P';
      if(options.kind){
        mark.innerHTML='<svg viewBox="0 0 80 80" aria-hidden="true"><rect x="8" y="21" width="64" height="42" rx="7" fill="#efb9d0" stroke="#79425c" stroke-width="2"/><path d="M9 25L40 46L71 25" fill="none" stroke="#79425c" stroke-width="2.5" stroke-linejoin="round"/>'+ (options.kind==='success'?'<circle cx="60" cy="59" r="13" fill="#fffdfa" stroke="#79425c" stroke-width="2"/><path d="M54 59l4 4 8-9" fill="none" stroke="#79425c" stroke-width="3" stroke-linecap="round"/>':'')+'</svg>';
      }
      kicker.textContent = String(options.kicker || 'REQUEST RECEIVED');
      title.textContent = String(options.title || 'Thank you.');
      message.textContent = String(options.message || 'Your request has been received.');
      close.textContent = String(options.button || 'Got it');
      if (!dialog.open) dialog.showModal();
      close.focus({ preventScroll: true });
      if(options.kind==='success'&&options.autoCloseMs>0)timer=setTimeout(()=>{if(dialog.open)dialog.close()},options.autoCloseMs);
    },
    close() {
      if (dialog.open) dialog.close();
    }
  });
})();