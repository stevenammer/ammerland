// The "Put it on my channel" button on the drawing pads and the dress-up stage.
(function () {
  const C = window.Channel;
  if (!C || !C.on) return;
  const $ = (id) => document.getElementById(id);
  const css = document.createElement('style');
  css.textContent = `.ch-go{font:800 19px Fredoka,system-ui,sans-serif;min-height:56px;padding:10px 20px;border:3px solid #38245c;border-radius:22px;background:#ffd21f;color:#38245c}
  .ch-veil{position:fixed;inset:0;z-index:2147482000;display:flex;align-items:center;justify-content:center;padding:18px;background:#1a1140cc}
  .ch-box{width:min(520px,100%);max-height:100%;overflow:auto;padding:20px;border-radius:26px;background:#fff;color:#38245c;text-align:center;font:700 20px Fredoka,system-ui,sans-serif}
  .ch-box img{display:block;max-width:100%;max-height:42vh;margin:0 auto 12px;border-radius:14px;border:3px solid #c9b6e8}
  .ch-box input{width:100%;box-sizing:border-box;margin:8px 0 14px;padding:12px;font:inherit;border:3px solid #c9b6e8;border-radius:16px;background:#fff;color:#38245c}
  .ch-who{margin:0 0 12px;font-size:18px}.ch-said{margin:0 0 10px;color:#8a1030}.ch-said:empty{display:none}
  .ch-row{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}.ch-box .plain{background:#fff}`;
  document.head.append(css);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  function box(...inside) {
    const veil = el('div', 'ch-veil'), card = el('div', 'ch-box');
    card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.append(...inside); veil.append(card); document.body.append(veil);
    return { card, close: () => veil.remove() };
  }
  const button = (text, run, cls) => { const b = el('button', 'ch-go ' + (cls || ''), text); b.type = 'button'; b.onclick = run; return b; };
  function tell(words) { const b = box(el('p', '', words)); b.card.append(button('OK', b.close)); }

  function offer(kind, image) {
    const img = el('img'); img.src = image; img.alt = 'What you made';
    const label = el('label', '', 'What is it called?'), name = el('input'); name.maxLength = 60; name.autocomplete = 'off'; label.append(name);
    const said = el('p', 'ch-said'); said.setAttribute('role', 'status');
    const b = box(img, label, el('p', 'ch-who', '👀 ' + C.who()), said), row = el('div', 'ch-row'), pages = [{ text: '', image }];
    row.append(button('📺 Post it', () => {
      const how = C.share(kind, name.value, pages);
      if (how === 'link') { said.textContent = C.SAID.link; return; }
      b.close(); tell(C.SAID[how]);
    }), button('Save for later', () => { const id = C.draft(kind, name.value, pages); b.close(); tell(id ? C.SAID.kept : C.SAID.full); }, 'plain'), button('Not now', b.close, 'plain'));
    b.card.append(row);
  }
  // One of her shows, pages and all. The show page draws this button when it is here.
  window.showShare = async (title, pages, said) => {
    if (JSON.stringify(pages).length > 5900000) return said(C.SAID.big);
    const b = box(el('p', '', '📺 Post “' + title + '”?'), el('p', 'ch-who', '👀 ' + C.who())), row = el('div', 'ch-row');
    row.append(button('📺 Post it', () => { b.close(); said(C.SAID[C.share('book', title, pages)]); }), button('Not now', b.close, 'plain')); b.card.append(row);
  };
  if (/^\/my-channel\//.test(location.pathname)) { const home = $('home'); home.href = '/channel/index.html'; home.textContent = '← My Channel'; }

  const LABEL = '📺 Put it on my channel';
  const pad = $('c') || $('art');
  if (/^\/coloring\//.test(location.pathname) && pad) {
    const go = button(LABEL, () => (C.blank(pad) ? tell('Draw something first!') : offer('drawing', C.picture(pad))));
    const place = $('work') || $('print').parentElement;
    const row = el('div', 'ch-row'); row.style.margin = '12px 0'; row.append(go);
    if ($('work')) place.append(row); else place.after(row);
  } else if (/^\/dress-to-impress\//.test(location.pathname) && $('print')) {
    const go = button(LABEL, () => {
      // The game makes its picture card as if to print; catchCard takes it instead of the printer.
      window.catchCard = (img) => { window.catchCard = null; offer('outfit', C.picture(img)); };
      $('print').click();
    });
    go.id = 'channelShare';
    $('print').after(go);
  }
})();
