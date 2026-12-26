// The art studio: a sheet of paper, a tray of tools, pictures to color, and her own gallery.
import * as audio from '../squish3d/audio.js';
import { coinNote } from '../squish3d/coin-note.js';
import { covered } from '../squish3d/stage.js';
import { $, el, button, ICON, wireTop, toast, ask } from '../squish3d/ui.js';
import { SIZE, COLORS, BRUSHES, MIRRORS, WIDTHS, Stroke, brushOf, paperTexture } from './brushes.js';
import { STAMPS, SHAPES, drawStamp, drawShape } from './stamps.js';
import { Board } from './board.js';
import { lines as photoLines } from './photo-lines.js';
import { Store, MOST } from './store.js';
import { D, TOOL, MIRROR } from './icons.js';

const pages = window.COLOR_PAGES || [], store = new Store(localStorage), board = new Board(pages);
const paper = $('#paper'), wall = $('#wall'), strip = $('#strip');
// A grown-up can type her name on their page. Without one it's "Me".
const name = () => { try { return (window.myName ? window.myName() : localStorage.getItem('kid.name') || '').replace(/[<>&"\u0000-\u001f]/g, '').trim().slice(0, 20); } catch (e) { return ''; } };
const byline = () => `Illustrated by ${name() || 'Me'}`;
let id = null, tool = 'crayon', color = COLORS[13][0], size = 1, mirror = 1, stamp = 'heart', shape = 'petal', stroke = null, dirty = false, wet = null, soon = 0;

// ---------- the paper ----------
paper.style.backgroundImage = `url(${paperTexture().toDataURL()})`;
const guide = el('div', 'guide'); for (const [c, n] of [[board.paint, 'paint'], [board.live, 'live'], [board.lines, 'lines']]) { c.className = n; paper.append(c); } paper.append(guide);
function fit() {
  const w = innerWidth, h = innerHeight, kit = $('#kit'), wide = w > h, room = wide ? { l: 0, t: 74, w: kit.offsetLeft, h: h - 74 } : { l: 0, t: 74, w, h: kit.offsetTop - 74 }, s = Math.floor(Math.min(room.w - 26, room.h - 22));
  Object.assign(paper.style, { width: `${s}px`, height: `${s}px`, left: `${room.l + (room.w - s) / 2}px`, top: `${room.t + (room.h - s) / 2 - 2}px` });
}
const at = (e) => { const b = paper.getBoundingClientRect(); return [Math.round(((e.clientX - b.left) / b.width) * SIZE), Math.round(((e.clientY - b.top) / b.height) * SIZE)]; };
const pan = (x) => (x / SIZE) * 1.4 - 0.7;

// ---------- keeping it ----------
const keep = () => id && store.work(id, board.page || null, board.from, board.ops);
function begin() { if (id) return true; if (store.full()) { toast(`Your gallery holds ${MOST}. Let one go to make room.`, 2800); showGallery(); return false; } id = store.make(board.page || null); return true; }
function did(op) { board.push(op); keep(); dirty = true; paintDock(); clearTimeout(soon); soon = setTimeout(snap, 1500); board.press((n, img) => (img ? store.base(id, n, img) : keep())); }
// The finished look, for her gallery and her bedroom wall.
function snap() { clearTimeout(soon); if (!dirty || !id) return; settle(); dirty = false; store.touch(id); store.picture(id, board.flat(), board.ops.length > 0 || board.from > 0); }

// ---------- drawing ----------
function settle() { if (!wet) return; const w = wet; wet = null; cancelAnimationFrame(w.raf); board.lx.clearRect(0, 0, SIZE, SIZE); board.pour(w.f); }
function start(e) {
  if (stroke || !e.isPrimary || e.button > 0 || !wall.hidden || covered()) return; e.preventDefault(); settle(); if (!begin()) return; const p = at(e); try { paper.setPointerCapture(e.pointerId); } catch (err) { /* already lifted */ }
  if (tool === 'fill') { pour(p); return; } if (tool === 'stamp') { print1(p); return; }
  const seed = Math.floor(Math.random() * 1e9), b = brushOf.get(tool), op = tool === 'shape' ? { b: 'shape', k: shape, c: color, w: 7 * size, m: mirror, r: 14, p } : { b: tool, c: color, w: Math.round(b.w * size * 10) / 10, m: mirror, s: seed, p };
  board.note(); stroke = { id: e.pointerId, op, b, last: p, t: performance.now(), said: 0, own: tool === 'shape' || b.alpha || b.whole }; board.live.style.opacity = b?.alpha || 1;
  audio.feel(b?.feel || 'rubber'); audio.press(pan(p[0]), 0.25); audio.rubStart();
  if (tool === 'shape') { drawShape(board.lx, op); } else { stroke.s = new Stroke(op); stroke.s.add(stroke.own ? board.lx : board.x, ...p); } remember();
}
const remember = () => { stroke.said = performance.now(); store.live(id, board.from + board.ops.length, stroke.op); };
function move(e) {
  if (!stroke || e.pointerId !== stroke.id) return; const list = e.getCoalescedEvents?.() || [e], now = performance.now(), { op } = stroke; let gone = 0;
  for (const q of list.length ? list : [e]) { const p = at(q), d = Math.hypot(p[0] - stroke.last[0], p[1] - stroke.last[1]); if (op.b === 'shape') { op.r = Math.max(14, Math.round(Math.hypot(p[0] - op.p[0], p[1] - op.p[1]))); stroke.new = true; continue; } if (d < 3) continue; op.p.push(...p); stroke.last = p; gone += d; stroke.s.add(stroke.own ? board.lx : board.x, ...p); }
  if (op.b === 'shape' && stroke.new) { board.lx.clearRect(0, 0, SIZE, SIZE); drawShape(board.lx, op); }
  audio.rubMove((gone * paper.offsetWidth) / SIZE / Math.max(4, now - stroke.t), pan(stroke.last[0]), 0.5); stroke.t = now;
  // Written down as she goes, so a line survives the app closing under her finger.
  if (now - stroke.said > 160) remember(); if (op.p.length > 2400) finish();
}
function finish() {
  if (!stroke) return; const { op, s, own, b } = stroke; stroke = null; audio.rubStop(); audio.letGo(0, 0.15);
  if (s) s.end(own ? board.lx : board.x); if (own) { board.x.globalAlpha = b?.alpha || 1; board.x.drawImage(board.live, 0, 0); board.x.globalAlpha = 1; board.lx.clearRect(0, 0, SIZE, SIZE); } board.live.style.opacity = 1; did(op);
}
function pour(p) {
  const op = { b: 'fill', c: color, p }, f = board.flood(op); if (!f) { audio.sfx.tap(); return; } board.note(); did(op); audio.feel('glossy'); audio.press(pan(p[0]), 0.9); audio.pop(0.4, pan(p[0]));
  const { box } = f, far = Math.max(...[[box.x, box.y], [box.x + box.w, box.y], [box.x, box.y + box.h], [box.x + box.w, box.y + box.h]].map(([x, y]) => Math.hypot(x - f.x, y - f.y))) + 4, time = 160 + far * 0.45; let t0 = 0; wet = { f };
  const step = (t) => { t0 ||= t; const k = Math.min(1, (t - t0) / time), x = board.lx; if (!wet || wet.f !== f) return; x.clearRect(0, 0, SIZE, SIZE); if (k >= 1) { settle(); return; } x.save(); x.beginPath(); x.arc(f.x, f.y, far * (1 - (1 - k) ** 2.4), 0, 7); x.clip(); x.drawImage(f.c, 0, 0); x.restore(); wet.raf = requestAnimationFrame(step); }; wet.raf = requestAnimationFrame(step);
}
function print1(p) {
  const op = { b: 'stamp', k: stamp, c: color, w: Math.round(120 * size), m: mirror, a: mirror > 1 ? 0 : Math.round((Math.random() - 0.5) * 50) / 100, p }; board.note(); drawStamp(board.x, op); did(op); audio.feel('rubber'); audio.press(pan(p[0]), 0.9); audio.sfx.pop(Math.floor(p[0] / 130));
  const b = el('i', 'thud'); Object.assign(b.style, { left: `${(p[0] / SIZE) * 100}%`, top: `${(p[1] / SIZE) * 100}%`, width: `${(op.w / SIZE) * 130}%`, borderColor: color }); paper.append(b); setTimeout(() => b.remove(), 420);
}
paper.addEventListener('pointerdown', start); addEventListener('pointermove', move); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => { if (stroke && e.pointerId === stroke.id) finish(); });
paper.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });

// ---------- the tray ----------
const TOOLS = [...BRUSHES.slice(0, 8), { id: 'fill', name: 'Fill' }, { id: 'stamp', name: 'Stamps' }, { id: 'shape', name: 'Shapes' }, BRUSHES[8]];
function paintTools() { const box = $('#tools'), x = box.scrollLeft; box.replaceChildren(...TOOLS.map((t) => { const b = button(tool === t.id ? 'on' : '', `${TOOL[t.id](color)}<span>${t.name}</span>`, t.name, () => { tool = t.id; audio.sfx.tap(); paintTools(); paintStrip(); }); b.setAttribute('aria-pressed', String(tool === t.id)); return b; })); box.scrollLeft = x; }
function paintColors() { $('#colors').replaceChildren(...COLORS.map(([c, n]) => { const b = button(`well${c === color ? ' on' : ''}`, '', n, () => { color = c; if (tool === 'eraser') tool = 'crayon'; audio.pop(0.3); for (const o of $('#colors').children) o.classList.toggle('on', o === b); paintTools(); paintStrip(); }); b.style.setProperty('--c', c); return b; })); }
const small = (draw) => { const c = document.createElement('canvas'); c.width = c.height = 84; const g = c.getContext('2d'); const big = document.createElement('canvas'); big.width = big.height = SIZE; draw(big.getContext('2d')); g.drawImage(big, SIZE / 2 - 60, SIZE / 2 - 60, 120, 120, 0, 0, 84, 84); return c; }, inked = new Map();
const pic = (k, draw) => { const key = `${k}${color}`; if (!inked.has(key)) { if (inked.size > 90) inked.clear(); inked.set(key, small(draw).toDataURL()); } const i = new Image(); i.alt = ''; i.src = inked.get(key); return i; };
function paintStrip() {
  const x = strip.scrollLeft, c = SIZE / 2, bits = [], opt = (on, node, label, go) => { const b = button(`opt${on ? ' on' : ''}`, '', label, () => { go(); audio.sfx.tap(); paintStrip(); }); b.setAttribute('aria-pressed', String(on)); if (typeof node === 'string') b.innerHTML = node; else b.append(node); bits.push(b); };
  if (tool === 'stamp') for (const s of STAMPS) opt(stamp === s.id, pic(s.id, (g) => drawStamp(g, { k: s.id, c: color, w: 104, p: [c, c] })), s.name, () => { stamp = s.id; });
  if (tool === 'shape') for (const [s, n] of SHAPES) opt(shape === s, pic(`o${s}`, (g) => drawShape(g, { k: s, c: color, w: 8, r: 46, p: [c, c] })), n, () => { shape = s; });
  if (tool === 'fill') bits.push(el('p', '', 'Tap a space to fill it.')); if (bits.length && tool !== 'fill') bits.push(el('i', 'gap'));
  if (tool !== 'fill') WIDTHS.forEach((w, i) => opt(size === w, `<i class="dot" style="--d:${8 + i * 8}px;--c:${tool === 'eraser' ? '#ff9cc0' : color}"></i>`, ['Tiny', 'Small', 'Medium', 'Big', 'Huge'][i], () => { size = w; }));
  if (tool === 'eraser') { bits.push(el('i', 'gap')); const b = button('opt long', `${D.wipe}<span>Start over</span>`, 'Start over', () => { if (!board.ops.length && !board.from) return; settle(); board.note(); board.x.clearRect(0, 0, SIZE, SIZE); did({ b: 'clear' }); audio.sfx.fold(); toast('Clean paper. Undo brings it back.', 1900); }); bits.push(b); }
  else if (tool !== 'fill') { bits.push(el('i', 'gap')); for (const m of MIRRORS) opt(mirror === m, MIRROR(m), m === 1 ? 'Just draw' : m === 12 ? 'Snowflake, 12 ways' : `Mandala, ${m} ways`, () => { mirror = m; guides(); }); }
  strip.replaceChildren(...bits); strip.scrollLeft = x;
}
function guides() { guide.innerHTML = mirror > 1 ? `<svg viewBox="-50 -50 100 100">${Array.from({ length: mirror }, (_, i) => `<path d="M0 0V-70" transform="rotate(${(360 * i) / mirror})" stroke="#8a5bd8" stroke-width=".35" stroke-dasharray="1.500 1.500"/>`).join('')}<circle r="1" fill="#8a5bd8"/></svg>` : ''; }
function paintDock() { const has = board.ops.length > 0 || board.from > 0; for (const [k, off] of [['undo', !board.ops.length], ['redo', !board.undone.length], ['done', !has], ['print', !has && !board.page]]) $(`#dock [data-id=${k}]`).disabled = off; }
const back = () => { store.live(id, -1, null); keep(); dirty = true; clearTimeout(soon); soon = setTimeout(snap, 1500); paintDock(); };
const ACT = {
  fresh: ['New', () => { audio.sfx.fold(); openNew(null); }], pages: ['Pictures', showPages], gallery: ['My art', showGallery],
  undo: ['Undo', () => { if (stroke) finish(); settle(); if (board.undo()) { audio.pull(0, 0.6); back(); } }], redo: ['Redo', () => { if (stroke) finish(); settle(); if (board.redo()) { audio.sfx.pop(); back(); } }], print: ['Print', () => printIt()], done: ['Done!', done],
};
for (const [k, [n, go]] of Object.entries(ACT)) { const link = k === 'pages' && $('#dock a'), b = link || button('', '', n, go); b.innerHTML = `${D[k]}<span>${n}</span>`; b.dataset.id = k; if (link) b.addEventListener('click', (e) => { e.preventDefault(); go(); }); $('#dock').append(b); }

// ---------- opening and closing drawings ----------
async function openWork(next) { leave(); id = next; const w = store.load(next); await board.open(w); if (w.page) mirror = 1; store.g.current = next; store.save(); ready(); }
async function openNew(page) { leave(); id = null; delete store.g.current; store.save(); await board.open({ page, base: null, from: 0, ops: [] }); if (page) { tool = 'fill'; mirror = 1; } ready(); paper.classList.remove('in'); void paper.offsetWidth; paper.classList.add('in'); }
function leave() { if (stroke) finish(); settle(); snap(); }
function ready() { closeWall(); paintTools(); paintStrip(); paintDock(); guides(); }

// ---------- the wall: pictures to color, her gallery, a finished piece ----------
function openWall(title, ...kids) { if (stroke) finish(); settle(); audio.sfx.tap(); const top = el('div', 'bar'), h = el('h2'); h.textContent = title; top.append(h, button('round no', ICON.no, 'Close', () => { audio.sfx.tap(); closeWall(); })); const body = el('div', 'body'); body.append(...kids); wall.replaceChildren(top, body); wall.hidden = false; }
function closeWall() { wall.hidden = true; wall.replaceChildren(); }
const frame = (src, label, go) => { const b = button('frame', '', label, go), i = new Image(); i.alt = ''; i.src = src; b.append(i); return b; };
function showPages() { snap(); const grid = el('div', 'grid'), mine = store.list(); const photo = button('photo-sheet', '<span>Color my photo</span>', 'Color my photo', choosePhoto); photo.type = 'button'; grid.append(photo); for (const p of pages) { const was = mine.find((i) => i.page === p.id), src = (was && store.pic(was.id)) || 'data:image/svg+xml,' + encodeURIComponent(p.svg), b = frame(src, p.title, () => { audio.sfx.pop(); was ? openWork(was.id) : openNew(p.id); }), n = el('span'); n.textContent = p.title; b.classList.add('sheet'); b.append(n); grid.append(b); } openWall('Pictures to color', grid); }
function choosePhoto() {
  if (store.full()) { toast(`Your gallery holds ${MOST}. Let one go to make room.`, 2800); showGallery(); return; }
  const pick = $('#photo-input'); pick.value = '';
  pick.onchange = async () => { const file = pick.files?.[0]; if (!file) return; const src = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => ok(null); r.readAsDataURL(file); }); if (!src) { toast('That photo did not open. Try another one.'); return; }
    const img = await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; }); if (!img) { toast('That photo did not open. Try another one.'); return; }
    const longest = Math.max(img.naturalWidth, img.naturalHeight), scale = Math.min(1, 1600 / longest), w = Math.max(1, Math.round(img.naturalWidth * scale)), h = Math.max(1, Math.round(img.naturalHeight * scale)), source = document.createElement('canvas'); source.width = w; source.height = h; const x = source.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h); const art = document.createElement('canvas'); art.width = art.height = SIZE; const ax = art.getContext('2d'); ax.imageSmoothingQuality = 'high'; ax.drawImage(source, 0, 0, SIZE, SIZE); const data = ax.getImageData(0, 0, SIZE, SIZE); data.data.set(photoLines(data.data, SIZE, SIZE)); ax.putImageData(data, 0, 0); const photoId = store.makePhoto(art.toDataURL('image/png'));
    if (!photoId) { toast('There is not enough room for that photo. Your other drawings are safe.', 3600); return; }
    audio.sfx.pop(); await openWork(photoId); closeWall();
  }; pick.click();
}
let painting = 0;
function showGallery() {
  snap(); const grid = el('div', 'grid'), list = store.list(), turn = ++painting, hung = store.poster()?.id, missing = [];
  for (const i of list) { const b = frame(store.pic(i.id) || '', i.page ? pages.find((p) => p.id === i.page)?.title || 'Picture' : 'My drawing', () => { audio.sfx.pop(); showOne(i.id); }); if (i.id === hung) b.append(el('em', '', D.hang)); if (!store.pic(i.id)) missing.push([i.id, b.querySelector('img')]); grid.append(b); }
  if (!list.length) grid.append(el('p', '', 'Everything you make hangs here.')); openWall(byline(), grid);
  // Pictures from before the studio are framed one at a time.
  (async () => { for (const [k, img] of missing) { await new Promise((ok) => setTimeout(ok, 30)); if (turn !== painting) return; const b = new Board(pages), w = store.load(k); await b.open(w); const src = b.flat(); store.picture(k, src, false); img.src = src; } })();
}
function showOne(k) {
  const src = store.pic(k), i = new Image(); i.src = src || ''; i.alt = 'Your picture'; const f = el('div', 'gold'), by = el('p', 'by'), row = el('div', 'row'); by.textContent = byline(); f.append(i, by); let hung = store.poster()?.id === k && store.poster().pinned;
  const hang = button(`big blue${hung ? ' hung' : ''}`, `${D.hang}<span>${hung ? 'On my wall!' : 'Hang in my room'}</span>`, 'Hang in my room', () => { if (store.hang(k, store.pic(k))) { audio.sfx.chime(); hang.lastChild.textContent = 'On my wall!'; hang.classList.add('hung'); } });
  row.append(button('big yes', '<span>Keep drawing</span>', 'Keep drawing', () => { audio.sfx.tap(); k === id ? closeWall() : openWork(k); }), hang, button('big', `${D.print}<span>Print</span>`, 'Print', () => printIt(k)), button('gone', 'Let it go', 'Let this picture go', async () => { audio.sfx.tap(); if (await ask(`<img src="${src || ''}" alt="">`, 'Let this picture go? You can’t get it back.')) { if (k === id) { dirty = false; clearTimeout(soon); id = null; await board.open({ page: null, base: null, from: 0, ops: [] }); ready(); } store.remove(k); showGallery(); } }));
  openWall('', f, row);
}
function done() {
  if (!id) return; const k = id; if (stroke) finish(); settle(); dirty = true; snap(); showOne(k); audio.sfx.fanfare(); audio.say('Beautiful!'); confetti(); const i = store.item(k); if (i && !i.paid) { i.paid = 1; store.save(); try { window.KidRewards?.done('coloring', 'page'); } catch (e) { /* a bonus */ } }
}
function confetti() { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; const box = el('div', 'confetti'); for (let i = 0; i < 46; i++) { const b = el('i'); b.style.cssText = `left:${Math.random() * 100}%;background:${COLORS[Math.floor(Math.random() * 16)][0]};animation-delay:${Math.random() * 0.5}s;--x:${Math.random() * 120 - 60}px;--r:${Math.random() * 900}deg`; box.append(b); } document.body.append(box); setTimeout(() => box.remove(), 3200); }
async function printIt(k = id) {
  audio.sfx.tap(); leave(); let b = board; if (k && k !== id) { b = new Board(pages); await b.open(store.load(k)); } const i = new Image(), p = el('p'); i.src = b.flat(SIZE, 'image/png'); p.textContent = byline(); try { await i.decode(); } catch (e) { /* prints what it can */ } $('#sheet').replaceChildren(i, p); try { window.print(); } catch (e) { toast('No printer right now.'); }
}

// ---------- open ----------
coinNote(); wireTop($('#top')); $('#by').textContent = byline(); $('#top').insertBefore($('#by'), $('#top').lastChild);
if (window.ResizeObserver) new ResizeObserver(fit).observe($('#kit')); addEventListener('resize', fit); new ResizeObserver(fit).observe(document.documentElement);
let hushed = false; const hush = () => { const c = covered(); if (c === hushed) return; hushed = c; if (c) { if (stroke) finish(); snap(); audio.pause(); } else audio.resume(); }; setInterval(hush, 250);
document.addEventListener('visibilitychange', () => { if (document.hidden && stroke) finish(); if (document.hidden) snap(); hush(); }); addEventListener('pagehide', () => { if (stroke) finish(); snap(); });
paintColors(); fit(); const last = store.item(store.g.current) || store.item('old-free');
(async () => { if (last && !document.body.dataset.open) await openWork(last.id); else { await board.open({ page: null, base: null, from: 0, ops: [] }); ready(); } if (document.body.dataset.open) showPages(); fit(); $('#boot').classList.add('gone'); setTimeout(() => $('#boot')?.remove(), 400); window.artReady = true; })();
window.art = { board, store, state: () => ({ id, tool, color, size, mirror, page: board.page, ops: board.ops.length, from: board.from, drawing: !!stroke }) };
