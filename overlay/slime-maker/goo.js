// How slime moves, with no drawing in it: a sheet of goo with a thickness everywhere, pushed about by fingers.
// It thins when pulled, springs back or stays put depending on what it's made of, folds over, and mixes like paint.
export const SPAN = 4.8;
// How many squares across. A tablet that can't keep up gets a coarser sheet; the slime on it stays the same.
export const SIZES = [52, 44, 36];
export const TINT = 0.22; // how much of a new pour works into all of the slime
export const DARK = 4; // the most light any paint soaks up, for packing into bytes
export const PLATE = 2.04, RADIUS = 1.75;
export const EDGE = 0.03; // the drawn rim sits here, a little in from the last wisp
const HALF = 36; // squares across in a saved shape
const FLOOR = 0.006; // thinner than this is bare plate

// grip: how much a finger takes with it. spring: pull back. forget: how fast it gives up trying to spring back.
// drag: how soon it stops. flow: how fast it settles flat. hold: the slope it can keep. gather: how fast it heads home.
export const STUFF = {
  glossy: { grip: 1, spring: 46, forget: 1.1, drag: 5, flow: 0.016, hold: 0.1, gather: 0.32, press: 1.1 },
  butter: { grip: 0.9, spring: 0, forget: 9, drag: 17, flow: 0.006, hold: 0.42, gather: 0.08, press: 0.8 },
  cloud: { grip: 0.85, spring: 12, forget: 0.45, drag: 10, flow: 0.012, hold: 0.14, gather: 0.24, press: 1.2, puffy: true },
  jelly: { grip: 0.8, spring: 120, forget: 0.22, drag: 3.2, flow: 0.012, hold: 0.12, gather: 0.5, press: 1.2 },
  crunchy: { grip: 0.95, spring: 30, forget: 1.6, drag: 8, flow: 0.01, hold: 0.24, gather: 0.24, press: 1 },
  mermaid: { grip: 1, spring: 34, forget: 0.9, drag: 4.2, flow: 0.024, hold: 0.06, gather: 0.36, press: 1.1 },
};
export const stuffOf = (kind) => STUFF[kind] || STUFF.glossy;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// The height you see for a thickness: steep and round at the rim, like a drop.
export const tall = (h) => (h > 0 ? Math.sqrt(h * (h + 0.32)) : 0);

// Paint is kept as how much light it soaks up, so blue and yellow make green, not grey.
// The fourth number remembers how bright the colours were before they met.
export function toPaint(r, g, b, out = [0, 0, 0, 0], at = 0) {
  out[at] = -Math.log(Math.max(0.03, r)); out[at + 1] = -Math.log(Math.max(0.03, g)); out[at + 2] = -Math.log(Math.max(0.03, b));
  out[at + 3] = Math.max(r, g, b) - Math.min(r, g, b);
  return out;
}
export function toColor(p, at = 0) {
  const c = [Math.exp(-p[at]), Math.exp(-p[at + 1]), Math.exp(-p[at + 2])];
  const mid = (c[0] + c[1] + c[2]) / 3, now = Math.max(...c) - Math.min(...c);
  const k = now > 0.02 ? Math.min(1.9, Math.max(1, p[at + 3] / now)) : 1;
  return c.map((v) => clamp(mid + (v - mid) * k, 0, 1));
}
export const hexPaint = (hex) => toPaint(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255));

// The outline every fresh slime has, and where the older version's skin points sat on it.
const noise = (a) => Math.sin(a * 3 + 1.3) * 0.06 + Math.sin(a * 5 + 0.4) * 0.045 + Math.sin(a * 8 + 2.2) * 0.02;
export const OLD_SEG = 76, OLD_RINGS = 28, OLD_COUNT = 1 + OLD_SEG * OLD_RINGS, OLD_SPAN = RADIUS * 2.5;
export function oldPoint(i) {
  if (!i) return [0, 0];
  const ring = Math.floor((i - 1) / OLD_SEG) + 1, a = (((i - 1) % OLD_SEG) / OLD_SEG) * Math.PI * 2;
  const f = Math.sin(((ring / OLD_RINGS) * Math.PI) / 2), r = f * RADIUS * (1 + noise(a) * f * f);
  return [Math.cos(a) * r, Math.sin(a) * r];
}
export function oldIndex(x, z) {
  const a = (Math.atan2(z, x) + Math.PI * 2) % (Math.PI * 2), f = clamp(Math.hypot(x, z) / RADIUS, 0, 1);
  const ring = Math.round((Math.asin(f) / (Math.PI / 2)) * OLD_RINGS);
  return ring < 1 ? 0 : 1 + (ring - 1) * OLD_SEG + (Math.round((a / (Math.PI * 2)) * OLD_SEG) % OLD_SEG);
}

function mixAt(f, W, x, y, step, c) {
  x = clamp(x, 0, W - 1.001); y = clamp(y, 0, W - 1.001);
  const i = x | 0, j = y | 0, fx = x - i, fy = y - j, k = (j * W + i) * step + c;
  return (f[k] * (1 - fx) + f[k + step] * fx) * (1 - fy) + (f[k + W * step] * (1 - fx) + f[k + (W + 1) * step] * fx) * fy;
}

export class Goo {
  constructor(kind = 'glossy', size = SIZES[0]) {
    this.fingers = new Map(); this.fold = null; this.pours = [];
    this.awake = 1; this.speed = 0; this.snapped = 0; this.home1 = 0; this.even = 0; this.lastFold = null;
    this.kind = kind; this.is = stuffOf(kind);
    this.mass = 0; this.cx = this.cz = 0; this.wide = 1;
    this.room(size);
    this.mound();
  }
  // Every sheet of numbers, for a grid this many squares across. Paint has twice as many each way.
  room(N) {
    const n = N * N, m = n * 4;
    this.N = N; this.M = N * 2; this.CELL = SPAN / N; this.FINE = SPAN / this.M;
    for (const k of ['h', 'u', 'w', 'ex', 'ez', 'a', 'b', 'c', 'd']) this[k] = new Float32Array(n);
    this.gx = new Float32Array(n); this.gz = new Float32Array(n); // how far the paint still has to be carried
    this.paint = new Float32Array(m * 4); this.wet = new Float32Array(m * 4); this.bytes = new Uint8Array(m * 4);
    this.over = new Uint8Array(n);
    this.box = [0, N - 1, 0, N - 1]; this.hot = this.box.slice(); this.lit = this.box.slice(); this.next = this.sunk = null;
    this.inkAll();
  }
  // The same slime on a coarser or finer sheet, even in the middle of a pull.
  resize(size) {
    if (size === this.N || this.fold) return false;
    const old = { N: this.N, M: this.M, h: this.h, ex: this.ex, ez: this.ez, u: this.u, w: this.w, paint: this.paint }, amount = this.mass * this.CELL * this.CELL;
    this.room(size);
    const { N, M } = this, k = old.N / N;
    for (const name of ['h', 'ex', 'ez', 'u', 'w']) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) this[name][j * N + i] = mixAt(old[name], old.N, (i + 0.5) * k - 0.5, (j + 0.5) * k - 0.5, 1, 0);
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) for (let c = 0; c < 4; c++) this.paint[(j * M + i) * 4 + c] = mixAt(old.paint, old.M, (i + 0.5) * k - 0.5, (j + 0.5) * k - 0.5, 4, c);
    this.mass = amount / (this.CELL * this.CELL);
    this.measure(); this.hot = this.box.slice(); this.skin(); this.wake(1);
    return true;
  }
  setKind(kind) { this.kind = kind; this.is = stuffOf(kind); this.hot = this.box.slice(); this.wake(2); }
  wake(s = 1) { this.awake = Math.max(this.awake, s); }
  mound() {
    const { N, CELL } = this;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = (i + 0.5) * CELL - SPAN / 2, z = (j + 0.5) * CELL - SPAN / 2, r = Math.hypot(x, z) / (RADIUS * (1 + noise(Math.atan2(z, x)) * Math.min(1, ((x * x + z * z) / 3) ** 2)));
      this.h[j * N + i] = r < 1 ? 0.58 * Math.pow(1 - Math.pow(r, 2.4), 0.8) : 0;
    }
    // Rounded off, so there's no crease where the outline's bumps meet in the middle.
    for (let q = 0; q < 5; q++) for (let j = 1; j < N - 1; j++) for (let i = 1, k = j * N + 1; i < N - 1; i++, k++) this.h[k] = this.h[k] * 0.5 + (this.h[k - 1] + this.h[k + 1] + this.h[k - N] + this.h[k + N]) * 0.125;
    this.settle();
  }
  // After the thickness is set by hand: remember how much goo there is.
  settle() {
    const { CELL } = this;
    let sum = 0, area = 0;
    for (let i = 0; i < this.h.length; i++) { sum += this.h[i]; if (this.h[i] > 0.02) area++; }
    this.mass = this.total = sum; this.home = Math.min(area * CELL * CELL, 9.4);
    this.measure(); this.hot = this.box.slice(); this.skin();
  }
  fill(hex) {
    const p = hexPaint(hex);
    for (let i = 0; i < this.paint.length; i += 4) for (let k = 0; k < 4; k++) this.paint[i + k] = p[k];
    this.inkAll();
  }
  inkAll() { this.inked = [0, this.M - 1, 0, this.M - 1]; }
  // ---- asking ----
  at(field, x, z) {
    const { N, CELL } = this;
    const gx = clamp((x + SPAN / 2) / CELL - 0.5, 0, N - 1.001), gz = clamp((z + SPAN / 2) / CELL - 0.5, 0, N - 1.001);
    const i = gx | 0, j = gz | 0, fx = gx - i, fz = gz - j, k = j * N + i;
    return (field[k] * (1 - fx) + field[k + 1] * fx) * (1 - fz) + (field[k + N] * (1 - fx) + field[k + N + 1] * fx) * fz;
  }
  // How high the skin stands there, and which way it leans, just as it's drawn.
  high(x, z) { return tall(this.at(this.d, x, z)); }
  lean(x, z, out) {
    const c = this.CELL, e = Math.max(0.004, this.at(this.d, x, z)), up = (0.5 / c) * (e + 0.16) / Math.sqrt(e * (e + 0.32));
    return out.set((this.at(this.d, x - c, z) - this.at(this.d, x + c, z)) * up, 1, (this.at(this.d, x, z - c) - this.at(this.d, x, z + c)) * up).normalize();
  }
  // Close to the rim, looking away from the middle? Then a pull inwards is a fold.
  rim(x, z) {
    const dx = x - this.cx, dz = z - this.cz, r = Math.hypot(dx, dz) || 1;
    return r > 0.5 && this.at(this.h, x + (dx / r) * 0.55, z + (dz / r) * 0.55) < 0.05;
  }
  // ---- fingers ----
  press(id, x, z, how = 'play') { this.fingers.set(id, { x, z, px: x, pz: z, sx: x, sz: z, vx: 0, vz: 0, held: 0, far: 0, how, rim: how === 'play' && this.rim(x, z), power: 1, gripped: true }); this.wake(); }
  move(id, x, z) {
    const f = this.fingers.get(id);
    if (!f) return 0;
    const r = Math.hypot(x, z), k = r > PLATE - 0.12 ? (PLATE - 0.12) / r : 1;
    f.x = x * k; f.z = z * k;
    f.far = Math.hypot(f.x - f.sx, f.z - f.sz);
    if (f.rim && f.far > 0.16 && !this.fold && this.fingers.size === 1) {
      const dx = f.sx - this.cx, dz = f.sz - this.cz;
      if (((f.x - f.sx) * dx + (f.z - f.sz) * dz) / (Math.hypot(dx, dz) * f.far || 1) < -0.35) this.startFold(id);
      else f.rim = false;
    }
    this.wake();
    return f.far;
  }
  // Lets go. Says what the goo did: 'fold', 'pull' or 'poke'.
  release(id) {
    const f = this.fingers.get(id);
    if (!f) return null;
    this.fingers.delete(id);
    this.wake(1.5);
    if (this.fold && this.fold.id === id) { this.endFold(); return 'fold'; }
    return f.far > 0.35 ? 'pull' : 'poke';
  }
  releaseAll() { for (const id of [...this.fingers.keys()]) this.release(id); }
  // ---- folding ----
  startFold(id) { this.gx.fill(0); this.gz.fill(0); this.over.fill(0); this.fold = { id, h: this.h.slice(), paint: this.paint.slice(), mx: 0, mz: 0, nx: 1, nz: 0, amount: 0 }; this.u.fill(0); this.w.fill(0); this.ex.fill(0); this.ez.fill(0); }
  // Where a point on the skin is while the fold is part way over.
  folded(x, z) {
    const f = this.fold;
    if (!f || !f.amount) return [x, z];
    const s = this.past(x, z);
    return s < 0 ? [x - 2 * s * f.nx, z - 2 * s * f.nz] : [x, z];
  }
  // How far a point is past the bend. The bend curves a little, as it does under a real hand.
  past(x, z, f = this.fold) {
    const dx = x - f.mx, dz = z - f.mz, along = dz * f.nx - dx * f.nz;
    return dx * f.nx + dz * f.nz - 0.13 * along * along;
  }
  foldTo(finger) {
    const f = this.fold, dx = finger.x - finger.sx, dz = finger.z - finger.sz, len = Math.hypot(dx, dz);
    if (len < 0.05) return;
    f.nx = dx / len; f.nz = dz / len; f.mx = (finger.x + finger.sx) / 2; f.mz = (finger.z + finger.sz) / 2; f.amount = len;
    const { h, paint: p } = f, H = this.h, P = this.paint, { N, M, CELL, over: seen } = this, side = SPAN / 2;
    let a0 = N, a1 = -1, b0 = N, b1 = -1;
    for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) {
      const x = (i + 0.5) * CELL - side, z = (j + 0.5) * CELL - side, dx1 = x - f.mx, dz1 = z - f.mz, along = dz1 * f.nx - dx1 * f.nz, s = dx1 * f.nx + dz1 * f.nz - 0.13 * along * along;
      if (s < -CELL) { H[k] = 0; continue; }
      const bx = x - 2 * s * f.nx, bz = z - 2 * s * f.nz, inside = bx > -side && bx < side && bz > -side && bz < side;
      const over = inside ? this.at(h, bx, bz) : 0, edge = s < CELL ? (s / CELL + 1) / 2 : 1;
      // The bend itself stands up a little, like a rolled edge.
      H[k] = (h[k] + over) * edge + (over > FLOOR && s < 0.6 ? 0.16 * Math.exp(-(s * s) / 0.05) * edge : 0);
      // Where the flap lies on top, its colours are on top too. Where it has just left, the old ones are back.
      const lies = s > -CELL && over > 0.004;
      if (!lies && !seen[k]) continue;
      seen[k] = lies ? 1 : 0;
      if (i < a0) a0 = i; if (i > a1) a1 = i; if (j < b0) b0 = j; if (j > b1) b1 = j;
      const bi = bx - x, bj = bz - z;
      for (let t = 0; t < 4; t++) {
        const I = i * 2 + (t & 1), J = j * 2 + (t >> 1), to = (J * M + I) * 4;
        let from = to;
        // Each fine square is mirrored in the same bend: its own little step across it is turned round.
        if (lies) { const ox = (t & 1 ? 0.25 : -0.25) * CELL, oz = (t > 1 ? 0.25 : -0.25) * CELL, m = 2 * (ox * f.nx + oz * f.nz), fi = Math.round((x + bi + ox - m * f.nx + side) / this.FINE - 0.5), fj = Math.round((z + bj + oz - m * f.nz + side) / this.FINE - 0.5); if ((over > 0.2 && s > CELL || s + m / 2 > 0 && this.at(h, bx + ox - m * f.nx, bz + oz - m * f.nz) > 0.03) && fi >= 0 && fj >= 0 && fi < M && fj < M) from = (fj * M + fi) * 4; }
        const back = from === to ? 0 : 0.12;
        for (let c = 0; c < 4; c++) P[to + c] = p[from + c] * (1 - back) + p[to + c] * back;
      }
    }
    if (a1 >= 0) this.ink(a0 * 2, a1 * 2 + 1, b0 * 2, b1 * 2 + 1);
  }
  endFold() {
    const f = this.fold;
    this.fold = null;
    this.lastFold = f.amount > 0.3 ? f : null;
    if (f.amount <= 0.3) { this.h.set(f.h); this.paint.set(f.paint); this.inkAll(); }
    this.measure();
  }
  // ---- things that happen to it ----
  // A hollow with a ridge round it, from a poke or a popped bubble.
  dent(x, z, r = 0.3, deep = 0.5) {
    this.each(x, z, r * 2.4, (k, dx, dz, d2) => {
      const q = d2 / (r * r);
      this.h[k] *= 1 - deep * Math.exp(-q);
      if (this.h[k] > FLOOR) this.h[k] += deep * 0.3 * Math.exp(-((Math.sqrt(q) - 1.4) ** 2) * 5) * 0.4;
    });
    this.hot = this.box.slice(); this.wake(1.5);
  }
  // Everything within r of a point.
  each(x, z, r, fn) {
    const { N, CELL } = this;
    const i0 = Math.max(0, Math.floor((x - r + SPAN / 2) / CELL)), i1 = Math.min(N - 1, Math.ceil((x + r + SPAN / 2) / CELL));
    const j0 = Math.max(0, Math.floor((z - r + SPAN / 2) / CELL)), j1 = Math.min(N - 1, Math.ceil((z + r + SPAN / 2) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = (i + 0.5) * CELL - SPAN / 2 - x, dz = (j + 0.5) * CELL - SPAN / 2 - z, d2 = dx * dx + dz * dz;
      if (d2 < r * r) fn(j * N + i, dx, dz, d2);
    }
  }
  // Another colour, poured on top. It spreads from nothing to its full size.
  pour(hex, x, z, r = 0.78) {
    this.pours.push({ p: hexPaint(hex), x, z, r, t: 0, done: 0, seed: Math.random() * 6 });
    if (this.pours.length > 6) { const q = this.pours.shift(); this.tint(q, 1, this.paint); q.done = 1; this.blot(q, 1, this.paint); this.inkAll(); }
    // A little more goo each time, up to a good big handful.
    if (this.mass * this.CELL * this.CELL < 5.2) this.gain = (this.gain || 0) + this.mass * 0.05;
    this.wake(1.5);
  }
  // Every pour also colours the whole slime a bit, the way glue works in: a few squeezes of one colour
  // walk it toward that shade, and blue into yellow turns green. `to` is how far this pour has got, 0 to 1.
  tint(q, to, paint) {
    const f = 1 - (1 - TINT * to) / (1 - TINT * q.done);
    if (!(f > 0)) return;
    for (let i = 0; i < paint.length; i += 4) for (let c = 0; c < 4; c++) paint[i + c] += (q.p[c] - paint[i + c]) * f;
  }
  blot(q, t, paint) {
    const { M, FINE } = this;
    const R = q.r * t * 1.3, i0 = Math.max(0, Math.floor((q.x - R + SPAN / 2) / FINE)), i1 = Math.min(M - 1, Math.ceil((q.x + R + SPAN / 2) / FINE));
    const j0 = Math.max(0, Math.floor((q.z - R + SPAN / 2) / FINE)), j1 = Math.min(M - 1, Math.ceil((q.z + R + SPAN / 2) / FINE));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = (i + 0.5) * FINE - SPAN / 2 - q.x, z = (j + 0.5) * FINE - SPAN / 2 - q.z, a = Math.atan2(z, x);
      const rim = q.r * t * (1 + 0.13 * Math.sin(a * 3 + q.seed) + 0.07 * Math.sin(a * 5 + q.seed * 2)), v = 1 - smooth(rim - 0.05, rim + 0.03, Math.hypot(x, z));
      if (v <= 0) continue;
      const k = (j * M + i) * 4;
      for (let c = 0; c < 4; c++) paint[k + c] += (q.p[c] - paint[k + c]) * v;
    }
    return [i0, i1, j0, j1];
  }
  ink(i0, i1, j0, j1) {
    const b = this.inked;
    if (!b) this.inked = [i0, i1, j0, j1];
    else { b[0] = Math.min(b[0], i0); b[1] = Math.max(b[1], i1); b[2] = Math.min(b[2], j0); b[3] = Math.max(b[3], j1); }
  }
  // ---- time ----
  // One step has two halves, so the drawing can put them in different frames: think() is the pushing and flowing,
  // finish() is the colour, the settling and the new surface. Both say whether anything moved.
  step(dt) { return this.think(dt) && this.finish(); }
  think(dt) {
    this.snapped = 0; this.dt = dt;
    for (const q of this.pours) { q.t = Math.min(1, q.t + dt * 2.2); this.tint(q, q.t, this.paint); q.done = q.t; this.blot(q, 1 - (1 - q.t) ** 3, this.paint); this.inkAll(); }
    if (this.pours.length) { this.pours = this.pours.filter((q) => q.t < 1); this.wake(0.6); }
    if (this.gain) { const add = Math.min(this.gain, this.mass * dt * 0.2); this.mass += add; this.home = Math.min(10.5, this.home * (1 + add / this.mass * 0.7)); this.gain = this.gain - add < 1e-3 ? 0 : this.gain - add; this.wake(0.4); }
    if (this.fingers.size) this.wake(0.6);
    if (this.awake <= 0) { this.speed = 0; return false; }
    this.awake -= dt;
    if (this.fold) return true;
    this.turning = false;
    for (const f of this.fingers.values()) if (f.how === 'stir') this.turning = true;
    this.warm(); this.push(dt); this.carry(dt);
    return true;
  }
  finish() {
    if (this.fold) {
      const f = this.fingers.get(this.fold.id);
      if (f) this.foldTo(f);
      this.measure(); this.hot = this.box.slice(); this.skin();
      return true;
    }
    // A slow tablet carries the colour every other time, twice as far.
    if (this.speed > 0.02 || this.home1 > 0.02) { this.drift(this.dt); if (this.N === SIZES[0] || (this.even = 1 - this.even)) this.carryPaint(); }
    this.level(this.dt); this.measure(); this.skin();
    // Still going somewhere? Then don't doze off part way.
    if (this.speed > 0.03 || this.wide > 1.08) this.wake(0.3);
    return true;
  }
  // The part worth working on: where it moved last time, and round every finger.
  warm() {
    const { CELL } = this;
    const [i0, i1, j0, j1] = this.box, b = this.hot, all = !this.fingers.size && (this.wide > 1.05 || this.gain);
    if (all) { b[0] = i0; b[1] = i1; b[2] = j0; b[3] = j1; return; }
    b[0] -= 2; b[1] += 2; b[2] -= 2; b[3] += 2;
    for (const f of this.fingers.values()) for (const [x, z] of [[f.x, f.z], [f.px, f.pz]]) {
      const i = (x + SPAN / 2) / CELL, j = (z + SPAN / 2) / CELL, reach = (f.how === 'stir' ? 0.95 : 1.05) / CELL;
      b[0] = Math.min(b[0], i - reach); b[1] = Math.max(b[1], i + reach); b[2] = Math.min(b[2], j - reach); b[3] = Math.max(b[3], j + reach);
    }
    b[0] = Math.max(i0, Math.floor(b[0])); b[1] = Math.min(i1, Math.ceil(b[1])); b[2] = Math.max(j0, Math.floor(b[2])); b[3] = Math.min(j1, Math.ceil(b[3]));
    if (b[1] < b[0] || b[3] < b[2]) { b[0] = i0; b[1] = i1; b[2] = j0; b[3] = j1; }
  }
  // Every force: springing back, heading home, thickness of the goo, and the fingers.
  push(dt) {
    const { u, w, ex, ez, a, b, N, CELL, h } = this, s = this.is, [i0, i1, j0, j1] = this.hot;
    const keep = Math.exp(-s.drag * dt), spring = s.spring * dt, side = SPAN / 2;
    // Left alone, a slime that's been spread about draws itself together again.
    this.home1 = this.fingers.size || this.wide < 1.05 ? 0 : s.gather * Math.min(1.2, (this.wide - 1) * 4);
    // Neighbours drag each other along, the same whatever the size of the squares.
    const near = 0.15 * (0.0667 / CELL) ** 2 * keep, own = keep - near * 4;
    for (let j = Math.max(1, j0), last = Math.min(N - 2, j1); j <= last; j++) for (let k = j * N + Math.max(1, i0), end = j * N + Math.min(N - 2, i1); k <= end; k++) {
      a[k] = u[k] * own + (u[k - 1] + u[k + 1] + u[k - N] + u[k + N]) * near - ex[k] * spring;
      b[k] = w[k] * own + (w[k - 1] + w[k + 1] + w[k - N] + w[k + N]) * near - ez[k] * spring;
    }
    this.u = a; this.w = b; this.a = u; this.b = w;
    for (const f of this.fingers.values()) this.finger(f, dt);
    // Nothing leaves the plate.
    const top = 6.3 * CELL / dt;
    let fast = 0, a0 = N, a1 = 0, b0 = N, b1 = 0;
    for (let j = j0; j <= j1; j++) {
      const z = (j + 0.5) * CELL - side, z2 = z * z;
      for (let i = i0, k = j * N + i0; i <= i1; i++, k++) {
        let U = a[k], W = b[k], sp = (U < 0 ? -U : U) + (W < 0 ? -W : W);
        // Too slow to see is still. (It also keeps the numbers from getting too tiny to work with quickly.)
        if (sp < 0.006) { a[k] = b[k] = 0; continue; }
        const x = (i + 0.5) * CELL - side, r2 = x * x + z2;
        if (r2 > 3.2) { const r = Math.sqrt(r2), out = (U * x + W * z) / r; if (out > 0) { const q = smooth(1.8, PLATE, r) * out / r; U -= x * q; W -= z * q; a[k] = U; b[k] = W; } }
        if (sp > top) { a[k] = U * top / sp; b[k] = W * top / sp; }
        if (sp > 0.05 && h[k] > 0) { if (sp > fast) fast = sp; if (i < a0) a0 = i; if (i > a1) a1 = i; if (j < b0) b0 = j; if (j > b1) b1 = j; }
      }
    }
    this.next = a1 < a0 ? null : [a0, a1, b0, b1];
    this.speed = fast;
  }
  finger(f, dt) {
    const s = this.is, U = this.u, W = this.w, h = this.h, { N, CELL } = this, side = SPAN / 2, [h0, h1, h2, h3] = this.hot;
    const mx = f.x - f.px, mz = f.z - f.pz, len = Math.hypot(mx, mz), px = f.px, pz = f.pz, l2 = len * len || 1;
    f.held += dt;
    f.vx = mx / dt; f.vz = mz / dt;
    const stir = f.how === 'stir', R = stir ? 0.4 : 0.44, reach = stir ? 0.9 : 1.05, vx = f.vx, vz = f.vz, ir = 1 / (R * R);
    if (stir ? len > 1e-4 : f.gripped) {
      // The skin sticks to the finger; further out it only follows along.
      const still = Math.max(0, 1 - len / dt * 0.7), push = s.press * f.power * still * Math.exp(-f.held * 1.4) * 5.1;
      // On the move the fingers pinch instead, so a lump comes along on the end of a thinning neck.
      const pinch = (1 - still) * Math.min(1, f.far * 2.5) * 3.2, grip = s.grip;
      const cell = (v) => (v + side) / CELL - 0.5;
      const i0 = Math.max(h0, Math.floor(cell(Math.min(px, f.x) - reach))), i1 = Math.min(h1, Math.ceil(cell(Math.max(px, f.x) + reach))), j0 = Math.max(h2, Math.floor(cell(Math.min(pz, f.z) - reach))), j1 = Math.min(h3, Math.ceil(cell(Math.max(pz, f.z) + reach)));
      for (let j = j0; j <= j1; j++) {
        const Z = (j + 0.5) * CELL - side - pz;
        for (let i = i0, k = j * N + i0; i <= i1; i++, k++) {
          const X = (i + 0.5) * CELL - side - px;
          let q = (X * mx + Z * mz) / l2; q = q < 0 ? 0 : q > 1 ? 1 : q;
          const rx = X - mx * q, rz = Z - mz * q, r = (rx * rx + rz * rz) * ir;
          if (stir) {
            // A spoon: goo goes ahead with it and comes round behind on both sides, which is what draws the ribbons.
            if (r > 5) continue;
            const e = Math.exp(-r) * 1.5, turn = (vx * rz - vz * rx) * 2 * ir * e;
            U[k] = U[k] * 0.4 + vx * e - rz * turn; W[k] = W[k] * 0.4 + vz * e + rx * turn;
          } else {
            if (r > 5.7) continue;
            const hold = grip / (1 + r * r), e = Math.exp(-r * 0.7);
            let thin = 1.2 - h[k] * 1.6; thin = thin < 0 ? 0 : thin > 1 ? 1 : thin;
            const out = push * e * e - pinch * e * thin;
            U[k] += (vx - U[k]) * hold + rx * out; W[k] += (vz - W[k]) * hold + rz * out;
          }
        }
      }
    }
    // Pulled so far that the neck gives way, all the way across and all at once.
    if (!stir && f.gripped && f.far > 0.9 && len > 0.002) {
      let neck = 9, at = 0;
      for (let q = 0.15; q < 0.86; q += 0.06) { const v = this.at(h, f.sx + (f.x - f.sx) * q, f.sz + (f.z - f.sz) * q); if (v < neck) { neck = v; at = q; } }
      if (neck < 0.06) { f.gripped = false; this.snapped = f.far; this.part(f.sx + (f.x - f.sx) * at, f.sz + (f.z - f.sz) * at, (f.x - f.sx) / f.far, (f.z - f.sz) / f.far); }
    }
    f.px = f.x; f.pz = f.z;
  }
  // A clean break across a thin neck. What was there draws back into both sides.
  part(x, z, dx, dz) {
    this.each(x, z, 1, (k, ox, oz) => {
      const s = ox * dx + oz * dz;
      if (this.h[k] < 0.24) this.h[k] *= smooth(0.03, 0.3, Math.abs(s) + this.h[k] * 0.5);
      const back = 2.2 * Math.exp(-s * s * 5) * (s < 0 ? -1 : 1);
      this.u[k] += dx * back; this.w[k] += dz * back;
    });
    // Then rounded, so both ends are smooth.
    const { h, a, N } = this;
    for (let t = 0; t < 3; t++) { a.set(h); this.each(x, z, 1, (k) => { if (a[k] < 0.3 && k > N && k < N * (N - 1)) h[k] = a[k] * 0.4 + (a[k - 1] + a[k + 1] + a[k - N] + a[k + N]) * 0.15; }); }
  }
  // Move the goo and its stretch along with the flow.
  carry(dt) {
    const { h, u, w, ex, ez, a, b, c, N, CELL } = this, [i0, i1, j0, j1] = this.hot, home = this.home1, mx = (this.cx * 0.85 + SPAN / 2) / CELL - 0.5, mz = (this.cz * 0.85 + SPAN / 2) / CELL - 0.5, full = dt / CELL, step = this.turning ? full * 0.22 : full, forget = Math.exp(-this.is.forget * dt);
    const hc = CELL * home, pull = 2 * home * dt, far = N - 1.001, moves = hc > 0;
    let sum = 0, was = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0, k = j * N + i0; i <= i1; i++, k++) {
      const U = u[k], W = w[k];
      let H = h[k], X = ex[k], Z = ez[k];
      was += H;
      if (U !== 0 || W !== 0 || moves) {
        let gx = i - (U - (i - mx) * hc) * step, gz = j - (W - (j - mz) * hc) * step;
        gx = gx < 0 ? 0 : gx > far ? far : gx; gz = gz < 0 ? 0 : gz > far ? far : gz;
        const p = gx | 0, q = gz | 0, fx = gx - p, fz = gz - q, o = q * N + p, D = fx * fz, B = fx - D, C = fz - D, A = 1 - fx - C;
        H = h[o] * A + h[o + 1] * B + h[o + N] * C + h[o + N + 1] * D;
        if (H > 0) {
          let div = 1 + pull; if (i > 0 && j > 0 && i < N - 1 && j < N - 1) div -= (u[k + 1] - u[k - 1] + w[k + N] - w[k - N]) * 0.5 * step;
          H *= div < 0.6 ? 0.6 : div > 1.5 ? 1.5 : div;
          X = ex[o] * A + ex[o + 1] * B + ex[o + N] * C + ex[o + N + 1] * D + U * dt;
          Z = ez[o] * A + ez[o + 1] * B + ez[o + N] * C + ez[o + N + 1] * D + W * dt;
        }
      }
      if (H < FLOOR) { a[k] = b[k] = c[k] = 0; continue; }
      if (H > 1.5) H = 1.5;
      X *= forget; Z *= forget;
      if (X < 1e-4 && X > -1e-4) X = 0; if (Z < 1e-4 && Z > -1e-4) Z = 0;
      a[k] = H; sum += H;
      b[k] = X < -1.3 ? -1.3 : X > 1.3 ? 1.3 : X; c[k] = Z < -1.3 ? -1.3 : Z > 1.3 ? 1.3 : Z;
    }
    // No goo is ever made or lost.
    const fix = sum > 0 ? clamp((was + this.mass - this.total) / sum, 0.9, 1.1) : 1;
    this.total += sum * fix - was;
    for (let j = j0; j <= j1; j++) for (let k = j * N + i0, end = j * N + i1; k <= end; k++) { h[k] = a[k] * fix; ex[k] = b[k]; ez[k] = c[k]; }
  }
  // Add this step's movement to what the paint still has to do, in fine squares.
  drift(dt) {
    const { u, w, gx, gz, h, N, CELL } = this, [i0, i1, j0, j1] = this.hot, step = dt / this.FINE, home = this.home1 * CELL, mx = (this.cx * 0.85 + SPAN / 2) / CELL - 0.5, mz = (this.cz * 0.85 + SPAN / 2) / CELL - 0.5;
    for (let j = j0; j <= j1; j++) for (let i = i0, k = j * N + i0; i <= i1; i++, k++) if (h[k] > 0) { gx[k] += (u[k] - (i - mx) * home) * step; gz[k] += (w[k] - (j - mz) * home) * step; }
  }
  carryPaint() {
    const { gx, gz, paint: P, wet: Q, bytes: T, N, M } = this, row = M * 4, far = M - 1.001, pack = 255 / DARK;
    // Small movements wait here and add up, so a slow drift costs little and blurs little.
    const still = this.fingers.size ? 0.14 : 0.07;
    let a0 = N, a1 = -1, b0 = N, b1 = -1;
    // Two fine squares to each coarse one. Whatever isn't moving is skipped.
    for (let j = 1; j < N - 1; j++) for (let i = 1, k = j * N + 1; i < N - 1; i++, k++) {
      const u = gx[k], w = gz[k];
      if (u < still && u > -still && w < still && w > -still) continue;
      if (i < a0) a0 = i; if (i > a1) a1 = i; if (j < b0) b0 = j; b1 = j;
      // The slope of the movement across the square is the same for all four.
      const ux = (gx[k + 1] - gx[k - 1]) * 0.125, uz = (gx[k + N] - gx[k - N]) * 0.125, wx = (gz[k + 1] - gz[k - 1]) * 0.125, wz = (gz[k + N] - gz[k - N]) * 0.125;
      for (let t = 0; t < 4; t++) {
        const sx = t & 1 ? 1 : -1, sz = t > 1 ? 1 : -1, I = i * 2 + (t & 1), J = j * 2 + (t >> 1);
        let x = I - u - ux * sx - uz * sz, z = J - w - wx * sx - wz * sz;
        x = x < 0 ? 0 : x > far ? far : x; z = z < 0 ? 0 : z > far ? far : z;
        const p = x | 0, q = z | 0, fx = x - p, fz = z - q, o = (q * M + p) * 4, e = o + row, to = (J * M + I) * 4, D = fx * fz, B = fx - D, C = fz - D, A = 1 - fx - C;
        Q[to] = P[o] * A + P[o + 4] * B + P[e] * C + P[e + 4] * D;
        Q[to + 1] = P[o + 1] * A + P[o + 5] * B + P[e + 1] * C + P[e + 5] * D;
        Q[to + 2] = P[o + 2] * A + P[o + 6] * B + P[e + 2] * C + P[e + 6] * D;
        Q[to + 3] = P[o + 3] * A + P[o + 7] * B + P[e + 3] * C + P[e + 7] * D;
      }
    }
    // Back into place, and straight into the bytes the graphics chip gets.
    for (let j = b0; j <= b1; j++) for (let i = a0, k = j * N + a0; i <= a1; i++, k++) {
      const u = gx[k], w = gz[k];
      if (u < still && u > -still && w < still && w > -still) continue;
      gx[k] = gz[k] = 0;
      for (let o = (j * 2 * M + i * 2) * 4, two = 0; two < 2; two++, o += row) for (let q = o; q < o + 8; q += 4) {
        const c0 = P[q] = Q[q], c1 = P[q + 1] = Q[q + 1], c2 = P[q + 2] = Q[q + 2], c3 = P[q + 3] = Q[q + 3];
        T[q] = c0 * pack + 0.5; T[q + 1] = c1 * pack + 0.5; T[q + 2] = c2 * pack + 0.5; T[q + 3] = c3 * 255 + 0.5;
      }
      this.damp = true;
    }
  }
  // Colours set by hand, into the bytes as well. Says whether the picture needs sending.
  dry() {
    const { M, paint: P, bytes: T } = this, pack = 255 / DARK, was = this.damp || !!this.inked;
    if (this.inked) { const [a0, a1, b0, b1] = this.inked; for (let j = b0; j <= b1; j++) for (let o = (j * M + a0) * 4, end = (j * M + a1) * 4; o <= end; o += 4) { T[o] = P[o] * pack + 0.5; T[o + 1] = P[o + 1] * pack + 0.5; T[o + 2] = P[o + 2] * pack + 0.5; T[o + 3] = P[o + 3] * 255 + 0.5; } }
    this.inked = null; this.damp = false;
    return was;
  }
  // Settling flat, but only where it's steeper than it can hold.
  level(dt) {
    const { h, a, N, CELL } = this, [i0, i1, j0, j1] = this.hot, s = this.is, k0 = Math.min(0.2, (s.flow * (this.turning ? 3 : 1) * dt) / (CELL * CELL)), hold = s.hold * CELL;
    let thins = false;
    for (const f of this.fingers.values()) if (f.how !== 'stir' && f.far > 0.3) thins = true;
    const crest = this.turning ? this.mass * CELL * CELL * 0.21 : s.puffy ? 0.72 : 1.05;
    let a0 = N, a1 = 0, b0 = N, b1 = 0;
    a.set(h);
    for (let j = Math.max(1, j0), jl = Math.min(N - 4, j1); j <= jl; j++) for (let i = Math.max(1, i0), k = j * N + i, end = Math.min(N - 4, i1); i <= end; i++, k++) {
      const H = a[k];
      for (let t = 0, o = 1; t < 2; t++, o = N) {
        const B = a[k + o], d = H - B;
        if (d === 0) continue;
        const top = d < 0 ? B : H, far = d < 0 ? -d : d;
        let go = 0;
        // Stirred goo can't stand in a peak much taller than the heap it's part of.
        if (top > crest) go = d * Math.min(0.2, (top - crest) * 0.8);
        // Inside a thin film the thickness evens out, so it thins all over instead of wearing into holes.
        else if (thins && top < 0.13 && H > 0 && B > 0 && a[k - o] > 0 && a[k + 2 * o] > 0 && k > 2 * N && a[k - 2 * o] > 0.02 && a[k + 3 * o] > 0.02) go = d * 0.16;
        if (far > hold) go += k0 * Math.min(1, H + B) * (d < 0 ? d + hold : d - hold);
        if (go === 0) continue;
        // Never more than a fifth of the difference each way. With four neighbours, no square can give away more than it has.
        const most = far * 0.2; if (go > most) go = most; else if (go < -most) go = -most;
        h[k] -= go; h[k + o] += go;
        if (go > 5e-4 || go < -5e-4) { if (i < a0) a0 = i; if (i > a1) a1 = i; if (j < b0) b0 = j; if (j > b1) b1 = j; }
      }
    }
    this.sunk = a1 < a0 ? null : [a0, a1, b0, b1];
  }
  // Where its middle is, how far it has spread, and the square of the plate it's on.
  measure() {
    const { h, N, CELL } = this;
    let i0 = N, i1 = 0, j0 = N, j1 = 0, sum = 0, x = 0, z = 0, area = 0;
    for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) {
      const H = h[k];
      if (!(H > 0)) continue;
      if (i < i0) i0 = i; if (i > i1) i1 = i; if (j < j0) j0 = j; if (j > j1) j1 = j;
      sum += H; x += H * i; z += H * j; if (H > 0.02) area++;
    }
    this.box = i1 < i0 ? [0, N - 1, 0, N - 1] : [Math.max(0, i0 - 7), Math.min(N - 1, i1 + 7), Math.max(0, j0 - 7), Math.min(N - 1, j1 + 7)];
    if (sum) { this.cx = (x / sum + 0.5) * CELL - SPAN / 2; this.cz = (z / sum + 0.5) * CELL - SPAN / 2; }
    this.total = sum;
    this.wide = (area * CELL * CELL) / (this.home || 9);
  }
  // The thickness that's drawn: smoothed by a neighbour, most at the rim, so the edge is a clean curve.
  // Fluffy stuff is rounded off much more, so it bulges like cotton wool.
  skin() {
    const { h, d, c: soft, N } = this, b = this.hot, i0 = Math.max(2, b[0] - 3), i1 = Math.min(N - 3, b[1] + 3), j0 = Math.max(2, b[2] - 3), j1 = Math.min(N - 3, b[3] + 3), puffy = this.is.puffy;
    for (let j = j0 - 1; j <= j1 + 1; j++) for (let k = j * N + i0 - 1, end = j * N + i1 + 1; k <= end; k++) soft[k] = h[k] * 0.25 + (h[k - 1] + h[k + 1] + h[k - N] + h[k + N]) * 0.125 + (h[k - N - 1] + h[k - N + 1] + h[k + N - 1] + h[k + N + 1]) * 0.0625;
    for (let j = j0; j <= j1; j++) for (let k = j * N + i0, end = j * N + i1; k <= end; k++) {
      const v = soft[k];
      if (v === 0) { d[k] = -EDGE; continue; }
      if (v > 0.55 && !puffy) { d[k] = v - EDGE; continue; }
      // Twice round for the rim, where every little step would show.
      const V = v * 0.25 + (soft[k - 1] + soft[k + 1] + soft[k - N] + soft[k + N]) * 0.125 + (soft[k - N - 1] + soft[k - N + 1] + soft[k + N - 1] + soft[k + N + 1]) * 0.0625, q = puffy || v < 0.42 ? 0 : (v - 0.42) * 7.7;
      d[k] = V + (v - V) * q - EDGE;
    }
    this.lit = [i0, i1, j0, j1];
    // Next time, only where something happened this time.
    const p = this.next, q = this.sunk;
    if (!this.fold) this.hot = p && q ? [Math.min(p[0], q[0]), Math.max(p[1], q[1]), Math.min(p[2], q[2]), Math.max(p[3], q[3])] : (p || q || b).slice();
  }
  // ---- keeping ----
  // The shape as a short string, so a slime left stretched comes back stretched.
  // Always 36 across, whatever sheet it's on.
  shape() {
    let out = '';
    const c = SPAN / HALF;
    for (let j = 0; j < HALF; j++) for (let i = 0; i < HALF; i++) {
      const x = (i + 0.5) * c - SPAN / 2, z = (j + 0.5) * c - SPAN / 2, q = c / 4;
      out += String.fromCharCode(Math.min(255, Math.round((this.at(this.h, x - q, z - q) + this.at(this.h, x + q, z - q) + this.at(this.h, x - q, z + q) + this.at(this.h, x + q, z + q)) * 42.5)));
    }
    return btoa(out);
  }
  // The colours at half size, as they are. Much quicker than a picture, for saving the instant a finger lifts.
  dye() {
    const { paint: P, M } = this, D = 48, k = M / D, pack = 255 / DARK, out = new Uint8Array(D * D * 4);
    for (let j = 0, o = 0; j < D; j++) for (let i = 0; i < D; i++) for (let c = 0; c < 4; c++) out[o++] = mixAt(P, M, (i + 0.5) * k - 0.5, (j + 0.5) * k - 0.5, 4, c) * (c < 3 ? pack : 255) + 0.5;
    let text = '';
    for (let i = 0; i < out.length; i += 4096) text += String.fromCharCode.apply(null, out.subarray(i, i + 4096));
    return btoa(text);
  }
  loadDye(text) {
    let raw = '';
    try { raw = atob(text); } catch (e) { return false; }
    const D = 48, { M, paint: P } = this;
    if (raw.length !== D * D * 4) return false;
    const f = Float32Array.from(raw, (ch, i) => ch.charCodeAt(0) * ((i & 3) < 3 ? DARK / 255 : 1 / 255)), k = D / M;
    for (let j = 0, o = 0; j < M; j++) for (let i = 0; i < M; i++) for (let c = 0; c < 4; c++) P[o++] = mixAt(f, D, (i + 0.5) * k - 0.5, (j + 0.5) * k - 0.5, 4, c);
    this.inkAll();
    return true;
  }
  loadShape(text) {
    let raw = '';
    try { raw = atob(text); } catch (e) { return false; }
    const half = HALF, { N } = this, cc = SPAN / HALF;
    if (raw.length !== half * half) return false;
    let sum = 0;
    for (let i = 0; i < raw.length; i++) sum += raw.charCodeAt(i);
    if (sum / 170 * cc * cc < 1.5) return false;
    const get = (i, j) => raw.charCodeAt(clamp(j, 0, half - 1) * half + clamp(i, 0, half - 1)) / 170;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = (i + 0.5) * half / N - 0.5, z = (j + 0.5) * half / N - 0.5, a = Math.floor(x), b = Math.floor(z), fx = x - a, fz = z - b;
      const v = (get(a, b) * (1 - fx) + get(a + 1, b) * fx) * (1 - fz) + (get(a, b + 1) * (1 - fx) + get(a + 1, b + 1) * fx) * fz;
      this.h[j * N + i] = v < 0.012 ? 0 : v;
    }
    this.settle();
    return true;
  }
}
