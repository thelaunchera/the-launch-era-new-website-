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
    <section class="pp-confirmation-panel">
      <div class="pp-confirmation-mark" aria-hidden="true">P&amp;P</div>
      <p class="pp-confirmation-kicker" id="pp-confirmation-kicker"></p>
      <h2 class="pp-confirmation-title" id="pp-confirmation-title"></h2>
      <p class="pp-confirmation-message" id="pp-confirmation-message"></p>
      <button class="pp-confirmation-close" id="pp-confirmation-close" type="button"></button>
    </section>`;
  document.body.append(dialog);

  const kicker = dialog.querySelector('#pp-confirmation-kicker');
  const title = dialog.querySelector('#pp-confirmation-title');
  const message = dialog.querySelector('#pp-confirmation-message');
  const close = dialog.querySelector('#pp-confirmation-close');

  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });

  window.PPConfirm = Object.freeze({
    show(options = {}) {
      kicker.textContent = String(options.kicker || 'REQUEST RECEIVED');
      title.textContent = String(options.title || 'Thank you.');
      message.textContent = String(options.message || 'Your request has been received.');
      close.textContent = String(options.button || 'Got it');
      if (!dialog.open) dialog.showModal();
      close.focus({ preventScroll: true });
    },
    close() {
      if (dialog.open) dialog.close();
    }
  });
})();