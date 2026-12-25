// Every brush in the studio. A stroke is replayed from its points, so what is saved is what she drew, not a picture of it.
// Paper is always SIZE by SIZE, whatever the screen.
export const SIZE = 900;
export const COLORS = [
  ['#ff3b4e', 'red'], ['#ff7a2f', 'orange'], ['#ffc21f', 'gold'], ['#ffe94a', 'yellow'], ['#a5e33a', 'lime'], ['#2fbf5b', 'green'], ['#0f8f6f', 'pine'], ['#5fe3cf', 'mint'],
  ['#35c9ff', 'sky blue'], ['#2f7bff', 'blue'], ['#2b3aa8', 'navy'], ['#8a4dff', 'purple'], ['#c99bff', 'lilac'], ['#ff4fb0', 'hot pink'], ['#ff9cc8', 'pink'], ['#ffd3dc', 'blush'],
  ['#8d5a3b', 'brown'], ['#c98a52', 'caramel'], ['#f6cfa4', 'peach'], ['#fff3df', 'cream'], ['#ffffff', 'white'], ['#b9c0cf', 'silver'], ['#6d7488', 'gray'], ['#1d1a26', 'black'],
];
export const BRUSHES = [
  { id: 'crayon', name: 'Crayon', feel: 'plush', w: 26 }, { id: 'marker', name: 'Marker', feel: 'rubber', w: 24, alpha: 0.82 }, { id: 'paint', name: 'Paint', feel: 'butter', w: 40 }, { id: 'water', name: 'Watercolor', feel: 'glossy', w: 54, alpha: 0.92 },
  { id: 'pen', name: 'Pen', feel: 'rubber', w: 7 }, { id: 'glitter', name: 'Glitter', feel: 'glitter', w: 26 }, { id: 'rainbow', name: 'Rainbow', feel: 'glossy', w: 48 }, { id: 'neon', name: 'Glow', feel: 'glossy', w: 16, whole: true }, { id: 'eraser', name: 'Eraser', feel: 'plush', w: 50, erase: true },
];
export const brushOf = new Map(BRUSHES.map((b) => [b.id, b]));
export const MIRRORS = [1, 4, 6, 8, 12], WIDTHS = [0.4, 0.7, 1, 1.7, 2.8];
export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const mix = (hex, to, k) => { const a = rgb(hex), b = rgb(to); return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join()})`; };
export function dice(seed) { let s = (seed >>> 0) || 1; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- the tooth of the paper: where wax catches and where it skips ----------
const T = 256; let tooth = null;
function grain() {
  if (tooth) return tooth; const r = dice(7), out = new Float32Array(T * T);
  for (const [cell, amp] of [[2, 0.42], [4, 0.34], [8, 0.16], [32, 0.08]]) { const n = T / cell, g = Array.from({ length: n * n }, r); for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const fx = x / cell, fy = y / cell, x0 = Math.floor(fx), y0 = Math.floor(fy), u = fx - x0, v = fy - y0, a = g[y0 * n + x0], b = g[y0 * n + ((x0 + 1) % n)], c = g[((y0 + 1) % n) * n + x0], d = g[((y0 + 1) % n) * n + ((x0 + 1) % n)]; out[y * T + x] += amp * (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v); } }
  return (tooth = out);
}
const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const waxes = new Map();
function wax(ctx, color, bare) {
  const key = color + bare; let c = waxes.get(key);
  if (!c) { if (waxes.size > 48) waxes.clear(); const g = grain(), [r, gg, b] = rgb(color); c = canvas(T); const x = c.getContext('2d'), d = x.createImageData(T, T); for (let i = 0; i < g.length; i++) { const a = Math.max(0, Math.min(1, (g[i] - bare) * 9)), k = (g[i] - 0.5) * 44; d.data[i * 4] = r + k; d.data[i * 4 + 1] = gg + k; d.data[i * 4 + 2] = b + k; d.data[i * 4 + 3] = a * 255; } x.putImageData(d, 0, 0); waxes.set(key, c); }
  return ctx.createPattern(c, 'repeat');
}
// The sheet she draws on.
export function paperTexture() { const c = canvas(T), x = c.getContext('2d'), d = x.createImageData(T, T), g = grain(); for (let i = 0; i < g.length; i++) { const up = g[i] - g[(i + T + 1) % g.length], v = 251 + up * 34 + (g[i] - 0.5) * 5; d.data[i * 4] = v + 1; d.data[i * 4 + 1] = v - 1; d.data[i * 4 + 2] = v - 7; d.data[i * 4 + 3] = 255; } x.putImageData(d, 0, 0); return c; }
const drops = new Map();
function drop(color) { let c = drops.get(color); if (!c) { if (drops.size > 32) drops.clear(); c = canvas(96); const x = c.getContext('2d'), g = x.createRadialGradient(48, 48, 0, 48, 48, 48), [r, gg, b] = rgb(color), at = (k, a) => g.addColorStop(k, `rgba(${r},${gg},${b},${a})`); at(0, 0.05); at(0.6, 0.048); at(0.84, 0.045); at(0.94, 0.02); at(1, 0); x.fillStyle = g; x.fillRect(0, 0, 96, 96); drops.set(color, c); } return c; }

// ---------- mirrors ----------
export function mirrors(m) { const out = [], c = SIZE / 2; for (let k = 0; k < m; k++) for (const f of m > 1 ? [1, -1] : [1]) { const a = (Math.PI * 2 * k) / m, cos = Math.cos(a), sin = Math.sin(a), A = [cos, sin, -sin * f, cos * f]; out.push([...A, c - A[0] * c - A[2] * c, c - A[1] * c - A[3] * c]); } return out; }

const BANDS = ['#ff3b4e', '#ff9a2f', '#ffe14a', '#3fce6a', '#38a8ff', '#9a5bff'];
// One stroke being drawn. add() for each point, end() at the lift. Feeding the same points gives the same picture.
export class Stroke {
  constructor(op) {
    this.op = op; this.brush = brushOf.get(op.b) || brushOf.get('pen'); this.at = mirrors(op.m || 1); this.r = dice(op.s || 1); this.n = 0; this.gone = 0; const c = op.c;
    if (op.b === 'paint') this.lanes = Array.from({ length: 11 }, (_, i) => ({ o: (i / 10 - 0.5) * 0.9, w: 0.05 + this.r() * 0.07, c: mix(c, this.r() < 0.55 ? '#ffffff' : '#20104a', 0.08 + this.r() * 0.2) }));
    if (op.b === 'rainbow') this.lanes = BANDS.map((b, i) => ({ o: (i - 2.5) / 6, w: 1 / 5.2, c: b }));
  }
  each(ctx, fn) { ctx.save(); ctx.lineCap = ctx.lineJoin = 'round'; for (const t of this.at) { ctx.setTransform(...t); fn(ctx); } ctx.restore(); }
  add(ctx, x, y) {
    if (!this.n++) { this.p = [x, y]; this.mid = [x, y]; if (this.brush.whole) this.pts = [[x, y]]; this.dot(ctx, x, y); return; }
    const [px, py] = this.p, mx = (px + x) / 2, my = (py + y) / 2; if (this.pts) { this.pts.push([x, y]); this.p = [x, y]; this.whole(ctx); return; }
    this.seg(ctx, this.mid, this.p, [mx, my]); this.mid = [mx, my]; this.p = [x, y];
  }
  end(ctx) { if (this.n > 1 && !this.pts) this.seg(ctx, this.mid, [(this.mid[0] + this.p[0]) / 2, (this.mid[1] + this.p[1]) / 2], this.p); }
  dot(ctx, x, y) { if (this.lanes) return; if (this.pts) { this.whole(ctx); return; } this.seg(ctx, [x, y], [x, y], [x + 0.01, y]); }
  seg(ctx, a, q, b) {
    const { op } = this, w = op.w, path = (g) => { g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(q[0], q[1], b[0], b[1]); }, line = (style, width) => this.each(ctx, (g) => { g.strokeStyle = style; g.lineWidth = width; path(g); g.stroke(); }), len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (op.b === 'eraser') { ctx.save(); ctx.globalCompositeOperation = 'destination-out'; line('#000', w); ctx.restore(); }
    else if (op.b === 'crayon') { line(wax(ctx, op.c, 0.52), w * 1.14); line(wax(ctx, op.c, 0.36), w * 0.84); }
    else if (op.b === 'water') { const img = drop(op.c), step = w * 0.07; if (len < 0.1) { this.each(ctx, (g) => { for (let i = 0; i < 6; i++) g.drawImage(img, a[0] - w / 2, a[1] - w / 2, w, w); }); return; } for (this.gone += len; this.gone >= step; this.gone -= step) { const k = Math.max(0, Math.min(1, 1 - (this.gone - step) / len)), i = 1 - k, x = i * i * a[0] + 2 * i * k * q[0] + k * k * b[0], y = i * i * a[1] + 2 * i * k * q[1] + k * k * b[1], s = w * (0.94 + this.r() * 0.14), j = w * 0.05, dx = (this.r() - 0.5) * j, dy = (this.r() - 0.5) * j; this.each(ctx, (g) => g.drawImage(img, x - s / 2 + dx, y - s / 2 + dy, s, s)); } }
    else if (this.lanes) {
      if (len < 0.01) return; let nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len; if (this.nn) { nx = nx * 0.5 + this.nn[0] * 0.5; ny = ny * 0.5 + this.nn[1] * 0.5; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; } const o = this.nn || [nx, ny]; this.nn = [nx, ny];
      if (op.b === 'paint') line(op.c, w);
      this.each(ctx, (g) => { g.lineCap = op.b === 'paint' ? 'butt' : 'round'; for (const l of this.lanes) { const d = l.o * w; g.strokeStyle = l.c; g.lineWidth = Math.max(1, l.w * w); g.beginPath(); g.moveTo(a[0] + o[0] * d, a[1] + o[1] * d); g.quadraticCurveTo(q[0] + (o[0] + nx) * d * 0.5, q[1] + (o[1] + ny) * d * 0.5, b[0] + nx * d, b[1] + ny * d); g.stroke(); } });
    } else {
      line(op.c, w);
      if (op.b === 'glitter') { const step = 5; this.gone += Math.max(len, 0.02); if (len < 0.1) this.gone += 40; const bits = []; for (; this.gone >= step; this.gone -= step) for (let i = 0; i < 2; i++) { const k = this.r(), an = this.r() * 6.283, d = Math.sqrt(this.r()) * w * 0.56; bits.push([a[0] + (b[0] - a[0]) * k + Math.cos(an) * d, a[1] + (b[1] - a[1]) * k + Math.sin(an) * d, 1.2 + this.r() * this.r() * w * 0.13, Math.floor(this.r() * 5)]); } const cs = ['#ffffff', mix(op.c, '#ffffff', 0.65), mix(op.c, '#20104a', 0.3), '#fff2a8', mix(op.c, '#ffffff', 0.35)]; this.each(ctx, (g) => { for (const [x, y, s, c] of bits) { g.fillStyle = cs[c]; g.beginPath(); g.moveTo(x, y - s * 1.5); g.lineTo(x + s, y); g.lineTo(x, y + s * 1.5); g.lineTo(x - s, y); g.fill(); } }); }
    }
  }
  whole(ctx) {
    const { op, pts } = this, w = op.w; ctx.clearRect(0, 0, SIZE, SIZE);
    const path = new Path2D(); path.moveTo(...pts[0]); if (pts.length < 2) path.lineTo(pts[0][0] + 0.01, pts[0][1]); for (let i = 1; i < pts.length; i++) path.quadraticCurveTo(pts[i - 1][0], pts[i - 1][1], (pts[i - 1][0] + pts[i][0]) / 2, (pts[i - 1][1] + pts[i][1]) / 2); path.lineTo(...pts[pts.length - 1]);
    for (const [k, a, white] of [[3.4, 0.12, 0], [2.5, 0.2, 0], [1.75, 0.4, 0], [1.15, 1, 0.1], [0.55, 1, 0.86]]) { ctx.globalAlpha = a; const c = white ? mix(op.c, '#ffffff', white) : op.c; this.each(ctx, (g) => { g.strokeStyle = c; g.lineWidth = w * k; g.stroke(path); }); } ctx.globalAlpha = 1;
  }
}
