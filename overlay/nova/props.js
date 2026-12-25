// Treats, toys and hats. Each is one small mesh with its light painted in.
import { THREE } from '../squish3d/soft.js';
import { painter, rounded } from './yard.js';
import { glossy } from './pup.js';

const ball = new THREE.IcosahedronGeometry(1, 3), can = (a, b, h, n = 20) => new THREE.CylinderGeometry(a, b, h, n);
const wedge = (r, d, arc) => { const s = new THREE.Shape(); s.moveTo(0, 0); s.absarc(0, 0, r, Math.PI * 1.5 - arc, Math.PI * 1.5 + arc); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 12 }); g.translate(0, r / 2, -d / 2); return g; };
export const FOODS = [
  { id: 'biscuit', name: 'Biscuit', build: (p) => { p.add(rounded(0.15, 0.055, 0.05, 0.02), '#e6a45a'); for (const x of [-1, 1]) for (const y of [-1, 1]) p.add(ball, '#eeb06a', x * 0.08, y * 0.03, 0, { scale: [0.04, 0.04, 0.03] }); } },
  { id: 'chicken', name: 'Chicken', build: (p) => { p.add(ball, '#e08a45', 0, 0.03, 0, { scale: [0.085, 0.1, 0.075], top: '#f6b26b' }); p.add(can(0.017, 0.017, 0.12), '#fff3e0', 0, -0.1, 0); for (const x of [-1, 1]) p.add(ball, '#fff3e0', x * 0.018, -0.165, 0, { scale: 0.024 }); } },
  { id: 'carrot', name: 'Carrot', build: (p) => { p.add(new THREE.ConeGeometry(0.055, 0.24, 14), '#ff8a2a', 0, -0.03, 0, { rot: [Math.PI, 0, 0] }); for (const a of [-0.5, 0, 0.5]) p.add(new THREE.ConeGeometry(0.018, 0.11, 6), '#4cb84f', Math.sin(a) * 0.05, 0.13, 0, { rot: [0, 0, -a] }); } },
  { id: 'apple', name: 'Apple slice', build: (p) => { p.add(wedge(0.13, 0.05, 0.85), '#fff2c4', 0, 0, 0); p.add(new THREE.TorusGeometry(0.13, 0.014, 6, 16, 1.7), '#e8384f', 0, 0.065, 0, { rot: [0, 0, Math.PI * 1.5 - 0.85] }); } },
  { id: 'melon', name: 'Watermelon', build: (p) => { p.add(wedge(0.15, 0.045, 0.75), '#ff5f73', 0, 0, 0); p.add(new THREE.TorusGeometry(0.155, 0.02, 6, 16, 1.5), '#3fae55', 0, 0.075, 0, { rot: [0, 0, Math.PI * 1.5 - 0.75] }); } },
  { id: 'pumpkin', name: 'Pumpkin', build: (p) => { for (let i = 0; i < 6; i++) p.add(ball, '#ff9a34', Math.cos(i * 1.047) * 0.045, 0, Math.sin(i * 1.047) * 0.045, { scale: [0.055, 0.07, 0.055] }); p.add(can(0.012, 0.018, 0.05), '#4c9a4a', 0, 0.085, 0); } },
];
export const TOYS = [
  { id: 'ball', name: 'Tennis ball', r: 0.12, bounce: 0.62, build: (p) => { p.add(ball, '#cdf03c', 0, 0, 0, { scale: 0.12, top: '#e6ff7a' }); p.add(new THREE.TorusGeometry(0.1, 0.008, 6, 26), '#ffffff', 0, 0, 0.066, { glow: 0.9 }); p.add(new THREE.TorusGeometry(0.1, 0.008, 6, 26), '#ffffff', 0, 0, -0.066, { glow: 0.9 }); } },
  { id: 'disc', name: 'Flying disc', r: 0.05, bounce: 0.1, glide: true, build: (p) => { p.add(can(0.2, 0.23, 0.04, 30), '#ff5f9f', 0, 0, 0, { top: '#ff9ac6' }); p.add(can(0.12, 0.12, 0.046, 26), '#ffe14d', 0, 0, 0); } },
  { id: 'duck', name: 'Squeaky duck', r: 0.12, bounce: 0.3, squeak: true, build: (p) => { p.add(ball, '#ffd83d', 0, 0, 0, { scale: [0.11, 0.09, 0.14] }); p.add(ball, '#ffe26a', 0, 0.12, 0.07, { scale: 0.075 }); p.add(new THREE.ConeGeometry(0.03, 0.07, 8), '#ff8a2a', 0, 0.11, 0.155, { rot: [Math.PI / 2, 0, 0] }); for (const s of [1, -1]) p.add(ball, '#3a2333', s * 0.04, 0.145, 0.125, { scale: 0.012, glow: 0.9 }); } },
  { id: 'rope', name: 'Rope', r: 0.05, bounce: 0.1, build: (p) => { for (let i = 0; i < 9; i++) p.add(ball, i % 2 ? '#63b7ff' : '#ffffff', (i - 4) * 0.043, 0, 0, { scale: [0.034, 0.04, 0.04] }); for (const s of [1, -1]) { p.add(ball, '#ff7fb4', s * 0.2, 0, 0, { scale: 0.058 }); for (let k = 0; k < 5; k++) p.add(ball, '#ffffff', s * 0.265, Math.cos(k * 1.257) * 0.03, Math.sin(k * 1.257) * 0.03, { scale: [0.04, 0.012, 0.012] }); } } },
  { id: 'stick', name: 'Stick', r: 0.035, bounce: 0.18, build: (p) => { p.add(can(0.024, 0.03, 0.52, 9), '#a06a42', 0, 0, 0, { rot: [0, 0, Math.PI / 2] }); p.add(can(0.012, 0.016, 0.13, 7), '#8d5a38', 0.09, 0.06, 0, { rot: [0, 0, -0.6] }); p.add(ball, '#66c25a', 0.14, 0.12, 0, { scale: [0.045, 0.022, 0.01], rot: [0, 0, 0.6] }); } },
];
export const make = (thing) => { const p = painter(false); thing.build(p); return p.build(); };
export function bowl(kind) {
  const p = painter(false), hue = kind === 'water' ? '#4fa8ff' : '#ff6fa8';
  p.add(new THREE.LatheGeometry([[0, 0], [0.3, 0], [0.27, 0.15], [0.23, 0.16], [0.2, 0.07], [0, 0.06]].map(([x, y]) => new THREE.Vector2(x, y)), 30), hue, 0, 0, 0, { glow: 0.35 });
  const g = new THREE.Group(); g.add(p.build(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  const f = painter(false); if (kind === 'water') f.add(can(0.22, 0.22, 0.01, 28), '#a9e4ff', 0, 0.12, 0, { glow: 0.95 });
  else for (let i = 0; i < 46; i++) { const a = i * 2.4, r = Math.sqrt(i / 46) * 0.2; f.add(ball, ['#b9743c', '#c9854a', '#a8642f'][i % 3], Math.cos(a) * r, 0.13 + (1 - r / 0.2) * 0.055, Math.sin(a) * r, { scale: [0.034, 0.026, 0.034] }); }
  g.userData.fill = f.build(); g.add(g.userData.fill); return g;
}
const star = (r) => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, k = i % 2 ? r * 0.5 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k); } return s; };
export function hat(id) {
  const g = new THREE.Group(), add = (geo, color, x = 0, y = 0, z = 0, gloss = 0.5) => { const m = new THREE.Mesh(geo, glossy(color, gloss)); m.position.set(x, y, z); g.add(m); return m; };
  if (id === 'bow') { g.position.set(0.24, 0.0, 0.02); g.rotation.z = -0.5; for (const s of [1, -1]) { const w = add(new THREE.SphereGeometry(0.1, 18, 12), '#ff4f93', s * 0.1, 0.05, 0); w.scale.set(1.05, 0.85, 0.5); w.rotation.z = s * 0.35; } add(new THREE.SphereGeometry(0.045, 14, 10), '#ff86b6', 0, 0.05, 0.03); }
  if (id === 'flower') { g.position.set(0.25, -0.03, 0.06); g.rotation.set(0.5, 0, -0.55); for (let i = 0; i < 6; i++) { const m = add(new THREE.SphereGeometry(0.052, 14, 10), '#ffffff', Math.cos(i * 1.047) * 0.075, 0.06, Math.sin(i * 1.047) * 0.075, 0.2); m.scale.y = 0.45; } add(new THREE.SphereGeometry(0.045, 14, 10), '#ffc42e', 0, 0.075, 0); }
  if (id === 'party') { add(new THREE.ConeGeometry(0.15, 0.36, 26), '#7c5cff', 0, 0.19, 0); for (let i = 0; i < 12; i++) { const y = 0.05 + (i % 4) * 0.075, r = 0.15 * (1 - y / 0.36) + 0.004, a = i * 2.2; add(new THREE.SphereGeometry(0.016, 8, 6), ['#ffe14d', '#ff7fb4', '#6ff0d0'][i % 3], Math.cos(a) * r, y + 0.01, Math.sin(a) * r); } add(new THREE.SphereGeometry(0.05, 14, 10), '#ffe14d', 0, 0.38, 0, 0.2); g.rotation.z = -0.12; }
  if (id === 'cap') { const d = add(new THREE.SphereGeometry(0.25, 26, 14, 0, 7, 0, Math.PI / 2), '#2f9bff', 0, -0.05, 0, 0.25); d.scale.y = 0.8; const b = add(new THREE.CylinderGeometry(0.2, 0.2, 0.022, 26), '#1f6fd0', 0, -0.03, 0.2, 0.25); b.scale.z = 0.9; b.rotation.x = 0.12; add(new THREE.SphereGeometry(0.025, 10, 8), '#ffffff', 0, 0.155, 0); }
  if (id === 'glasses') { g.position.set(0, -0.285, 0.385); for (const s of [1, -1]) { const shape = star(0.17); shape.holes.push(star(0.115)); const m = add(new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelSize: 0.012, bevelThickness: 0.01, bevelSegments: 2 }), '#ff4fa3', s * 0.17, 0, 0, 0.9); m.rotation.y = s * 0.12; } const m = add(new THREE.CapsuleGeometry(0.014, 0.06, 3, 8), '#ff4fa3', 0, 0.02, 0.02); m.rotation.z = Math.PI / 2; }
  if (id === 'crown') { const pts = []; const ring = new THREE.CylinderGeometry(0.17, 0.15, 0.1, 30, 1, true); const m = add(ring, '#ffc62e', 0, 0.05, 0, 1.1); m.material.side = THREE.DoubleSide; for (let i = 0; i < 6; i++) { const a = i * 1.047; add(new THREE.ConeGeometry(0.052, 0.13, 10), '#ffd65c', Math.cos(a) * 0.165, 0.15, Math.sin(a) * 0.165, 1.1); add(new THREE.SphereGeometry(0.024, 10, 8), ['#ff4f93', '#4fc3ff'][i % 2], Math.cos(a) * 0.165, 0.225, Math.sin(a) * 0.165, 1.2); add(new THREE.SphereGeometry(0.02, 10, 8), ['#7cf0c0', '#ff4f93'][i % 2], Math.cos(a + 0.52) * 0.166, 0.05, Math.sin(a + 0.52) * 0.166, 1.2); } }
  return g;
}
// A picture of a thing for its button.
export function portrait(renderer, thing, size = 132) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.05, 20), box = new THREE.Box3().setFromObject(thing), at = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2;
  scene.add(thing); cam.position.set(at.x + r * 1.5, at.y + r * 1.7, at.z + r * 4.3); cam.lookAt(at);
  const target = new THREE.WebGLRenderTarget(size, size, { samples: 4 }), px = new Uint8Array(size * size * 4);
  renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, cam); renderer.readRenderTargetPixels(target, 0, 0, size, size, px); renderer.setRenderTarget(null); target.dispose();
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), d = g.createImageData(size, size);
  for (let y = 0; y < size; y++) d.data.set(px.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
  g.putImageData(d, 0, 0); scene.remove(thing); return c.toDataURL();
}
