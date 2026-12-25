// The paint screen: brushes, fill, stamps and undo, over white paper or a picture from the library.
(function (root) {
  const W = 800, H = 600;
  const COLORS = ['#23222b', '#ffffff', '#e5383b', '#f77f00', '#ffd23f', '#8ac926', '#2a9d55', '#35c4d7', '#2f6fde', '#6a4cc4', '#c05299', '#ff99c8', '#8d5524', '#f1c27d', '#9aa0a6', '#bde0fe'];
  const TOOLS = [['brush', '🖌️', 'Brush'], ['crayon', '🖍️', 'Crayon'], ['rainbow', '🌈', 'Rainbow'], ['sparkle', '✨', 'Sparkles'], ['fill', '🪣', 'Fill'], ['stamp', '⭐', 'Stamps'], ['erase', '🧽', 'Eraser']];
  const SHAPES = ['star', 'heart', 'flower', 'circle', 'square', 'triangle', 'moon', 'cloud'];

  // Paints the closed area around (x, y). `seen` is the picture as she sees it, `ink` is what gets painted.
  function fill(seen, ink, w, h, x, y, rgb) {
    const start = (y * w + x) * 4, r = seen[start], g = seen[start + 1], b = seen[start + 2];
    const same = (i) => Math.abs(seen[i] - r) + Math.abs(seen[i + 1] - g) + Math.abs(seen[i + 2] - b) <= 96;
    const hit = new Uint8Array(w * h), stack = [y * w + x];
    while (stack.length) {
      let p = stack.pop();
      if (hit[p]) continue;
      while (p % w && !hit[p - 1] && same((p - 1) * 4)) p--;
      let up = false, down = false;
      for (; ; p++) {
        hit[p] = 1;
        if (p >= w) { const a = p - w, ok = !hit[a] && same(a * 4); if (ok && !up) stack.push(a); up = ok; }
        if (p < w * (h - 1)) { const a = p + w, ok = !hit[a] && same(a * 4); if (ok && !down) stack.push(a); down = ok; }
        if (p % w === w - 1 || hit[p + 1] || !same((p + 1) * 4)) break;
      }
    }
    let count = 0;
    for (let p = 0; p < w * h; p++) {
      // One pixel over the edge, so no pale fringe is left beside a line.
      if (!(hit[p] || (p % w && hit[p - 1]) || (p % w < w - 1 && hit[p + 1]) || hit[p - w] || hit[p + w])) continue;
      const i = p * 4;
      ink[i] = rgb[0]; ink[i + 1] = rgb[1]; ink[i + 2] = rgb[2]; ink[i + 3] = 255;
      count++;
    }
    return count;
  }

  function shape(c, name, x, y, size, color) {
    const r = size / 2;
    c.save(); c.translate(x, y); c.fillStyle = color; c.strokeStyle = color === '#23222b' ? '#ffffff' : '#23222b'; c.lineWidth = Math.max(3, size / 30); c.lineJoin = 'round';
    c.beginPath();
    const circle = (cx, cy, cr) => { c.moveTo(cx + cr, cy); c.arc(cx, cy, cr, 0, Math.PI * 2); };
    if (name === 'star') for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * 0.45 : r; c.lineTo(Math.cos(a) * k, Math.sin(a) * k); }
    else if (name === 'heart') { c.moveTo(0, r * 0.85); c.bezierCurveTo(-r * 1.4, -r * 0.1, -r * 0.7, -r * 1.1, 0, -r * 0.4); c.bezierCurveTo(r * 0.7, -r * 1.1, r * 1.4, -r * 0.1, 0, r * 0.85); }
    else if (name === 'flower') for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; circle(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.42); }
    else if (name === 'circle') circle(0, 0, r);
    else if (name === 'square') c.rect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7);
    else if (name === 'triangle') { c.moveTo(0, -r); c.lineTo(r, r * 0.8); c.lineTo(-r, r * 0.8); }
    else if (name === 'moon') { c.arc(0, 0, r, Math.PI * 0.35, Math.PI * 1.65); c.bezierCurveTo(-r * 0.25, -r * 0.5, -r * 0.25, r * 0.5, r * Math.cos(Math.PI * 0.35), r * Math.sin(Math.PI * 0.35)); }
    else { circle(-r * 0.45, r * 0.1, r * 0.45); circle(r * 0.05, -r * 0.2, r * 0.6); circle(r * 0.55, r * 0.15, r * 0.4); }
    c.closePath();
    if (name !== 'cloud' && name !== 'flower') c.stroke();
    c.fill();
    if (name === 'flower') { c.beginPath(); c.fillStyle = color === '#ffd23f' ? '#ffffff' : '#ffd23f'; circle(0, 0, r * 0.35); c.fill(); }
    c.restore();
  }

  // Keep a drawing small: it shares the tablet's save space with everything else.
  function pack(canvas) {
    let out = '';
    for (const [scale, q] of [[1, 0.8], [1, 0.62], [0.8, 0.65], [0.8, 0.45], [0.6, 0.45]]) {
      let from = canvas;
      if (scale !== 1) { from = document.createElement('canvas'); from.width = canvas.width * scale; from.height = canvas.height * scale; from.getContext('2d').drawImage(canvas, 0, 0, from.width, from.height); }
      out = from.toDataURL('image/webp', q);
      if (!out.startsWith('data:image/webp')) out = from.toDataURL('image/jpeg', q);
      if (out.length <= 90000) break;
    }
    return out;
  }

  const load = (src) => new Promise((resolve) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = () => resolve(null); i.src = src; });

  // start: {paper|draw|friend, backdrop, over: stickers}. keep(data) returns false if it couldn't be saved.
  function open({ start, keep, close }) {
    const { el, button } = root.BookReader, pictures = root.BookPictures;
    const screen = el('div', 'screen paint');
    const make = (cls) => { const c = document.createElement('canvas'); c.width = W; c.height = H; c.className = cls; return c; };
    const paper = make('layer paper-layer'), ink = make('layer ink-layer'), over = make('layer over-layer');
    const pc = paper.getContext('2d'), ic = ink.getContext('2d', { willReadFrequently: true }), oc = over.getContext('2d');
    let tool = 'brush', color = COLORS[2], size = 1, stamp = 'star', flip = false, changed = false, hue = 0;
    let down = null;
    const undo = [];
    const WIDTH = [8, 20, 46], STAMP = [110, 200, 320];

    pc.fillStyle = '#ffffff'; pc.fillRect(0, 0, W, H);
    const remember = () => { undo.push(ic.getImageData(0, 0, W, H)); if (undo.length > 14) undo.shift(); changed = true; back.disabled = false; };

    const bar = el('header', 'bar');
    const stop = button('✕ Cancel', () => {
      if (!changed) return leave();
      ask('Throw this painting away?', [['Keep painting', null, 'btn gold'], ['Throw it away', leave, 'btn danger']]);
    }, 'btn cancel');
    const back = button('↶ Undo', () => { const last = undo.pop(); if (last) ic.putImageData(last, 0, 0); back.disabled = !undo.length; }, 'btn undo');
    back.disabled = true;
    const wipe = button('🗑 Start over', () => ask('Wipe the painting?', [['No', null, 'btn gold'], ['Wipe it', () => { remember(); ic.clearRect(0, 0, W, H); }, 'btn danger']]), 'btn');
    const done = button('✓ Keep it', () => {
      // Nothing painted: the page keeps the picture it had.
      if (!changed || keepNow()) leave();
      else ask('There is no room to save this. Ask a grown-up. Your painting is still here.', [['OK', null, 'btn gold']]);
    }, 'btn gold keep');
    bar.append(stop, el('h1', '', 'Paint'), back, wipe, done);

    function ask(words, answers) {
      const veil = el('div', 'veil'), card = el('div', 'card');
      card.append(el('h2', '', words), ...answers.map(([label, run, cls]) => button(label, () => { veil.remove(); if (run) run(); }, cls)));
      veil.append(card); screen.append(veil);
    }
    // If the app goes back home, or the screen is put away, mid-painting, it is kept rather than lost.
    const rescue = () => { if (changed && screen.isConnected) keepNow(); };
    const hidden = () => { if (document.visibilityState === 'hidden') rescue(); };
    const keepNow = () => {
      const out = make('flat'), c = out.getContext('2d');
      c.drawImage(paper, 0, 0); c.drawImage(ink, 0, 0);
      const ok = keep(pack(out));
      if (ok) changed = false;
      return ok;
    };
    addEventListener('pagehide', rescue);
    document.addEventListener('visibilitychange', hidden);
    function leave() { removeEventListener('pagehide', rescue); document.removeEventListener('visibilitychange', hidden); screen.remove(); close(); }

    const stage = el('div', 'stage'), sheet = el('div', 'sheet');
    sheet.append(paper, ink, over);
    // Stickers stay loose: seen while painting, never painted into the picture.
    if (start && start.over) {
      const top = el('div', 'picture stuck');
      top.append(...start.over.map(root.BookStickers.sticker));
      sheet.append(top);
    }
    stage.append(sheet);

    const tools = el('div', 'tools'), palette = el('div', 'palette'), sizes = el('div', 'sizes'), stamps = el('div', 'stamps');
    function choose(name) {
      tool = name;
      for (const b of tools.children) b.classList.toggle('on', b.dataset.tool === name);
      stamps.hidden = name !== 'stamp';
    }
    tools.append(...TOOLS.map(([name, icon, label]) => {
      const b = button('', () => choose(name), 'btn tool');
      b.append(el('i', '', icon), el('span', '', label));
      b.dataset.tool = name;
      return b;
    }));
    palette.append(...COLORS.map((c) => {
      const b = button('', () => { color = c; for (const s of palette.children) s.classList.toggle('on', s === b); if (tool === 'erase' || tool === 'rainbow') choose('brush'); }, 'swatch');
      b.style.background = c; b.setAttribute('aria-label', 'Color ' + c); b.classList.toggle('on', c === color);
      return b;
    }));
    sizes.append(...['Thin', 'Medium', 'Big'].map((label, i) => {
      const b = button('', () => { size = i; for (const s of sizes.children) s.classList.toggle('on', s === b); }, 'btn size');
      const dot = el('i'); dot.style.width = dot.style.height = [10, 20, 32][i] + 'px';
      b.append(dot); b.setAttribute('aria-label', label); b.classList.toggle('on', i === size);
      return b;
    }));
    function stampButton(name, inner) {
      const b = button('', () => { stamp = name; if (!SHAPES.includes(name)) art(name); for (const s of stamps.children) s.classList.toggle('on', s === b); }, 'stamp');
      b.append(inner); b.classList.toggle('on', name === stamp); b.setAttribute('aria-label', name.replace(/^\w+-/, ''));
      return b;
    }
    const turnRound = button('⇋', () => { flip = !flip; turnRound.classList.toggle('on', flip); }, 'stamp flip');
    turnRound.setAttribute('aria-label', 'Face the other way');
    stamps.append(turnRound, ...SHAPES.map((name) => { const c = document.createElement('canvas'); c.width = c.height = 80; const x = c.getContext('2d'); if (x) shape(x, name, 40, 40, 66, '#f77f00'); return stampButton(name, c); }),
      ...pictures.list.filter((a) => a.kind !== 'place').map((a) => { const i = el('img'); i.loading = 'lazy'; i.alt = ''; i.src = pictures.url(a.id); return stampButton(a.id, i); }));
    const cache = new Map();
    const art = (id) => { if (!cache.has(id)) { const i = new Image(); i.src = pictures.url(id); cache.set(id, i); } return cache.get(id); };

    function stampAt(c, x, y) {
      const s = STAMP[size];
      c.save(); c.translate(x, y); if (flip) c.scale(-1, 1);
      if (SHAPES.includes(stamp)) shape(c, stamp, 0, 0, s * 0.8, color);
      else {
        const i = art(stamp);
        const k = s / Math.max(i.naturalWidth, i.naturalHeight);
        c.drawImage(i, -i.naturalWidth * k / 2, -i.naturalHeight * k / 2, i.naturalWidth * k, i.naturalHeight * k);
      }
      c.restore();
    }

    // A quick tap can beat the picture off the disk, so wait for it.
    function putStamp(p) {
      const press = () => { remember(); stampAt(ic, p.x, p.y); };
      const i = SHAPES.includes(stamp) ? null : art(stamp);
      if (!i || (i.complete && i.naturalWidth)) return press();
      const want = stamp, turned = flip;
      i.addEventListener('load', () => { if (screen.isConnected && stamp === want && flip === turned) press(); }, { once: true });
    }

    function stroke(a, b) {
      const w = WIDTH[size];
      ic.save();
      ic.lineCap = ic.lineJoin = 'round';
      const line = (from, to, width, style) => { ic.beginPath(); ic.strokeStyle = ic.fillStyle = style; ic.lineWidth = width; ic.moveTo(from.x, from.y); ic.lineTo(to.x + 0.01, to.y + 0.01); ic.stroke(); };
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      if (tool === 'erase') { ic.globalCompositeOperation = 'destination-out'; line(a, b, w * 1.7, '#000'); }
      else if (tool === 'brush') line(a, b, w, color);
      else if (tool === 'rainbow') { hue = (hue + dist * 0.8) % 360; line(a, b, w * 1.2, `hsl(${hue},92%,55%)`); }
      else if (tool === 'crayon') {
        ic.fillStyle = color;
        for (let d = 0; d <= dist; d += 2) {
          const x = a.x + (b.x - a.x) * (d / (dist || 1)), y = a.y + (b.y - a.y) * (d / (dist || 1));
          for (let i = 0; i < w * 0.7; i++) { const r = Math.random() * w * 0.65, t = Math.random() * Math.PI * 2; ic.fillRect(x + Math.cos(t) * r, y + Math.sin(t) * r, 1.8, 1.8); }
        }
      } else if (tool === 'sparkle') {
        const n = Math.max(1, Math.round(dist / 14));
        for (let i = 0; i < n; i++) shape(ic, 'star', a.x + (b.x - a.x) * ((i + 1) / n) + (Math.random() - 0.5) * w * 2.4, a.y + (b.y - a.y) * ((i + 1) / n) + (Math.random() - 0.5) * w * 2.4, 10 + Math.random() * (w * 0.7 + 8), color);
      }
      ic.restore();
    }

    const at = (e) => { const r = over.getBoundingClientRect(); return { x: Math.round((e.clientX - r.left) / r.width * W), y: Math.round((e.clientY - r.top) / r.height * H) }; };
    over.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (down) return;
      const p = at(e);
      if (tool === 'fill') {
        if (p.x < 0 || p.y < 0 || p.x >= W || p.y >= H) return;
        remember();
        const flat = make('flat').getContext('2d', { willReadFrequently: true });
        flat.drawImage(paper, 0, 0); flat.drawImage(ink, 0, 0);
        const paint = ic.getImageData(0, 0, W, H);
        fill(flat.getImageData(0, 0, W, H).data, paint.data, W, H, p.x, p.y, [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)));
        ic.putImageData(paint, 0, 0);
        return;
      }
      over.setPointerCapture?.(e.pointerId);
      down = { id: e.pointerId, p };
      if (tool === 'stamp') { stampAt(oc, p.x, p.y); return; }
      remember(); stroke(p, p);
    });
    over.addEventListener('pointermove', (e) => {
      if (!down || down.id !== e.pointerId) return;
      const p = at(e);
      if (tool === 'stamp') { oc.clearRect(0, 0, W, H); stampAt(oc, p.x, p.y); }
      else stroke(down.p, p);
      down.p = p;
    });
    const up = (e) => {
      if (!down || down.id !== e.pointerId) return;
      if (tool === 'stamp') { oc.clearRect(0, 0, W, H); if (e.type === 'pointerup') putStamp(down.p); }
      down = null;
    };
    over.addEventListener('pointerup', up);
    over.addEventListener('pointercancel', up);

    screen.append(bar, tools, stage, palette, sizes, stamps);
    document.body.append(screen);
    choose('brush');

    // What the painting starts from.
    (async () => {
      const cover = (c, i) => { const k = Math.max(W / i.naturalWidth, H / i.naturalHeight); c.drawImage(i, (W - i.naturalWidth * k) / 2, (H - i.naturalHeight * k) / 2, i.naturalWidth * k, i.naturalHeight * k); };
      if (start && start.backdrop) { pc.fillStyle = start.backdrop; pc.fillRect(0, 0, W, H); }
      if (start && start.paper) { const i = await load(start.paper); if (i) cover(pc, i); }
      if (start && start.draw) { const i = await load(start.draw); if (i) cover(ic, i); }
      if (start && start.friend) { const i = await load(start.friend); if (i) { const k = Math.min(W * 0.8 / i.naturalWidth, H * 0.86 / i.naturalHeight); ic.drawImage(i, (W - i.naturalWidth * k) / 2, H * 0.95 - i.naturalHeight * k, i.naturalWidth * k, i.naturalHeight * k); } }
    })();
  }
  const api = { open, fill, pack, COLORS };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.BookPaint = api;
})(this);
