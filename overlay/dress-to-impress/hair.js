// Hair, built lock by lock: each lock lies over the head and hangs, tapering to a point.
import { THREE, V, ball, torus, sweep, move, starShape, sheet, scaleUV } from './kit3d.js';
import { HEAD_Y, HEAD_R } from './face.js';

const L = window.DressLogic, K = window.DressLooks;
const PI = Math.PI, R = HEAD_R + 0.012, TURN = (R * PI) / 2;
const RAINBOW = ['#ff5f8f', '#ff9f43', '#ffd93d', '#63d471', '#4dabf7', '#9b6cf0'];
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rand = (i) => { const x = Math.sin(i * 91.7 + 1.3) * 43758.5; return x - Math.floor(x); };

// A place on the hair: angle a from her face, d along the head from the crown, then straight down.
function spot(a, d, lift, { flare = 0, curl = 0, wave = 0, waves = 14, phase = 0 } = {}) {
  let r, y;
  const over = Math.max(0, d - TURN);
  if (!over) { r = Math.sin(d / R) * R; y = Math.cos(d / R) * R; } else { r = R + flare * smooth(0, 0.5, over) - curl * over * over; y = -over; }
  const out = lift * Math.min(1, d / R + 0.25) + wave * Math.sin(d * waves + phase) * smooth(TURN * 0.6, TURN * 1.3, d);
  const up = over ? 0 : Math.cos(d / R) * lift;
  return [Math.sin(a) * (r + out), HEAD_Y + y + up, Math.cos(a) * (r + out) * 0.98 - 0.006];
}
// One lock from (a0, d0) to (a1, d1), `w` wide at its fullest.
export function lock(a0, d0, a1, d1, w, o = {}) {
  const rows = o.rows || Math.max(5, Math.round((d1 - d0) * 15)), cols = 4, tint = 0.93 + rand((a0 + 4) * 31 + d1 * 7) * 0.14;
  const lift = o.lift ?? 0.024;
  return sheet(cols, rows, (i, j) => {
    const s = j / rows, u = (i / cols) * 2 - 1, d = d0 + (d1 - d0) * s;
    const taper = Math.min(1, 0.45 + s * 3) * Math.sqrt(Math.max(0, 1 - s ** (o.blunt ? 14 : 3.2)));
    const side = Math.max(0.12, Math.sin(Math.min(d / R, PI / 2)) * R);
    const a = a0 + (a1 - a0) * smooth(0, 1, s) + ((o.swing || 0) * Math.sin(s * 7 + (o.phase || 0))) + (u * w * taper) / side / 2;
    const shine = Math.exp(-(((d - 0.3) / 0.075) ** 2)) * 0.32 + Math.exp(-(((d - 0.8) / 0.09) ** 2)) * 0.12;
    return { p: spot(a, d, (o.base || 0) + lift * (1 - u * u) * (0.35 + 0.65 * taper), o), tone: tint * (0.78 + 0.2 * (1 - Math.abs(u)) + shine - 0.12 * (1 - s) * (d0 < 0.1 ? 1 : 0.4)), sway: -0.75 * smooth(TURN * 0.9, TURN + 0.6, d) };
  }, { u: 0.35, v: Math.max(1, (d1 - d0) * 1.4) });
}
// The close layer under the locks, so no scalp shows. edge(a) is how far down it reaches.
function under(edge, base = 0, tone = 0.66) {
  const cols = 30, rows = 9;
  return sheet(cols, rows, (i, j) => { const a = -PI + (i / cols) * PI * 2, k = j / rows; return { p: spot(a, edge(a) * k, base), tone: tone + 0.1 * (1 - k) }; }, { closed: true, u: 3 });
}
// front hairline, above the ears, nape (distances from the crown)
const line = (front, side, back) => (a) => { const x = Math.abs(a); return x < 1.35 ? front + (side - front) * smooth(0.6, 1.3, x) : side + (back - side) * smooth(1.35, 2.3, x); };
// For a side parting the hair covers more of her temple on the long side.
const sideLine = (front, side, back) => (a) => { const e = line(front, side, back)(a); return Math.abs(a) < 1.35 && a > -0.2 ? Math.max(e, front + 0.17 * smooth(-0.1, 1.0, a)) : e; };
// Locks combed over the whole head to a hairline: the base of every tied-up style.
function combed(edge, { from = 0, count = 26, part = 0, sweepBy = 0.25, lift = 0.02, w = 0.13, skip } = {}) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const a = -PI + ((i + 0.5) / count) * PI * 2;
    if (skip && skip(a)) continue;
    out.push(lock(a - Math.sign(a - part) * sweepBy * 0.6, from, a, edge(a) + 0.02 * rand(i), w, { lift: lift * (0.8 + rand(i) * 0.5) }));
  }
  return out;
}
const fringe = (n, from, to, end, { w = 0.115, arch = 0.05, lift = 0.034, lean = 0 } = {}) => Array.from({ length: n }, (_, i) => {
  const k = n === 1 ? 0.5 : i / (n - 1), a = from + (to - from) * k;
  return lock(a * 0.55, 0.05, a + lean, end + arch * (a * a) * 1.6 + 0.022 * rand(i + 3), w, { lift: lift + 0.006 * (i % 2), base: 0.006 });
});
// Side-swept: one parting, locks falling away from it.
const swept = (part = -0.42, end = 0.33) => [
  ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => lock(part, 0.07 + i * 0.01, part + 0.24 + i * 0.2, end + 0.02 + i * 0.045, 0.17, { lift: 0.04 - i * 0.002, base: 0.006 + (7 - i) * 0.0015 })),
  ...[0, 1, 2, 3].map((i) => lock(part + 0.2, 0.05, 0.35 + i * 0.25, end + 0.02 + i * 0.04, 0.17, { lift: 0.022, base: 0.004 })),
  ...[0, 1, 2].map((i) => lock(part, 0.1, part - 0.2 - i * 0.24, end + 0.06 + i * 0.09, 0.13, { lift: 0.03, base: 0.006 })),
];
// Long hair: an inner and an outer row of locks, parted by the shoulders so it falls in front and behind.
function hanging(drop, { count = 24, from = 0.78, w = 0.15, blunt = false, ...o } = {}) {
  const out = [];
  for (const layer of [0, 1]) for (let i = 0; i < count; i++) {
    const k = (i + (layer ? 0.5 : 0)) / (count - 1), a = from + (PI * 2 - from * 2) * k;
    if (k > 1) continue;
    const x = a > PI ? PI * 2 - a : a, shoulder = 1 - (drop > 0.35 ? 0.42 : 0.1) * Math.exp(-(((x - 1.5) / 0.32) ** 2));
    const end = TURN + drop * shoulder * (layer ? 0.92 : 1) + 0.03 * rand(i + layer * 40);
    const face = a > PI ? -1 : 1, lean = x < 1.2 ? 0.1 * face : 0;
    out.push(lock(a, 0.12 + 0.1 * rand(i), a - lean * (drop > 0.4 ? -0.6 : 1), end, w * (layer ? 1 : 1.15), { lift: 0.022 + layer * 0.012, base: layer * 0.014, blunt, phase: i * 1.7, ...o }));
  }
  return out;
}
// Strand lines run along a tube, not around it.
const along = (g, u = 0.35, v = 1) => { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getY(i) * u, a.getX(i) * v); return g; };
// A thick tail made of strands that travel together and end apart.
function tress(points, size, { strands = 7, twist = 0.7, sway = 0.85 } = {}) {
  const top = points[0][1], low = points.at(-1)[1], out = [];
  for (let i = 0; i < strands; i++) {
    const a0 = (i / (strands - 1)) * PI * 2, hold = i === strands - 1 ? 0 : 1;
    const g = sweep(points.map(([x, y, z], j) => { const k = j / (points.length - 1), a = a0 + k * twist * PI, r = hold * size * (0.2 + 0.75 * Math.sin(PI * Math.min(1, k * 0.8 + 0.12))); return [x + Math.cos(a) * r, y + (k === 1 ? 0.05 * rand(i) : 0), z + Math.sin(a) * r]; }), (t) => size * (0.3 + 0.34 * Math.sin(PI * Math.min(1, t * 0.75 + 0.18))) * (1 - t ** 5 * 0.95), { seg: 14, round: 6 });
    const p = g.attributes.position, c = new Float32Array(p.count * 2);
    for (let v = 0; v < p.count; v++) { const k = Math.min(1, Math.max(0, (top - p.getY(v)) / (top - low))); c[v * 2] = 0.84 + 0.1 * rand(i + 9) + 0.2 * Math.exp(-(((k - 0.25) / 0.12) ** 2)); c[v * 2 + 1] = -sway * k; }
    g.setAttribute('cloth', new THREE.BufferAttribute(c, 2));
    out.push(along(g));
  }
  return out;
}
// Three strands crossing over and under.
function braid(from, to, size, turns = 5) {
  return [0, 1, 2].map((n) => {
    const pts = [];
    for (let i = 0; i <= 26; i++) { const k = i / 26, a = k * turns * PI * 2 + (n * PI * 2) / 3, r = size * (1 - k * 0.35); pts.push([from[0] + (to[0] - from[0]) * k + Math.sin(a) * r * 0.62, from[1] + (to[1] - from[1]) * k, from[2] + (to[2] - from[2]) * k + Math.sin(a * 2) * r * 0.36]); }
    const g = sweep(pts, (t) => size * 0.62 * (1 - t * 0.35), { seg: 46, round: 6 }), p = g.attributes.position, c = new Float32Array(p.count * 2);
    for (let v = 0; v < p.count; v++) { c[v * 2] = 0.82 + 0.22 * Math.abs(Math.sin((Math.floor(v / 7) / 46) * turns * PI * 2 + n * 2.09)); c[v * 2 + 1] = -0.6 * ((from[1] - p.getY(v)) / (from[1] - to[1])); }
    g.setAttribute('cloth', new THREE.BufferAttribute(c, 2));
    return along(g);
  });
}
function ringlet(a, r, y0, drop, size, i) {
  const pts = [];
  for (let k = 0; k <= 16; k++) { const t = k / 16, s = t * 13 + i, w = 0.026 * (0.5 + t * 0.7); pts.push([Math.sin(a) * (r + 0.04 * t) + Math.cos(s) * w, y0 - drop * t, Math.cos(a) * (r + 0.04 * t) + Math.sin(s) * w]); }
  const g = sweep(pts, (t) => size * (1 - t * 0.45) * Math.min(1, 0.5 + t * 3), { seg: 26, round: 5 }), p = g.attributes.position, c = new Float32Array(p.count * 2);
  for (let v = 0; v < p.count; v++) { const t = Math.floor(v / 6) / 26; c[v * 2] = 0.84 + 0.17 * Math.sin(t * 13 + i + 0.6) + 0.05 * rand(i); c[v * 2 + 1] = -0.7 * t; }
  g.setAttribute('cloth', new THREE.BufferAttribute(c, 2));
  return along(g);
}
function tuft(count, size, long, keep) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const y = 1 - ((i + 0.5) / count) * 1.5, a = i * 2.39996, ring = Math.sqrt(Math.max(0, 1 - y * y)), n = V(Math.sin(a) * ring, y, Math.cos(a) * ring);
    if (!keep(n.x, n.y, n.z)) continue;
    const g = ball(size * (0.8 + rand(i) * 0.45), n.x * (R + long), HEAD_Y + n.y * (R + long), n.z * (R + long) - 0.01, 1, 1, 1, 7, 5), c = new Float32Array(g.attributes.position.count * 2);
    for (let v = 0; v < c.length / 2; v++) c[v * 2] = 0.72 + 0.34 * Math.max(0, g.attributes.normal.getY(v) * 0.5 + 0.5) + 0.08 * (rand(i) - 0.5);
    g.setAttribute('cloth', new THREE.BufferAttribute(c, 2));
    out.push(g);
  }
  return out;
}
const notFace = (x, y, z) => !(z > 0.42 && y < 0.62) && !(z > 0.05 && y < -0.02);

const strands = (bag, color, rainbow) => bag.canvasTexture(128, 128, (c) => {
  if (rainbow) RAINBOW.forEach((col, i) => { c.fillStyle = col; c.fillRect(i * 21.4, 0, 22, 128); });
  else { c.fillStyle = color; c.fillRect(0, 0, 128, 128); }
  for (let i = 0; i < 46; i++) { const x = (i * 37) % 128; c.strokeStyle = i % 2 ? 'rgba(255,255,255,.17)' : 'rgba(40,0,30,.17)'; c.lineWidth = 1 + (i % 3) * 0.8; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 128); c.stroke(); }
});

export function hair(ctx, id) {
  const capped = [ctx.look.items.accessory, ctx.look.items.head].includes('accessory_red_cap');
  // A cap presses the hair flat under it.
  const flat = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) - HEAD_Y, z = p.getZ(i), r = Math.hypot(x, y, z), k = smooth(0.0, 0.1, y); if (r > R + 0.028 && k) { const f = 1 + ((R + 0.028) / r - 1) * k; p.setXYZ(i, x * f, HEAD_Y + y * f, z * f); } } return g; };
  const add = (part, material, ...geos) => ctx.add(part, material, ...(capped ? geos.flat().map(flat) : geos));
  const spec = K.SPEC[id], { bag, bones, colorOf, trimOf, patterned } = ctx, own = ctx.look.styles.hair;
  const color = colorOf('hair', spec.c), rainbow = spec.rainbow && (!own || own.color === spec.c);
  const m = patterned('hair', color, 1.5, 1) || bag.mat(color, { map: strands(bag, color, rainbow), key: 'hair' + (rainbow ? 'r' : ''), shine: 26, side: 1 });
  const solid = rainbow ? m : bag.mat(color, { shine: 26 });
  const trim = bag.mat(trimOf('hair', spec.t || '#ffffff'), { shine: 40 });
  const head = bones.head, swing = bones.swing;
  const put = (...geos) => add(head, m, ...geos);
  const Y = HEAD_Y;
  const bow = (x, y, z, size, ry = 0) => { for (const s of [-1, 1]) add(head, trim, move(new THREE.SphereGeometry(size, 10, 8), x + s * size * 0.95 * Math.cos(ry), y, z - s * size * 0.95 * Math.sin(ry), 0, ry, s * 0.4, 1, 0.68, 0.45)); add(head, trim, ball(size * 0.42, x, y, z)); };
  switch (spec.kind) {
    case 'bob':
      put(under(line(0.34, 0.56, 0.62)), ...hanging(0.17, { count: 20, from: 0.86, w: 0.17, curl: 0.9, flare: 0.03, blunt: true }), ...fringe(8, -0.82, 0.82, 0.38, { w: 0.13, arch: 0.045 }));
      if (spec.clip) add(head, trim, starShape(0.05, 0.022, -0.21, Y + 0.24, 0.275));
      break;
    case 'waves':
      put(under(sideLine(0.33, 0.56, 0.7)), ...hanging(0.6, { count: 21, from: 0.8, w: 0.17, wave: 0.02, waves: 15, flare: 0.075, swing: 0.045 }), ...swept());
      add(head, trim, ball(0.03, -0.27, Y + 0.17, 0.235), ball(0.021, -0.3, Y + 0.115, 0.215), ball(0.021, -0.235, Y + 0.22, 0.25));
      break;
    case 'sleek':
      put(under(line(0.32, 0.56, 0.7)), ...hanging(0.78, { count: 22, from: 0.84, w: 0.17, flare: 0.045, blunt: true }), ...fringe(9, -0.85, 0.85, 0.4, { w: 0.12, arch: 0.03 }));
      break;
    case 'ponytail':
      put(under(sideLine(0.33, 0.5, 0.6)), ...combed(line(0.33, 0.52, 0.66), { skip: (a) => Math.abs(a) < 0.75 }), ...swept(-0.45, 0.3));
      add(swing, m, ...tress([[0.02, Y + 0.26, -0.28], [0.1, Y + 0.34, -0.44], [0.24, Y + 0.12, -0.5], [0.3, Y - 0.2, -0.42], [0.3, Y - 0.5, -0.32], [0.36, Y - 0.72, -0.24]], 0.115, { strands: 8 }));
      add(head, trim, torus(0.07, 0.032, 0.05, Y + 0.28, -0.32, 0.9, 0.5, 0));
      for (const s of [-1, 1]) put(lock(s * 0.95, 0.4, s * 1.02, TURN + 0.14, 0.055, { lift: 0.02, base: 0.012 }));
      break;
    case 'pigtails':
      put(under(line(0.32, 0.5, 0.62)), ...combed(line(0.36, 0.54, 0.68), { skip: (a) => Math.abs(a) < 0.8 }), ...fringe(8, -0.8, 0.8, 0.37));
      for (const s of [-1, 1]) {
        add(swing, m, ...tress([[s * 0.31, Y + 0.1, -0.1], [s * 0.45, Y + 0.1, -0.12], [s * 0.52, Y - 0.12, -0.08], [s * 0.48, Y - 0.38, -0.02], [s * 0.5, Y - 0.58, 0.04]], 0.088, { twist: 0.6 * s }));
        bow(s * 0.365, Y + 0.12, -0.06, 0.055, s * 1.1);
      }
      break;
    case 'braids':
      put(under(line(0.32, 0.52, 0.64)), ...combed(line(0.36, 0.56, 0.7), { skip: (a) => Math.abs(a) < 0.8 }), ...fringe(7, -0.75, 0.75, 0.35, { arch: 0.07 }));
      for (const s of [-1, 1]) {
        add(swing, m, ...braid([s * 0.315, Y - 0.04, 0.05], [s * 0.36, Y - 0.68, 0.15], 0.062));
        bow(s * 0.36, Y - 0.7, 0.17, 0.045);
        add(swing, m, move(new THREE.ConeGeometry(0.036, 0.11, 7), s * 0.36, Y - 0.76, 0.155, PI, 0, 0));
      }
      break;
    case 'bun': case 'spacebuns': {
      const two = spec.kind === 'spacebuns';
      put(under((two ? line : sideLine)(0.33, 0.5, 0.62)), ...combed(line(0.34, 0.53, 0.66), { skip: (a) => Math.abs(a) < 0.75 }), ...(two ? fringe(7, -0.72, 0.72, 0.34, { arch: 0.06 }) : swept(-0.4, 0.3)));
      for (const x of two ? [-0.2, 0.2] : [0]) {
        const r = two ? 0.115 : 0.15, y = Y + (two ? 0.34 : 0.4), z = two ? -0.02 : -0.09;
        add(head, solid, ball(r * 0.86, x, y, z, 1, 0.92, 1, 14, 10));
        for (let i = 0; i < 5; i++) put(along(torus(r * 0.8, r * 0.3, x, y + (i - 2) * r * 0.17, z, PI / 2 + 0.5 * Math.sin(i * 2.4), 0.5 * Math.cos(i * 2.4), 0, PI * 2, 18), 0.5, 3));
        add(head, trim, torus(r * 0.86, 0.02, x, y - r * 0.72, z, PI / 2 - (two ? 0 : 0.18), two ? x * 1.4 : 0));
      }
      for (const s of [-1, 1]) put(lock(s * 0.9, 0.38, s * 0.98, TURN + 0.18, 0.05, { lift: 0.018, base: 0.012, swing: 0.05 }));
      break;
    }
    case 'curly': {
      put(under(line(0.32, 0.6, 0.75))); add(head, solid, ...tuft(135, 0.05, 0.016, notFace));
      const curls = [];
      for (let i = 0; i < 26; i++) { const a = 0.86 + (PI * 2 - 1.72) * (i / 25), x = a > PI ? PI * 2 - a : a; curls.push(ringlet(a, 0.335 + 0.03 * (i % 2), Y + 0.04 - 0.05 * (i % 3), (0.5 - 0.14 * (i % 2)) * (1 - 0.35 * Math.exp(-(((x - 1.5) / 0.35) ** 2))), 0.047, i)); }
      add(swing, m, ...curls);
      add(head, trim, torus(HEAD_R + 0.07, 0.022, 0, Y + 0.02, 0.05, -0.12, 0, 0, PI));
      bow(0.2, Y + 0.37, 0.1, 0.05);
      break;
    }
    case 'shortcurly': put(under(line(0.32, 0.5, 0.62))); add(head, solid, ...tuft(135, 0.05, 0.016, notFace)); break;
    case 'crop':
      put(under(line(0.36, 0.48, 0.62)), ...combed(line(0.4, 0.5, 0.66), { count: 28, w: 0.12, skip: (a) => Math.abs(a) < 0.7 }), ...fringe(8, -0.75, 0.75, 0.36, { arch: 0.05, w: 0.12, lean: 0.12 }));
      break;
    case 'buzz':
      add(head, bag.mat(L.lighten(color, 0.1), { map: bag.canvasTexture(128, 128, (c) => { c.fillStyle = L.lighten(color, 0.12); c.fillRect(0, 0, 128, 128); c.fillStyle = L.darken(color, 0.35); for (let i = 0; i < 700; i++) c.fillRect((i * 53) % 128, (i * 89 + (i >> 3)) % 128, 2, 2); }), key: 'buzz', side: 1 }), scaleUV(under(line(0.31, 0.47, 0.6), -0.002, 0.95), 1, 2));
      break;
    case 'sidepart':
      put(under(line(0.33, 0.48, 0.62)), ...combed(line(0.38, 0.5, 0.65), { count: 28, w: 0.12, skip: (a) => a > -0.6 && a < 0.8 }));
      put(...[0, 1, 2, 3, 4].map((i) => lock(-0.5, 0.12 + i * 0.03, 0.2 + i * 0.28, 0.29 + i * 0.05, 0.15, { lift: 0.075 - i * 0.008, base: 0.01 })));
      break;
    case 'spiky': case 'messy': {
      const spiky = spec.kind === 'spiky';
      put(under(line(0.33, 0.5, 0.64)));
      for (let i = 0; i < (spiky ? 46 : 54); i++) {
        const y = 1 - ((i + 0.5) / 54) * 1.45, a = i * 2.39996, ring = Math.sqrt(Math.max(0, 1 - y * y)), n = V(Math.sin(a) * ring, y, Math.cos(a) * ring);
        if (!notFace(n.x, n.y - 0.03, n.z)) continue;
        const lean = V(spiky ? 0 : Math.sin(i * 1.9), spiky ? 1.1 : -0.35, spiky ? 0.25 : Math.cos(i * 1.4)).multiplyScalar(spiky ? 0.5 : 0.8), tip = n.clone().multiplyScalar(spiky ? 1 : 0.42).add(lean).normalize(), far = spiky ? 0.19 : 0.14;
        const p = n.clone().multiplyScalar(R - 0.005), q = p.clone().addScaledVector(n, 0.05).addScaledVector(tip, far * 0.4), e = p.clone().addScaledVector(n, spiky ? 0.05 : 0.02).addScaledVector(tip, far);
        put(along(sweep([p, q, e].map((v) => [v.x, Y + v.y, v.z]), (t) => 0.056 * (1 - t ** 1.6) + 0.003, { seg: 6, round: 6 })));
      }
      if (!spiky) put(...fringe(6, -0.7, 0.7, 0.34, { arch: 0.05, w: 0.1, lean: 0.15 }));
      break;
    }
    case 'mohawk':
      add(head, bag.mat(L.darken(color, 0.25), { side: 1 }), under(line(0.32, 0.46, 0.6), -0.004, 0.8));
      for (let i = 0; i < 22; i++) { const t = -0.62 + i * 0.115, s = (i % 3) - 1, n = V(s * 0.12, Math.cos(t), -Math.sin(t)), p = n.clone().multiplyScalar(R - 0.01), e = p.clone().addScaledVector(n, 0.2).add(V(s * 0.03, 0.03, 0.05)); put(along(sweep([p, p.clone().lerp(e, 0.55).add(V(0, 0.01, 0)), e].map((v) => [v.x, Y + v.y, v.z]), (k) => 0.055 * (1 - k ** 2) + 0.004, { seg: 6, round: 6 }))); }
      break;
  }
}
