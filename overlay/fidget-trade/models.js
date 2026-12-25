// Every squishy, built from soft shapes and merged into one mesh so it costs one draw.
import { THREE } from '../squish3d/soft.js';
import { madeOf } from './catalog.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const C = (c) => new THREE.Color(c);
const INK = '#2a1836';
const hsl = (h, s, l) => new THREE.Color().setHSL((((h % 360) + 360) % 360) / 360, s / 100, l / 100);

function hashHue(id) { let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return h % 360; }

class Maker {
  constructor(detail = 1) { this.pos = []; this.nor = []; this.col = []; this.gloss = []; this.idx = []; this.detail = detail; this.body = []; }
  seg(n) { return Math.max(8, Math.round(n * this.detail)); }
  push(geo, color, gloss, matrix) {
    if (matrix) geo.applyMatrix4(matrix);
    const p = geo.attributes.position, n = geo.attributes.normal, base = this.pos.length / 3, paint = typeof color === 'function' ? color : () => color;
    const v = V(), nn = V();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); nn.fromBufferAttribute(n, i);
      const c = paint(v, nn);
      this.pos.push(v.x, v.y, v.z); this.nor.push(nn.x, nn.y, nn.z); this.col.push(c.r, c.g, c.b); this.gloss.push(gloss);
    }
    const index = geo.index ? geo.index.array : null, count = index ? index.length : p.count;
    const at = (i) => base + (index ? index[i] : i);
    if (typeof color === 'function') this.sharpen(Array.from({ length: count }, (_, i) => at(i)), color, gloss);
    else for (let i = 0; i < count; i++) this.idx.push(at(i));
    geo.dispose();
  }
  // Paint is one colour per point, so a dot or a band would come out as ragged triangles.
  // Where the colour jumps along an edge, the triangle is cut right at the jump.
  sharpen(tris, paint, gloss) {
    const cuts = new Map(), col = this.col, pos = this.pos, nor = this.nor, P = V(), N = V();
    const jump = (r, g, b, c) => Math.abs(r - c.r) > 0.1 || Math.abs(g - c.g) > 0.1 || Math.abs(b - c.b) > 0.1;
    const read = (i) => ({ p: V(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]), n: V(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]) });
    const add = (p, n, c) => { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); col.push(c.r, c.g, c.b); this.gloss.push(gloss); return col.length / 3 - 1; };
    // The paint part way along the edge from point a to point b. Uses P and N, so nothing is made per look.
    const look = (a, b, t) => {
      a *= 3; b *= 3;
      P.set(pos[a] + (pos[b] - pos[a]) * t, pos[a + 1] + (pos[b + 1] - pos[a + 1]) * t, pos[a + 2] + (pos[b + 2] - pos[a + 2]) * t);
      N.set(nor[a] + (nor[b] - nor[a]) * t, nor[a + 1] + (nor[b + 1] - nor[a + 1]) * t, nor[a + 2] + (nor[b + 2] - nor[a + 2]) * t).normalize();
      return paint(P, N);
    };
    // The two new points at the jump on edge i-j: one coloured like i, one like j. Null when there is none.
    const cut = (i, j) => {
      const lo = i < j ? i : j, hi = i < j ? j : i, a = lo * 3, b = hi * 3;
      if (Math.abs(col[a] - col[b]) <= 0.1 && Math.abs(col[a + 1] - col[b + 1]) <= 0.1 && Math.abs(col[a + 2] - col[b + 2]) <= 0.1) return null;
      const key = lo * 1048576 + hi;
      let found = cuts.get(key);
      if (found === undefined) {
        let from = 0, to = 1, left = { r: col[a], g: col[a + 1], b: col[a + 2] }, right = { r: col[b], g: col[b + 1], b: col[b + 2] };
        for (let k = 0; k < 6; k++) {
          const t = (from + to) / 2, m = look(lo, hi, t);
          if (jump(left.r, left.g, left.b, m)) { to = t; right = { r: m.r, g: m.g, b: m.b }; } else { from = t; left = { r: m.r, g: m.g, b: m.b }; }
        }
        found = null;
        // A soft blend still differs little this close up; only a real edge is cut.
        if (jump(left.r, left.g, left.b, right)) { look(lo, hi, (from + to) / 2); found = { [lo]: add(P, N, left), [hi]: add(P, N, right) }; }
        cuts.set(key, found);
      }
      return found;
    };
    for (let t = 0; t + 2 < tris.length; t += 3) {
      const v = [tris[t], tris[t + 1], tris[t + 2]];
      const e = [cut(v[0], v[1]), cut(v[1], v[2]), cut(v[2], v[0])];
      const n = e.filter(Boolean).length;
      if (!n) { this.idx.push(...v); continue; }
      // Turn the triangle so the cut edges come first, keeping which way it faces.
      const turn = n === 3 ? 0 : n === 1 ? e.findIndex(Boolean) : (e.findIndex((x) => !x) + 1) % 3;
      const [a, b, c] = [0, 1, 2].map((k) => v[(k + turn) % 3]);
      const [ab, bc, ca] = [0, 1, 2].map((k) => e[(k + turn) % 3]);
      if (n === 1) this.idx.push(a, ab[a], c, ab[b], b, c);
      else if (n === 2) this.idx.push(ab[b], b, bc[b], a, ab[a], bc[c], a, bc[c], c);
      else {
        this.idx.push(a, ab[a], ca[a], b, bc[b], ab[b], c, ca[c], bc[c]);
        const mid = [ab[a], bc[b], ca[c]].map(read), p = mid[0].p.clone().add(mid[1].p).add(mid[2].p).divideScalar(3), nn = mid[0].n.clone().add(mid[1].n).add(mid[2].n).normalize();
        const colour = paint(p, nn);
        this.idx.push(...mid.map((m) => add(m.p, m.n, colour)));
      }
    }
  }
  // A surface around a centre: f(direction) gives the point. Normals come from the same function, so there is no seam.
  soft(f, color, { gloss = 0.85, w = 56, h = 40, body = false } = {}) {
    const W = this.seg(w), H = this.seg(h), pos = [], nor = [], idx = [];
    const dir = (th, ph) => V(Math.sin(ph) * Math.sin(th), Math.cos(ph), Math.sin(ph) * Math.cos(th));
    for (let j = 0; j <= H; j++) {
      const ph = Math.min(Math.PI - 0.002, Math.max(0.002, (j / H) * Math.PI));
      for (let i = 0; i <= W; i++) {
        const th = (i / W) * Math.PI * 2;
        const p = f(dir(th, ph)), a = f(dir(th + 0.004, ph)).sub(p), b = f(dir(th, ph + 0.004)).sub(p);
        const n = b.cross(a).normalize();
        pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z);
      }
    }
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const a = j * (W + 1) + i, b = a + W + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setIndex(idx);
    if (body) this.body.push(geo.clone());
    this.push(geo, color, gloss);
    return this;
  }
  // An egg shape: centre, radii, and optional turn.
  ball(at, r, color, opts = {}) {
    const [rx, ry, rz] = typeof r === 'number' ? [r, r, r] : r;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...(opts.rot || [0, 0, 0])));
    return this.soft((d) => V(d.x * rx, d.y * ry, d.z * rz).applyQuaternion(q).add(V(...at)), color, { w: 24, h: 18, ...opts });
  }
  geo(geometry, color, { gloss = 0.85, at = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], body = false } = {}) {
    const m = new THREE.Matrix4().compose(V(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), V(...scale));
    if (body) this.body.push(geometry.clone().applyMatrix4(m));
    this.push(geometry, color, gloss, m);
    return this;
  }
  // The front of the body at (x, y), so faces sit on the skin.
  surface(x, y) {
    if (!this.probe) this.probe = this.body.map((g) => new THREE.Mesh(g));
    const ray = new THREE.Raycaster(V(x, y, 9), V(0, 0, -1));
    const found = ray.intersectObjects(this.probe, false)[0];
    if (!found) return { p: V(x, y, 0.8), n: V(0, 0, 1) };
    return { p: found.point, n: found.face.normal.clone() };
  }
  sticker(x, y, r, color, gloss = 1, lift = 0, turn = 0) {
    const { p, n } = this.surface(x, y);
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), n);
    q.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), turn));
    const at = p.clone().addScaledVector(n, lift);
    return this.soft((d) => V(d.x * r[0], d.y * r[1], d.z * r[2]).applyQuaternion(q).add(at), color, { gloss, w: 16, h: 12 });
  }
  // A kawaii face. mood changes the eyes and mouth so friends don't all look alike.
  face(y, size = 1, mood = 'happy', x = 0, ink = INK) {
    const gap = 0.29 * size, e = 0.105 * size;
    for (const side of [-1, 1]) {
      if (mood === 'sleepy') this.arc(x + side * gap, y, 0.1 * size, 0.026 * size, Math.PI, Math.PI, ink);
      else {
        this.sticker(x + side * gap, y, [e, e * 1.18, e * 0.55], C(ink), 1.4);
        this.sticker(x + side * gap - 0.033 * size, y + 0.047 * size, [e * 0.34, e * 0.34, e * 0.2], C('#ffffff'), 0.2, e * 0.55);
        this.sticker(x + side * gap + 0.035 * size, y - 0.042 * size, [e * 0.17, e * 0.17, e * 0.1], C('#ffffff'), 0.2, e * 0.54);
      }
      this.sticker(x + side * (gap + 0.17 * size), y - 0.14 * size, [0.11 * size, 0.062 * size, 0.022], C('#ff7ba6'), 0.15, 0.004);
    }
    if (mood === 'wow') this.sticker(x, y - 0.17 * size, [0.065 * size, 0.08 * size, 0.035], C('#7a2348'), 0.8);
    else if (mood === 'cat') for (const side of [-1, 1]) this.arc(x + side * 0.055 * size, y - 0.11 * size, 0.055 * size, 0.019 * size, Math.PI, Math.PI, ink);
    else this.arc(x, y - 0.09 * size, 0.095 * size, 0.025 * size, Math.PI * 1.1, Math.PI * 0.8, ink);
    return this;
  }
  // A thin curved line lying on the skin: mouths, sleepy eyes, pleats.
  arc(x, y, radius, thick, from, sweep, ink) {
    const points = [];
    for (let i = 0; i <= 10; i++) {
      const a = from + (sweep * i) / 10, s = this.surface(x + Math.cos(a) * radius, y + Math.sin(a) * radius);
      points.push(s.p.addScaledVector(s.n, thick * 0.55));
    }
    const curve = new THREE.CatmullRomCurve3(points);
    this.geo(new THREE.TubeGeometry(curve, 14, thick, 6), C(ink), { gloss: 0.6 });
    for (const end of [points[0], points[points.length - 1]]) this.geo(new THREE.SphereGeometry(thick, 8, 6), C(ink), { gloss: 0.6, at: end.toArray() });
  }
  done() {
    let min = Infinity, max = -Infinity, wide = 0;
    for (let i = 1; i < this.pos.length; i += 3) { min = Math.min(min, this.pos[i]); max = Math.max(max, this.pos[i]); }
    for (let i = 1; i < this.pos.length; i += 3) { this.pos[i] -= min; wide = Math.max(wide, Math.abs(this.pos[i - 1])); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aGloss', new THREE.Float32BufferAttribute(this.gloss, 1));
    g.setIndex(this.idx);
    g.userData = { height: max - min, width: wide * 2 };
    for (const b of this.body) b.dispose();
    return g;
  }
}

// --- shape helpers ---
const sup = (rx, ry, rz, p, q = p) => (d) => {
  const k = 1 / Math.pow(Math.pow(Math.pow(Math.abs(d.x), q) + Math.pow(Math.abs(d.z), q), p / q) + Math.pow(Math.abs(d.y), p), 1 / p);
  return V(d.x * k * rx, d.y * k * ry, d.z * k * rz);
};
// Round on top, settled flat on the table.
const gumdrop = (rx, ry, rz, flare = 0.12, floor = 0.72) => (d) => {
  const y = d.y < 0 ? Math.max(d.y, -floor) + (d.y < -floor ? (d.y + floor) * 0.12 : 0) : d.y;
  const spread = 1 + flare * Math.max(0, -d.y);
  return V(d.x * rx * spread, y * ry, d.z * rz * spread);
};
const vert = (a, b, lo = -1, hi = 1) => (p) => C(a).lerp(C(b), Math.min(1, Math.max(0, (p.y - lo) / (hi - lo))));
const speckle = (base, dots, n = 5) => (p) => {
  const h = Math.sin(Math.floor(p.x * n) * 12.9898 + Math.floor(p.y * n) * 78.233 + Math.floor(p.z * n) * 37.719) * 43758.5453;
  const f = h - Math.floor(h);
  return C(f > 0.84 ? dots[Math.floor(f * 997) % dots.length] : base);
};
const swirl = (colors, twist = 3, bands = 1) => (p) => {
  const t = (((Math.atan2(p.z, p.x) / (Math.PI * 2) + p.y * twist * 0.16) * bands) % 1 + 1) % 1 * colors.length;
  const i = Math.floor(t), f = Math.min(1, Math.max(0, (t - i - 0.35) / 0.3));
  return C(colors[i % colors.length]).lerp(C(colors[(i + 1) % colors.length]), f);
};
function star(radius, depth, points = 5, inner = 0.55) {
  return (d) => {
    const a = Math.atan2(d.x, d.y), flat = Math.sqrt(d.x * d.x + d.y * d.y);
    const k = inner + (1 - inner) * Math.pow(0.5 + 0.5 * Math.cos(a * points), 1.6);
    const r = radius * (1 - (1 - k) * Math.min(1, flat * 1.4));
    return V(d.x * r, d.y * r, d.z * depth * (1.15 - flat * 0.45));
  };
}

const RAINBOW = ['#ff5f8f', '#ffb13d', '#ffe34d', '#5fe08a', '#4ab8ff', '#a77bff'];
const GALAXY = ['#3a2b8f', '#7a3fd0', '#1f4fb8', '#d25bc8'];

// ----- the food and animal friends -----
const SPECIAL = {
  'dumpling-squish'(m) {
    m.soft((d) => { const p = gumdrop(1.15, 0.82, 1.0, 0.2, 0.55)(d); const fold = Math.max(0, d.y - 0.35); p.y += fold * fold * 1.5 * (0.6 + 0.4 * Math.cos(Math.atan2(d.x, d.z) * 9)); p.x *= 1 - fold * 0.35; p.z *= 1 - fold * 0.55; return p; }, vert('#ffe0b8', '#fff6e6', -0.6, 0.7), { body: true, w: 72 });
    m.face(-0.02, 1.05);
  },
  'sushi-squish'(m) {
    m.soft(sup(1.05, 0.8, 0.85, 3.2, 2.2), speckle('#fffdf6', ['#eee6d8'], 9), { body: true, gloss: 0.5 });
    m.soft((d) => { const p = sup(1.14, 0.4, 0.92, 3, 2.4)(d); p.y += 0.66 - p.x * p.x * 0.12; return p; }, (p) => C(Math.sin((p.x + p.z * 0.5) * 9) > 0.75 ? '#ffd9c4' : '#ff8a5c'), { gloss: 1 });
    m.soft((d) => { const p = sup(0.24, 0.86, 0.9, 5, 5)(d); p.x += 0.66; p.y += 0.06; return p; }, C('#1f5a45'), { gloss: 0.4 });
    m.face(-0.16, 0.95, 'happy', -0.14);
  },
  'boba-squish'(m) {
    const cup = (d) => { const p = sup(0.86, 1.05, 0.86, 6, 2)(d); const k = 0.82 + 0.2 * (p.y + 1.05) / 2.1; p.x *= k; p.z *= k; return p; };
    m.soft(cup, (p) => C(p.y > 0.55 ? '#fff1dc' : '#e9b184').lerp(C('#f7d3ae'), Math.max(0, p.y * 0.5)), { body: true, gloss: 1.2 });
    m.ball([0, 1.05, 0], [0.92, 0.17, 0.92], C('#ff8fc0'));
    m.geo(new THREE.CylinderGeometry(0.11, 0.11, 0.9, 16), (p) => C(Math.sin(p.y * 22) > 0 ? '#ffffff' : '#5ad1e8'), { at: [0.3, 1.5, -0.1], rot: [0, 0, -0.22] });
    for (let i = 0; i < 9; i++) m.sticker(-0.55 + (i % 5) * 0.27 + (i > 4 ? 0.13 : 0), -0.72 + (i > 4 ? 0.2 : 0), [0.12, 0.12, 0.07], C('#4a2420'), 1.2);
    m.face(0.12, 1);
  },
  'mochi-squish'(m) {
    m.soft(gumdrop(1.2, 0.86, 1.05, 0.14, 0.6), vert('#ffc3dc', '#fff0f7', -0.5, 0.8), { body: true, gloss: 0.55 });
    m.ball([0.5, 0.78, 0.2], [0.34, 0.07, 0.17], C('#8fd86b'), { rot: [0.3, 0.6, 0.25] });
    m.ball([0.26, 0.82, 0.2], 0.14, C('#ff6fa0'));
    m.face(0.05, 1.05, 'sleepy');
  },
  'ice-cream-squish'(m) {
    m.geo(new THREE.ConeGeometry(0.62, 1.25, 40, 12), (p) => C(Math.abs(Math.sin((Math.atan2(p.z, p.x) * 6 + p.y * 7))) < 0.22 || Math.abs(Math.sin((Math.atan2(p.z, p.x) * 6 - p.y * 7))) < 0.22 ? '#c8823f' : '#eeb268'), { at: [0, -0.9, 0], rot: [Math.PI, 0, 0], gloss: 0.35 });
    m.soft((d) => { const p = d.clone().multiplyScalar(0.92); if (d.y < -0.25) { const k = 1 + 0.09 * Math.sin(Math.atan2(d.x, d.z) * 8); p.x *= k; p.z *= k; p.y = -0.23 + (d.y + 0.25) * 0.35; } return p; }, speckle('#ff9ec8', ['#ffffff', '#7fe0ff', '#ffe34d'], 8), { body: true, gloss: 1 });
    m.soft((d) => d.clone().multiplyScalar(0.55).add(V(0, 0.95, 0)), C('#c9a6ff'), { body: false });
    m.ball([0.12, 1.56, 0.05], 0.17, C('#ff3d62'), { gloss: 1.4 });
    m.face(-0.02, 1);
  },
  'duck-squish'(m) {
    m.soft(gumdrop(1.1, 0.82, 1.0, 0.08), C('#ffd93b'), { body: true });
    m.soft((d) => d.clone().multiplyScalar(0.72).add(V(0, 0.9, 0.12)), C('#ffe04d'), { body: true });
    for (const s of [-1, 1]) m.ball([s * 1.0, -0.05, -0.05], [0.22, 0.42, 0.6], C('#ffc91f'), { rot: [0.35, 0, s * 0.35] });
    m.face(1.08, 0.9);
    const beak = m.surface(0, 0.82);
    m.ball([0, 0.8, beak.p.z + 0.02], [0.27, 0.12, 0.24], C('#ff8a1f'), { gloss: 1.2 });
    m.ball([0.05, 1.66, 0.1], [0.07, 0.2, 0.07], C('#ffd93b'), { rot: [0, 0, -0.45] });
  },
  'toast-foam'(m) {
    const bread = (rx, ry, rz) => (d) => { const p = sup(rx, ry, rz, 5, 6)(d); const top = Math.max(0, p.y / ry - 0.25); p.x *= 1 + Math.sin(Math.min(1, top) * Math.PI) * 0.2; p.y += top * (0.18 - p.x * p.x * 0.14); return p; };
    m.soft(bread(1.0, 1.0, 0.38), C('#c9772f'), { body: true, gloss: 0.3 });
    m.soft((d) => bread(0.87, 0.87, 0.42)(d), speckle('#ffe2a8', ['#f5cf88'], 8), { body: true, gloss: 0.35 });
    m.ball([0.3, 0.55, 0.42], [0.27, 0.2, 0.08], C('#ffe34d'), { rot: [0, 0, 0.3], gloss: 1.2 });
    m.face(-0.08, 1.05);
  },
  'berry-foam'(m) {
    const berry = (d) => { const k = 1 - Math.max(0, -d.y) * 0.38; return V(d.x * 1.05 * k, d.y * 1.08, d.z * 0.95 * k); };
    m.soft(berry, vert('#e81f55', '#ff5a6e', -1, 1), { body: true, gloss: 1.1 });
    for (let i = 0; i < 26; i++) { const x = ((i * 0.618) % 1) * 1.5 - 0.75, y = ((i * 0.377) % 1) * 1.5 - 0.85; if (Math.abs(y + 0.02) < 0.3 && Math.abs(x) < 0.62) continue; m.sticker(x, y, [0.035, 0.055, 0.03], C('#ffe58a'), 0.8); }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; m.ball([Math.sin(a) * 0.36, 1.03, Math.cos(a) * 0.34], [0.14, 0.07, 0.42], C('#4fbf5a'), { rot: [0.25, a, 0] }); }
    m.ball([0.04, 1.24, 0], [0.08, 0.24, 0.08], C('#3c9b48'), { rot: [0, 0, -0.25] });
    m.face(-0.02, 1);
  },
  'panda-foam'(m) {
    m.soft(gumdrop(1.15, 0.98, 0.98, 0.1), C('#fffaf2'), { body: true, gloss: 0.6 });
    for (const s of [-1, 1]) {
      m.ball([s * 0.8, 0.8, -0.05], [0.33, 0.33, 0.2], C('#2d2438'), { gloss: 0.5 });
      m.sticker(s * 0.33, 0.13, [0.23, 0.29, 0.06], C('#2d2438'), 0.5, -0.02, s * 0.6);
    }
    for (const s of [-1, 1]) {
      m.sticker(s * 0.31, 0.15, [0.1, 0.115, 0.06], C('#0d0814'), 1.5, 0.05);
      m.sticker(s * 0.31 - 0.03, 0.2, [0.038, 0.038, 0.025], C('#ffffff'), 0.2, 0.11);
      m.sticker(s * 0.6, -0.17, [0.13, 0.07, 0.022], C('#ff8fb0'), 0.15);
    }
    m.sticker(0, -0.11, [0.09, 0.06, 0.05], C('#2d2438'), 1.2);
    m.arc(-0.055, -0.21, 0.055, 0.017, Math.PI, Math.PI, INK); m.arc(0.055, -0.21, 0.055, 0.017, Math.PI, Math.PI, INK);
  },
  'burger-squish'(m) {
    m.soft((d) => { const p = sup(1.12, 0.3, 1.12, 3, 2)(d); p.y -= 0.58; return p; }, C('#f0a84a'), { body: true, gloss: 0.6 });
    m.soft((d) => { const p = sup(1.2, 0.2, 1.2, 2.4, 2)(d); p.y -= 0.26; return p; }, C('#7a3f24'), { body: true, gloss: 0.5 });
    m.soft((d) => { const p = sup(1.15, 0.07, 1.15, 4, 5)(d); p.y -= 0.07 + Math.max(0, Math.hypot(p.x, p.z) - 0.95) * 0.5; return p; }, C('#ffd329'));
    m.soft((d) => { const p = sup(1.26, 0.09, 1.26, 2, 2)(d); p.y += 0.04 + Math.sin(Math.atan2(p.z, p.x) * 11) * 0.055; return p; }, C('#72d24f'), { w: 72 });
    m.soft((d) => { const p = d.clone(); p.x *= 1.14; p.z *= 1.14; p.y = p.y > 0 ? p.y * 0.85 : p.y * 0.1; p.y += 0.16; return p; }, vert('#e8933a', '#ffbc5c', 0.1, 1), { body: true, gloss: 0.8 });
    for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.2 + ((i * 0.37) % 1) * 0.6; m.ball([Math.cos(a) * r * 1.1, 0.16 + Math.sqrt(1 - r * r) * 0.85, Math.sin(a) * r * 1.1], [0.07, 0.035, 0.045], C('#fff0c4'), { rot: [0, a, 0] }); }
    m.face(0.5, 0.9);
  },
  'donut-squish'(m) {
    m.geo(new THREE.TorusGeometry(0.82, 0.48, 32, 64), (p, n) => {
      const a = Math.atan2(p.y, p.x), edge = 0.02 + Math.sin(a * 7) * 0.09 + Math.sin(a * 3) * 0.05;
      return C(n.z > edge ? '#ff7fb8' : '#eeb268');
    }, { body: true, gloss: 1 });
    const bits = ['#ffe34d', '#5ad1e8', '#ffffff', '#8ee53f', '#a77bff'];
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2 + (i % 3) * 0.09, r = 0.82 + ((i % 3) - 1) * 0.22, z = Math.sqrt(Math.max(0.02, 0.23 - (r - 0.82) ** 2)); if (Math.sin(a) < -0.45) continue; m.ball([Math.cos(a) * r, Math.sin(a) * r, z + 0.01], [0.09, 0.03, 0.03], C(bits[i % 5]), { rot: [0, 0, i * 1.7] }); }
    m.face(-0.75, 0.85);
  },
  'jelly-cat'(m) {
    m.soft(gumdrop(1.12, 0.96, 0.95, 0.16), vert('#7fd8ff', '#d9b8ff', -0.6, 0.9), { body: true, gloss: 1.25 });
    for (const s of [-1, 1]) {
      m.geo(new THREE.ConeGeometry(0.34, 0.55, 24), C('#d9b8ff'), { at: [s * 0.62, 0.95, 0], rot: [0, 0, -s * 0.45], scale: [1, 1, 0.6], gloss: 1.2 });
      m.geo(new THREE.ConeGeometry(0.19, 0.32, 16), C('#ff9ec8'), { at: [s * 0.62, 0.92, 0.15], rot: [0, 0, -s * 0.45], scale: [1, 1, 0.4] });
    }
    m.face(0.04, 1.1, 'cat');
    for (const s of [-1, 1]) for (const dy of [-0.02, -0.13]) m.arc(s * 0.78, -0.12 + dy, 0.17, 0.011, s > 0 ? 1.2 : 1.55, 0.4, '#5b4a86');
    m.ball([0.98, -0.45, -0.3], [0.2, 0.5, 0.2], C('#b9c4ff'), { rot: [0, 0, -0.7] });
  },
  'plush-dragon'(m) {
    m.soft(gumdrop(1.05, 0.85, 0.95, 0.1), C('#52d6a0'), { body: true, gloss: 0.5 });
    m.soft((d) => d.clone().multiplyScalar(0.76).add(V(0, 0.92, 0.1)), C('#62e0ab'), { body: true, gloss: 0.5 });
    m.sticker(0, -0.22, [0.55, 0.5, 0.11], C('#fff1a8'), 0.35, -0.035);
    for (const s of [-1, 1]) {
      m.geo(new THREE.ConeGeometry(0.14, 0.42, 16), C('#ffd35c'), { at: [s * 0.45, 1.66, 0], rot: [0, 0, -s * 0.4] });
      m.ball([s * 1.12, 0.3, -0.45], [0.55, 0.4, 0.09], C('#2fb9c4'), { rot: [0, s * 0.35, s * 0.5] });
      m.ball([s * 0.55, -0.66, 0.66], [0.27, 0.17, 0.3], C('#3fc590'));
      m.ball([s * 0.11, 0.8, 0.9], 0.035, C('#22724f'));
    }
    m.face(1.08, 0.95);
  },
  'squishy-star'(m) {
    m.soft(star(1.45, 0.5), vert('#ffb52e', '#ffe34d', -1, 1), { body: true, w: 90, h: 60, gloss: 1 });
    m.face(0.04, 0.9);
  },
  'slime-cloud'(m) { cloud(m, '#eef4ff', '#bfe0ff'); },
  'rainbow-mochi'(m) {
    m.soft((d) => { const p = gumdrop(1.15, 0.95, 1.0, 0.1)(d); const facet = 1 + 0.045 * Math.sin(d.x * 7) * Math.sin(d.y * 6 + 1) * Math.sin(d.z * 7); return p.multiplyScalar(facet); }, (p) => hsl(p.x * 95 + p.y * 70 + 310, 90, 74), { body: true, gloss: 1.5, w: 64 });
    m.face(0.02, 1, 'wow');
    for (const [x, y] of [[-0.9, 1], [0.95, 0.8]]) m.soft((d) => star(0.24, 0.08, 4, 0.25)(d).add(V(x, y, 0)), C('#fff6b0'), { w: 32, h: 20 });
  },
  'unicorn-slime'(m) {
    m.soft(gumdrop(1.15, 0.95, 1.0, 0.24, 0.6), swirl(['#ffc2e6', '#c9b3ff', '#b7ecff', '#fff3b8'], 3), { body: true, gloss: 1.35 });
    m.geo(new THREE.ConeGeometry(0.17, 0.72, 20, 10), (p) => C(Math.sin(p.y * 24 + Math.atan2(p.z, p.x) * 2) > 0 ? '#ffd23f' : '#fff0a0'), { at: [0, 1.22, 0.05], gloss: 1.3 });
    for (const s of [-1, 1]) m.ball([s * 0.6, 0.85, 0], [0.14, 0.32, 0.1], C('#ffd6ee'), { rot: [0, 0, -s * 0.5] });
    m.face(0.08, 1.05, 'sleepy');
  },
  'noodle-stretch'(m) {
    for (let k = 0; k < 7; k++) {
      const pts = [];
      for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(V(Math.sin(t * 9 + k * 2) * 0.75, Math.cos(t * 7 + k) * 0.6 + Math.sin(k) * 0.2, Math.sin(t * 6 + k * 1.3) * 0.65)); }
      m.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 56, 0.11, 8), hsl(36 + k * 4, 92, 66 - (k % 2) * 6), { gloss: 1.1 });
    }
    m.soft((d) => d.clone().multiplyScalar(0.72), C('#ffd27a'), { body: true });
    m.face(0.05, 0.9);
  },
};
function cloud(m, a, b) {
  const puffs = [[0, 0.05, 0, 0.82], [-0.78, -0.2, 0, 0.55], [0.8, -0.18, 0, 0.56], [-0.42, 0.42, -0.1, 0.52], [0.46, 0.46, -0.1, 0.5], [0, -0.3, 0.05, 0.62]];
  for (const [x, y, z, r] of puffs) m.soft((d) => d.clone().multiplyScalar(r).add(V(x, y, z)), vert(b, a, -0.8, 0.8), { body: true, gloss: 0.6, w: 40, h: 28 });
  m.face(-0.08, 1);
}

// ----- families of toys, coloured by name -----
const KINDS = {
  spinner(m, c) {
    const lobes = (d) => { const a = Math.atan2(d.x, d.y), flat = Math.hypot(d.x, d.y); const k = 1 - (0.42 - 0.42 * Math.cos(a * 3)) * Math.min(1, flat * 1.5) * 0.75; return V(d.x * 1.38 * k, d.y * 1.38 * k, d.z * 0.42); };
    m.soft(lobes, c.paint || vert(c.dark, c.main, -0.8, 1), { body: true, w: 72, gloss: c.gloss });
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; m.ball([Math.sin(a) * 0.86, Math.cos(a) * 0.86, 0.32], [0.23, 0.23, 0.12], C(c.pale)); }
    m.face(0.02, 0.82);
  },
  popit(m, c) {
    const shape = c.heart
      ? (d) => { const a = Math.atan2(d.x, d.y), flat = Math.hypot(d.x, d.y); const h = 1 - 0.3 * Math.pow(Math.max(0, Math.cos(a)), 14) + 0.22 * Math.pow(Math.max(0, -Math.cos(a)), 6); const k = 1 + (h - 1) * Math.min(1, flat * 1.4); return V(d.x * 1.3 * k, d.y * 1.15 * k, d.z * 0.34); }
      : sup(1.12, 1.12, 0.3, 4, 8);
    m.soft(shape, c.paint || C(c.main), { body: true, w: 64, gloss: 0.7 });
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const x = -0.69 + i * 0.46, y = 0.69 - j * 0.46;
      if (j === 1 && (i === 1 || i === 2)) continue;
      if (j === 2 && i > 0 && i < 3) continue;
      if (c.heart && Math.hypot(x, y) > 0.95) continue;
      m.sticker(x, y, [0.17, 0.17, 0.11], c.paint ? c.paint(V(x, y, 0)).lerp(C('#ffffff'), 0.25) : C((i + j) % 2 ? c.pale : c.dark), 1.1, -0.02);
    }
    m.face(0.06, 0.9);
  },
  slime(m, c) {
    const goo = (d) => { const p = gumdrop(1.12, 0.92, 1.0, 0.38, 0.5)(d); const a = Math.atan2(d.x, d.z); const low = Math.max(0, -d.y - 0.2); p.x *= 1 + low * 0.3 * Math.sin(a * 5 + c.seed); p.z *= 1 + low * 0.3 * Math.sin(a * 5 + c.seed); return p; };
    m.soft(goo, c.paint || vert(c.dark, c.main, -0.5, 0.7), { body: true, w: 72, gloss: 1.45 });
    m.face(0.04, 1.05);
  },
  ball(m, c) {
    m.soft((d) => V(d.x * 1.08, d.y * 1.0, d.z * 1.05), c.paint || vert(c.dark, c.main, -0.9, 0.9), { body: true, gloss: c.gloss });
    m.face(0.02, 1.05);
  },
  cube(m, c) {
    m.soft(sup(0.98, 0.95, 0.9, 6, 6), c.paint || C(c.main), { body: true, w: 80, h: 56, gloss: c.gloss });
    for (const [x, y] of [[-0.66, 0.66], [0.66, 0.66]]) m.sticker(x, y, [0.16, 0.16, 0.09], C(c.pale), 1.2);
    for (const x of [-0.3, 0, 0.3]) m.sticker(x, -0.66, [0.11, 0.11, 0.07], C(c.accent), 1.2);
    m.face(0.08, 1.1);
  },
  tangle(m, c) {
    m.geo(new THREE.TorusKnotGeometry(0.82, 0.24, 160, 18, 2, 3), c.paint || ((p) => (Math.sin(Math.atan2(p.y, p.x) * 6) > 0 ? C(c.main) : C(c.accent))), { gloss: c.gloss });
    m.soft((d) => d.clone().multiplyScalar(0.62), C(c.pale), { body: true });
    m.face(0.02, 0.8);
  },
  putty(m, c) {
    m.soft((d) => { const p = sup(1.12, 0.6, 1.0, 5, 2)(d); p.y -= 0.35; return p; }, C(c.dark), { body: true, gloss: 1.1 });
    m.soft((d) => { const p = gumdrop(0.98, 0.72, 0.88, 0.15, 0.3)(d); p.y += 0.35; p.y += Math.max(0, d.y) * 0.1 * Math.sin(d.x * 6) * Math.cos(d.z * 5); return p; }, c.paint || C(c.main), { body: true, gloss: 1.3 });
    m.face(0.42, 0.85);
  },
  orb(m, c) {
    m.soft((d) => d.clone().multiplyScalar(1.02), c.paint || swirl([c.main, c.pale, c.accent, c.dark], 4), { body: true, gloss: 1.6 });
    m.geo(new THREE.TorusGeometry(0.78, 0.13, 14, 48), C(c.dark), { at: [0, -0.96, 0], rot: [Math.PI / 2, 0, 0], gloss: 0.8 });
    m.face(0.02, 1, 'wow');
  },
  plush(m, c) {
    m.soft(gumdrop(1.02, 0.95, 0.9, 0.08), C(c.main), { body: true, gloss: 0.18 });
    for (const s of [-1, 1]) { m.ball([s * 0.72, 0.82, -0.05], [0.34, 0.34, 0.2], C(c.main), { gloss: 0.18 }); m.ball([s * 0.72, 0.82, 0.12], [0.18, 0.18, 0.08], C(c.pale), { gloss: 0.1 }); m.ball([s * 0.62, -0.62, 0.62], [0.26, 0.2, 0.24], C(c.pale), { gloss: 0.2 }); }
    m.sticker(0, -0.14, [0.34, 0.24, 0.13], C(c.pale), 0.2, -0.02);
    m.face(0.18, 1);
    if (c.clip) m.geo(new THREE.TorusGeometry(0.24, 0.06, 10, 28), C('#d8dde8'), { at: [0, 1.18, 0], gloss: 1.6 });
  },
  bracelet(m, c) {
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; m.ball([Math.sin(a) * 1.05, Math.cos(a) * 1.05, 0], 0.29, c.paint ? c.paint(V(Math.cos(a), Math.sin(a), Math.sin(a))) : C(i % 2 ? c.main : c.accent), { gloss: c.gloss, w: 18, h: 14 }); }
    m.soft((d) => V(d.x * 0.66, d.y * 0.62, d.z * 0.42).add(V(0, -0.86, 0.26)), C(c.pale), { body: true });
    m.face(-0.82, 0.8);
  },
  roller(m, c) {
    m.soft((d) => { const p = sup(1.2, 0.86, 0.86, 2.6, 2.6)(d); const ridge = 1 + 0.045 * Math.pow(Math.abs(Math.sin(p.x * 9)), 0.5); p.y *= ridge; p.z *= ridge; return p; }, c.paint || vert(c.dark, c.main, -0.8, 0.8), { body: true, w: 72, gloss: c.gloss });
    for (const s of [-1, 1]) m.ball([s * 1.24, 0, 0], [0.14, 0.4, 0.4], C(c.accent));
    m.face(0.04, 0.9);
  },
  kaleido(m, c) {
    m.soft(star(1.4, 0.52, 8, 0.72), c.paint || swirl([c.main, c.accent, c.pale], 0, 3), { body: true, w: 96, h: 56, gloss: 1.3 });
    m.sticker(0, 0, [0.62, 0.62, 0.16], C(c.pale), 1.1, -0.05);
    m.face(0.05, 0.85);
  },
  tube(m, c) {
    m.soft((d) => { const p = sup(0.66, 1.25, 0.66, 4, 2)(d); const rib = 1 + 0.13 * Math.pow(Math.abs(Math.sin(p.y * 7.5)), 0.6) * (Math.abs(p.y - 0.15) > 0.5 ? 1 : 0.15); p.x *= rib; p.z *= rib; return p; }, c.paint || ((p) => C(Math.floor((p.y + 2) * 2.4) % 2 ? c.main : c.accent)), { body: true, h: 96, gloss: c.gloss });
    m.face(0.2, 0.85);
  },
  squishy(m, c) {
    m.soft(gumdrop(1.08, 1.0, 0.98, 0.14), c.paint || vert(c.dark, c.main, -0.7, 0.7), { body: true, gloss: c.gloss });
    m.ball([-0.1, 1.06, 0], [0.09, 0.22, 0.09], C(c.accent), { rot: [0, 0, 0.4] });
    m.ball([0.12, 1.03, 0], [0.09, 0.18, 0.09], C(c.accent), { rot: [0, 0, -0.55] });
    m.face(0.02, 1.1);
  },
};
export function kindOf(id) {
  if (/spinner/.test(id)) return 'spinner';
  if (/popit|bubble/.test(id)) return 'popit';
  if (/goo-ball|bouncy/.test(id)) return 'ball';
  if (/slime|goo|blob/.test(id)) return 'slime';
  if (/cube|puzzle/.test(id)) return 'cube';
  if (/tangle|snap-ball/.test(id)) return 'tangle';
  if (/putty|sand/.test(id)) return 'putty';
  if (/orb/.test(id)) return 'orb';
  if (/plush/.test(id)) return 'plush';
  if (/bracelet/.test(id)) return 'bracelet';
  if (/roller|marble|timer/.test(id)) return 'roller';
  if (/kaleido/.test(id)) return 'kaleido';
  if (/tube/.test(id)) return 'tube';
  return 'squishy';
}

// Names say the colour; the rest get one from the id so each is its own.
const HUES = { 'spinner-blue': 215, 'spinner-red': 352, 'spinner-neon': 100, 'spinner-galaxy': 262, 'crystal-spinner': 190, 'golden-spinner': 44, 'slime-green': 120, 'grape-goo-ball': 276, 'lime-goo-ball': 86, 'sunset-bubble-pad': 22, 'sky-bubble-pad': 200, 'popit-heart': 335, 'tangle-purple': 272, 'tangle-neon': 92, 'tangle-metallic': 214, 'slime-butter': 48, 'slime-glow': 96, 'orb-plasma': 268, 'orb-phoenix': 14, 'orb-bouncy': 52, 'glow-orb': 180, 'cube-wood': 30, 'putty-magnetic': 228, 'sand-kinetic': 36, 'cube': 340, 'plushie-keychain': 26 };
function palette(toy) {
  const hue = Number.isFinite(toy.hue) ? toy.hue : HUES[toy.id] ?? hashHue(toy.id);
  const metal = /golden|metallic|crystal|holo/.test(toy.id);
  const c = {
    seed: hashHue(toy.id), gloss: metal ? 1.7 : 0.95,
    main: hsl(hue, /metallic/.test(toy.id) ? 22 : 90, 66), dark: hsl(hue + 14, 74, 47),
    pale: hsl(hue - 8, 95, 86), accent: hsl(hue + 55, 90, 63),
    heart: /heart/.test(toy.id), clip: /keychain/.test(toy.id),
  };
  if (/rainbow|popit-unicorn/.test(toy.id)) c.paint = (p) => C(RAINBOW[Math.min(5, Math.max(0, Math.floor((p.y + 1.3) * 2.3)))]);
  else if (/galaxy/.test(toy.id)) c.paint = speckle('#3c2a92', ['#8a4be0', '#2a5fd0', '#ffffff', '#e070d8', '#4a35a8'], 7);
  else if (/color|holo/.test(toy.id)) c.paint = (p) => hsl(p.x * 90 + p.y * 120 + 190, 88, 68);
  else if (/crunchy|gel|beads/.test(toy.id)) c.paint = speckle(hsl(hue, 80, 66).getHex(), ['#ffffff', '#ffe34d', '#ff5f9f', '#5ad1e8'], 6);
  else if (/glitter|jiggly/.test(toy.id)) c.paint = C(hsl(hue, 85, 62).getHex());
  else if (/wood/.test(toy.id)) c.paint = (p) => C(Math.sin(p.y * 16 + Math.sin(p.x * 3) * 2) > 0.5 ? '#b9773c' : '#dba05c');
  else if (/phoenix/.test(toy.id)) c.paint = swirl(['#ff3d2e', '#ff8a1f', '#ffd23f', '#ff5a3d'], 5);
  else if (/plasma/.test(toy.id)) c.paint = swirl(['#5a2bd6', '#35d8ff', '#8a3df0', '#ff5fd0'], 6);
  return c;
}

// toy: {id, rarity, hue?, category?}. detail 1 is the big one on the table, 0.5 is for little pictures.
export function buildToy(toy, detail = 1) {
  const m = new Maker(detail);
  const special = !toy.custom && SPECIAL[toy.id];
  if (special) special(m);
  else (KINDS[toy.category] || KINDS[kindOf(toy.id)])(m, palette(toy));
  return m.done();
}
export const glitterFor = (toy) => (madeOf(toy) === 'glitter' || (toy.rarity === 'legendary' && madeOf(toy) !== 'foam' && madeOf(toy) !== 'plush') ? 1 : madeOf(toy) === 'foam' || madeOf(toy) === 'plush' ? 0 : toy.rarity === 'epic' || /glitter|galaxy|sparkle/.test(toy.id) ? 0.75 : 0);

// Made-up friends to swap with. Each loves some things, shrugs at others, and talks in their own way.
export const FRIENDS = [
  { id: 'pim', name: 'Pim', loves: ['space', 'glitter'], shrugs: ['plush'], icons: '🪐✨', hello: 'Beep! Got anything sparkly?', yes: 'Deal! Boop!', love: 'It twinkles! Best day ever!', more: 'Almost! A little more, please.', keep: 'Ooh, too fancy! You keep that one.', build(m) { m.soft(gumdrop(1.05, 1.05, 0.95, 0.2), vert('#8b6bff', '#c7a8ff', -0.7, 0.9), { body: true }); m.geo(new THREE.CylinderGeometry(0.045, 0.06, 0.5, 10), C('#8b6bff'), { at: [0, 1.2, 0] }); m.ball([0, 1.52, 0], 0.17, C('#ffe34d'), { gloss: 1.5 }); for (const s of [-1, 1]) m.ball([s * 1.08, -0.2, 0.1], [0.18, 0.34, 0.2], C('#a98aff'), { rot: [0, 0, s * 0.7] }); m.face(0.16, 1.15); } },
  { id: 'bo', name: 'Biscuit Bo', loves: ['food'], shrugs: ['twisty'], icons: '🍞🍩', made: 'plush', hello: 'Woof! I smell snacks!', yes: 'Sure thing, pal!', love: 'Snacks! My tail is going so fast!', more: 'Hmm. Maybe one more thing?', keep: 'No no, that one is special. You hang on to it.', build(m) { m.soft(gumdrop(1.1, 0.95, 0.95, 0.12), vert('#f08a3c', '#ffc073', -0.7, 0.9), { body: true, gloss: 0.4 }); for (const s of [-1, 1]) m.ball([s * 0.98, 0.34, 0.1], [0.27, 0.62, 0.17], C('#c9632a'), { rot: [0, 0, s * 0.28], gloss: 0.3 }); m.sticker(0, -0.24, [0.46, 0.33, 0.14], C('#fff0d8'), 0.3, -0.03); m.face(0.14, 1.05, 'cat'); m.sticker(0, -0.07, [0.11, 0.075, 0.08], C(INK), 1.3, 0.05); } },
  { id: 'moss', name: 'Marla Moss', loves: ['gel'], shrugs: ['plush', 'space'], icons: '🫧🟢', made: 'gel', hello: 'Hello, dear. I do like a good wobble.', yes: 'Lovely. Fair and square.', love: 'Oh, feel that wobble! Wonderful!', more: 'Not quite even yet, dear.', keep: 'Goodness, that is worth far more. Keep it safe.', build(m) { m.soft(gumdrop(1.12, 0.9, 1.0, 0.25, 0.6), vert('#3fbf7a', '#a6ec8c', -0.6, 0.8), { body: true, gloss: 1.2 }); for (const s of [-1, 1]) m.ball([s * 0.46, 0.82, 0.25], 0.3, C('#8fe083'), { gloss: 1.1 }); m.ball([0.24, 1.3, -0.1], [0.36, 0.07, 0.2], C('#2f9b52'), { rot: [0.3, 0.4, 0.5] }); m.face(0.1, 1.1, 'happy'); } },
  { id: 'inky', name: 'Inky Lou', loves: ['pops', 'twisty'], shrugs: ['food'], icons: '🌀🔘', made: 'rubber', hello: 'Eight arms, and nothing to fiddle with!', yes: 'Shake on it! And again! And again!', love: 'Click click click! Every arm wants a turn!', more: 'My other arms are still empty!', keep: 'Whoa, that is a big one. I could never.', build(m) {
    m.soft(gumdrop(1.0, 1.05, 0.95, 0.05), vert('#ff6f61', '#ffae8f', -0.6, 0.9), { body: true, gloss: 0.9 });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2; m.ball([Math.sin(a) * 1.02, -0.66, Math.cos(a) * 0.95], [0.27, 0.2, 0.34], C(i % 2 ? '#ff8573' : '#ff7466'), { rot: [0, a, 0] }); m.ball([Math.sin(a) * 1.3, -0.6, Math.cos(a) * 1.2], 0.14, C('#ffd2c2')); }
    for (const [x, y] of [[-0.5, 0.72], [0.1, 0.9], [0.55, 0.66]]) m.sticker(x, y, [0.11, 0.09, 0.03], C('#ffd2c2'), 0.8);
    m.face(0.08, 1.15, 'wow');
  } },
  { id: 'fern', name: 'Fern Fluff', loves: ['foam', 'plush'], shrugs: ['rubber'], icons: '☁️🧸', made: 'plush', hello: 'Shh, I was napping. Is it something soft?', yes: 'Mmm. That will do nicely.', love: 'So soft. I am going to nap on it.', more: 'A tiny bit more? Then I can snooze.', keep: 'Too precious to nap on. You keep it.', build(m) {
    m.soft(gumdrop(1.05, 0.95, 0.92, 0.12), vert('#ffe9d2', '#fffaf2', -0.7, 0.8), { body: true, gloss: 0.4 });
    for (const s of [-1, 1]) { m.ball([s * 0.42, 1.32, -0.05], [0.21, 0.68, 0.14], C('#fff3e4'), { rot: [0, 0, -s * (s > 0 ? 0.5 : 0.12)], gloss: 0.4 }); m.ball([s * 0.42, 1.32, 0.06], [0.11, 0.5, 0.06], C('#ffc2d4'), { rot: [0, 0, -s * (s > 0 ? 0.5 : 0.12)], gloss: 0.3 }); m.ball([s * 0.5, -0.7, 0.72], [0.27, 0.16, 0.24], C('#fff3e4'), { gloss: 0.4 }); }
    m.face(0.12, 1.1, 'sleepy'); m.sticker(0, 0.02, [0.075, 0.05, 0.05], C('#ff8fb0'), 0.2, 0.03);
  } },
  { id: 'crumb', name: 'Captain Crumb', loves: ['rainbow', 'animal'], shrugs: ['gel'], icons: '🌈🐥', made: 'foam', hello: 'Ahoy! Show me your treasure!', yes: 'Aye aye! A fair swap!', love: 'Shiver my feathers! What a beauty!', more: 'A pinch more treasure, matey!', keep: 'That belongs in your own treasure chest!', build(m) {
    m.soft(gumdrop(1.0, 1.05, 0.92, 0.08), vert('#3f7fd9', '#79b8ff', -0.6, 0.9), { body: true, gloss: 0.5 });
    m.sticker(0, -0.28, [0.6, 0.56, 0.13], C('#fffaf0'), 0.4, -0.04);
    for (const s of [-1, 1]) { m.ball([s * 1.0, -0.08, 0], [0.16, 0.5, 0.36], C('#3672c8'), { rot: [0, 0, s * 0.35], gloss: 0.5 }); m.ball([s * 0.4, -0.78, 0.6], [0.27, 0.1, 0.33], C('#ff9d3d'), { gloss: 0.6 }); }
    m.face(0.26, 1.05); const beak = m.surface(0, 0.08); m.ball([0, 0.06, beak.p.z + 0.06], [0.2, 0.12, 0.22], C('#ffb13d'), { gloss: 0.9 });
    m.ball([0, 1.0, 0], [0.8, 0.1, 0.62], C('#5b3a8f'), { gloss: 0.4 }); m.ball([0, 1.14, 0], [0.56, 0.3, 0.44], C('#6d48a8'), { gloss: 0.4 }); m.soft((d) => star(0.17, 0.06, 5, 0.45)(d).add(V(0, 1.18, 0.45)), C('#ffd93b'), { w: 40, h: 20, gloss: 1.2 });
  } },
];
export function buildFriend(friend, detail = 1) { const m = new Maker(detail); friend.build(m); return m.done(); }

// The wrapped surprise.
export function buildPresent([paper, dot, ribbon] = ['#8b5cf0', '#d6c2ff', '#ffd329']) {
  const m = new Maker(1);
  // Polka dots that stay round on every side.
  const dots = (p) => C(Math.hypot(...[p.x, p.y, p.z].map((v) => ((v * 2.3 + 10.5) % 1) - 0.5)) < 0.38 ? dot : paper);
  m.soft(sup(1.02, 0.92, 0.92, 7, 7), dots, { body: true, w: 112, h: 84, gloss: 1.2 });
  m.soft(sup(0.2, 0.945, 0.945, 8, 8), C(ribbon), { gloss: 1.4, w: 48 });
  m.soft(sup(1.045, 0.945, 0.2, 8, 8), C(ribbon), { gloss: 1.4, w: 48 });
  for (const s of [-1, 1]) m.ball([s * 0.36, 1.12, 0], [0.42, 0.22, 0.26], C(ribbon), { rot: [0, 0, s * 0.45], gloss: 1.4 });
  m.ball([0, 1.02, 0], 0.19, C(ribbon), { gloss: 1.4 });
  return m.done();
}
// One pop-it dome, and the hollow it leaves when pushed in.
export function buildBubble(pushed = false) {
  const m = new Maker(1);
  const hollow = (d) => {
    const r = Math.hypot(d.x, d.z), lip = Math.max(0, 1 - ((r - 0.82) / 0.18) ** 2);
    return V(d.x * 0.45, d.y > 0 ? 0.015 + 0.04 * r * r + 0.1 * lip : 0, d.z * 0.45);
  };
  m.soft(pushed ? hollow : (d) => V(d.x * 0.45, Math.max(0, d.y) * 0.38, d.z * 0.45), C('#ffffff'), { gloss: pushed ? 0.7 : 1.3, w: 32, h: 28 });
  return m.done();
}
