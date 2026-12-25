// Things to stick in the slime. Each kind is one instanced mesh that rides along on the skin.
import { THREE, SHADE } from '../squish3d/soft.js';
import { oldIndex, oldPoint, OLD_COUNT } from './goo.js';

const VERT = `
varying vec3 vN, vView, vC;
void main(){
  mat4 m = instanceMatrix;
  vec4 mv = modelViewMatrix * m * vec4(position,1.0);
  vN = normalize(normalMatrix * mat3(m) * normal); vView = -mv.xyz;
  #ifdef USE_COLOR
  vC = color;
  #else
  vC = vec3(1.0);
  #endif
  #ifdef USE_INSTANCING_COLOR
  vC *= instanceColor;
  #endif
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = `
precision highp float;
uniform float uTime, uTwinkle;
varying vec3 vN, vView, vC;
${SHADE}
void main(){
  vec3 N = normalize(vN), V = normalize(vView);
  vec3 col = shade(vC, N, V, 1.1);
  if(uTwinkle > 0.0) col += uTwinkle * pow(abs(sin(uTime*2.4 + N.x*23.0 + N.y*17.0 + vView.x*9.0)), 14.0);
  gl_FragColor = vec4(col, 1.0);
}`;

const extrude = (shape, depth) => {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: depth * 0.6, bevelSize: depth * 0.5, bevelSegments: 2, curveSegments: 8 });
  g.translate(0, 0, -depth / 2);
  g.rotateX(-Math.PI / 2);
  return g;
};
function starShape(r, points = 5, inner = 0.5) {
  const s = new THREE.Shape();
  for (let i = 0; i <= points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2, k = i % 2 ? r * inner : r;
    s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * k, Math.cos(a) * k);
  }
  return s;
}
function heartShape(r) {
  const s = new THREE.Shape();
  s.moveTo(0, -r);
  s.bezierCurveTo(-r * 1.6, 0, -r * 0.8, r * 1.2, 0, r * 0.4);
  s.bezierCurveTo(r * 0.8, r * 1.2, r * 1.6, 0, 0, -r);
  return s;
}
function painted(parts) {
  const pos = [], nor = [], col = [];
  for (const [geo, hex] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(hex);
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++) col.push(c.r, c.g, c.b);
    geo.dispose(); if (g !== geo) g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}

const CANDY = ['#ff4f9a', '#ffd21f', '#31d0ff', '#8ee53f', '#a24dff', '#ff8a3d'];
const PASTEL = ['#ffc1dd', '#fff1a8', '#bfeaff', '#d7ffc4', '#e3ccff', '#ffffff'];
export const KINDS = {
  glitter: { colors: ['#fff6c8', '#ffd1f0', '#c8f4ff', '#ffe08a', '#e2d0ff'], twinkle: 1.2, lift: 0.012, make: () => new THREE.OctahedronGeometry(0.052).scale(1, 0.25, 1), shower: 90 },
  foam: { colors: PASTEL, lift: 0.012, make: () => new THREE.SphereGeometry(0.078, 10, 7), shower: 170 },
  beads: { colors: CANDY, lift: 0.03, make: () => new THREE.SphereGeometry(0.095, 14, 10), shower: 22 },
  stars: { colors: ['#ffd21f', '#ff77b7', '#6fd8ff', '#ffffff'], twinkle: 0.5, lift: 0.04, make: () => extrude(starShape(0.15), 0.035), shower: 16 },
  hearts: { colors: ['#ff3d6e', '#ff7fb8', '#c46bff'], lift: 0.045, make: () => extrude(heartShape(0.13), 0.04), shower: 12 },
  gems: { colors: CANDY, twinkle: 1, lift: 0.05, make: () => new THREE.OctahedronGeometry(0.13).scale(1, 0.62, 1), shower: 10 },
  sprinkles: { colors: CANDY, lift: 0.025, make: () => new THREE.CapsuleGeometry(0.022, 0.13, 3, 8).rotateZ(Math.PI / 2), shower: 56 },
  eyes: { colors: ['#ffffff'], lift: 0.05, paint: true, make: () => painted([[new THREE.SphereGeometry(0.14, 18, 12).scale(1, 0.55, 1), '#ffffff'], [new THREE.SphereGeometry(0.072, 14, 10).scale(1, 0.55, 1).translate(0, 0.052, 0.035), '#1d1030'], [new THREE.SphereGeometry(0.024, 8, 6).translate(-0.028, 0.098, 0.012), '#ffffff']]), shower: 2 },
  flowers: { colors: ['#ffffff', '#ffd1ea', '#cfe4ff'], lift: 0.035, paint: true, make: () => painted([...[0, 1, 2, 3, 4].map((i) => [new THREE.SphereGeometry(0.07, 12, 8).scale(1, 0.35, 1.25).translate(0, 0, 0.085).rotateY((i / 5) * Math.PI * 2), '#ffffff']), [new THREE.SphereGeometry(0.052, 12, 8).translate(0, 0.02, 0), '#ffc21f']]), shower: 9 },
};
export const MAX = 260;

export class Deco {
  constructor(parent) {
    this.parent = parent;
    this.items = []; // { kind, x, z, turn, deep }
    this.meshes = {};
    this.time = { value: 0 };
    this.dummy = new THREE.Object3D();
    this.up = new THREE.Vector3(0, 1, 0);
    this.q = new THREE.Quaternion();
  }
  mesh(kind) {
    if (this.meshes[kind]) return this.meshes[kind];
    const k = KINDS[kind], geo = k.make();
    const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, vertexColors: !!k.paint, uniforms: { uTime: this.time, uTwinkle: { value: k.twinkle || 0 } } });
    const m = new THREE.InstancedMesh(geo, mat, MAX);
    const c = new THREE.Color();
    for (let i = 0; i < MAX; i++) m.setColorAt(i, c.set(k.colors[(i * 7 + (i >> 3)) % k.colors.length]));
    m.count = 0;
    m.frustumCulled = false;
    this.parent.add(m);
    return (this.meshes[kind] = m);
  }
  add(kind, x, z, turn = Math.random() * 6.28) {
    if (!KINDS[kind]) return false;
    if (this.items.length >= MAX) this.items.shift();
    this.items.push({ kind, x, z, turn: Math.round(turn * 100) / 100 });
    this.changed = true;
    return true;
  }
  remove(kind) { this.changed = true; this.items = this.items.filter((d) => d.kind !== kind); }
  clear() { this.items = []; this.changed = true; }
  // For the save: each piece by the old skin point nearest to it, and exactly where it really is.
  pack() { return { deco: this.items.map((d) => [d.kind, oldIndex(d.x, d.z), d.turn]), spots: this.items.flatMap((d) => [Math.round(d.x * 1000), Math.round(d.z * 1000)]) }; }
  unpack(deco, spots) {
    this.clear();
    const exact = Array.isArray(spots) && spots.length === deco.length * 2 && spots.every(Number.isFinite);
    deco.slice(0, MAX).forEach(([kind, point, turn], i) => {
      if (!KINDS[kind] || !(point >= 0) || point >= OLD_COUNT) return;
      const at = exact ? [spots[i * 2] / 1000, spots[i * 2 + 1] / 1000] : oldPoint(Math.floor(point));
      this.add(kind, at[0], at[1], Number(turn) || 0);
    });
  }
  // Once a fold is let go, what was on the flap is now on the other side.
  turnOver(goo) {
    const f = goo.lastFold;
    if (f) for (const d of this.items) { const s = goo.past(d.x, d.z, f); if (s < 0) { d.x -= 2 * s * f.nx; d.z -= 2 * s * f.nz; } }
  }
  // Carry every piece along with the goo under it.
  step(slime, dt, move = true) {
    this.time.value += dt;
    if (!move && !this.changed) return;
    this.changed = false;
    const goo = slime.goo, d = this.dummy, count = {}, flows = move && goo.speed > 0.02 && !goo.fold;
    for (const it of this.items) {
      const k = KINDS[it.kind], m = this.mesh(it.kind), i = (count[it.kind] = (count[it.kind] || 0) + 1) - 1;
      if (flows) { it.x += goo.at(goo.u, it.x, it.z) * slime.lapse; it.z += goo.at(goo.w, it.x, it.z) * slime.lapse; }
      const [x, z] = goo.folded(it.x, it.z);
      // Left on bare plate, it creeps back to the goo.
      if (!goo.fold && goo.at(goo.h, x, z) < 0.04) { const r = Math.hypot(goo.cx - x, goo.cz - z) || 1, s = Math.min(r, dt * 1.5) / r; it.x += (goo.cx - x) * s; it.z += (goo.cz - z) * s; this.changed = true; }
      const n = slime.normal(x, z);
      d.position.set(x, goo.high(x, z), z).addScaledVector(n, k.lift);
      d.quaternion.setFromUnitVectors(this.up, n);
      d.quaternion.multiply(this.q.setFromAxisAngle(this.up, it.turn));
      d.scale.setScalar(Math.min(1, slime.poured * 1.4));
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
    }
    for (const [kind, m] of Object.entries(this.meshes)) {
      m.count = count[kind] || 0;
      m.instanceMatrix.needsUpdate = true;
    }
  }
  dispose() {
    for (const m of Object.values(this.meshes)) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); m.dispose(); }
    this.meshes = {}; this.items = [];
  }
}
