// "Add to my show" on the drawing pads and the dress-up stage. The picture stays on this tablet.
(function () {
  const $ = (id) => document.getElementById(id), S = window.Shows, K = window.Craft;
  const css = document.createElement('style');
  css.textContent = `.show-go{font:800 19px Fredoka,system-ui,sans-serif;min-height:56px;padding:10px 20px;border:3px solid #38245c;border-radius:22px;background:#ffd9ea;color:#38245c}
  .show-veil{position:fixed;inset:0;z-index:2147482000;display:flex;align-items:center;justify-content:center;padding:18px;background:#1a1140cc}
  .show-box{width:min(480px,100%);max-height:100%;overflow:auto;padding:20px;border-radius:26px;background:#fff;color:#38245c;text-align:center;font:700 20px Fredoka,system-ui,sans-serif}
  .show-box img{display:block;max-width:100%;max-height:40vh;margin:0 auto 12px;border-radius:14px;border:3px solid #c9b6e8}
  .show-row{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin:12px 0}.show-box .plain{background:#fff}`;
  document.head.append(css);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const button = (text, run, cls) => { const b = el('button', 'show-go ' + (cls || ''), text); b.type = 'button'; b.onclick = run; return b; };
  function tell(words, image) {
    const veil = el('div', 'show-veil'), card = el('div', 'show-box'), row = el('div', 'show-row');
    card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true');
    if (image) { const i = el('img'); i.src = image; i.alt = ''; card.append(i); row.append(button('🎬 Go to my shows', () => { location.href = '/my-channel/index.html'; })); }
    row.append(button(image ? 'Stay here' : 'OK', () => veil.remove(), 'plain'));
    card.append(el('p', '', words), row); veil.append(card); document.body.append(veil);
  }
  function keep(from, image) {
    if (S.addPic(from, image)) tell('Saved on this tablet for your shows!', image);
    else tell('There is no room for more show pictures. Throw some away in My Channel first.');
  }
  const LABEL = '🎬 Add to my show', pad = $('c') || $('art');
  if (/^\/coloring\//.test(location.pathname) && pad) {
    const row = el('div', 'show-row'); row.append(button(LABEL, () => (K.blank(pad) ? tell('Draw something first!') : keep('drawing', K.picture(pad, 0.75, 720)))));
    if ($('work')) $('work').append(row); else $('print').parentElement.after(row);
  } else if (/^\/dress-to-impress\//.test(location.pathname) && $('print')) {
    const go = button(LABEL, () => {
      // The game makes its picture card as if to print; catchCard takes it instead of the printer.
      window.catchCard = (img) => { window.catchCard = null; keep('look', K.picture(img, 0.75, 720)); };
      $('print').click();
    });
    go.id = 'showClip'; $('print').after(go);
  }
})();
