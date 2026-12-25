// The doll: an original, fully clothed character built from code, with every wardrobe piece.
// Pieces are written for a plain stance (hips at 0.76, head at 1.56); `figure` then gives her longer legs.
import { THREE, V, ball, box, cyl, cone, torus, gem, lathe, limb, sweep, move, starShape, heartShape, collector, scaleUV, paintPattern, paintStar, paintHeart, cloth, sheet, ringAt, merge } from './kit3d.js';
import { HEAD_Y, HEAD_R, headShape, faceTexture } from './face.js';
import { hair } from './hair.js';
import { setPose, makeSwing } from './poses.js';

const L = window.DressLogic, K = window.DressLooks;
const PI = Math.PI;
const LEG_X = 0.088;
const SHOULDER = [0.187, 1.098], ELBOW_Y = 0.905, WRIST_Y = 0.715;
const dark = (c, k = 0.25) => L.darken(c, k), light = (c, k = 0.3) => L.lighten(c, k);
const RAINBOW = ['#ff5f8f', '#ff9f43', '#ffd93d', '#63d471', '#4dabf7', '#9b6cf0'];
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- her figure ----------
const LEGS = 1.34, ANKLE = 0.14, HIP = 0.76, LIFT = (HIP - ANKLE) * (LEGS - 1);
const tall = (y) => (y <= ANKLE ? y : y < HIP ? ANKLE + (y - ANKLE) * LEGS : y + LIFT);
const LOWER = new Set(['hips', 'skirt', 'cape', 'legL', 'legR', 'kneeL', 'kneeR']);
const lifted = (name, y) => (LOWER.has(name) ? tall(y) : y + LIFT);
const HEAD_SIZE = 0.79, HEAD_AT = 1.222 + LIFT;

// Rings around her body: [half across, half deep, height].
const BODY = [[0.144, 0.098, 0.72], [0.142, 0.1, 0.78], [0.128, 0.097, 0.85], [0.121, 0.096, 0.91], [0.136, 0.11, 0.98], [0.156, 0.115, 1.05], [0.172, 0.104, 1.1], [0.166, 0.089, 1.137], [0.118, 0.074, 1.172], [0.057, 0.055, 1.21]];
const bodyAt = (y) => {
  for (let i = 1; i < BODY.length; i++) if (y <= BODY[i][2]) { const a = BODY[i - 1], b = BODY[i], k = Math.max(0, (y - a[2]) / (b[2] - a[2])); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }
  return BODY.at(-1);
};
const frontZ = (y, out = 0.02) => bodyAt(y)[1] + out;
// Rings that follow her from `from` up, standing `out` away, and looser by `loose` toward the hem.
const fitted = (from, out, loose = 0, to = 1.21) => {
  const rings = [], n = 9;
  for (let i = 0; i <= n; i++) { const y = from + (to - from) * (i / n), [rx, rz] = bodyAt(y), k = 1 - i / n, o = out * (y > 1.17 ? 0.7 : 1) + loose * k ** 1.6; rings.push([rx + o, rz + o * 0.9, y]); }
  return rings;
};
// Soft pulls and wrinkles, deeper toward the hem.
const drape = (size, seed = 0) => (a, k) => {
  const w = Math.sin(a * 5 + k * 6 + seed) * 0.6 + Math.sin(a * 9 - k * 11 + seed * 2) * 0.4, deep = size * (0.25 + 0.75 * k);
  return [w * deep, w * 0.55 * (0.3 + 0.7 * k)];
};
const gathers = (n, size, sharp = false) => (a, k) => { const w = sharp ? 1 - 2 * Math.abs(((a * n) / PI) % 2 - 1) : Math.cos(a * n) + 0.25 * Math.cos(a * n * 2 + 1); return [w * size * Math.min(1, k * 1.25 + 0.06), w * Math.min(1, 0.35 + k)]; };
const band = (y, out, tube, sy = 1) => { const [rx, rz] = bodyAt(y); return sheet(30, 6, (i, j) => { const a = (i / 30) * PI * 2, b = (j / 6) * PI * 2 + PI, c = Math.cos(b) * tube; return { p: [Math.sin(a) * (rx + out + c), y + Math.sin(-b) * tube * sy, Math.cos(a) * (rz + out + c)] }; }, { closed: true }); };

// A curved badge on the chest.
function decal(ctx, y, w, h, paint, key, out = 0.031) {
  const { bag, add, bones } = ctx;
  const g = sheet(10, 6, (i, j) => { const yy = y + h / 2 - (j / 6) * h, [rx, rz] = bodyAt(yy), a = ((i / 10) - 0.5) * (w / (rx + out)); return { p: [Math.sin(a) * (rx + out), yy, Math.cos(a) * (rz + out)] }; });
  const m = bag.mat('#ffffff', { map: bag.canvasTexture(128, 128, paint), key: 'decal' + key, basic: true });
  m.transparent = true; m.alphaTest = 0.4;
  add(bones.spine, m, g);
}
const PRINTS = {
  diamond: (c, col) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(64, 64, 44, 0, 7); c.fill(); c.fillStyle = col; c.beginPath(); c.moveTo(64, 30); c.lineTo(90, 64); c.lineTo(64, 98); c.lineTo(38, 64); c.fill(); },
  heart: (c, col) => { c.fillStyle = '#fff'; paintHeart(c, 64, 66, 42); c.fillStyle = light(col, 0.15); paintHeart(c, 64, 66, 24); },
  star: (c) => { c.fillStyle = '#b06a00'; paintStar(c, 64, 66, 62); c.fillStyle = '#ffe14d'; paintStar(c, 64, 66, 50); },
  sun: (c) => { c.fillStyle = '#ff8a3d'; for (let i = 0; i < 10; i++) { c.save(); c.translate(64, 64); c.rotate(i * PI / 5); c.fillRect(-5, -58, 10, 20); c.restore(); } c.beginPath(); c.arc(64, 64, 30, 0, 7); c.fill(); c.fillStyle = '#fff6c2'; c.beginPath(); c.arc(64, 64, 20, 0, 7); c.fill(); },
  burst: (c) => { c.fillStyle = '#e8416a'; paintStar(c, 64, 66, 64); c.save(); c.translate(64, 66); c.rotate(PI / 5); c.fillStyle = '#ffd93d'; paintStar(c, 0, 0, 50); c.restore(); c.fillStyle = '#fff'; paintStar(c, 64, 66, 24); },
  bolt: (c) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(64, 64, 52, 0, 7); c.fill(); c.fillStyle = '#ffb000'; c.beginPath(); c.moveTo(76, 14); c.lineTo(34, 72); c.lineTo(62, 72); c.lineTo(50, 116); c.lineTo(96, 52); c.lineTo(66, 52); c.fill(); },
  number: (c) => { c.fillStyle = '#fff'; c.font = '900 92px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('7', 64, 70); },
  planet: (c) => { c.fillStyle = '#7cf0ff'; c.beginPath(); c.arc(64, 64, 30, 0, 7); c.fill(); c.strokeStyle = '#ffe57a'; c.lineWidth = 9; c.beginPath(); c.ellipse(64, 66, 56, 16, -0.35, 0, 7); c.stroke(); c.fillStyle = '#fff'; paintStar(c, 24, 24, 14); paintStar(c, 104, 102, 11); },
};


// ---------- fabric ----------
const weave = {
  denim: (c, col) => { c.fillStyle = col; c.fillRect(0, 0, 128, 128); for (let i = 0; i < 128; i += 3) { c.strokeStyle = i % 2 ? 'rgba(255,255,255,.09)' : 'rgba(10,10,60,.09)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 40, 128); c.moveTo(i - 128, 0); c.lineTo(i - 88, 128); c.stroke(); } },
  knit: (c, col) => { c.fillStyle = col; c.fillRect(0, 0, 128, 128); c.lineWidth = 3; for (let y = 0; y < 128; y += 8) for (let x = 0; x < 128; x += 16) { c.strokeStyle = 'rgba(40,0,40,.2)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 8, y + 7); c.lineTo(x + 16, y); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.2)'; c.beginPath(); c.moveTo(x, y + 3); c.lineTo(x + 8, y + 10); c.lineTo(x + 16, y + 3); c.stroke(); } },
  glitter: (c, col) => { c.fillStyle = col; c.fillRect(0, 0, 128, 128); for (let i = 0; i < 520; i++) { c.fillStyle = ['rgba(255,255,255,.75)', 'rgba(255,240,190,.5)', 'rgba(60,0,80,.25)'][i % 3]; c.fillRect((i * 53) % 128, (i * 89 + (i >> 3) * 7) % 128, 1.6, 1.6); } },
};
const fabric = (ctx, cat, kind, color, o = {}) => ctx.bag.mat(color, { map: ctx.bag.canvasTexture(128, 128, (c) => weave[kind](c, color)), key: kind + cat, ...o });
const stripeTexture = (bag, a, b) => bag.canvasTexture(64, 64, (c) => { c.fillStyle = a; c.fillRect(0, 0, 64, 64); c.fillStyle = b; c.fillRect(0, 0, 64, 24); });


// ---------- sleeves ----------
function sleeves(ctx, material, length, { out = 0.012, cuff, wide = 0.006 } = {}) {
  const { add, bones } = ctx;
  if (length === 'none' || ctx.sleeveless) return;
  for (const s of [-1, 1]) {
    const x = s * SHOULDER[0], upper = s < 0 ? bones.armL : bones.armR, fore = s < 0 ? bones.elbowL : bones.elbowR, r = 0.05 + out;
    if (length === 'puff') {
      add(upper, material, cloth([[0.047, 0.047, 1.0], [0.082, 0.08, 1.03], [0.092, 0.09, 1.075], [0.075, 0.075, 1.125], [0.03, 0.03, 1.16], [0.004, 0.004, 1.165]], { seg: 24, rows: 9, x: x + s * 0.004, fold: (a, k) => { const w = Math.cos(a * 9); return [w * 0.0055 * Math.sin(PI * k), w * 0.75 * Math.sin(PI * Math.min(1, k * 1.05))]; }, u: 2, lip: 0.006 }));
      if (cuff) add(upper, cuff, torus(0.051, 0.0115, x + s * 0.004, 1.003, 0, PI / 2));
      continue;
    }
    const end = length === 'short' ? 0.985 : ELBOW_Y - 0.004, short = length === 'short';
    const wrinkle = (a, k) => { const w = Math.sin(k * 15 + Math.cos(a + s) * 2.2) * Math.min(1, k * 1.6) * (1 - smooth(0.85, 1, k)); return short ? drape(0.0035, s)(a, k) : [w * 0.003, w * 0.42]; };
    add(upper, material, cloth([[r - 0.004 + (short ? wide * 2 : 0), r - 0.004 + (short ? wide * 2 : 0), end], [r + (short ? wide : 0), r + (short ? wide : 0), (end + SHOULDER[1]) / 2], [r, r - 0.002, SHOULDER[1] - 0.012], [r * 0.9, r * 0.9, SHOULDER[1] + r * 0.28], [r * 0.62, r * 0.7, SHOULDER[1] + r * 0.6], [r * 0.12, r * 0.2, SHOULDER[1] + r * 0.78]], { seg: 16, rows: 9, x, fold: wrinkle, u: 2, lip: short ? 0.012 : 0 }));
    if (short) { if (cuff) add(upper, cuff, torus(r - 0.003 + wide * 2, 0.0075, x, end + 0.012, 0, PI / 2)); continue; }
    add(fore, material, ball(r - 0.004, x, ELBOW_Y, 0), cloth([[r - 0.004 + wide, r - 0.004 + wide, WRIST_Y + 0.012], [r - 0.004, r - 0.004, WRIST_Y + 0.09], [r - 0.005, r - 0.005, ELBOW_Y]], { seg: 16, rows: 8, x, fold: (a, k) => { const w = Math.sin(k * 13 + Math.cos(a) * 2) * (1 - k * 0.6) * smooth(0, 0.15, k); return [w * 0.0035, w * 0.5]; }, u: 2, lip: 0.012 }));
    if (cuff) add(fore, cuff, torus(r - 0.002 + wide, 0.0105, x, WRIST_Y + 0.022, 0, PI / 2));
  }
}
// ---------- skirts ----------
// flat: waist, hem, how wide the hem is, how many folds and how deep.
function skirt(top, hem, wide, n, deep, { waist = 0.128, sharp = false, puff = 0.62, tone = 1, rows = 11, seg, u = 6, v = 2, lip = 0.014, sway = 1, from = 0, grow = 0 } = {}) {
  const fold = gathers(n, deep, sharp), cols = seg || Math.min(84, n * 5), free = sway * Math.min(1, 0.45 + (top - hem) * 0.8);
  const point = (i, k, inset = 0, up = 0) => { const a = (i / cols) * PI * 2, [push, lit] = fold(a, k), r = waist + (wide - waist) * k ** puff + push + grow - inset; return { p: [Math.sin(a) * r, top - (top - hem) * k + up, Math.cos(a) * r * 0.87], tone: tone * (1 + (lit < 0 ? lit * 0.4 : lit * 0.1)), sway: free * k }; };
  const out = [sheet(cols, rows, (i, j) => point(i, from + (1 - from) * (j / rows)), { closed: true, u, v })];
  if (lip) out.push(sheet(cols, 2, (i, j) => { const q = point(i, 1, lip * j * 0.8, j === 2 ? 0.045 : 0); q.tone *= [0.92, 0.6, 0.34][j]; return q; }, { closed: true, u, v: 0.05 }));
  return out;
}
// A frill sewn along a line, at height y and `r` wide.
const frill = (y, r, h, n, { wide = 0.03, tone = 1, sway = 0.6 } = {}) => cloth([[r + wide, (r + wide) * 0.87, y - h], [r + wide * 0.6, (r + wide * 0.6) * 0.87, y - h * 0.5], [r, r * 0.87, y]], { seg: Math.min(96, n * 4), rows: 3, fold: (a, k) => { const w = Math.cos(a * n); return [w * 0.013 * k, w * (0.4 + 0.6 * k)]; }, sway, tone, lip: 0.005, u: 6, v: 0.4 });
const keepSway = (g, k) => { const c = g.attributes.cloth || new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2).fill(1), 2); for (let i = 0; i < c.count; i++) c.setY(i, k); g.setAttribute('cloth', c); return g; };

// ---------- tops ----------
// `over` is true when this is worn open on top of something else.
function top(ctx, id, slot = 'top') {
  const over = slot === 'over', spec = K.SPEC[id], { bag, add, bones, colorOf, trimOf, patterned } = ctx;
  const c = colorOf(slot, spec.c), t = trimOf(slot, spec.t), o = over ? 0.021 : 0;
  let m = patterned(slot, c, 5, 2.4);
  if (!m && spec.stripes) { m = bag.mat(c, { map: stripeTexture(bag, c, t), key: 'stripe' + slot }); m.map.repeat.set(1, 3); }
  if (!m && spec.dots) m = bag.mat(c, { map: bag.canvasTexture(128, 128, (x) => paintPattern(x, 128, 1, c, t)), key: 'dots' });
  if (!m && spec.cloth) { m = fabric(ctx, slot, spec.cloth, c, { shine: spec.cloth === 'glitter' ? 60 : 0 }); m.map.repeat.set(spec.cloth === 'glitter' ? 2 : 3, 2.5); }
  const shiny = ['gown', 'partydress', 'rebel', 'bodice', 'guardian', 'ballgown', 'moongown'].includes(spec.kind);
  if (!m) m = bag.mat(c, { shine: shiny ? 40 : 0 });
  const trim = bag.mat(t, { shine: 30 }), deep = bag.mat(dark(c), { shine: shiny ? 30 : 0 }), white = bag.mat('#fbfbff'), gold = bag.mat('#ffd04a', { shine: 80 });
  // A dress skirt can have its own colour and pattern.
  const sc = ctx.skirtOf(slot, c), sm = ctx.skirtCloth(slot, sc, 5, 2.4) || (sc === c ? m : bag.mat(sc, { shine: shiny ? 40 : 0 }));
  const spine = bones.spine, hipsy = bones.skirt;
  const rise = { tutu: 0.868, petal: 0.862, flowing: 0.86, ruffle: 0.858, pleated: 0.852 }[ctx.skirted] || (ctx.skirted && over ? 0.866 : 0);
  const torso = (from = 0.83, { out = 0.014, loose = 0.012, fold = 0.0035, material = m, lip = 0.012 } = {}) => {
    if (rise > from) { from = rise; loose = over ? 0.02 : 0.012; }
    const open = over ? 0.5 : 0;
    add(spine, material, cloth(fitted(from, out + o, loose + o * 0.6), { seg: 34, rows: 12, from: open, arc: PI * 2 - open * 2, fold: drape(fold, id.length), lip, u: 1, v: (1.2 - from) / 0.4 }));
    if (over) for (const s of [-1, 1]) { // the turned-back front edges
      const edge = [];
      for (let i = 0; i <= 8; i++) { const y = from + 0.01 + (1.165 - from) * (i / 8), [rx, rz] = bodyAt(y), a = 0.5 - (i > 5 ? (i - 5) * 0.03 : 0), e = out + o + (loose + o * 0.6) * (1 - i / 8) ** 1.6 + 0.004; edge.push([s * Math.sin(a) * (rx + e), y, Math.cos(a) * (rz + e * 0.9)]); }
      add(spine, ['hoodie', 'cardigan', 'zip'].includes(spec.kind) ? deep : trim, sweep(edge, (k) => 0.009 + (['jacket', 'blazer', 'rebel', 'shirt'].includes(spec.kind) ? 0.016 * smooth(0.45, 0.85, k) * (1 - smooth(0.93, 1, k)) : 0.002), { seg: 14, round: 6 }));
    }
  };
  const hem = (y, material = deep, out = 0.02, tube = 0.0125) => { if (rise > y) { y = rise + 0.004; out = 0.018; } if (!over) add(spine, material, band(y, out + 0.01, tube, 1.3)); };
  const neck = (material = deep) => add(spine, material, torus(0.069, 0.0125, 0, 1.2, 0.004, PI / 2 + 0.16));
  const button = (y, material = white) => { if (!over && y > rise + 0.015) add(spine, material, ball(0.0135, 0, y, frontZ(y, 0.03), 1, 1, 0.6, 8, 6)); };
  const strip = (from, to, w, material, x = 0, out = 0.02) => { from = Math.max(from, rise + 0.008); if (!over) add(spine, material, sweep([[x, from, frontZ(from, out + 0.008)], [x, (from + to) / 2, frontZ((from + to) / 2, out)], [x * 0.9, to, frontZ(to, out)]], () => w, { seg: 8, round: 6 })); };
  const collar = (material) => { for (const s of [-1, 1]) add(spine, material, move(new THREE.ConeGeometry(0.05, 0.1, 3), s * (over ? 0.066 : 0.046), 1.16, frontZ(1.15, 0.028 + o), -0.3, 0, s * 2.35, 1, 1, 0.3)); };
  const print = () => spec.print && !over && decal(ctx, 1.02, 0.17, 0.17, (x) => PRINTS[spec.print](x, c), spec.print + slot, ['jersey', 'hoodie'].includes(spec.kind) ? 0.045 : 0.031);
  const pockets = (y = 0.92) => { y = Math.max(y, rise ? rise + 0.05 : 0); for (const s of [-1, 1]) { const [rx, rz] = bodyAt(y), a = over ? 0.85 : 0.6; add(spine, deep, box(0.062, 0.012, 0.01, s * Math.sin(a) * (rx + 0.022 + o), y, Math.cos(a) * (rz + 0.022 + o), 0, s * a, 0)); } };
  const waistband = (material = trim, tube = 0.017, y = 0.868) => add(spine, material, band(y, 0.014, tube, 1.25));
  const bow = (x, y, z, r, part = spine, material = trim) => { for (const s of [-1, 1]) add(part, material, move(new THREE.SphereGeometry(r, 10, 8), x + s * r * 0.95, y, z, 0, 0, s * 0.35, 1, 0.66, 0.42)); add(part, material, ball(r * 0.4, x, y, z + r * 0.15)); for (const s of [-1, 1]) add(part, material, sweep([[x, y, z], [x + s * r * 0.6, y - r * 1.2, z + 0.004], [x + s * r * 0.9, y - r * 2.3, z]], (k) => r * 0.24 * (1 - k * 0.3), { seg: 5, round: 5 })); };
  const long = (o2 = {}) => sleeves(ctx, m, 'long', { out: 0.013 + o * 0.6, ...o2 });
  switch (spec.kind) {
    case 'tee': torso(0.815, { loose: 0.022, fold: 0.005 }); hem(0.822, deep, 0.026, 0.006); neck(); sleeves(ctx, m, 'short', { cuff: deep, wide: 0.012 }); print(); break;
    case 'puff': torso(0.85, { loose: 0.01 }); hem(0.856, trim); neck(trim); sleeves(ctx, m, 'puff', { cuff: trim }); if (!spec.dots || ctx.look.styles.top) print(); bow(0, 1.13, frontZ(1.13, 0.026), 0.032); break;
    case 'jacket':
      torso(0.81, { loose: 0.018, out: 0.018 }); hem(0.817, deep, 0.028, 0.01); long({ cuff: spec.wash ? null : deep, wide: 0.01 });
      strip(0.83, 1.17, 0.018, spec.wash ? deep : white); collar(trim); pockets();
      for (const y of [1.08, 0.99, 0.9]) button(y, spec.wash ? gold : trim);
      if (spec.wash) for (const s of [-1, 1]) add(spine, deep, box(0.05, 0.042, 0.008, s * (over ? 0.122 : 0.088), 1.055, frontZ(1.05, over ? -0.016 : 0.004), 0, s * (over ? 0.8 : 0.6), 0)), add(spine, gold, ball(0.008, s * (over ? 0.126 : 0.09), 1.066, frontZ(1.05, over ? -0.008 : 0.012)));
      break;
    case 'cardigan':
      torso(0.76, { loose: 0.024, out: 0.018, fold: 0.006 }); hem(0.77, deep, 0.034, 0.012); long({ cuff: deep, wide: 0.014 });
      strip(0.77, 1.16, 0.015, deep); for (const y of [1.07, 0.98, 0.89, 0.8]) button(y, trim); pockets(0.86);
      break;
    case 'blazer':
      torso(0.78, { loose: 0.016 }); long({ cuff: white });
      if (!over) {
        decal(ctx, 1.09, 0.15, 0.2, (x) => { x.fillStyle = '#fff'; x.beginPath(); x.moveTo(18, 0); x.lineTo(110, 0); x.lineTo(64, 120); x.fill(); x.fillStyle = '#d9374a'; x.beginPath(); x.moveTo(52, 6); x.lineTo(76, 6); x.lineTo(70, 24); x.lineTo(78, 82); x.lineTo(64, 100); x.lineTo(50, 82); x.lineTo(58, 24); x.fill(); }, 'tie');
        for (const s of [-1, 1]) add(spine, deep, sweep([[s * 0.07, 1.175, frontZ(1.17, 0.018)], [s * 0.062, 1.08, frontZ(1.08, 0.026)], [0, 0.985, frontZ(0.985, 0.028)]], (k) => 0.011 + 0.012 * Math.sin(PI * k), { seg: 10, round: 5 }));
      }
      for (const y of [0.93, 0.86]) button(y, trim); pockets(0.9);
      add(spine, trim, starShape(0.026, 0.012, 0.088, 1.07, frontZ(1.06, 0.012 + o)));
      break;
    case 'shirt':
      torso(0.79, { loose: 0.022, fold: 0.006 }); long({ cuff: trim }); collar(white); strip(0.82, 1.14, 0.009, trim);
      for (const y of [1.08, 1.0, 0.92, 0.85]) button(y, trim);
      break;
    case 'zip':
      torso(0.8, { loose: 0.018 }); hem(0.808, deep, 0.026, 0.014); long({ cuff: deep }); strip(0.82, 1.17, 0.008, trim); pockets(0.9);
      add(spine, trim, torus(0.077, 0.024, 0, 1.195, -0.004, PI / 2 + 0.1));
      if (!over) add(spine, trim, box(0.018, 0.045, 0.012, 0, 1.12, frontZ(1.11, 0.034)));
      break;
    case 'hoodie':
      torso(0.79, { out: 0.022, loose: 0.026, fold: 0.007 }); hem(0.8, deep, 0.036, 0.016); sleeves(ctx, m, 'long', { out: 0.02 + o * 0.6, cuff: deep, wide: 0.012 });
      add(spine, m, torus(0.088, 0.036, 0, 1.19, -0.022, PI / 2 + 0.24), ball(0.11, 0, 1.11, -0.13 - o, 1.05, 0.9, 0.55, 14, 10));
      if (!over) {
        const base = Math.max(rise, 0.79), rings = [0, 1, 2, 3].map((i) => { const y = base + 0.03 + i * 0.038, [rx, rz] = bodyAt(y), k = 1 - (y - base) / (1.21 - base), e = 0.034 + 0.026 * k ** 1.6; return [rx + e, rz + e * 0.94, y]; });
        add(spine, deep, cloth(rings, { seg: 12, rows: 4, from: -0.72, arc: 1.44, lip: 0.004 }));
      }
      for (const s of [-1, 1]) add(spine, trim, sweep([[s * (0.038 + o), 1.165, frontZ(1.16, 0.034 + o)], [s * (0.048 + o), 1.09, frontZ(1.09, 0.036 + o)], [s * (0.052 + o), 1.02, frontZ(1.02, 0.036 + o)]], () => 0.0055, { seg: 6, round: 5 }), ball(0.011, s * (0.052 + o), 1.015, frontZ(1.02, 0.036 + o)));
      print();
      break;
    case 'jersey':
      torso(0.77, { out: 0.018, loose: 0.03, fold: 0.007 }); neck(trim); sleeves(ctx, m, 'short', { out: 0.02, cuff: trim, wide: 0.016 }); hem(0.782, trim, 0.038, 0.007); print();
      for (const s of [-1, 1]) add(spine, trim, box(0.08, 0.018, 0.045, s * 0.15, 1.17, 0, 0, 0, s * -0.42));
      break;
    case 'hero':
      torso(0.82, { loose: 0.004, fold: 0.0015 }); neck(trim); sleeves(ctx, m, 'long', { out: 0.007, cuff: trim, wide: 0.002 }); print();
      add(spine, gold, band(0.858, 0.018, 0.02, 1.2), box(0.07, 0.055, 0.02, 0, 0.858, frontZ(0.858, 0.04)));
      break;
    case 'bodice':
      torso(0.8, { loose: 0.008 }); sleeves(ctx, m, 'puff', { cuff: trim }); neck(trim); hem(0.806, trim, 0.016, 0.009);
      add(spine, trim, sweep([[-0.11, 1.14, frontZ(1.14, 0.012)], [-0.05, 1.07, frontZ(1.06, 0.022)], [0, 1.04, frontZ(1.03, 0.024)], [0.05, 1.07, frontZ(1.06, 0.022)], [0.11, 1.14, frontZ(1.14, 0.012)]], () => 0.0075, { seg: 14, round: 5 }));
      add(spine, bag.mat('#4fd8ff', { shine: 90, glow: 0.25 }), gem(0.03, 0, 1.02, frontZ(1.01, 0.03)));
      for (let i = 0; i < 4; i++) add(spine, trim, sweep([[-0.035 + i * 0.002, 0.95 - i * 0.03, frontZ(0.94, 0.02)], [0.035 - i * 0.002, 0.92 - i * 0.03, frontZ(0.92, 0.02)]], () => 0.004, { seg: 3, round: 5 }));
      for (const s of [-1, 1]) add(spine, bag.mat('#ff5d9e', { shine: 90, glow: 0.2 }), gem(0.016, s * 0.072, 0.93, frontZ(0.9, 0.012)));
      break;
    case 'guardian': {
      torso(0.79, { out: 0.018 }); long({ cuff: trim });
      const glow = bag.mat(t, { glow: 0.6 });
      if (!over) add(spine, glow, sweep([[-0.11, 1.15, frontZ(1.14, 0.012)], [-0.02, 1.02, frontZ(1.02, 0.026)], [0.09, 0.85, frontZ(0.86, 0.016)]], () => 0.018, { seg: 14, round: 6 }));
      add(spine, deep, torus(0.08, 0.028, 0, 1.2, -0.005, PI / 2 + 0.08));
      for (const s of [-1, 1]) add(spine, glow, ball(0.046, s * 0.178, 1.158, 0, 1.2, 0.45, 1.1));
      break;
    }
    case 'rebel':
      torso(0.82, { loose: 0.014 }); long({ cuff: trim }); hem(0.828, bag.mat('#1d1426'), 0.024, 0.014);
      if (!over) add(spine, trim, cloth(fitted(0.84, 0.02, 0.01, 1.15), { seg: 10, rows: 7, from: -0.95, arc: 0.85, lip: 0 })), add(spine, gold, sweep([[0.05, 1.16, frontZ(1.15, 0.02)], [0.005, 1.0, frontZ(1.0, 0.025)], [-0.03, 0.85, frontZ(0.86, 0.026)]], () => 0.007, { seg: 10, round: 5 }));
      for (const y of [1.07, 1.0, 0.93]) add(spine, gold, ball(0.015, 0.095, y, frontZ(y, 0.002 + o)));
      collar(deep); pockets(0.9);
      break;
    case 'gown':
      torso(0.83, { loose: 0.002, fold: 0.001, lip: 0 }); sleeves(ctx, m, 'puff', { cuff: trim }); neck(trim);
      add(hipsy, sm, skirt(0.875, 0.1, 0.44, 13, 0.03, { u: 8, v: 3 }));
      add(hipsy, bag.mat(light(sc, 0.45), { clear: 0.5, side: 1, shine: 60 }), skirt(0.874, 0.27, 0.455, 13, 0.03, { waist: 0.143, sway: 0.84, lip: 0, puff: 0.55, rows: 8 }));
      add(hipsy, trim, skirt(0.875, 0.1, 0.44, 13, 0.03, { from: 0.955, grow: 0.004, rows: 2, lip: 0 }));
      sparkles(ctx, 26, 0.84, 0.2, (k) => 0.134 + (0.425 - 0.134) * k ** 0.55 + 0.03);
      waistband(trim, 0.016); add(spine, trim, heartShape(0.03, 0.02, 0, 0.872, frontZ(0.87, 0.036)));
      break;
    case 'ballgown':
      torso(0.83, { loose: 0.002, fold: 0.001, lip: 0 }); neck(trim); sleeves(ctx, m, 'puff', { cuff: trim });
      for (let i = 0; i < 5; i++) { const y0 = 0.875 - i * 0.15, r0 = 0.13 + 0.33 * (i / 5) ** 0.6; add(hipsy, i % 2 ? bag.mat(light(sc, 0.42), { shine: 30, side: 1 }) : sm, cloth([[r0 + 0.13 - i * 0.012, (r0 + 0.13 - i * 0.012) * 0.88, y0 - 0.19], [r0 + 0.1 - i * 0.01, (r0 + 0.1) * 0.87, y0 - 0.1], [r0, r0 * 0.86, y0]], { seg: 72, rows: 5, fold: gathers(15 + i * 2, 0.02), sway: 0.3 + i * 0.15, lip: 0.01, u: 7, v: 1 })); }
      waistband(trim, 0.017); bow(0, 0.87, -frontZ(0.87, 0.045), 0.085, spine); bow(0, 1.13, frontZ(1.13, 0.028), 0.03);
      break;
    case 'moongown':
      torso(0.83, { loose: 0, fold: 0.001, lip: 0 }); neck(trim); sleeves(ctx, m, 'long', { out: 0.006, cuff: trim, wide: 0.02 });
      add(hipsy, sm, cloth(MERMAID, { seg: 60, rows: 15, fold: (a, k) => { const w = Math.cos(a * 11), q = smooth(0.55, 1, k); return [w * 0.03 * q, w * (0.2 + 0.8 * q)]; }, sway: 0.8, u: 5, v: 3 }));
      sparkles(ctx, 30, 0.84, 0.12, (k) => ringAt(MERMAID, 1 - k)[0] + 0.012);
      waistband(trim, 0.009); add(spine, bag.mat(t, { glow: 0.5 }), move(new THREE.TorusGeometry(0.036, 0.0095, 6, 18, PI * 1.35), 0, 1.06, frontZ(1.06, 0.02), 0, 0, 0.9));
      break;
    case 'sundress': {
      torso(0.83, { loose: 0.002, fold: 0.001, lip: 0 }); neck(trim); sleeves(ctx, m, 'puff', { cuff: trim });
      add(hipsy, sm, skirt(0.875, 0.42, 0.345, 12, 0.026, { u: 7 }));
      add(hipsy, trim, frill(0.452, 0.34, 0.045, 22, { wide: 0.02, sway: 0.85 })); waistband(trim, 0.014); bow(0, 0.872, -frontZ(0.87, 0.04), 0.06);
      const flower = (part, x, y, z, ry, k = 0) => {
        for (let i = 0; i < 6; i++) add(part, white, keepSway(move(new THREE.SphereGeometry(0.019, 7, 5), x + Math.cos(i * PI / 3) * 0.024 * Math.cos(ry), y + Math.sin(i * PI / 3) * 0.024, z - Math.cos(i * PI / 3) * 0.024 * Math.sin(ry), 0, ry, 0, 1, 1, 0.35), k));
        add(part, bag.mat('#8a4a1d'), keepSway(ball(0.015, x, y, z + 0.008, 1, 1, 0.7, 7, 5), k));
      };
      for (let i = 0; i < 7; i++) { const a = -2.4 + i * 0.8; flower(hipsy, Math.sin(a) * 0.322, 0.56 - 0.03 * (i % 2), Math.cos(a) * 0.322 * 0.87, a, 0.5); }
      flower(spine, 0.065, 1.07, frontZ(1.06, 0.018), 0.3);
      break;
    }
    case 'partydress':
      torso(0.83, { loose: 0.002, fold: 0.001, lip: 0 }); sleeves(ctx, m, 'short', { cuff: trim, wide: 0.012 }); neck(trim);
      add(hipsy, bag.mat(light(sc, 0.4), { side: 1, shine: 40 }), skirt(0.866, 0.41, 0.35, 17, 0.022, { lip: 0.004 }));
      add(hipsy, sm, skirt(0.875, 0.47, 0.345, 14, 0.026, { u: 7 }));
      for (let i = 0; i < 18; i++) { const a = i * 2.39996, y = 0.52 + (i % 4) * 0.075, k = (0.875 - y) / 0.405, r = 0.128 + 0.217 * k ** 0.62 + 0.026; add(hipsy, trim, keepSway(move(starShape(0.024, 0.008, 0, 0, 0), Math.sin(a) * r, y, Math.cos(a) * r * 0.87, 0, a, 0), 0.75 * k)); }
      add(spine, trim, starShape(0.048, 0.014, 0, 1.05, frontZ(1.05, 0.018))); waistband(trim, 0.014);
      break;
  }
}
const MERMAID = [[0.34, 0.32, 0.07], [0.25, 0.225, 0.2], [0.17, 0.15, 0.36], [0.166, 0.146, 0.56], [0.168, 0.14, 0.72], [0.146, 0.114, 0.82], [0.135, 0.107, 0.875]];
// Little four-point glints scattered down a skirt.
function sparkles(ctx, n, from, to, r) {
  for (let i = 0; i < n; i++) { const a = i * 2.39996, q = Math.sin(i * 78.2 + 3) * 4375.5, k = 0.12 + (q - Math.floor(q)) * 0.86, w = r(k); ctx.add(ctx.bones.skirt, ctx.bag.mat('#fff3b0', { glow: 0.7 }), keepSway(move(starShape(0.015 + (i % 3) * 0.005, 0.005, 0, 0, 0, 4), Math.sin(a) * w, from + (to - from) * k, Math.cos(a) * w * 0.87, 0, a, 0), 0.8 * k)); }
}

// ---------- bottoms ----------
function legs(ctx, material, { to = 0.1, out = 0.012, flare = 0, stripe, cuff, seat = true, crease = 1 } = {}) {
  const { add, bones } = ctx;
  if (seat) add(bones.hips, material, cloth([[0.01, 0.03, 0.7], [0.08, 0.045, 0.712], [0.124 + out, 0.068, 0.745], [0.143 + out, 0.1 + out, 0.79], [0.129 + out, 0.098 + out, 0.862]], { seg: 28, rows: 9, fold: (a, k) => { const w = Math.sin(a * 6 + k * 5) * k * 0.4; return [w * 0.003, w]; }, lip: 0, u: 5 }));
  for (const s of [-1, 1]) {
    const x = s * LEG_X, thigh = s < 0 ? bones.legL : bones.legR, shin = s < 0 ? bones.kneeL : bones.kneeR, knee = 0.43, end = Math.max(to, knee);
    const kneeR = 0.058 + out + flare * 0.35, crumple = (from, dir) => (a, k) => { const w = Math.sin(k * 16 + Math.cos(a - 0.5) * 2.4) * (dir ? smooth(0.4, 0.8, k) * (1 - smooth(0.86, 1, k)) : 1 - smooth(0.05, 0.4, k) * 0.75 + smooth(0.75, 1, k) * 0.5) * (dir ? 1 : smooth(0, 0.14, k)) * crease; return [w * 0.004, w * 0.42 - (Math.cos(a + (s * PI) / 2) > 0.6 ? 0.22 : 0)]; };
    const last = end > knee + 0.01 ? 0.068 + out + flare : kneeR;
    add(thigh, material, cloth([[last, last, end], [0.069 + out, 0.069 + out, (end + 0.74) / 2], [0.077 + out, 0.087 + out, 0.72], [0.07 + out, 0.088 + out, 0.785], [0.045, 0.06, 0.835]], { seg: 16, rows: 9, x, fold: crumple(0, 1), lip: end > knee + 0.01 ? 0.012 : 0, u: 2, v: (0.76 - end) * 5 }));
    if (stripe) add(thigh, stripe, limb([x + s * (0.078 + out), 0.73, 0], [x + s * (last - 0.002), end + 0.02, 0], 0.0095, 0.0095));
    if (to < knee) {
      add(shin, material, ball(kneeR, x, knee, 0), cloth([[0.052 + out + flare, 0.056 + out + flare, to], [0.05 + out + flare * 0.6, 0.053 + out + flare * 0.6, to + 0.09], [0.055 + out + flare * 0.35, 0.058 + out + flare * 0.35, 0.33], [kneeR, kneeR, knee]], { seg: 16, rows: 9, x, fold: crumple(0, 0), u: 2, v: (knee - to) * 5, sway: flare > 0.03 ? 0.12 : 0 }));
      if (stripe) add(shin, stripe, limb([x + s * (kneeR - 0.002), knee, 0], [x + s * (0.05 + out + flare), to + 0.02, 0], 0.0095, 0.0095));
      if (cuff) add(shin, cuff, torus(0.054 + out + flare, 0.011, x, to + 0.014, 0, PI / 2));
    } else if (cuff) add(thigh, cuff, torus(last, 0.0105, x, end + 0.01, 0, PI / 2));
  }
}
const plaidTexture = (bag, a, b) => bag.canvasTexture(128, 128, (c) => {
  c.fillStyle = a; c.fillRect(0, 0, 128, 128);
  c.globalAlpha = 0.45; c.fillStyle = b;
  c.fillRect(0, 0, 44, 128); c.fillRect(0, 0, 128, 44);
  c.globalAlpha = 0.8; c.fillRect(82, 0, 6, 128); c.fillRect(0, 82, 128, 6);
});


function bottom(ctx, id) {
  const spec = K.SPEC[id], { bag, add, bones, colorOf, trimOf, patterned } = ctx;
  const c = colorOf('bottom', spec.c), t = trimOf('bottom', spec.t);
  let m = patterned('bottom', c, 1, 1);
  const own = !m, denim = !m && ['jeans', 'wide'].includes(spec.kind);
  if (!m && spec.plaid) m = bag.mat(c, { map: plaidTexture(bag, c, t), key: 'plaid' });
  if (!m && spec.stars) m = bag.mat(c, { map: bag.canvasTexture(128, 128, (x) => paintPattern(x, 128, 3, c, t)), key: 'starleg' });
  if (denim) m = fabric(ctx, 'bottom', 'denim', c);
  if (!m) m = bag.mat(c, { shine: ['flowing', 'leggings'].includes(spec.kind) ? 35 : 0, side: spec.kind === 'tutu' || spec.kind === 'petal' ? 1 : 0 });
  const trim = bag.mat(t, { shine: 30 }), deep = bag.mat(dark(c)), hipsy = bones.skirt;
  const belt = (material = deep, tube = 0.014) => !ctx.tucked && add(bones.hips, material, band(0.862, 0.016, tube, 1.35));
  switch (spec.kind) {
    case 'jeans': case 'wide':
      legs(ctx, m, { flare: spec.kind === 'wide' ? 0.045 : 0.012, out: spec.kind === 'wide' ? 0.018 : 0.012, stripe: spec.side ? trim : null, cuff: spec.kind === 'wide' ? null : deep, to: spec.kind === 'wide' ? 0.06 : 0.1 }); belt();
      if (!ctx.tucked) add(bones.hips, bag.mat('#ffd36b', { shine: 70 }), ball(0.0135, 0, 0.862, frontZ(0.862, 0.032)));
      for (const s of [-1, 1]) add(bones.hips, trim, torus(0.038, 0.0035, s * 0.075, 0.845, frontZ(0.83, 0.006), 0, s * 0.55, PI, PI));
      break;
    case 'joggers': legs(ctx, m, { out: 0.021, stripe: trim, cuff: deep, to: 0.13, crease: 1.4 }); belt(); if (!ctx.tucked) for (const s of [-1, 1]) add(bones.hips, trim, limb([s * 0.018, 0.855, frontZ(0.85, 0.03)], [s * 0.036, 0.78, frontZ(0.79, 0.03)], 0.0055, 0.0055)); break;
    case 'leggings': legs(ctx, m, { out: 0.004, crease: 0.3 }); belt(trim, 0.011); break;
    case 'shorts': legs(ctx, m, { to: 0.52, out: 0.018, flare: 0.012, stripe: spec.side ? trim : null, cuff: spec.side ? trim : deep }); belt(); break;
    case 'pleated':
      add(hipsy, m, skirt(0.875, 0.5, 0.29, 18, 0.017, { sharp: true, waist: 0.135, puff: 0.8, u: own && spec.plaid ? 7 : 6, seg: 90 }));
      if (!spec.plaid) add(hipsy, trim, skirt(0.875, 0.5, 0.29, 18, 0.017, { sharp: true, waist: 0.135, puff: 0.8, seg: 90, from: 0.88, grow: 0.0035, rows: 1, lip: 0 }));
      belt(trim, 0.012);
      break;
    case 'ruffle':
      add(hipsy, m, skirt(0.875, 0.6, 0.255, 13, 0.016, { waist: 0.135 }), cloth([[0.33, 0.29, 0.45], [0.29, 0.255, 0.54], [0.235, 0.205, 0.625]], { seg: 84, rows: 5, fold: gathers(17, 0.022), sway: 0.68, u: 7 }));
      add(hipsy, trim, frill(0.62, 0.238, 0.02, 24, { wide: 0.02, sway: 0.42 }), frill(0.472, 0.33, 0.03, 26, { wide: 0.012, sway: 0.68 }));
      belt(trim, 0.012);
      break;
    case 'flowing':
      add(hipsy, m, skirt(0.875, 0.11, 0.39, 15, 0.034, { waist: 0.135, u: 8, v: 3 }));
      add(hipsy, trim, skirt(0.875, 0.11, 0.39, 15, 0.034, { waist: 0.135, from: 0.95, grow: 0.004, rows: 2, lip: 0 }));
      belt(trim, 0.012); if (!ctx.tucked) add(bones.hips, bag.mat('#4fd8ff', { shine: 90, glow: 0.3 }), gem(0.026, 0, 0.862, frontZ(0.862, 0.034)));
      break;
    case 'tutu':
      for (const [hem, wide, n, col, clear] of [[0.7, 0.35, 23, light(c, 0.5), 0], [0.655, 0.37, 26, c, 0], [0.61, 0.36, 21, light(c, 0.25), 0.65]]) add(hipsy, clear ? bag.mat(col, { clear, side: 1 }) : col === c ? m : bag.mat(col, { side: 1 }), skirt(0.872, hem, wide, n, 0.032, { waist: 0.135, puff: 0.5, lip: 0, rows: 6, seg: 96, u: 8, v: 1, sway: 0.8 }));
      belt(trim, 0.012); if (!ctx.tucked) add(bones.hips, trim, heartShape(0.026, 0.018, 0, 0.862, frontZ(0.862, 0.032)));
      break;
    case 'petal':
      for (const layer of [0, 1]) for (let i = 0; i < 7; i++) { const a0 = ((i + layer * 0.5) / 7) * PI * 2, dropTo = layer ? 0.27 : 0.36; add(hipsy, layer ? bag.mat(light(c, 0.35), { side: 1 }) : m, sheet(8, 9, (q, j) => { const u = (q / 8) * 2 - 1, k = j / 9, a = a0 + u * 0.5 * Math.sqrt(Math.max(0, 1 - Math.max(0, k * 1.15 - 0.15) ** 2.6)), r = 0.138 + (layer ? 0.17 : 0.19) * k ** 0.7 + (layer ? 0 : 0.012) + 0.02 * u * u * k; return { p: [Math.sin(a) * r, 0.872 - dropTo * k, Math.cos(a) * r * 0.87], tone: 0.8 + 0.22 * (1 - u * u) + 0.06 * k, sway: k * 0.75 }; })); }
      belt(trim, 0.012);
      break;
  }
}

// ---------- socks and tights ----------
function socks(ctx, id) {
  const spec = K.SPEC[id], { bag, add, bones, colorOf, trimOf, patterned } = ctx, c = colorOf('legs', spec.c), t = trimOf('legs', spec.t);
  let m = patterned('legs', c, 2, 3);
  if (!m && spec.stripes) { m = bag.mat(c, { map: stripeTexture(bag, c, t), key: 'sock' }); m.map.repeat.set(1, 2.4); }
  if (!m && spec.stars) m = bag.mat(c, { map: bag.canvasTexture(128, 128, (x) => paintPattern(x, 128, 3, c, t)), key: 'sockstar' });
  if (!m) m = bag.mat(c, { shine: 12 });
  const trim = bag.mat(t, { shine: 20 });
  for (const s of [-1, 1]) {
    const x = s * LEG_X, thigh = s < 0 ? bones.legL : bones.legR, shin = s < 0 ? bones.kneeL : bones.kneeR, top = spec.kind === 'tights' ? 0.43 : spec.kind === 'kneesocks' ? 0.385 : 0.27;
    add(shin, m, cloth([[0.043, 0.045, 0.07], [0.048, 0.052, 0.2], [0.057, 0.061, 0.31], [0.0565, 0.0575, top]], { seg: 14, rows: 8, x, lip: 0, u: 2, v: 2 }), ...(ctx.look.items.shoes && ctx.look.items.shoes !== 'shoes_yellow_sandals' ? [] : [ball(0.052, x, 0.045, 0.03, 0.95, 0.66, 1.5)]));
    if (spec.kind === 'tights' && !ctx.covered) add(thigh, m, cloth([[0.0565, 0.0575, 0.42], [0.066, 0.068, 0.6], [0.073, 0.076, 0.74]], { seg: 14, rows: 6, x, lip: 0, u: 2, v: 2 })), add(shin, m, ball(0.0572, x, 0.43, 0));
    else if (spec.kind === 'frillsocks') add(shin, trim, cloth([[0.077, 0.077, top - 0.045], [0.066, 0.066, top - 0.015], [0.055, 0.057, top]], { seg: 40, rows: 3, x, fold: gathers(9, 0.006), lip: 0.004 })), add(shin, trim, ball(0.012, x + s * 0.055, top - 0.005, 0.03));
    else add(shin, trim, torus(0.058, 0.008, x, top, 0, PI / 2));
  }
}

// ---------- shoes (on the shins, so they step with her) ----------
// A shoe shape from heel to toe: `h` tall at the ankle, rounded toe.
function upper(x, h, { toe = 0.036, grow = 0, open = 0 } = {}) {
  const len = 11, z0 = -0.06 - grow, z1 = 0.138 + grow;
  return sheet(16, len, (i, j) => {
    const k = j / len, z = z0 + (z1 - z0) * k, around = Math.sqrt(Math.max(0, 1 - Math.max(0, (k - 0.72) / 0.28) ** 2.4)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (0.16 - k) / 0.16) ** 2.2));
    const w = (0.047 + 0.016 * Math.sin(PI * Math.min(1, k * 0.95 + 0.1)) + grow) * around, tallHere = (h + (toe - h) * smooth(0.3, 0.68, k)) * (k > 0.85 ? Math.sqrt(Math.max(0, 1 - ((k - 0.85) / 0.15) ** 2)) * 0.6 + 0.4 : 1) * (0.25 + 0.75 * around);
    const a = PI - (i / 16) * PI, y = Math.sin(a) ** 0.72 * tallHere;
    return { p: [x + Math.cos(a) * w, 0.022 + Math.max(0, y - open * (k > 0.25 && k < 0.6 ? 0.012 : 0)), z], tone: 0.82 + 0.2 * Math.sin(a) };
  }, { u: 2 });
}
const outsole = (x, h, grow = 0.006, z = 0) => {
  const rim = (k) => { const a = k * PI * 2, c = Math.cos(a), s = Math.sin(a); return [x + s * (0.062 + grow) * (c < 0 ? 0.88 : 1), 0.039 + z + c * (0.1 + grow)]; };
  return [sheet(28, 3, (i, j) => { const [px, pz] = rim(i / 28); return { p: [px, h - (j / 3) * h, pz], tone: 1 - 0.14 * j }; }, { closed: true }), sheet(28, 1, (i, j) => { const [px, pz] = rim(i / 28); return { p: j ? [px, h, pz] : [x, h, 0.039 + z] }; })];
};
function shoes(ctx, id) {
  const spec = K.SPEC[id], { bag, add, bones, colorOf, trimOf, patterned } = ctx;
  const c = colorOf('shoes', spec.c), t = trimOf('shoes', spec.t);
  let m = patterned('shoes', c, 2, 1);
  if (!m && spec.rainbow) m = bag.mat(c, { map: bag.canvasTexture(128, 128, (x) => RAINBOW.forEach((col, i) => { x.fillStyle = col; x.fillRect(0, i * 21, 128, 23); })), key: 'rainbow' });
  if (!m && spec.gems) m = fabric(ctx, 'shoes', 'glitter', c, { shine: 90 });
  if (!m) m = bag.mat(c, { shine: ['maryjanes', 'tallboots'].includes(spec.kind) ? 70 : 18 });
  const trim = bag.mat(t, { shine: 40 }), deep = bag.mat(dark(c, 0.4)), white = bag.mat('#f6f5f0');
  for (const s of [-1, 1]) {
    const x = s * LEG_X, shin = s < 0 ? bones.kneeL : bones.kneeR;
    const hidden = ctx.longLegs;
    const sole = (material, h = 0.026, grow) => add(shin, material, outsole(x, h, grow));
    const shaft = (to, out = 0) => !hidden && add(shin, m, cloth([[0.053 + out, 0.057 + out, 0.055], [0.053 + out, 0.057 + out, 0.12], [0.06 + out, 0.064 + out, to * 0.7], [0.066 + out, 0.068 + out, to]], { seg: 18, rows: 9, x, fold: (a, k) => { const w = Math.sin(k * 14 + Math.cos(a) * 2.4) * smooth(0.45, 0.8, k); return [w * 0.0035, w * 0.6]; }, u: 2, v: to * 4 }));
    switch (spec.kind) {
      case 'sneakers': case 'skates': {
        const up = spec.kind === 'skates' ? 0.036 : 0, lift = (list) => list.map((g) => g.translate(0, up, 0));
        add(shin, m, lift([upper(x, 0.092), ...cloth([[0.047, 0.052, 0.085], [0.051, 0.056, spec.kind === 'skates' ? 0.19 : 0.135]], { seg: 16, rows: 3, x, lip: 0.008 })])); add(shin, white, lift(outsole(x, 0.03, 0.007)));
        add(shin, trim, lift([ball(0.047, x, 0.034, 0.098, 1.08, 0.62, 0.86, 12, 8), sweep([[x, 0.1, 0.045], [x, 0.135, 0.05], [x, 0.15, 0.052]], () => 0.014, { seg: 4, round: 6 })]));
        for (let i = 0; i < 4; i++) add(shin, white, lift([box(0.054 - i * 0.003, 0.0065, 0.009, x, 0.108 - i * 0.0135, 0.052 + i * 0.0165, -0.6, 0, 0)]));
        if (spec.swoosh) add(shin, trim, lift([sweep([[x + s * 0.062, 0.05, -0.02], [x + s * 0.066, 0.045, 0.02], [x + s * 0.06, 0.07, 0.06]], (k) => 0.004 + 0.007 * Math.sin(PI * k), { seg: 8, round: 5 })]));
        if (up) for (const z of [-0.03, 0.03, 0.09]) add(shin, trim, cyl(0.02, 0.02, 0.09, x, 0.02, z + 0.005, 12, false, 0, 0, PI / 2));
        break;
      }
      case 'boots':
        add(shin, m, upper(x, 0.08, { grow: 0.004 })); sole(deep, 0.03, 0.01); shaft(0.25);
        if (hidden) break;
        add(shin, trim, torus(0.067, 0.0135, x, 0.25, 0, PI / 2), torus(0.061, 0.0065, x, 0.135, 0, PI / 2)); add(shin, bag.mat('#ffd36b', { shine: 80 }), box(0.022, 0.022, 0.008, x + s * 0.05, 0.135, 0.036, 0, s * 0.9, 0));
        break;
      case 'tallboots':
        add(shin, m, upper(x, 0.08, { grow: 0.003 })); sole(deep, 0.034, 0.008); shaft(0.35, 0.003);
        if (hidden) break;
        add(shin, trim, torus(0.07, 0.012, x, 0.35, 0, PI / 2), torus(0.062, 0.0065, x, 0.17, 0, PI / 2));
        if (spec.studs) for (let i = 0; i < 4; i++) add(shin, bag.mat('#ffd04a', { shine: 80 }), ball(0.0095, x, 0.19 + i * 0.04, 0.069));
        if (spec.stars) add(shin, trim, starShape(0.034, 0.012, x, 0.27, 0.075));
        break;
      case 'maryjanes':
        add(shin, m, upper(x, 0.06, { toe: 0.034 }), sweep([[x - 0.052, 0.05, 0.03], [x, 0.092, 0.048], [x + 0.052, 0.05, 0.03]], () => 0.009, { seg: 8, round: 6 })); sole(deep, 0.022, 0.003);
        add(shin, deep, box(0.075, 0.026, 0.05, x, 0.013, -0.035));
        add(shin, trim, spec.gems ? gem(0.024, x, 0.078, 0.108) : ball(0.012, x + s * 0.046, 0.066, 0.036));
        if (!ctx.look.items.legs) add(shin, white, cloth([[0.044, 0.047, 0.06], [0.05, 0.053, 0.165]], { seg: 14, rows: 3, x, lip: 0.005 }), torus(0.053, 0.0085, x, 0.166, 0, PI / 2));
        break;
      case 'ballet':
        add(shin, m, upper(x, 0.05, { toe: 0.032 })); sole(deep, 0.018, 0.001);
        for (const d of [-1, 1]) { const pts = []; for (let i = 0; i <= 14; i++) { const k = i / 14, a = d * (0.4 + k * PI * 2.6), r = 0.05 + 0.012 * k; pts.push([x + Math.sin(a) * r, 0.055 + k * 0.23, Math.cos(a) * r]); } add(shin, trim, sweep(pts, () => 0.0065, { seg: 28, round: 5 })); }
        for (const d of [-1, 1]) add(shin, trim, move(new THREE.SphereGeometry(0.022, 8, 6), x + d * 0.02, 0.285, 0.066, 0, 0, d * 0.4, 1, 0.62, 0.45));
        break;
      case 'sandals':
        if (!ctx.look.items.legs) add(shin, ctx.skinMat, ball(0.054, x, 0.05, 0.038, 0.98, 0.6, 1.55));
        sole(deep, 0.026, 0.004);
        add(shin, m, torus(0.055, 0.0125, x, 0.036, 0.075, 0, 0, 0, PI), torus(0.052, 0.01, x, 0.105, -0.002, PI / 2), limb([x, 0.105, 0.045], [x, 0.076, 0.08], 0.0105, 0.0105));
        add(shin, trim, starShape(0.026, 0.012, x, 0.092, 0.092));
        break;
    }
  }
}
// ---------- extras ----------
function accessory(ctx, id, slot = 'accessory') {
  const spec = K.SPEC[id], { bag, add, bones, colorOf, trimOf, patterned, bulk } = ctx, own = ctx.look.styles[slot];
  const c = colorOf(slot, spec.c), t = trimOf(slot, spec.t || '#ffffff');
  const m = patterned(slot, c, 2, 2) || bag.mat(c, { shine: 60 });
  const trim = bag.mat(t, { shine: 60 }), white = bag.mat('#ffffff', { shine: 40 });
  const { head, spine, elbowL, elbowR } = bones;
  // Neck and chest pieces sit on top of an open jacket.
  const frontZ = (y, out = 0.02) => bodyAt(y)[1] + out + bulk;
  const jewel = bag.mat(t, { shine: 100, glow: 0.3 });
  const EY = HEAD_Y - 0.012;
  // A point on the face, a touch above the skin.
  const onFace = (x, y, out = 0.02) => Math.sqrt(Math.max(0.01, (HEAD_R + out) ** 2 - x * x - (y - HEAD_Y) ** 2));
  switch (spec.kind) {
    case 'glasses':
      for (const s of [-1, 1]) {
        const x = s * 0.118;
        if (spec.heart) {
          const pts = [];
          for (let i = 0; i <= 20; i++) { const a = (i / 20) * PI * 2; pts.push([x + 0.0052 * 16 * Math.sin(a) ** 3, EY + 0.0052 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)), onFace(x, EY, 0.03)]); }
          add(head, m, sweep(pts, () => 0.015, { seg: 26, round: 6 }));
        } else add(head, m, move(new THREE.TorusGeometry(0.088, 0.015, 8, 24), x, EY, onFace(x, EY, 0.03), 0, s * 0.22, 0));
        add(head, m, sweep([[s * 0.2, EY + 0.01, onFace(0.2, EY, 0.03)], [s * 0.33, EY + 0.02, 0.14], [s * 0.37, EY + 0.01, -0.02]], () => 0.012, { seg: 8, round: 5 }));
      }
      add(head, m, sweep([[-0.04, EY + 0.015, HEAD_R + 0.02], [0, EY + 0.035, HEAD_R + 0.032], [0.04, EY + 0.015, HEAD_R + 0.02]], () => 0.012, { seg: 6, round: 5 }));
      break;
    case 'mask': {
      const pts = [], uv = [], idx = [], cols = 28;
      for (let i = 0; i <= cols; i++) {
        const u = i / cols, a = (u - 0.5) * 2.2, lift = 0.05 * Math.abs(a);
        const lowEdge = -0.072 + 0.04 * Math.exp(-a * a * 60);
        for (const [j, dy] of [[0, lowEdge + lift * 0.3], [1, 0.082 + lift]]) {
          const y = EY + dy, flat = Math.sqrt((HEAD_R + 0.02) ** 2 - (y - HEAD_Y) ** 2);
          pts.push(Math.sin(a) * flat, y, Math.cos(a) * flat); uv.push(u, j);
        }
      }
      for (let i = 0; i < cols; i++) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx); g.computeVertexNormals();
      // The eyes show through two painted holes.
      const holes = bag.mat(c, { key: 'mask' + slot, side: 1, map: bag.canvasTexture(512, 128, (x) => {
        x.fillStyle = c; x.fillRect(0, 0, 512, 128);
        x.globalCompositeOperation = 'destination-out';
        for (const s of [-1, 1]) { x.beginPath(); x.ellipse(256 + s * 80, 68, 44, 40, s * -0.15, 0, 7); x.fill(); }
        x.globalCompositeOperation = 'source-over';
        x.strokeStyle = t; x.lineWidth = 7;
        for (const s of [-1, 1]) { x.beginPath(); x.ellipse(256 + s * 80, 68, 47, 43, s * -0.15, 0, 7); x.stroke(); }
      }) });
      holes.alphaTest = 0.5; holes.transparent = true;
      add(head, holes, g);
      break;
    }
    case 'crown': {
      const tilt = (g) => move(move(g, 0, -(HEAD_Y + 0.36), 0), 0.03, HEAD_Y + 0.385, -0.05, -0.16, 0, -0.1);
      add(head, m, tilt(cyl(0.175, 0.16, 0.08, 0, HEAD_Y + 0.36, 0, 24, true)));
      m.side = THREE.DoubleSide;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * PI * 2;
        add(head, m, tilt(cone(0.055, 0.12, Math.sin(a) * 0.168, HEAD_Y + 0.45, Math.cos(a) * 0.168, 4, 0, a, 0)));
        add(head, jewel, tilt(ball(0.024, Math.sin(a) * 0.168, HEAD_Y + 0.515, Math.cos(a) * 0.168)));
        add(head, i % 2 ? jewel : white, tilt(gem(0.025, Math.sin(a + PI / 6) * 0.172, HEAD_Y + 0.36, Math.cos(a + PI / 6) * 0.172)));
      }
      add(head, jewel, tilt(gem(0.034, 0, HEAD_Y + 0.36, 0.178)));
      break;
    }
    case 'tiara': {
      const arc = [];
      for (let i = 0; i <= 12; i++) { const a = -1.25 + i * (2.5 / 12); arc.push([Math.sin(a) * 0.3, HEAD_Y + 0.27 + 0.05 * Math.cos(a), Math.cos(a) * 0.26 - 0.01]); }
      add(head, m, sweep(arc, () => 0.016, { seg: 24, round: 6 }));
      for (let i = 2; i <= 10; i++) {
        const [x, y, z] = arc[i], h = 0.14 - Math.abs(i - 6) * 0.026;
        add(head, m, cone(0.022, h, x, y + h / 2, z, 6));
        add(head, i % 2 ? white : jewel, ball(0.018, x, y + h, z));
      }
      add(head, jewel, gem(0.042, 0, HEAD_Y + 0.37, 0.265));
      break;
    }
    case 'flowers': {
      const petal = [m, bag.mat('#ffffff'), bag.mat('#b98cff'), bag.mat('#ffb347')];
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * PI * 2, x = Math.sin(a) * 0.3, z = Math.cos(a) * 0.29 - 0.01, y = HEAD_Y + 0.235 + 0.035 * Math.cos(a);
        for (let p = 0; p < 5; p++) add(head, petal[i % 4], ball(0.032, x + Math.cos(p * PI * 0.4) * 0.036 * Math.cos(a), y + Math.sin(p * PI * 0.4) * 0.036, z - Math.cos(p * PI * 0.4) * 0.036 * Math.sin(a), 1, 1, 1, 7, 5));
        add(head, bag.mat(t, { glow: 0.25 }), ball(0.024, x * 1.07, y, z * 1.07, 1, 1, 1, 7, 5));
        add(head, bag.mat('#4fae5b'), ball(0.035, Math.sin(a + 0.28) * 0.31, y - 0.01, Math.cos(a + 0.28) * 0.3, 1.4, 0.5, 0.8, 7, 5));
      }
      break;
    }
    case 'headphones':
      add(head, bag.mat('#3a3550', { shine: 40 }), torus(HEAD_R + 0.085, 0.028, 0, HEAD_Y + 0.02, -0.02, 0, 0, 0, PI));
      for (const s of [-1, 1]) {
        add(head, m, move(cyl(0.11, 0.11, 0.09, 0, 0, 0, 18), s * (HEAD_R + 0.07), HEAD_Y - 0.01, -0.02, 0, 0, PI / 2), ball(0.11, s * (HEAD_R + 0.11), HEAD_Y - 0.01, -0.02, 0.3, 1, 1));
        add(head, trim, heartShape(0.045, 0.016, 0, 0, 0).rotateY(s * PI / 2).translate(s * (HEAD_R + 0.147), HEAD_Y - 0.01, -0.02));
      }
      break;
    case 'hairbow':
      for (const s of [-1, 1]) add(head, m, move(new THREE.SphereGeometry(0.1, 14, 10), 0.19 + s * 0.092, HEAD_Y + 0.34 + s * -0.035, 0.1, 0.1, 0, s * 0.35 - 0.38, 1.1, 0.75, 0.42));
      add(head, trim, ball(0.042, 0.19, HEAD_Y + 0.34, 0.13));
      for (const s of [-1, 1]) add(head, m, sweep([[0.19, HEAD_Y + 0.32, 0.13], [0.19 + s * 0.04, HEAD_Y + 0.25, 0.22], [0.2 + s * 0.08, HEAD_Y + 0.2, 0.24]], (k) => 0.026 - k * 0.012, { seg: 6, round: 5 }));
      break;
    case 'cap': {
      const dome = move(new THREE.SphereGeometry(HEAD_R + 0.062, 26, 10, 0, PI * 2, 0, PI * 0.41), 0, HEAD_Y + 0.02, -0.02, -0.12, 0, 0);
      m.side = THREE.DoubleSide;
      add(head, m, dome, move(new THREE.CylinderGeometry(0.19, 0.19, 0.022, 20, 1, false, -PI / 2, PI), 0, HEAD_Y + 0.17, 0.3, 0.16, 0, 0));
      add(head, trim, ball(0.03, 0, HEAD_Y + 0.41, -0.08), starShape(0.06, 0.02, 0, HEAD_Y + 0.32, 0.29).translate(0, 0, 0.004));
      break;
    }
    case 'bowtie':
      for (const s of [-1, 1]) add(spine, m, move(new THREE.ConeGeometry(0.052, 0.095, 8), s * 0.053, 1.165, frontZ(1.15, 0.045), 0, 0, s * PI / 2, 1, 1, 0.5));
      add(spine, trim, ball(0.027, 0, 1.165, frontZ(1.15, 0.055)));
      break;
    case 'pearls': {
      const colors = ['#ff5d73', '#ff9f43', '#ffd93d', '#63d471', '#4dabf7', '#a06cf0'];
      for (let i = 0; i < 17; i++) {
        const a = -1.55 + i * (3.1 / 16), y = 1.175 - 0.075 * Math.cos(a) ** 2;
        const mm = spec.rainbow && (!own || own.color === spec.c) ? bag.mat(colors[i % 6], { shine: 90 }) : m;
        add(spine, mm, ball(i === 8 ? 0.032 : 0.021, Math.sin(a) * 0.122, y, Math.cos(a) * frontZ(y, 0.018) + 0.008, 1, 1, 1, 8, 6));
      }
      break;
    }
    case 'choker':
      add(spine, m, torus(0.054, 0.015, 0, 1.222, 0, PI / 2));
      add(spine, jewel, starShape(0.036, 0.016, 0, 1.19, 0.082 + bulk));
      break;
    case 'bag':
      add(elbowL, bag.mat(dark(c, 0.3)), torus(0.085, 0.015, -SHOULDER[0] - 0.03, 0.62, 0.0, 0, 0.3, 0, PI));
      add(elbowL, m, ball(0.115, -SHOULDER[0] - 0.035, 0.52, 0, 1.15, 0.95, 0.7, 16, 12));
      add(elbowL, trim, box(0.11, 0.03, 0.03, -SHOULDER[0] - 0.035, 0.575, 0.072), heartShape(0.028, 0.016, -SHOULDER[0] - 0.035, 0.515, 0.085));
      break;
    case 'backpack':
      add(spine, m, ball(0.19, 0, 0.99, -0.2, 1.05, 1.15, 0.65, 18, 14), ball(0.12, 0, 0.92, -0.29, 1.15, 0.8, 0.55));
      add(spine, trim, torus(0.055, 0.016, 0, 1.2, -0.22, 0, 0, 0, PI), box(0.11, 0.022, 0.02, 0, 0.96, -0.345));
      for (const s of [-1, 1]) add(spine, m, sweep([[s * 0.1, 1.13, -0.14], [s * 0.13, 1.2, 0], [s * 0.125, 1.08, frontZ(1.08, 0.04)], [s * 0.145, 0.94, frontZ(0.94, 0.02)], [s * 0.17, 0.9, -0.08]], () => 0.022, { seg: 20, round: 6 }));
      break;
    case 'watch':
      add(elbowR, bag.mat('#2b2836'), torus(0.05, 0.017, SHOULDER[0], 0.735, 0, PI / 2));
      add(elbowR, m, box(0.062, 0.062, 0.03, SHOULDER[0] + 0.02, 0.735, 0.055, 0, 0.35, 0));
      add(elbowR, jewel, box(0.044, 0.044, 0.01, SHOULDER[0] + 0.027, 0.735, 0.072, 0, 0.35, 0));
      break;
    case 'cuff':
      for (const [arm, s] of [[elbowL, -1], [elbowR, 1]]) {
        add(arm, m, cyl(0.064, 0.058, 0.085, s * SHOULDER[0], 0.755, 0, 16, true), torus(0.064, 0.008, s * SHOULDER[0], 0.797, 0, PI / 2));
        add(arm, jewel, gem(0.028, s * SHOULDER[0], 0.755, 0.066));
      }
      m.side = THREE.DoubleSide;
      break;
    case 'wand': {
      const x = SHOULDER[0], tilt = (g) => move(move(g, -x, -0.65, -0.02), x, 0.65, 0.02, -0.5, 0, -0.35);
      add(elbowR, white, limb([x, 0.52, 0.02], [x, 0.86, 0.02], 0.0095, 0.0075).map(tilt));
      add(elbowR, bag.mat(c, { glow: 0.5, shine: 60 }), tilt(starShape(0.085, 0.024, x, 0.92, 0.02)));
      add(elbowR, trim, tilt(ball(0.02, x, 0.92, 0.04)), ...[-1, 1].map((k) => tilt(sweep([[x, 0.84, 0.02], [x + k * 0.05, 0.79, 0.03], [x + k * 0.035, 0.7, 0.02]], (q) => 0.008 * (1 - q * 0.6), { seg: 7, round: 5 }))));
      break;
    }
    case 'clips':
      for (const [cx, cy, size, ry] of [[-0.235, 0.215, 1, -0.7], [0.27, 0.16, 0.8, 0.85], [-0.31, 0.07, 0.65, -1.05]]) {
        const z = Math.sqrt(Math.max(0.01, 0.39 ** 2 - cx * cx - cy * cy)), wing = [];
        for (const k of [-1, 1]) wing.push(move(new THREE.SphereGeometry(0.044 * size, 9, 7), k * 0.036 * size, 0.018 * size, 0, 0, 0, k * 0.5, 1.05, 0.8, 0.22), move(new THREE.SphereGeometry(0.03 * size, 8, 6), k * 0.027 * size, -0.03 * size, 0, 0, 0, k * -0.5, 1, 0.9, 0.22));
        add(head, m, ...wing.map((g) => move(g, cx, HEAD_Y + cy, z, 0, ry, 0)));
        add(head, trim, move(limb([0, -0.045 * size, 0.008], [0, 0.04 * size, 0.008], 0.007, 0.007)[0], cx, HEAD_Y + cy, z, 0, ry, 0));
      }
      break;
    case 'gloves':
      for (const [arm, s] of [[elbowL, -1], [elbowR, 1]]) {
        const x = s * SHOULDER[0];
        add(arm, m, cloth([[0.036, 0.036, 0.69], [0.039, 0.039, 0.76], [0.046, 0.046, 0.87]], { seg: 14, rows: 6, x, fold: (a, k) => { const w = Math.sin(k * 14 + Math.cos(a) * 2); return [w * 0.0014, w * 0.4]; } }), ball(0.046, x, 0.677, 0.005, 1, 1.08, 0.7, 10, 8), ball(0.036, x, 0.632, 0.018, 1.05, 0.9, 0.6, 9, 7), ball(0.017, x - s * 0.05, 0.66, 0.026, 0.8, 1.5, 0.8, 7, 6));
        add(arm, trim, torus(0.047, 0.0085, x, 0.868, 0, PI / 2), gem(0.014, x + s * 0.02, 0.72, 0.04));
      }
      break;
    case 'sash': {
      add(spine, m, ...[0.044, 0.041].map((out, side) => sheet(16, 3, (i, j) => {
        const k = i / 16, y = 1.15 - k * 0.32 + (side ? -1 : 1) * ((j / 3) * 2 - 1) * -0.03, [rx, rz] = bodyAt(y), a = -0.98 + k * 2.0 + ((j / 3) * 2 - 1) * (side ? 0.09 : -0.09);
        return { p: [Math.sin(a) * (rx + out + bulk), y, Math.cos(a) * (rz + out + bulk)], tone: 0.9 + 0.12 * Math.sin(j) };
      })));
      add(spine, trim, move(starShape(0.036, 0.012, 0, 0, 0), 0.0, 1.0, frontZ(1.0, 0.05)), torus(0.032, 0.009, 0.15, 0.85, 0.09, 0, 0.9, 0));
      break;
    }
    case 'wings': {
      for (const s of [-1, 1]) {
        const wing = s < 0 ? bones.wingL : bones.wingR;
        const tex = bag.canvasTexture(256, 256, (x) => {
          const g = x.createRadialGradient(20, 128, 10, 80, 128, 250);
          g.addColorStop(0, t); g.addColorStop(0.6, c); g.addColorStop(1, '#ffffff');
          x.fillStyle = g; x.strokeStyle = '#ffffff'; x.lineWidth = 7;
          for (const path of [[[10, 128], [90, -20], [260, 6], [220, 100], [150, 138]], [[10, 132], [150, 146], [215, 185], [175, 250], [70, 225]]]) {
            x.beginPath(); x.moveTo(...path[0]); x.quadraticCurveTo(...path[1], ...path[2]); x.quadraticCurveTo(...path[3], ...path[4]); x.closePath(); x.fill(); x.stroke();
          }
          x.lineWidth = 3;
          for (const [px, py] of [[190, 40], [170, 90], [150, 200], [95, 205]]) { x.beginPath(); x.moveTo(20, 130); x.quadraticCurveTo(100, (py + 130) / 2 - 20, px, py); x.stroke(); }
          x.fillStyle = '#ffffff';
          for (const [px, py, r] of [[200, 45, 13], [160, 72, 7], [155, 205, 9]]) paintStar(x, px, py, r);
        });
        tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
        const wm = bag.mat('#ffffff', { map: tex, key: 'wing' + s, basic: true, side: 1 });
        wm.transparent = true; wm.depthWrite = false; wm.alphaTest = 0.05;
        const g = new THREE.PlaneGeometry(0.66, 0.74);
        g.translate(0.33, 0, 0);
        if (s < 0) { g.scale(-1, 1, 1); g.index.array.reverse(); g.computeVertexNormals(); }
        add(wing, wm, g.translate(s * 0.05, 1.11, -0.17));
      }
      break;
    }
    case 'cape': {
      const g = new THREE.PlaneGeometry(1, 1, 14, 12), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i) * 2, v = 0.5 - p.getY(i);
        const w = 0.155 + v * 0.22;
        p.setXYZ(i, u * w, 1.165 - v * 0.82, -0.155 - v * 0.17 + u * u * 0.075 * (1 - v * 0.6) + Math.sin(u * 7) * 0.022 * v);
      }
      g.computeVertexNormals();
      m.side = THREE.DoubleSide;
      add(bones.cape, m, g);
      add(spine, m, torus(0.088, 0.022, 0, 1.19, 0, PI / 2 + 0.12));
      for (const s of [-1, 1]) add(spine, bag.mat(t, { shine: 80 }), starShape(0.038, 0.02, s * 0.1, 1.155, frontZ(1.15, 0.04)));
      break;
    }
  }
}


// ---------- putting her together ----------
function skeleton() {
  const bone = (name, parent, x, y, z = 0) => {
    const g = new THREE.Group(), from = parent ? parent.userData.at : V(0, 0, 0), up = lifted(name, y);
    g.name = name; g.userData.at = V(x, name === 'root' ? 0 : up, z);
    g.position.set(x - from.x, g.userData.at.y - from.y, z - from.z);
    if (parent) parent.add(g);
    return g;
  };
  const root = bone('root', null, 0, 0);
  const hips = bone('hips', root, 0, HIP), spine = bone('spine', hips, 0, 0.8), head = bone('head', spine, 0, 1.22);
  const b = { root, hips, spine, head, skirt: bone('skirt', hips, 0, 0.86), swing: bone('swing', head, 0, HEAD_Y + 0.12, -0.05) };
  for (const [s, n] of [[-1, 'L'], [1, 'R']]) {
    b['arm' + n] = bone('arm' + n, spine, s * SHOULDER[0], SHOULDER[1]);
    b['elbow' + n] = bone('elbow' + n, b['arm' + n], s * SHOULDER[0], ELBOW_Y);
    b['leg' + n] = bone('leg' + n, hips, s * LEG_X, HIP);
    b['knee' + n] = bone('knee' + n, b['leg' + n], s * LEG_X, 0.43);
    b['wing' + n] = bone('wing' + n, spine, s * 0.05, 1.11, -0.17);
  }
  b.cape = bone('cape', spine, 0, 1.165, -0.155);
  head.scale.setScalar(HEAD_SIZE);
  return b;
}
// A little hand: a soft palm, four curled fingers and a thumb turned in.
function hand(x, s) {
  const parts = [ball(0.042, x, 0.677, 0.004, 1, 1.08, 0.66, 10, 8)];
  [-0.029, -0.01, 0.01, 0.029].forEach((dx, i) => {
    const out = s * dx, tip = 0.612 + [0.004, -0.004, 0, 0.012][s > 0 ? i : 3 - i];
    parts.push(limb([x + out * 0.95, 0.668, 0.005], [x + out * 1.12, tip, 0.02], 0.0115, 0.01, { seg: 6 }));
  });
  parts.push(limb([x - s * 0.026, 0.69, 0.012], [x - s * 0.06, 0.648, 0.032], 0.0145, 0.011, { seg: 6 }));
  return parts;
}


// look: { body, items, styles, me?, paint? }. Returns { group, bones, pose(), dispose() }. The bag must be a cloth one.
// opt.only keeps just one wardrobe slot (for the picture tiles); opt.head adds the head to it.
export function makeDoll(look, bag, opt = {}) {
  const bones = skeleton(), items = look.items;
  const spec = (slot) => items[slot] && K.SPEC[items[slot]];
  const dress = spec('top') && spec('top').dress;
  const skirted = dress ? spec('top').kind : spec('bottom') && ['pleated', 'ruffle', 'flowing', 'tutu', 'petal'].includes(spec('bottom').kind) ? spec('bottom').kind : '';
  const hemAt = { gown: 0.1, ballgown: 0.1, moongown: 0.1, flowing: 0.11, sundress: 0.42, partydress: 0.42, pleated: 0.5, ruffle: 0.45, tutu: 0.62, petal: 0.51 }[skirted] ?? 9;
  // Longer legs, then the soft shadows that make layers sit on each other.
  const finish = (part, g) => {
    const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.cloth, name = part.name, leg = /^(leg|knee)/.test(name);
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      let tone = 1 - (name === 'head' ? 0.05 : 0.16) * Math.max(0, -n.getY(i));
      if (leg && y > hemAt - 0.05) tone *= 1 - 0.42 * smooth(hemAt - 0.05, hemAt + 0.07, y);
      if (name === 'spine' && y > 1.19 && !opt.only) tone *= 1 - 0.34 * smooth(1.19, 1.25, y);
      if (/^arm/.test(name)) tone *= 1 - 0.2 * Math.max(0, -n.getX(i) * Math.sign(p.getX(i))) * smooth(0.95, 1.08, y);
      c.setX(i, c.getX(i) * tone);
      p.setY(i, lifted(name, y));
    }
  };
  const made = collector(bag, finish), { build } = made;
  let current = 'head';
  const add = (part, material, ...geos) => {
    if (!opt.only || current === opt.only || (opt.head && current === 'head')) made.add(part, material, ...geos);
    else for (const g of geos.flat()) g.dispose();
  };
  const girl = look.body !== 'boy', me = look.me || {}, paint = look.paint || {};
  const skin = K.SKIN[me.skin] || K.SKIN[0], eyes = K.EYES[me.eyes] || K.EYES[girl ? 0 : 1];
  const skinMat = bag.mat(skin, { shine: 8 });
  const styleOf = (slot) => look.styles[slot] || {};
  const colorOf = (slot, own) => styleOf(slot).color || own, trimOf = (slot, own) => styleOf(slot).trim || own;
  // Her chosen pattern, painted over the piece. Null when the piece is plain.
  const printed = (style, key, color, ru, rv) => {
    if (!style || !style.type) return null;
    const tex = bag.canvasTexture(128, 128, (c) => paintPattern(c, 128, style.type, color, style.pattern || '#ffffff'));
    tex.repeat.set(ru, rv);
    return bag.mat(color, { map: tex, key: 'p' + key + style.type + style.pattern, side: 1, shine: 16 });
  };
  const patterned = (slot, color, ru, rv) => printed(look.styles[slot], slot, color, ru, rv);
  const skirtOf = (slot, own) => (styleOf(slot).skirt || {}).color || own;
  const skirtCloth = (slot, color, ru, rv) => printed(styleOf(slot).skirt, slot + 'skirt', color, ru, rv);
  const trousers = !!spec('bottom') && !skirted;
  // A top that hangs over the waistband hides the belt under it.
  const tucked = !!spec('top') && !dress && spec('top').kind !== 'puff';
  const longLegs = trousers && ['jeans', 'wide', 'joggers'].includes(spec('bottom').kind) && !opt.only;
  const ctx = { tucked, skirted, longLegs, look, bag, add, bones, colorOf, trimOf, patterned, skirtOf, skirtCloth, skin, skinMat, bulk: items.over ? 0.024 : 0 };

  // head
  const faceOf = (mood) => faceTexture(skin, eyes, girl, paint, mood);
  const headMat = bag.mat('#ffffff', { map: faceOf('open'), key: 'face', shine: 8 });
  add(bones.head, headMat, headShape());
  for (const s of [-1, 1]) add(bones.head, skinMat, ball(0.056, s * HEAD_R * 0.95, HEAD_Y - 0.05, -0.02, 0.5, 1, 0.75));
  add(bones.spine, skinMat, limb([0, 1.15, -0.004], [0, 1.3, 0.004], 0.05, 0.046, { caps: false }));
  // body: always a modest vest and shorts underneath
  current = 'body';
  const vest = bag.mat(girl ? '#cbb6f0' : '#a9cdf0');
  add(bones.spine, vest, cloth(fitted(trousers ? 0.81 : 0.76, 0.003, 0, 1.17), { seg: 26, rows: 10, lip: 0 }));
  add(bones.spine, skinMat, cloth(fitted(1.13, 0.002), { seg: 22, rows: 4, lip: 0 }));
  if (!trousers) add(bones.hips, vest, cloth([[0.03, 0.03, 0.672], [0.1, 0.082, 0.69], [0.143, 0.096, 0.73], [0.142, 0.1, 0.79], [0.127, 0.096, 0.86]], { seg: 26, rows: 7, lip: 0 }));
  const covered = hemAt < 0.2 && !opt.only;
  ctx.covered = covered;
  for (const s of [-1, 1]) {
    const x = s * LEG_X, n = s < 0 ? 'L' : 'R', ax = s * SHOULDER[0];
    if (!trousers && !covered) add(bones['leg' + n], vest, cloth([[0.072, 0.074, 0.6], [0.073, 0.077, 0.73], [0.05, 0.06, 0.8]], { seg: 14, rows: 5, x, lip: 0.006 }));
    if (!covered) add(bones['leg' + n], skinMat, cloth([[0.054, 0.056, 0.43], [0.062, 0.064, 0.55], [0.069, 0.072, 0.66]], { seg: 14, rows: 5, x, lip: 0 }));
    if (covered) add(bones['knee' + n], skinMat, limb([x, 0.05, 0], [x, 0.16, 0], 0.037, 0.04, { caps: false }));
    else add(bones['knee' + n], skinMat, ball(0.055, x, 0.43, 0), cloth([[0.037, 0.039, 0.07], [0.04, 0.043, 0.16], [0.054, 0.058, 0.31], [0.054, 0.056, 0.43]], { seg: 14, rows: 8, x, lip: 0 }));
    add(bones['arm' + n], skinMat, limb([ax, SHOULDER[1], 0], [ax, ELBOW_Y, 0], 0.047, 0.039));
    add(bones['elbow' + n], skinMat, limb([ax, ELBOW_Y, 0], [ax, WRIST_Y, 0], 0.039, 0.031), ...hand(ax, s));
  }
  if (spec('legs')) { current = 'legs'; socks(ctx, items.legs); }
  current = 'shoes';
  if (spec('shoes')) shoes(ctx, items.shoes);
  else if (!spec('legs')) for (const s of [-1, 1]) add(bones[s < 0 ? 'kneeL' : 'kneeR'], skinMat, ball(0.054, s * LEG_X, 0.04, 0.034, 1, 0.68, 1.5));
  current = 'bottom';
  if (spec('bottom') && (!dress || opt.only === 'bottom')) bottom(ctx, items.bottom);
  current = 'top';
  ctx.sleeveless = !!spec('over'); // the jacket's sleeves cover these
  if (spec('top')) top(ctx, items.top);
  ctx.sleeveless = false;
  if (spec('over')) { current = 'over'; top(ctx, items.over, 'over'); }
  current = 'hair';
  if (spec('hair')) hair(ctx, items.hair);
  for (const slot of ['accessory', ...L.SPOTS]) if (spec(slot)) { current = slot; accessory(ctx, items[slot], slot); }
  build();

  const long = hemAt < 0.2;
  bones.narrow = skirted === 'moongown';
  let mood = 'open', held = null;
  const hipsY = bones.hips.position.y, headY = HEAD_AT - bones.spine.userData.at.y, swing = makeSwing(bag.motion);
  function pose(p) {
    setPose(bones, p, long, hipsY, headY);
    if (held) for (const [o, at, q] of held) { o.position.copy(at); o.quaternion.copy(q); }
    swing(bones.root, p);
    const want = p.mood || ((p.t || 0) % 3.7 > 3.56 ? 'blink' : 'open');
    if (want !== mood) { mood = want; headMat.map = faceOf(mood); }
  }
  pose({ t: 0 });
  // For the winners' steps: everything but her head and her waving arm becomes one still shape per material.
  function settle(p) {
    pose(p);
    bones.root.updateMatrixWorld(true);
    const inverse = bones.root.matrixWorld.clone().invert(), still = new Map(), stays = (o) => { for (; o; o = o.parent) if (o === bones.head || o === bones.armR) return true; return false; };
    const old = [];
    bones.root.traverse((o) => { if (o.isMesh && !stays(o)) old.push(o); });
    for (const o of old) { const g = o.geometry.clone().applyMatrix4(o.matrixWorld.clone().premultiply(inverse)); if (!still.has(o.material)) still.set(o.material, []); still.get(o.material).push(g); o.removeFromParent(); }
    for (const [material, list] of still) bones.root.add(new THREE.Mesh(bag.keep(merge(list)), material));
    held = [bones.hips, bones.spine].map((o) => [o, o.position.clone(), o.quaternion.clone()]);
  }
  return { settle, group: bones.root, bones, pose, dispose: bag.dispose, long };
}
