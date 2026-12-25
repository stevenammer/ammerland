// Shapes and paints for the bedroom pictures. Runs only on the laptop, when the pictures are painted.
import * as THREE from '/overlay/hide3d/vendor/three.module.js';
export { THREE };

const paints = new Map();
// Soft vinyl by default. gloss 0 is cloth or paper, 1 is wet jelly.
export function paint(color, gloss = 0.35, extra = {}) {
  const key = JSON.stringify([color, gloss, Object.keys(extra).filter((k) => typeof extra[k] !== 'object').map((k) => [k, extra[k]])]);
  if (!Object.values(extra).some((v) => v && typeof v === 'object') && paints.has(key)) return paints.get(key);
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.85 - gloss * 0.7, metalness: 0, clearcoat: gloss > 0.3 ? gloss * 0.8 : 0, clearcoatRoughness: 0.25, sheen: gloss < 0.2 ? 0.5 : 0, sheenRoughness: 0.6, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#fff'), 0.5), ...extra });
  paints.set(key, m);
  return m;
}
export const gold = () => paint('#ffc23d', 0.8, { metalness: 0.35 });

export function put(mesh, x = 0, y = 0, z = 0, parent = null, rx = 0, ry = 0, rz = 0) {
  mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz);
  mesh.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  if (parent) parent.add(mesh);
  return mesh;
}
const as = (g, m) => new THREE.Mesh(g, typeof m === 'string' ? paint(m) : m);

// A box with properly round edges: a fine box pulled in to its core and pushed out by the radius.
export function box(w, h, d, m, r = 0.06) {
  r = Math.min(r, w / 2, h / 2, d / 2);
  const n = 7, g = new THREE.BoxGeometry(w, h, d, n * 2, n * 2, n * 2), p = g.attributes.position, nor = g.attributes.normal;
  const half = [w / 2, h / 2, d / 2], v = new THREE.Vector3(), core = new THREE.Vector3();
  const spread = (t, a) => { // more points near the edges, where the curve is
    const s = Math.sign(t), u = Math.abs(t) / a, inner = (a - r) / a, k = u > 3 / 7 ? inner + (1 - inner) * ((u - 3 / 7) / (4 / 7)) : u / (3 / 7) * inner;
    return s * k * a;
  };
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.set(spread(v.x, half[0]), spread(v.y, half[1]), spread(v.z, half[2]));
    core.set(THREE.MathUtils.clamp(v.x, -half[0] + r, half[0] - r), THREE.MathUtils.clamp(v.y, -half[1] + r, half[1] - r), THREE.MathUtils.clamp(v.z, -half[2] + r, half[2] - r));
    v.sub(core);
    if (v.lengthSq() < 1e-12) v.fromBufferAttribute(nor, i);
    v.normalize();
    nor.setXYZ(i, v.x, v.y, v.z);
    p.setXYZ(i, core.x + v.x * r, core.y + v.y * r, core.z + v.z * r);
  }
  return as(g, m);
}
export const ball = (r, m, sx = 1, sy = 1, sz = 1) => { const o = as(new THREE.SphereGeometry(r, 48, 32), m); o.scale.set(sx, sy, sz); return o; };
export const pill = (r, len, m) => as(new THREE.CapsuleGeometry(r, len, 12, 28), m);
export const ring = (r, t, m, arc = Math.PI * 2) => as(new THREE.TorusGeometry(r, t, 18, 48, arc), m);
export const cone = (r, h, m, top = 0) => as(new THREE.CylinderGeometry(top, r, h, 40), m);
// Turned on a lathe: points are [radius, height] from the bottom up.
export const turned = (pts, m) => {
  const curve = new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  return as(new THREE.LatheGeometry(curve.getPoints(64).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)), 56), m);
};
export const tube = (pts, r, m, closed = false) => as(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed), 72, r, 16, closed), m);
// A tube that gets thinner towards its end, round at both ends: hair, tails, horns.
export function lock(pts, r0, r1, m) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n = 60, k = 18;
  const g = new THREE.TubeGeometry(curve, n, 1, k), p = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const u = i / n; curve.getPointAt(u, c);
    const end = Math.sqrt(Math.max(0, Math.min(1, u / 0.06))) * Math.sqrt(Math.max(0, Math.min(1, (1 - u) / 0.1)));
    const r = (r0 + (r1 - r0) * u) * (0.02 + 0.98 * end);
    for (let j = 0; j <= k; j++) { const q = i * (k + 1) + j; v.fromBufferAttribute(p, q).sub(c).multiplyScalar(r).add(c); p.setXYZ(q, v.x, v.y, v.z); }
  }
  g.computeVertexNormals();
  return as(g, m);
}
function puffy(shape, depth, bevel, m) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 8, curveSegments: 28 });
  g.center();
  return as(g, m);
}
export function heart(size, m, depth = 0.06) {
  const s = new THREE.Shape(), k = size / 2;
  s.moveTo(0, -k * 0.9);
  s.bezierCurveTo(-k * 1.5, -k * 0.1, -k * 1.05, k * 0.95, -k * 0.45, k * 0.8);
  s.bezierCurveTo(-k * 0.15, k * 0.74, 0, k * 0.5, 0, k * 0.36);
  s.bezierCurveTo(0, k * 0.5, k * 0.15, k * 0.74, k * 0.45, k * 0.8);
  s.bezierCurveTo(k * 1.05, k * 0.95, k * 1.5, -k * 0.1, 0, -k * 0.9);
  return puffy(s, depth, size * 0.08, m);
}
export function star(size, m, depth = 0.05, points = 5) {
  const s = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / points, r = i % 2 ? size * 0.27 : size * 0.5;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  return puffy(s, depth, size * 0.06, m);
}
export function slab(points, depth, bevel, m) {
  const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  return puffy(s, depth, bevel, m);
}
// A picture painted on a little canvas, for pages, wallpaper and wood.
export function drawn(w, h, draw, repeat = null) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
export function sheet(w, h, m) { return as(new THREE.PlaneGeometry(w, h), m); }

const INK = '#3a2140';
// The same small smiling face every squishy has.
export function face(parent, { x = 0, y = 0, z = 0, size = 1, gap = 0.2, mood = 'smile', blush = '#ff7fa8', tilt = 0, eye = 0.062 } = {}) {
  const g = new THREE.Group(), dark = paint(INK, 0.9), white = new THREE.MeshBasicMaterial({ color: '#fff' });
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); put(e, s * gap, 0, 0, g);
    if (mood === 'sleep' || mood === 'happy') {
      const arc = ring(eye * 1.15, eye * 0.26, dark, Math.PI); put(arc, 0, mood === 'happy' ? -eye * 0.5 : eye * 0.5, 0.01, e, 0, 0, mood === 'happy' ? 0 : Math.PI);
    } else {
      put(ball(eye, dark, 1, 1.22, 0.55), 0, 0, 0, e);
      put(ball(eye * 0.4, white, 1, 1, 0.5), -eye * 0.3, eye * 0.5, eye * 0.47, e);
      put(ball(eye * 0.2, white, 1, 1, 0.5), eye * 0.35, -eye * 0.4, eye * 0.5, e);
    }
    put(ball(eye * 0.95, paint(blush, 0.1), 1.25, 0.72, 0.3), s * (gap + eye * 1.5), -eye * 1.7, -eye * 0.15, g);
  }
  if (mood === 'wow') put(ball(eye * 0.55, paint('#a8325c', 0.5), 1, 1.3, 0.5), 0, -eye * 1.5, 0, g);
  else if (mood === 'happy') {
    const mouth = new THREE.Shape(); mouth.absarc(0, 0, eye * 1.05, Math.PI, 0, false); mouth.closePath();
    put(as(new THREE.ExtrudeGeometry(mouth, { depth: eye * 0.3, bevelEnabled: true, bevelSize: eye * 0.12, bevelThickness: eye * 0.12, bevelSegments: 4 }), paint('#a8325c', 0.5)), 0, -eye * 0.95, -eye * 0.15, g);
    put(ball(eye * 0.6, paint('#ff8fb0', 0.4), 1, 0.55, 0.35), 0, -eye * 1.75, eye * 0.22, g);
  } else put(ring(eye * 0.72, eye * 0.2, dark, Math.PI), 0, -eye * 0.95, 0, g, 0, 0, Math.PI);
  g.scale.setScalar(size);
  put(g, x, y, z, parent, tilt);
  return g;
}
export const group = (make) => { const g = new THREE.Group(); make(g); return g; };
