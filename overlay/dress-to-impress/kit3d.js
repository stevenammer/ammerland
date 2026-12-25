// Small 3D building blocks: soft-lit materials, painted textures, shapes, and merging to keep draw calls low.
import * as THREE from '../hide3d/vendor/three.module.js';
export { THREE };

const RIM = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    float rim = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.6);
    totalEmissiveRadiance += (diffuseColor.rgb * 0.55 + 0.12) * rim * 0.55;`);
};

// Cloth: every corner carries a tone (folds and soft shadow) and a sway (0 at the waist, 1 at the hem;
// below zero for hair). The graphics chip moves it, so a swinging skirt costs the tablet almost nothing.
//   uA: lag sideways, lag forward, flare, swirl      uB: stepping leg, time, breeze
const CLOTH = (uniforms) => (shader) => {
  RIM(shader);
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
    attribute vec2 cloth; varying float vTone; uniform vec4 uA; uniform vec4 uB;`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
    vTone = cloth.x;
    if (cloth.y != 0.0) {
      float w = cloth.y * cloth.y, leg = max(cloth.y, 0.0), a = atan(transformed.x, transformed.z);
      float turn = uA.w * w, c = cos(turn), s = sin(turn);
      transformed.xz *= 1.0 + uA.z * w * (leg > 0.0 ? 1.0 : 0.35);
      transformed.xz = vec2(c * transformed.x + s * transformed.z, c * transformed.z - s * transformed.x);
      transformed.xz += uA.xy * w;
      transformed.y += (abs(uA.z) * 0.16 + length(uA.xy) * 0.12) * w;
      transformed.z -= uB.x * clamp(transformed.x * 9.0, -1.0, 1.0) * leg * leg * 0.34;
      transformed.xz += normalize(transformed.xz + 1e-4) * sin(a * 4.0 + uB.y * 2.6 + transformed.y * 5.0) * uB.z * w;
    }`);
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
    varying float vTone;`).replace('#include <color_fragment>', `#include <color_fragment>
    diffuseColor.rgb *= vTone * mix(vec3(1.0), vec3(1.05, 0.93, 1.07), clamp(1.0 - vTone, 0.0, 1.0));`);
};

// Everything made for one doll or one stage is remembered, so it can all be freed together.
export function makeBag({ cloth = false } = {}) {
  const things = new Set(), mats = new Map();
  const motion = { uA: { value: new THREE.Vector4() }, uB: { value: new THREE.Vector4() } };
  const dressed = CLOTH(motion);
  const keep = (x) => { things.add(x); return x; };
  function canvasTexture(w, h, paint) {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    paint(canvas.getContext('2d'), w, h);
    const t = keep(new THREE.CanvasTexture(canvas));
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  }
  // mat('#ff0000'), or with { shine, map, key, glow, clear, side, flat }.
  function mat(color, o = {}) {
    const key = `${color}|${o.shine || 0}|${o.key || ''}|${o.glow || 0}|${o.clear || 0}|${o.side || 0}|${o.basic || 0}`;
    let m = mats.get(key);
    if (m) return m;
    if (o.basic) m = new THREE.MeshBasicMaterial({ color: o.map ? '#ffffff' : color, map: o.map || null });
    else {
      m = new THREE.MeshPhongMaterial({ color: o.map ? '#ffffff' : color, map: o.map || null, shininess: o.shine || 8, specular: new THREE.Color(o.shine ? '#5a5a6a' : '#141418') });
      m.onBeforeCompile = cloth ? dressed : RIM;
      m.customProgramCacheKey = cloth ? () => 'cloth' : () => 'rim';
    }
    if (o.glow) { m.emissive = new THREE.Color(color); m.emissiveIntensity = o.glow; }
    if (o.clear) { m.transparent = true; m.opacity = o.clear; m.depthWrite = false; }
    if (o.side) m.side = THREE.DoubleSide;
    mats.set(key, m);
    return keep(m);
  }
  const dispose = () => { for (const x of things) x.dispose(); things.clear(); mats.clear(); };
  return { keep, mat, canvasTexture, dispose, motion };
}

// ---------- shapes (all return a geometry already moved into place) ----------
const UP = new THREE.Vector3(0, 1, 0);
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export function move(g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz)));
  return g;
}
export const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1, w = 12, h = 9) => move(new THREE.SphereGeometry(r, w, h), x, y, z, 0, 0, 0, sx, sy, sz);
export const box = (w, h, d, x, y, z, rx, ry, rz) => move(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz);
export const cyl = (top, bottom, h, x, y, z, seg = 16, open = false, rx, ry, rz) => move(new THREE.CylinderGeometry(top, bottom, h, seg, 1, open), x, y, z, rx, ry, rz);
export const cone = (r, h, x, y, z, seg = 10, rx, ry, rz) => move(new THREE.ConeGeometry(r, h, seg), x, y, z, rx, ry, rz);
export const torus = (r, tube, x, y, z, rx = 0, ry = 0, rz = 0, arc = Math.PI * 2, seg = 24) => move(new THREE.TorusGeometry(r, tube, 6, seg, arc), x, y, z, rx, ry, rz);
export const gem = (r, x, y, z, sy = 1.3) => move(new THREE.OctahedronGeometry(r), x, y, z, 0, 0, 0, 1, sy, 0.7);
// Rings of [radius, y] from the bottom up, squashed front to back.
export function lathe(profile, { seg = 24, sz = 1, x = 0, z = 0, wave = 0, waves = 0, from = 0, arc = Math.PI * 2 } = {}) {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg, from, arc);
  if (wave) {
    const p = g.attributes.position, low = profile[0][1], high = profile.at(-1)[1];
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getX(i), p.getZ(i)), k = 1 + wave * Math.cos(a * waves) * Math.min(1, (high - p.getY(i)) / (high - low) * 1.4);
      p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k);
    }
    g.computeVertexNormals();
    seamNormals(g, seg, profile.length);
  }
  return move(g, x, 0, z, 0, 0, 0, 1, 1, sz);
}
function seamNormals(g, seg, rows) {
  const n = g.attributes.normal;
  for (let j = 0; j < rows; j++) {
    const a = j, b = seg * rows + j;
    const v = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z);
  }
}
// A tapered tube between two points with round ends: arms, legs, sleeves.
export function limb(a, b, r1, r2, { seg = 12, caps = true } = {}) {
  const dir = V(...b).sub(V(...a)), len = dir.length();
  const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize());
  const g = new THREE.CylinderGeometry(r2, r1, len, seg, 1, true);
  g.applyQuaternion(q);
  move(g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  return caps ? [g, ball(r1, ...a, 1, 1, 1, seg, 7), ball(r2, ...b, 1, 1, 1, seg, 7)] : [g];
}
// A tube along a curve whose thickness follows radius(t): ponytails, braids, straps.
export function sweep(points, radius, { seg = 16, round = 9 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => V(...p)));
  const g = new THREE.TubeGeometry(curve, seg, 1, round, false);
  const p = g.attributes.position;
  for (let i = 0; i <= seg; i++) {
    const c = curve.getPointAt(i / seg), r = radius(i / seg);
    for (let j = 0; j <= round; j++) {
      const k = i * (round + 1) + j;
      p.setXYZ(k, c.x + (p.getX(k) - c.x) * r, c.y + (p.getY(k) - c.y) * r, c.z + (p.getZ(k) - c.z) * r);
    }
  }
  return g;
}
export function starShape(r, depth, x, y, z, points = 5) {
  const s = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / points, k = i % 2 ? r * 0.48 : r;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k);
  }
  return move(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }), x, y, z - depth / 2);
}
export function heartShape(r, depth, x, y, z) {
  const s = new THREE.Shape();
  s.moveTo(0, -r);
  s.bezierCurveTo(-r * 1.6, 0, -r * 0.8, r * 1.2, 0, r * 0.45);
  s.bezierCurveTo(r * 0.8, r * 1.2, r * 1.6, 0, 0, -r);
  return move(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 8 }), x, y, z - depth / 2);
}

// ---------- cloth ----------
// Same point along a list of [across, deep, y] rings, smoothly.
export function ringAt(rings, s) {
  const x = Math.min(rings.length - 1.0001, Math.max(0, s * (rings.length - 1))), i = Math.floor(x), t = x - i;
  const p = (k) => rings[Math.min(rings.length - 1, Math.max(0, k))];
  const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
  return b.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t));
}
// A grid of points from at(i, j) -> { p: [x, y, z], tone, sway }, joined up and lit smoothly.
export function sheet(cols, rows, at, { closed = false, u = 1, v = 1 } = {}) {
  const count = (cols + 1) * (rows + 1), pos = new Float32Array(count * 3), uv = new Float32Array(count * 2), cloth = new Float32Array(count * 2), index = [];
  let k = 0;
  for (let i = 0; i <= cols; i++) for (let j = 0; j <= rows; j++, k++) {
    const q = at(i, j);
    pos.set(q.p, k * 3); uv[k * 2] = (i / cols) * u; uv[k * 2 + 1] = (1 - j / rows) * v;
    cloth[k * 2] = q.tone ?? 1; cloth[k * 2 + 1] = q.sway || 0;
  }
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const a = i * (rows + 1) + j, b = a + rows + 1; index.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('cloth', new THREE.BufferAttribute(cloth, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  if (closed) {
    const n = g.attributes.normal, last = cols * (rows + 1);
    for (let j = 0; j <= rows; j++) { const m = V(n.getX(j) + n.getX(last + j), n.getY(j) + n.getY(last + j), n.getZ(j) + n.getZ(last + j)).normalize(); n.setXYZ(j, m.x, m.y, m.z); n.setXYZ(last + j, m.x, m.y, m.z); }
  }
  return g;
}
// A tube of cloth through rings listed from the hem up. fold(angle, k) -> [push out, light -1..1], k = 0 top, 1 hem.
// The hem turns in on itself, so an opening shows cloth with thickness and a dark inside.
export function cloth(rings, { seg = 32, rows = 9, from = 0, arc = Math.PI * 2, x = 0, z = 0, fold, sway = 0, lip = 0.014, tone = 1, u = 1, v = 1 } = {}) {
  const ring = (i, k, inset = 0, up = 0) => {
    const a = from + (i / seg) * arc, [rx, rz, y] = ringAt(rings, 1 - k), [push, lit] = fold ? fold(a, k) : [0, 0];
    return { p: [x + Math.sin(a) * (rx + push - inset), y + up, z + Math.cos(a) * (rz + push - inset)], tone: tone * (1 + (lit < 0 ? lit * 0.4 : lit * 0.1)), sway: sway * k };
  };
  const closed = arc > 6.28, out = [sheet(seg, rows, (i, j) => ring(i, j / rows), { closed, u, v })];
  if (lip) out.push(sheet(seg, 2, (i, j) => { const q = ring(i, 1, lip * j * 0.8, j === 2 ? 0.045 : 0); q.tone *= [0.92, 0.62, 0.34][j]; return q; }, { closed, u, v: 0.05 }));
  return out;
}

// ---------- merging ----------
export function merge(list) {
  let verts = 0, indices = 0;
  for (const g of list) { verts += g.attributes.position.count; indices += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(verts * 3), nor = new Float32Array(verts * 3), uv = new Float32Array(verts * 2);
  const index = verts > 65535 ? new Uint32Array(indices) : new Uint16Array(indices);
  const cloth = new Float32Array(verts * 2);
  let v = 0, n = 0;
  for (const g of list) {
    const count = g.attributes.position.count;
    pos.set(g.attributes.position.array, v * 3);
    nor.set(g.attributes.normal.array, v * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, v * 2);
    if (g.attributes.cloth) cloth.set(g.attributes.cloth.array, v * 2);
    else for (let i = 0; i < count; i++) cloth[(v + i) * 2] = 1;
    if (g.index) for (let i = 0; i < g.index.count; i++) index[n++] = g.index.array[i] + v;
    else for (let i = 0; i < count; i++) index[n++] = i + v;
    v += count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setAttribute('cloth', new THREE.BufferAttribute(cloth, 2));
  out.setIndex(new THREE.BufferAttribute(index, 1));
  return out;
}
// Collects shapes per moving part and material, then makes one mesh for each pair.
// Shapes are written in world positions; each part knows where its pivot sits.
// `finish(part, geometry)` can reshape and shade each piece before it is hung on its part.
export function collector(bag, finish) {
  const parts = new Map();
  function add(part, material, ...geos) {
    let byMat = parts.get(part);
    if (!byMat) parts.set(part, byMat = new Map());
    let list = byMat.get(material);
    if (!list) byMat.set(material, list = []);
    list.push(...geos.flat());
  }
  function build() {
    for (const [part, byMat] of parts) {
      const at = part.userData.at || V(0, 0, 0);
      for (const [material, list] of byMat) {
        const g = bag.keep(merge(list));
        if (finish) finish(part, g);
        g.translate(-at.x, -at.y, -at.z);
        part.add(new THREE.Mesh(g, material));
      }
    }
    parts.clear();
  }
  return { add, build };
}
export const scaleUV = (g, u, v) => {
  for (const one of [g].flat()) { const a = one.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * u, a.getY(i) * v); }
  return g;
};

// ---------- painted textures ----------
export function paintStar(c, x, y, r) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, k = i % 2 ? r * 0.46 : r;
    c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
  }
  c.closePath(); c.fill();
}
export function paintHeart(c, x, y, r) {
  c.beginPath();
  c.moveTo(x, y + r);
  c.bezierCurveTo(x - r * 1.7, y, x - r * 0.8, y - r * 1.2, x, y - r * 0.35);
  c.bezierCurveTo(x + r * 0.8, y - r * 1.2, x + r * 1.7, y, x, y + r);
  c.fill();
}
// The same eight patterns the pattern buttons show. One tile, 128 square.
export function paintPattern(c, size, type, base, ink) {
  c.fillStyle = base; c.fillRect(0, 0, size, size);
  c.fillStyle = ink; c.strokeStyle = ink;
  const h = size / 2, spots = [[h / 2, h / 2], [h * 1.5, h * 1.5]];
  if (type === 1) for (const [x, y] of [...spots, [h * 1.5, h / 2], [h / 2, h * 1.5]]) { c.beginPath(); c.arc(x, y, size * 0.11, 0, 7); c.fill(); }
  if (type === 2) { c.lineWidth = size * 0.17; for (let k = -1; k <= 2; k++) { c.beginPath(); c.moveTo(k * h - 8, -8); c.lineTo(k * h + size + 8, size + 8); c.stroke(); } }
  if (type === 3) { for (const [x, y] of spots) paintStar(c, x, y, size * 0.21); paintStar(c, h * 1.5, h / 2, size * 0.1); paintStar(c, h / 2, h * 1.5, size * 0.1); }
  if (type === 4) for (const [x, y] of spots) paintHeart(c, x, y, size * 0.17);
  if (type === 5) { c.fillRect(0, 0, h, h); c.fillRect(h, h, h, h); }
  if (type === 6) { c.lineWidth = size * 0.11; for (const y of [size * 0.25, size * 0.75]) { c.beginPath(); for (let i = -1; i <= 5; i++) c.lineTo(i * size / 4, y + (i % 2 ? -1 : 1) * size * 0.11); c.stroke(); } }
  if (type === 7) for (const [x, y, r] of [[h / 2, h / 2, 0.19], [h * 1.5, h * 1.5, 0.19], [h * 1.5, h / 2, 0.09], [h / 2, h * 1.5, 0.09]]) {
    c.beginPath();
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, k = size * r * (i % 2 ? 0.22 : 1); c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); }
    c.fill();
  }
}
