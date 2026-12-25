// Stickers she can drag about, with two fingers to resize and turn, and a colour behind them.
(function (root) {
  const COLOURS = ['#fff3d6', '#d7f2c7', '#ffe6a3', '#cfd8ff', '#ffd6e0', '#e3d1ff', '#c7ecf5', '#ffffff'];
  const MOST = 30;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const num = (v, d) => (Number.isFinite(v) ? v : d);

  function open({ page, book, change, frame, close }) {
    const { el, button } = root.BookReader, art = root.BookStickers.art;
    const screen = el('div', 'screen sticker-board');
    const stage = el('div', 'plate'), sheet = el('div', 'picture');
    let picked = null;

    // Every edit goes through here, so a sticker on screen is always one that is saved.
    const edit = (list) => { const ok = change((p) => { p.stickers = list; }); draw(); return ok; };
    const list = () => (page.stickers || []).map((s) => Object.assign({}, s));
    const update = (fn) => {
      const all = list();
      if (!all[picked]) return;
      fn(all[picked]);
      edit(all);
    };

    const bar = el('header', 'bar');
    bar.append(el('h1', '', 'Stickers'), button('✓ Done', () => { screen.remove(); close(); }, 'btn gold done'));

    const tools = el('div', 'row sticker-tools');
    for (const [name, label, run] of [
      ['smaller', '− Smaller', (s) => { s.scale = clamp(num(s.scale, 1) / 1.2, 0.45, 3.2); }],
      ['bigger', '＋ Bigger', (s) => { s.scale = clamp(num(s.scale, 1) * 1.2, 0.45, 3.2); }],
      ['turn', '↻ Turn', (s) => { s.rotation = (num(s.rotation, 0) + 15) % 360; }],
      ['flip', '↔ Flip', (s) => { s.flipX = !s.flipX; }],
    ]) { const b = button(label, () => update(run), 'btn paper'); b.dataset.do = name; tools.append(b); }
    const off = button('✕ Take off', () => { const all = list(); all.splice(picked, 1); picked = null; edit(all); }, 'btn paper');
    off.dataset.do = 'off';
    tools.append(off);

    const tray = el('div', 'tray');
    tray.append(...Object.keys(art).map((name) => {
      const b = button('', () => {
        const all = list();
        if (all.length >= MOST) return;
        all.push({ art: name, x: Math.round(35 + Math.random() * 30), y: Math.round(35 + Math.random() * 30), scale: 1, rotation: 0, flipX: false });
        picked = all.length - 1;
        edit(all);
      }, 'stamp');
      b.innerHTML = art[name];
      b.dataset.art = name;
      b.setAttribute('aria-label', 'Add ' + name.replace(/([A-Z])/g, ' $1').toLowerCase());
      return b;
    }));

    const colours = el('div', 'colours'), hint = el('p', 'colour-hint');
    colours.append(...COLOURS.map((c) => {
      const b = button('', () => { change((p) => { p.backdrop = c; }); draw(); }, 'swatch');
      b.style.background = c; b.dataset.colour = c; b.setAttribute('aria-label', 'Background ' + c);
      return b;
    }));

    function mark() {
      [...sheet.querySelectorAll('.sticker')].forEach((s, i) => s.classList.toggle('picked', i === picked));
      for (const b of tools.children) b.disabled = picked === null;
    }
    function draw() {
      frame(sheet);
      // A scene or a painting fills the page, so there is no colour to see behind it.
      const covered = page.pic && !(page.pic.lib && !page.pic.lib.startsWith('place-'));
      colours.hidden = !!covered;
      hint.textContent = covered ? 'Tap a sticker to add it. Drag it anywhere.' : 'Tap a sticker to add it, or a colour for behind.';
      sheet.querySelectorAll('.sticker').forEach(wire);
      mark();
    }

    // One finger drags; two fingers resize and turn. Saved once, when the last finger lifts.
    function wire(node, i) {
      const fingers = new Map();
      let from = null, now = null, moved = false;
      const begin = () => {
        const [a, b] = [...fingers.values()];
        from = { x: a.x, y: a.y, at: Object.assign({}, now) };
        if (b) Object.assign(from, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, far: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)), angle: Math.atan2(b.y - a.y, b.x - a.x) });
      };
      node.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        picked = i; mark();
        if (!fingers.size) now = list()[i];
        node.setPointerCapture?.(e.pointerId);
        fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        begin();
      });
      node.addEventListener('pointermove', (e) => {
        if (!fingers.has(e.pointerId)) return;
        fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const [a, b] = [...fingers.values()], box = sheet.getBoundingClientRect();
        const x = b ? (a.x + b.x) / 2 : a.x, y = b ? (a.y + b.y) / 2 : a.y;
        if (!moved && !b && Math.hypot(x - from.x, y - from.y) < 4) return;
        moved = true;
        now.x = clamp(num(from.at.x, 50) + (x - from.x) / (box.width || 1) * 100, 4, 96);
        now.y = clamp(num(from.at.y, 50) + (y - from.y) / (box.height || 1) * 100, 4, 96);
        if (b) {
          now.scale = clamp(num(from.at.scale, 1) * Math.hypot(b.x - a.x, b.y - a.y) / from.far, 0.45, 3.2);
          now.rotation = Math.round(num(from.at.rotation, 0) + (Math.atan2(b.y - a.y, b.x - a.x) - from.angle) * 180 / Math.PI);
        }
        const shown = root.BookStickers.sticker(now);
        node.style.left = shown.style.left; node.style.top = shown.style.top; node.style.transform = shown.style.transform;
      });
      const lift = (e) => {
        if (!fingers.delete(e.pointerId)) return;
        if (fingers.size) return begin();
        if (!moved) return;
        moved = false;
        const all = list();
        all[i] = now;
        edit(all);
      };
      node.addEventListener('pointerup', lift);
      node.addEventListener('pointercancel', lift);
    }

    stage.append(sheet);
    screen.append(bar, stage, hint, tools, tray, colours);
    document.body.append(screen);
    draw();
  }

  root.BookStickerBoard = { open, COLOURS };
})(this);
