// Original little friends, each one mesh built from rounded shapes.
import * as THREE from '../hide3d/vendor/three.module.js';

const sphere = new THREE.IcosahedronGeometry(1, 2).toNonIndexed();
const cone = new THREE.ConeGeometry(1, 1, 8).toNonIndexed();
const box = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
export const material = new THREE.MeshLambertMaterial({ vertexColors: true });
const made = new Map();

// parts: [shape, color, x, y, z, sx, sy, sz, rx, ry, rz]
function mesh(parts) {
  const position = [], normal = [], color = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), nm = new THREE.Matrix3(), c = new THREE.Color();
  for (const [shape, hex, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0] of parts) {
    const geo = shape === 's' ? sphere : shape === 'c' ? cone : box;
    m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
    nm.getNormalMatrix(m);
    c.set(hex);
    const p = geo.attributes.position, n = geo.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m); position.push(v.x, v.y, v.z);
      // Smooth normals for the round shapes.
      if (shape === 's') v.fromBufferAttribute(p, i).normalize(); else v.fromBufferAttribute(n, i);
      v.applyMatrix3(nm).normalize(); normal.push(v.x, v.y, v.z);
      color.push(c.r, c.g, c.b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  return new THREE.Mesh(g, material);
}

const eyes = (x, y, z, r = 0.055) => [-1, 1].flatMap((s) => [['s', '#2a1b4a', s * x, y, z, r, r, r * 0.7], ['s', '#ffffff', s * x + 0.018, y + 0.022, z + r * 0.62, r * 0.36, r * 0.36, r * 0.3]]);

// All face +z and stand on y = 0.
// Ones of a kind share their shape.
export const build = (kind) => { if (!made.has(kind)) made.set(kind, KINDS[kind].build().geometry); return new THREE.Mesh(made.get(kind), material); };
export const KINDS = {
  // A round hopper with two leaves for ears.
  sproutle: { name: 'Sproutle', swim: false, hop: 0.35, speed: 1.3, voice: 'peep', build: () => mesh([
    ['s', '#ffd9a0', 0, 0.34, 0, 0.34, 0.32, 0.34], ['s', '#fff3dc', 0, 0.27, 0.17, 0.22, 0.2, 0.2],
    ['s', '#5cc94f', -0.16, 0.8, -0.02, 0.1, 0.24, 0.05, 0, 0, 0.45], ['s', '#7ee065', 0.16, 0.8, -0.02, 0.1, 0.24, 0.05, 0, 0, -0.45],
    ...eyes(0.13, 0.43, 0.3), ['s', '#ff7f9c', 0, 0.35, 0.34, 0.045, 0.035, 0.03],
    ['s', '#ff9fb4', -0.24, 0.32, 0.23, 0.06, 0.045, 0.03], ['s', '#ff9fb4', 0.24, 0.32, 0.23, 0.06, 0.045, 0.03],
    ['s', '#f0bd7c', -0.18, 0.06, 0.12, 0.13, 0.07, 0.17], ['s', '#f0bd7c', 0.18, 0.06, 0.12, 0.13, 0.07, 0.17], ['s', '#fff3dc', 0, 0.25, -0.33, 0.11, 0.11, 0.11],
  ]) },
  // A plump blue bird that paddles.
  bobbin: { name: 'Bobbin', swim: true, hop: 0.06, speed: 0.9, voice: 'quack', build: () => mesh([
    ['s', '#6fc3ff', 0, 0.24, -0.04, 0.29, 0.23, 0.36], ['s', '#e8f7ff', 0, 0.19, 0.1, 0.22, 0.18, 0.25],
    ['s', '#6fc3ff', 0, 0.55, 0.18, 0.2, 0.2, 0.2], ['c', '#ffa62b', 0, 0.52, 0.41, 0.09, 0.16, 0.06, Math.PI / 2, 0, 0],
    ...eyes(0.09, 0.6, 0.34, 0.045), ['s', '#4aa4ee', -0.29, 0.28, -0.05, 0.06, 0.13, 0.22], ['s', '#4aa4ee', 0.29, 0.28, -0.05, 0.06, 0.13, 0.22],
    ['c', '#4aa4ee', 0, 0.36, -0.4, 0.1, 0.22, 0.08, -0.9, 0, 0], ['c', '#ffd23f', 0, 0.8, 0.18, 0.05, 0.16, 0.05],
  ]) },
  // A woolly cloud on legs.
  puffalo: { name: 'Puffalo', swim: false, hop: 0.1, speed: 0.7, voice: 'moo', build: () => mesh([
    ['s', '#f3e9ff', 0, 0.5, -0.05, 0.34, 0.3, 0.4], ['s', '#f3e9ff', -0.22, 0.56, 0.1, 0.19, 0.19, 0.19], ['s', '#f3e9ff', 0.22, 0.56, -0.18, 0.2, 0.2, 0.2],
    ['s', '#ffffff', 0, 0.76, -0.14, 0.21, 0.17, 0.21], ['s', '#f3e9ff', 0, 0.54, -0.38, 0.22, 0.2, 0.2],
    ['s', '#8d6fc4', 0, 0.55, 0.37, 0.21, 0.2, 0.17], ...eyes(0.085, 0.6, 0.52, 0.045), ['s', '#ffb6c9', 0, 0.48, 0.53, 0.08, 0.05, 0.04],
    ['c', '#ffe08a', -0.17, 0.78, 0.33, 0.06, 0.18, 0.06, 0, 0, 0.6], ['c', '#ffe08a', 0.17, 0.78, 0.33, 0.06, 0.18, 0.06, 0, 0, -0.6],
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => ['b', '#6d52a6', x * 0.18, 0.12, z * 0.2 - 0.05, 0.12, 0.24, 0.12])),
  ]) },
  // A fox-coloured snoozy tumbler with a very big tail.
  emberkit: { name: 'Emberkit', swim: false, hop: 0.18, speed: 1.5, voice: 'yip', build: () => mesh([
    ['s', '#ff8b3d', 0, 0.32, -0.04, 0.22, 0.22, 0.32], ['s', '#ff8b3d', 0, 0.55, 0.24, 0.24, 0.21, 0.2], ['s', '#fff6ea', 0, 0.48, 0.38, 0.13, 0.09, 0.1],
    ...eyes(0.1, 0.59, 0.41, 0.045), ['s', '#2a1b4a', 0, 0.52, 0.48, 0.035, 0.028, 0.025],
    ['c', '#ff8b3d', -0.16, 0.79, 0.22, 0.09, 0.22, 0.06, 0, 0, 0.3], ['c', '#ff8b3d', 0.16, 0.79, 0.22, 0.09, 0.22, 0.06, 0, 0, -0.3],
    ['s', '#ff8b3d', 0, 0.48, -0.42, 0.16, 0.2, 0.24, 0.6, 0, 0], ['s', '#fff6ea', 0, 0.66, -0.54, 0.12, 0.13, 0.14],
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => ['s', '#b5502a', x * 0.13, 0.08, z * 0.17 - 0.03, 0.08, 0.11, 0.09])),
  ]) },
  // A slow one with a garden growing on its shell.
  mosslow: { name: 'Mosslow', swim: false, hop: 0.05, speed: 0.45, voice: 'hum', build: () => mesh([
    ['s', '#8a6a4a', 0, 0.26, -0.03, 0.36, 0.14, 0.42], ['s', '#5da653', 0, 0.36, -0.04, 0.34, 0.27, 0.39], ['s', '#79c267', 0.02, 0.5, 0, 0.24, 0.16, 0.27],
    ['s', '#ff8fc0', -0.1, 0.66, 0.05, 0.05, 0.05, 0.05], ['s', '#ffe14d', 0.12, 0.64, -0.1, 0.045, 0.045, 0.045], ['s', '#fff6e6', 0.05, 0.66, 0.14, 0.04, 0.04, 0.04],
    ['s', '#b9dc8a', 0, 0.36, 0.44, 0.17, 0.16, 0.17], ...eyes(0.09, 0.42, 0.57, 0.042), ['s', '#ff9fb4', -0.12, 0.34, 0.54, 0.04, 0.03, 0.03], ['s', '#ff9fb4', 0.12, 0.34, 0.54, 0.04, 0.03, 0.03],
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => ['s', '#a5cd78', x * 0.25, 0.09, z * 0.24, 0.1, 0.1, 0.12])), ['s', '#b9dc8a', 0, 0.2, -0.45, 0.05, 0.05, 0.1],
  ]) },
  // A roly-poly one covered in soft petals.
  petalpip: { name: 'Petalpip', swim: false, hop: 0.24, speed: 1.0, voice: 'peep', build: () => mesh([
    ['s', '#fff1e0', 0, 0.3, 0, 0.27, 0.27, 0.27],
    ...Array.from({ length: 9 }, (_, i) => { const a = i / 9 * Math.PI * 2; return ['s', i % 2 ? '#ff9ec7' : '#ffb9d8', Math.cos(a) * 0.27, 0.34 + Math.sin(a) * 0.27, -0.06, 0.13, 0.13, 0.08]; }),
    ['s', '#ff86bd', 0, 0.36, -0.16, 0.25, 0.25, 0.16], ...eyes(0.1, 0.38, 0.23, 0.05), ['s', '#ffa62b', 0, 0.3, 0.27, 0.045, 0.03, 0.04],
    ['s', '#ffc2d9', -0.17, 0.29, 0.19, 0.05, 0.035, 0.03], ['s', '#ffc2d9', 0.17, 0.29, 0.19, 0.05, 0.035, 0.03], ['s', '#ffa62b', -0.1, 0.04, 0.06, 0.07, 0.04, 0.1], ['s', '#ffa62b', 0.1, 0.04, 0.06, 0.07, 0.04, 0.1],
  ]) },
};
// What she digs with.
export const makePick = () => mesh([
  ['b', '#b9793f', 0, 0, 0, 0.1, 1.0, 0.1], ['b', '#dba062', 0.03, 0, 0.03, 0.05, 1.0, 0.05],
  ['b', '#8fdcf2', 0, 0.46, 0, 0.6, 0.15, 0.15], ['b', '#6cc4e4', 0.34, 0.38, 0, 0.16, 0.15, 0.13, 0, 0, -0.7], ['b', '#6cc4e4', -0.34, 0.38, 0, 0.16, 0.15, 0.13, 0, 0, 0.7], ['b', '#ffd35c', 0, 0.46, 0, 0.16, 0.2, 0.18],
]);

// The child's own walking friend.
export const makeHero = () => mesh([
  ['s', '#8b5cf6', 0, 0.5, 0, 0.27, 0.3, 0.22], ['s', '#ffd2a8', 0, 0.98, 0, 0.29, 0.28, 0.28], ...eyes(0.11, 1.0, 0.25, 0.05),
  ['s', '#ff6f91', 0, 0.9, 0.27, 0.06, 0.025, 0.02], ['s', '#ff5fa8', 0, 1.18, -0.02, 0.32, 0.17, 0.32], ['s', '#ffe14d', 0, 1.38, -0.02, 0.09, 0.09, 0.09],
  ['s', '#ffd2a8', -0.33, 0.52, 0, 0.08, 0.14, 0.08], ['s', '#ffd2a8', 0.33, 0.52, 0, 0.08, 0.14, 0.08],
  ['b', '#37c6c0', -0.12, 0.14, 0, 0.16, 0.28, 0.18], ['b', '#37c6c0', 0.12, 0.14, 0, 0.16, 0.28, 0.18], ['b', '#ffb000', 0, 0.55, -0.24, 0.3, 0.3, 0.12],
]);
