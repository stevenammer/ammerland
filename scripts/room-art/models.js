// Everything in her bedroom. One unit is about 100 pixels. Floor things stand on y = 0; wall things hang around their middle.
import { THREE, paint, gold, put, box, ball, pill, ring, cone, turned, tube, lock, heart, star, slab, drawn, sheet, face, group } from './kit.js';

const RAINBOW = ['#ff5f8f', '#ff9c42', '#ffd637', '#6fdc6a', '#43bdf5', '#a77bf3'];
const WOOD = '#e9b27c', WOOD_D = '#c98a55', CREAM = '#fff3df', PINK = '#ff8fb6', ROSE = '#ff5f95', LILAC = '#b99af5', MINT = '#7fe0b9', SKY = '#79cdf7', SUN = '#ffd24a';
const paper = (draw, w = 256, h = 256) => new THREE.MeshStandardMaterial({ map: drawn(w, h, draw), roughness: 0.9 });
const spots = {}; // where the app puts her own things: four corners of a flat piece, or points on a shelf
export const spotsOf = () => spots;
const spot = (g, name, x, y, z) => { const o = new THREE.Object3D(); o.userData.spot = name; put(o, x, y, z, g); };
const quad = (g, name, w, h, x, y, z, rx = 0, ry = 0, rz = 0) => { const q = new THREE.Group(); put(q, x, y, z, g, rx, ry, rz); [[-1, 1], [1, 1], [1, -1], [-1, -1]].forEach(([a, b], i) => spot(q, `${name}.${i}`, (a * w) / 2, (b * h) / 2, 0)); };

// ---------- friends ----------
export function floofers(mood = 'smile', arms = 'down') {
  return group((g) => {
    const fur = paint('#fffafc', 0.28, { sheen: 0.6, sheenColor: new THREE.Color('#ffd9ea') }), pink = paint('#ff9cc2', 0.45), soft = paint('#ffe0ec', 0.25);
    // body and feet
    put(turned([[0, 0], [0.42, 0.03], [0.56, 0.3], [0.5, 0.68], [0.34, 1.0], [0.2, 1.12], [0, 1.14]], fur), 0, 0.02, 0, g);
    put(ball(0.4, soft, 1, 1.12, 0.6), 0, 0.46, 0.33, g);
    put(heart(0.26, paint(ROSE, 0.7), 0.05), 0, 0.58, 0.585, g, -0.1);
    for (const s of [-1, 1]) {
      const foot = new THREE.Group(); put(foot, s * 0.4, 0.17, 0.42, g, 0, s * 0.35);
      put(ball(0.21, fur, 0.95, 0.95, 1.25), 0, 0.02, -0.02, foot); put(ball(0.185, pink, 0.95, 0.98, 0.62), 0, 0.03, 0.18, foot);
      const arm = new THREE.Group();
      if (arms === 'up') put(arm, s * 0.4, 0.96, 0.12, g, -0.35, 0, s * 2.25);
      else if (arms === 'wave' && s > 0) put(arm, s * 0.4, 0.96, 0.14, g, -0.3, 0, 2.35);
      else put(arm, s * 0.38, 0.92, 0.2, g, -0.75, 0, s * 0.32);
      put(pill(0.125, 0.3, fur), 0, -0.2, 0, arm); put(ball(0.135, pink, 1, 0.8, 1), 0, -0.4, 0, arm);
    }
    // tail
    RAINBOW.forEach((c, i) => { const a = i * 0.13; put(lock([[0, 0.3, -0.35], [0.5, 0.3 + a * 0.5, -0.5], [0.95 - a * 0.2, 0.62 + a * 0.25, -0.45], [1.02 - a * 0.55, 1.02 - a * 0.1, -0.4], [0.75 - a * 0.35, 1.12 - a * 0.35, -0.35]], 0.1, 0.06, paint(c, 0.55)), 0, 0, 0, g); });
    // head
    const h = new THREE.Group(); put(h, 0, 1.6, 0.08, g);
    put(ball(0.66, fur, 1.06, 0.97, 0.93), 0, 0, 0, h);
    put(ball(0.36, soft, 1.1, 0.72, 0.7), 0, -0.26, 0.4, h);
    for (const s of [-1, 1]) {
      put(ball(0.028, paint('#e87ba4', 0.4), 1, 1.3, 0.5), s * 0.1, -0.2, 0.655, h);
      const ear = new THREE.Group(); put(ear, s * 0.44, 0.52, 0, h, 0, 0, -s * 0.42);
      put(ball(0.17, fur, 0.78, 1.5, 0.55), 0, 0.12, 0, ear); put(ball(0.11, pink, 0.75, 1.5, 0.35), 0, 0.12, 0.075, ear);
    }
    // eyes: big, dark and full of light
    const lash = paint('#4a2a55', 0.6), white = new THREE.MeshBasicMaterial({ color: '#fff' });
    for (const s of [-1, 1]) {
      const e = new THREE.Group(); put(e, s * 0.29, 0.03, 0.535, h, -0.02, s * 0.42);
      if (mood === 'smile') {
        put(ball(0.135, paint('#33204a', 0.95), 1, 1.28, 0.5), 0, 0, 0, e);
        put(ball(0.09, paint('#8b5cf0', 0.9, { emissive: '#5a2fc0', emissiveIntensity: 0.5 }), 1, 1, 0.35), 0, -0.055, 0.042, e);
        put(ball(0.05, white, 1, 1.15, 0.4), -0.04, 0.07, 0.062, e); put(ball(0.024, white, 1, 1, 0.4), 0.045, -0.03, 0.075, e); put(ball(0.014, white, 1, 1, 0.4), -0.02, -0.09, 0.075, e);
      } else if (mood === 'wow') {
        put(ball(0.15, paint('#33204a', 0.95), 1, 1.28, 0.5), 0, 0.01, 0, e); put(ball(0.06, white, 1, 1.15, 0.4), -0.04, 0.08, 0.07, e); put(ball(0.03, white, 1, 1, 0.4), 0.05, -0.06, 0.08, e);
      } else put(ring(0.125, 0.026, lash, Math.PI), 0, mood === 'sleep' ? 0.03 : -0.05, 0.05, e, 0, 0, mood === 'sleep' ? Math.PI : 0);
      if (mood !== 'sleep') for (const k of [0, 1]) put(lock([[s * 0.1, 0.1 - k * 0.05, 0.02], [s * 0.16, 0.15 - k * 0.06, 0.02], [s * 0.2, 0.2 - k * 0.075, 0.0]], 0.014, 0.006, lash), 0, mood === 'happy' ? -0.07 : 0, 0, e);
      put(ball(0.11, paint('#ff8db4', 0.1), 1.15, 0.7, 0.25), s * 0.47, -0.19, 0.42, h, 0.15, s * 0.75);
    }
    if (mood === 'happy' || mood === 'wow') {
      const m = new THREE.Shape(); if (mood === 'wow') m.absarc(0, -0.05, 0.062, 0, Math.PI * 2); else { m.absarc(0, 0, 0.125, Math.PI, 0, false); m.closePath(); }
      const open = new THREE.Mesh(new THREE.ExtrudeGeometry(m, { depth: 0.03, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 4 }), paint('#b13a66', 0.5));
      put(open, 0, -0.27, 0.625, h, -0.1);
      if (mood === 'happy') put(ball(0.07, paint('#ff8fb0', 0.4), 1, 0.5, 0.35), 0, -0.358, 0.645, h);
    } else put(ring(0.075, 0.017, lash, Math.PI), 0, -0.285, 0.65, h, 0.12, 0, Math.PI);
    // horn, wound with a groove
    const horn = new THREE.Group(); put(horn, 0, 0.56, 0.2, h, 0.22);
    put(cone(0.13, 0.56, gold(), 0.012), 0, 0.26, 0, horn);
    const wind = []; for (let i = 0; i <= 60; i++) { const u = i / 60, a = u * Math.PI * 7, r = 0.128 * (1 - u) + 0.012; wind.push([Math.cos(a) * r, u * 0.54, Math.sin(a) * r]); }
    put(tube(wind, 0.017, paint('#fff0b8', 0.8)), 0, -0.01, 0, horn);
    // mane: thick curls swept over the forehead and down one side
    const curl = [
      [[0.02, 0.62, 0.22], [-0.2, 0.68, 0.36], [-0.42, 0.5, 0.42], [-0.56, 0.26, 0.36], [-0.5, 0.12, 0.42]],
      [[0.0, 0.64, 0.12], [-0.3, 0.7, 0.2], [-0.58, 0.46, 0.22], [-0.74, 0.12, 0.16], [-0.68, -0.08, 0.26]],
      [[0.0, 0.62, 0.0], [-0.36, 0.64, 0.02], [-0.68, 0.32, 0.0], [-0.84, -0.1, 0.02], [-0.74, -0.32, 0.14]],
      [[0.0, 0.58, -0.12], [-0.4, 0.56, -0.16], [-0.72, 0.16, -0.16], [-0.86, -0.32, -0.08], [-0.72, -0.56, 0.06]],
      [[0.04, 0.62, 0.2], [0.22, 0.66, 0.34], [0.42, 0.52, 0.36], [0.52, 0.34, 0.36], [0.46, 0.24, 0.42]],
      [[0.04, 0.62, 0.05], [0.3, 0.66, 0.12], [0.56, 0.48, 0.12], [0.7, 0.2, 0.12], [0.66, 0.02, 0.22]],
    ];
    curl.forEach((p, i) => put(lock(p, 0.15, 0.075, paint(RAINBOW[i], 0.55)), 0, 0, 0, h));
    put(star(0.2, gold(), 0.04), 0.4, 0.62, 0.42, h, -0.2, 0.3, -0.3);
  });
}

export const cat = () => group((g) => {
  const fur = paint('#ffb866', 0.25), pale = paint('#fff0da', 0.2), dark = paint('#e08a3a', 0.25);
  put(ball(0.42, fur, 1.35, 0.72, 0.9), 0, 0.3, -0.05, g);
  put(lock([[0.45, 0.2, 0], [0.72, 0.14, 0.2], [0.5, 0.1, 0.42], [0.15, 0.1, 0.46]], 0.1, 0.07, dark), 0, 0, 0, g);
  const h = new THREE.Group(); put(h, -0.3, 0.42, 0.28, g, 0.05, -0.12, 0.08);
  put(ball(0.34, fur, 1.12, 0.92, 0.9), 0, 0, 0, h); put(ball(0.15, pale, 1.3, 0.8, 0.7), 0, -0.1, 0.24, h);
  for (const s of [-1, 1]) { put(cone(0.13, 0.24, fur, 0.02), s * 0.23, 0.3, 0, h, 0, 0, -s * 0.32); put(cone(0.075, 0.15, paint(PINK), 0.01), s * 0.225, 0.28, 0.07, h, 0, 0, -s * 0.32); put(ball(0.09, pale, 1.2, 0.8, 1.2), s * 0.2, -0.3, 0.2, h); }
  for (const s of [-1, 0, 1]) put(pill(0.022, 0.09, dark), s * 0.09, 0.27, 0.19, h, -0.75);
  put(ball(0.03, paint('#ff6f96', 0.5), 1.2, 0.8, 0.8), 0, -0.05, 0.36, h);
  face(h, { y: 0.02, z: 0.31, gap: 0.17, size: 0.85, mood: 'sleep' });
});

export const pup = () => group((g) => {
  const bed = paint(SKY, 0.1), fur = paint('#d99a5e', 0.2), cream = paint('#fff1dd', 0.15), ear = paint('#8e5a35', 0.2);
  put(ring(0.68, 0.2, bed), 0, 0.2, 0, g, Math.PI / 2); put(ball(0.68, paint('#e3f4ff', 0.05), 1, 0.2, 1), 0, 0.12, 0, g);
  put(ball(0.42, fur, 1.1, 0.8, 1), 0, 0.42, -0.1, g); put(ball(0.28, cream, 1, 0.8, 0.7), 0, 0.42, 0.18, g);
  for (const s of [-1, 1]) put(ball(0.14, cream, 0.9, 0.7, 1.25), s * 0.25, 0.32, 0.5, g);
  put(lock([[0.35, 0.5, -0.3], [0.62, 0.68, -0.3], [0.66, 0.92, -0.25]], 0.08, 0.06, cream), 0, 0, 0, g);
  const h = new THREE.Group(); put(h, 0, 0.9, 0.18, g, 0.02, 0, -0.08);
  put(ball(0.42, fur, 1.08, 0.94, 0.92), 0, 0, 0, h); put(ball(0.2, cream, 1.15, 0.85, 0.75), 0, -0.13, 0.3, h); put(ball(0.15, cream, 0.8, 1.3, 0.4), 0, 0.2, 0.32, h);
  for (const s of [-1, 1]) put(ball(0.16, ear, 0.75, 1.45, 0.5), s * 0.45, -0.02, 0.05, h, 0, 0, s * 0.32);
  put(ball(0.065, paint('#3a2140', 0.9), 1.3, 0.9, 0.8), 0, -0.05, 0.46, h);
  face(h, { y: 0.05, z: 0.37, gap: 0.2, size: 1.05 });
  put(ring(0.27, 0.045, paint(ROSE, 0.5)), 0, 0.62, 0.12, g, Math.PI / 2 - 0.25); put(star(0.17, gold(), 0.03), 0, 0.54, 0.45, g, -0.2);
});

export const chameleon = () => group((g) => { // peeking out of a leafy pot: hide and seek
  const pot = paint('#ff9f6e', 0.4), leaf = [paint('#3fb978', 0.4), paint('#58cf87', 0.4), paint('#2fa36b', 0.4)], skin = paint('#8fe45a', 0.6);
  put(turned([[0, 0], [0.34, 0], [0.42, 0.1], [0.5, 0.46], [0.52, 0.52], [0.44, 0.54], [0, 0.5]], pot), 0, 0, 0, g); put(ring(0.5, 0.055, paint('#ffb98f', 0.4)), 0, 0.5, 0, g, Math.PI / 2);
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * Math.PI * 2, back = Math.sin(a) < 0.25, l = back ? 1.1 : 0.62, o = new THREE.Group();
    put(o, Math.cos(a) * 0.2, 0.5, Math.sin(a) * 0.16, g, Math.sin(a) * (back ? 0.35 : 0.95), 0, -Math.cos(a) * 0.75);
    put(ball(0.2, leaf[i % 3], 0.85, l * 2.5, 0.22), 0, l * 0.5, 0, o);
  }
  const h = new THREE.Group(); put(h, 0.04, 1.06, 0.36, g, 0, 0, 0.1);
  put(ball(0.36, skin, 1.12, 0.88, 0.9), 0, 0, 0, h); put(lock([[0, 0.24, -0.2], [0, 0.42, -0.1], [0, 0.4, 0.1]], 0.12, 0.05, paint('#5cc93a', 0.6)), 0, 0, 0, h);
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); put(e, s * 0.27, 0.13, 0.2, h);
    put(ball(0.17, skin), 0, 0, 0, e); put(ball(0.135, paint('#fff', 0.7)), s * 0.01, 0.01, 0.065, e); put(ball(0.08, paint('#3a2140', 0.95), 1, 1.1, 0.6), -s * 0.015, 0.01, 0.17, e); put(ball(0.03, new THREE.MeshBasicMaterial({ color: '#fff' })), -0.035, 0.05, 0.21, e);
    put(ball(0.08, paint(PINK, 0.1), 1.2, 0.7, 0.4), s * 0.26, -0.13, 0.22, h);
    put(ball(0.09, skin, 1.2, 0.8, 1), s * 0.33, -0.36, 0.18, h);
  }
  put(ring(0.13, 0.02, paint('#3a2140', 0.8), Math.PI), 0, -0.07, 0.325, h, 0.05, 0, Math.PI);
  for (const [x, y, c] of [[-0.05, 0.29, SUN], [0.13, 0.24, ROSE], [-0.16, 0.22, SKY]]) put(ball(0.04, paint(c, 0.6), 1, 1, 0.5), x, y, 0.19, h);
});

export const brain = () => group((g) => { // a potted flower whose flower is a happy brain
  put(turned([[0, 0], [0.3, 0], [0.36, 0.08], [0.4, 0.4], [0.42, 0.44], [0.34, 0.46], [0, 0.42]], paint(LILAC, 0.45)), 0, 0, 0, g); put(ring(0.4, 0.05, paint('#d9c6ff', 0.45)), 0, 0.42, 0, g, Math.PI / 2);
  put(lock([[0, 0.4, 0], [0.04, 0.65, 0.02], [0, 0.9, 0]], 0.06, 0.05, paint('#4fc27e', 0.4)), 0, 0, 0, g);
  for (const s of [-1, 1]) put(ball(0.2, paint('#58cf87', 0.4), 1.2, 0.25, 0.6), s * 0.26, 0.62, 0.04, g, 0, 0, s * 0.45);
  const h = new THREE.Group(), m = paint('#ff9fc4', 0.5); put(h, 0, 1.12, 0, g);
  put(ball(0.36, m, 1.15, 0.9, 0.9), 0, 0, 0, h);
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; put(ball(0.135, m), s * (0.2 + Math.cos(a) * 0.17), 0.12 + Math.sin(a) * 0.17, 0.02 + (i % 2) * 0.05, h); put(ball(0.13, m), s * (0.18 + (i % 3) * 0.08), 0.24 - Math.abs(i - 4) * 0.03, -0.25 + i * 0.05, h); }
  face(h, { y: -0.09, z: 0.33, gap: 0.16, size: 1 });
});

// ---------- on the wall ----------
export const windowFrame = () => group((g) => {
  const w = paint('#ffffff', 0.35);
  for (const s of [-1, 1]) { put(box(0.13, 2.3, 0.16, w, 0.05), s * 0.98, 0, 0.02, g); put(box(2.08, 0.13, 0.16, w, 0.05), 0, s * 1.1, 0.02, g); }
  put(box(0.08, 2.2, 0.09, w, 0.03), 0, 0, 0, g); put(box(1.95, 0.08, 0.09, w, 0.03), 0, 0.12, 0, g);
  put(box(2.5, 0.13, 0.62, w, 0.06), 0, -1.2, 0.26, g);
  put(pill(0.045, 2.75, gold()), 0, 1.38, 0.3, g, 0, 0, Math.PI / 2); for (const s of [-1, 1]) put(ball(0.1, gold()), s * 1.45, 1.38, 0.3, g);
  quad(g, 'glass', 1.86, 2.1, 0, 0, -0.02);
  spot(g, 'sill', 0.35, -1.13, 0.36);
});
export const curtains = () => group((g) => {
  for (const s of [-1, 1]) {
    // Gathered cloth: a wavy sheet drawn in at the tie.
    const geo = new THREE.PlaneGeometry(1, 1, 90, 60), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5, v = 0.5 - p.getY(i), tie = Math.exp(-(((v - 0.66) / 0.16) ** 2)), wide = 0.78 - 0.44 * tie - 0.12 * v, x = s * (1.42 - u * wide);
      p.setXYZ(i, x, 1.36 - v * 2.75, 0.3 + Math.sin(u * 26 + v * 1.5) * (0.055 - 0.02 * tie) + 0.05 * tie);
    }
    geo.computeVertexNormals();
    put(new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: '#ff8fb4', roughness: 0.85, sheen: 0.7, sheenColor: new THREE.Color('#ffd9e8'), side: THREE.DoubleSide })), 0, 0, 0, g);
    put(ring(0.17, 0.05, gold()), s * 1.24, -0.46, 0.34, g, Math.PI / 2, 0, 0).scale.set(1.15, 0.7, 1);
    for (let i = 0; i < 4; i++) put(ring(0.075, 0.018, gold()), s * (1.36 - i * 0.2), 1.38, 0.3, g, 0, Math.PI / 2);
  }
});
export const calendar = () => group((g) => {
  put(box(1.12, 1.3, 0.08, paint('#ffffff', 0.2), 0.05), 0, -0.05, 0, g); put(box(1.16, 0.36, 0.12, paint(ROSE, 0.45), 0.06), 0, 0.5, 0.01, g);
  for (const s of [-1, 0, 1]) { put(ring(0.075, 0.022, paint('#fff', 0.7)), s * 0.32, 0.68, 0.03, g, 0, Math.PI / 2 - 0.2); }
  put(ball(0.05, gold()), 0, 0.86, 0, g);
  quad(g, 'day', 0.98, 0.84, 0, -0.18, 0.045); quad(g, 'month', 1.0, 0.24, 0, 0.47, 0.075);
});
export const clipboard = () => group((g) => {
  put(box(1.06, 1.4, 0.08, paint('#d9995f', 0.3), 0.09), 0, 0, 0, g);
  const lines = paper((c, w, h) => { c.fillStyle = '#fffdf6'; c.fillRect(0, 0, w, h); c.lineCap = 'round'; for (let i = 0; i < 4; i++) { const y = 52 + i * 52; c.lineWidth = 7; c.strokeStyle = '#ff8fb4'; c.strokeRect(24, y - 15, 30, 30); c.lineWidth = 10; c.strokeStyle = '#b9d9f2'; c.beginPath(); c.moveTo(80, y); c.lineTo(i % 2 ? 190 : 222, y); c.stroke(); if (i < 2) { c.strokeStyle = '#3fb978'; c.lineWidth = 11; c.beginPath(); c.moveTo(27, y); c.lineTo(38, y + 11); c.lineTo(62, y - 20); c.stroke(); } } });
  put(sheet(0.88, 1.12, lines), 0, -0.07, 0.045, g);
  put(box(0.52, 0.2, 0.14, paint('#8fd3f7', 0.7), 0.06), 0, 0.62, 0.06, g); put(ball(0.1, paint('#8fd3f7', 0.7), 1, 1, 0.5), 0, 0.74, 0.05, g);
  const pen = group((p) => { put(pill(0.05, 0.62, paint(SUN, 0.6)), 0, 0, 0, p); put(ball(0.058, paint(ROSE, 0.5)), 0, 0.36, 0, p); put(cone(0.05, 0.13, paint('#ffe3c2', 0.2), 0.008), 0, -0.4, 0, p, Math.PI); });
  put(pen, 0.52, -0.22, 0.12, g, 0, 0, -0.22);
});
export const shelf = () => group((g) => {
  const plank = paint(WOOD, 0.3), back = paint('#fff', 0.2);
  put(box(3.0, 2.36, 0.08, back, 0.12), 0, 0, -0.02, g);
  for (const s of [-1, 1]) put(box(0.12, 2.42, 0.62, plank, 0.06), s * 1.5, 0, 0.28, g);
  for (let r = 0; r < 3; r++) { put(box(3.06, 0.12, 0.64, plank, 0.05), 0, -1.12 + r * 0.78, 0.28, g); for (let i = 0; i < 4; i++) spot(g, `toy.${(2 - r) * 4 + i}`, -1.09 + i * 0.727, -1.05 + r * 0.78, 0.34); }
  put(box(3.2, 0.13, 0.7, plank, 0.06), 0, 1.22, 0.3, g);
  for (const [x, c] of [[-1.05, ROSE], [0, SUN], [1.05, SKY]]) put(heart(0.2, paint(c, 0.6), 0.04), x, 1.22, 0.67, g);
});
export const swapboard = () => group((g) => {
  const cork = paper((c, w, h) => { c.fillStyle = '#e8bd85'; c.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { c.fillStyle = i % 2 ? '#d9a866' : '#f3d3a4'; c.fillRect(Math.random() * w, Math.random() * h, 3, 3); } });
  put(box(1.86, 1.3, 0.1, paint(MINT, 0.45), 0.09), 0, 0, 0, g); put(sheet(1.62, 1.06, cork), 0, 0, 0.055, g);
  const card = (x, c, turn) => { const k = new THREE.Group(); put(k, x, 0.05, 0.09, g, 0, 0, turn); put(box(0.56, 0.66, 0.04, paint('#fffdf8', 0.2), 0.03), 0, 0, 0, k); const b = ball(0.19, paint(c, 0.85), 1.1, 0.95, 0.6); put(b, 0, 0.02, 0.07, k); face(k, { y: 0.03, z: 0.18, gap: 0.075, size: 1, eye: 0.026 }); put(ball(0.05, paint(ROSE, 0.7)), 0, 0.3, 0.05, k); };
  card(-0.5, '#ff9ecb', 0.09); card(0.5, '#7fd0ff', -0.08);
  const arrow = (y, dir, c) => { const a = new THREE.Group(); put(a, 0, y, 0.12, g); put(tube([[-0.17 * dir, 0, 0], [0, 0.05 * dir, 0.02], [0.1 * dir, 0, 0]], 0.035, paint(c, 0.6)), 0, 0, 0, a); put(cone(0.09, 0.14, paint(c, 0.6), 0.01), 0.16 * dir, -0.02 * dir, 0, a, 0, 0, -dir * Math.PI / 2 - 0.3); };
  arrow(0.14, 1, ROSE); arrow(-0.12, -1, '#8b5cf0');
});
export const frame = () => group((g) => {
  const wood = gold();
  for (const s of [-1, 1]) { put(box(0.13, 1.42, 0.14, wood, 0.06), s * 0.82, 0, 0, g); put(box(1.77, 0.13, 0.14, wood, 0.06), 0, s * 0.65, 0, g); }
  const art = paper((c, w, h) => { const s = c.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#9fe0ff'); s.addColorStop(1, '#ffe9f3'); c.fillStyle = s; c.fillRect(0, 0, w, h); ['#ff5f8f', '#ff9c42', '#ffd637', '#6fdc6a', '#43bdf5', '#a77bf3'].forEach((k, i) => { c.strokeStyle = k; c.lineWidth = 13; c.beginPath(); c.arc(w / 2, h * 0.82, 104 - i * 12, Math.PI, 0); c.stroke(); }); c.fillStyle = '#7fd98a'; c.fillRect(0, h * 0.8, w, h); c.fillStyle = '#fff'; for (const x of [52, 204]) { for (const [a, b, r] of [[0, 0, 24], [-22, 6, 17], [22, 6, 17]]) { c.beginPath(); c.arc(x + a, h * 0.78 + b, r, 0, 7); c.fill(); } } }, 256, 200);
  put(sheet(1.58, 1.24, art), 0, 0, 0.0, g);
  quad(g, 'art', 1.54, 1.2, 0, 0, 0.02);
});
export const tv = () => group((g) => {
  put(box(1.9, 1.35, 0.4, paint('#ff9ec4', 0.65), 0.2), 0, 0, 0, g); put(box(1.36, 1.02, 0.1, paint('#3a2550', 0.7), 0.16), -0.16, 0, 0.19, g);
  const pic = paper((c, w, h) => { const s = c.createLinearGradient(0, 0, w, h); s.addColorStop(0, '#6f5cf0'); s.addColorStop(1, '#ff7fb4'); c.fillStyle = s; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(105, 70); c.lineTo(105, 186); c.lineTo(190, 128); c.closePath(); c.fill(); });
  put(sheet(1.16, 0.84, pic), -0.16, 0, 0.245, g);
  for (const [y, c] of [[0.28, SUN], [0, MINT], [-0.28, SKY]]) put(ball(0.1, paint(c, 0.7), 1, 1, 0.6), 0.72, y, 0.22, g);
  for (const s of [-1, 1]) { put(pill(0.025, 0.5, gold()), s * 0.22, 0.88, 0, g, 0, 0, -s * 0.5); put(ball(0.07, paint(ROSE, 0.7)), s * 0.36, 1.12, 0, g); }
});

// ---------- furniture ----------
export const wardrobe = () => group((g) => {
  const m = paint('#fff6ec', 0.35), trim = paint('#ffc1d8', 0.45);
  put(box(2.3, 3.2, 0.12, paint('#ffd9e6', 0.15), 0.05), 0, 1.75, -0.42, g);
  for (const s of [-1, 1]) put(box(0.14, 3.3, 0.95, m, 0.07), s * 1.12, 1.75, 0, g);
  put(box(2.5, 0.2, 1.08, trim, 0.1), 0, 3.45, 0, g); put(box(2.4, 0.62, 1.0, m, 0.09), 0, 0.42, 0, g);
  put(box(2.0, 0.4, 0.08, trim, 0.08), 0, 0.42, 0.5, g); put(ball(0.075, gold()), -0.4, 0.42, 0.58, g); put(ball(0.075, gold()), 0.4, 0.42, 0.58, g);
  for (const s of [-1, 1]) { const d = new THREE.Group(); put(d, s * 1.14, 2.08, 0.46, g, 0, s * 1.12); put(box(1.0, 2.62, 0.09, m, 0.05), -s * 0.52, 0, 0, d); put(box(0.72, 2.2, 0.05, trim, 0.05), -s * 0.52, 0, 0.05, d); put(ball(0.07, gold()), -s * 0.93, 0, 0.1, d); put(heart(0.26, paint(ROSE, 0.6), 0.03), -s * 0.52, 0.72, 0.09, d); }
  put(pill(0.04, 1.95, gold()), 0, 3.06, 0.05, g, 0, 0, Math.PI / 2);
  const hanger = (x) => { put(tube([[x, 3.1, 0.1], [x + 0.03, 3.0, 0.1], [x, 2.93, 0.1]], 0.016, gold()), 0, 0, 0, g); put(tube([[x - 0.3, 2.82, 0.1], [x, 2.94, 0.1], [x + 0.3, 2.82, 0.1]], 0.028, paint(WOOD_D, 0.4)), 0, 0, 0, g); };
  hanger(-0.5); hanger(0.5);
  quad(g, 'hang0', 0.98, 1.7, -0.5, 2.05, 0.14); quad(g, 'hang1', 0.98, 1.7, 0.5, 2.05, 0.14);
  for (const s of [-1, 1]) put(ball(0.11, trim), s * 1.0, 0.08, 0.35, g);
  put(star(0.42, gold(), 0.07), 0, 3.72, 0.2, g);
});
export const vanity = () => group((g) => {
  const m = paint('#fff6ec', 0.35), pink = paint('#ffb3cf', 0.45);
  put(box(1.8, 0.14, 0.86, m, 0.07), 0, 1.02, 0, g); put(box(1.6, 0.34, 0.74, pink, 0.08), 0, 0.82, 0, g); for (const s of [-1, 1]) { put(ball(0.06, gold()), s * 0.38, 0.82, 0.4, g); for (const z of [-0.26, 0.26]) put(cone(0.07, 0.68, m, 0.09), s * 0.68, 0.34, z, g); }
  const mir = new THREE.Group(); put(mir, 0, 1.95, -0.24, g);
  put(ball(0.86, pink, 1, 1.08, 0.12), 0, 0, 0, mir); put(ball(0.7, paint('#c9f0ff', 1, { emissive: '#9fd8f5', emissiveIntensity: 0.25 }), 1, 1.08, 0.09), 0, 0, 0.06, mir);
  put(lock([[-0.38, 0.1, 0.13], [-0.24, 0.42, 0.13], [0.02, 0.58, 0.12]], 0.05, 0.03, new THREE.MeshBasicMaterial({ color: '#fff' })), 0, 0, 0, mir);
  const bulb = new THREE.MeshPhysicalMaterial({ color: '#fff3c4', emissive: '#ffdf7a', emissiveIntensity: 0.9, roughness: 0.3 });
  for (let i = 0; i < 11; i++) { const a = -0.25 * Math.PI + (i / 10) * 1.5 * Math.PI; put(ball(0.085, bulb), Math.cos(a) * 0.79, Math.sin(a) * 0.86, 0.09, mir); }
  put(cone(0.09, 0.3, paint(LILAC, 0.85), 0.08), -0.62, 1.24, 0.14, g); put(ball(0.07, gold()), -0.62, 1.44, 0.14, g);
  put(pill(0.05, 0.14, gold()), -0.4, 1.2, 0.22, g); put(pill(0.042, 0.1, paint(ROSE, 0.6)), -0.4, 1.31, 0.22, g);
  put(ball(0.2, paint(MINT, 0.8), 1, 0.5, 1), 0.55, 1.18, 0.16, g); put(ball(0.09, paint('#fff', 0.1)), 0.55, 1.31, 0.16, g);
  const s = new THREE.Group(); put(s, 0.05, 0, 0.78, g); put(ball(0.42, paint(ROSE, 0.15), 1, 0.4, 1), 0, 0.52, 0, s); put(turned([[0, 0], [0.3, 0.02], [0.1, 0.12], [0.09, 0.4], [0.2, 0.48], [0, 0.5]], gold()), 0, 0, 0, s);
});
export const bookcase = () => group((g) => {
  const m = paint(WOOD, 0.3), in_ = paint('#b87a47', 0.15);
  put(box(1.7, 3.1, 0.08, in_, 0.04), 0, 1.6, -0.3, g); for (const s of [-1, 1]) put(box(0.13, 3.2, 0.7, m, 0.06), s * 0.84, 1.62, 0, g);
  for (let r = 0; r < 4; r++) put(box(1.68, 0.12, 0.68, m, 0.04), 0, 0.14 + r * 1.0, 0, g); put(box(1.95, 0.16, 0.8, m, 0.07), 0, 3.2, 0, g);
  const C = [ROSE, SUN, MINT, SKY, LILAC, '#ff9c42', '#fff3df', '#5fc7a8', '#f06fb0'];
  let n = 0;
  for (let r = 0; r < 3; r++) { let x = -0.7; while (x < (r === 1 ? 0.0 : 0.62)) { const w = 0.1 + ((n * 7) % 5) * 0.018, h = 0.6 + ((n * 5) % 4) * 0.055, b = box(w, h, 0.44, paint(C[n % 9], 0.35), 0.025); put(b, x + w / 2, 0.2 + r * 1.0 + h / 2, 0.06, g, 0, 0, n % 7 === 6 ? -0.1 : 0); put(box(w * 1.01, 0.05, 0.445, paint('#fff8e6', 0.2), 0.01), x + w / 2, 0.2 + r + h * 0.78, 0.062, g); x += w + 0.018 + (n % 7 === 6 ? 0.05 : 0); n++; } }
  // her own books stand face out on the middle and top shelves
  quad(g, 'book0', 0.5, 0.68, 0.38, 1.56, 0.3); 
  put(ball(0.2, paint(SKY, 0.6)), -0.4, 3.52, 0.05, g); put(ring(0.24, 0.02, gold()), -0.4, 3.52, 0.05, g, 0.3, 0.5); put(cone(0.13, 0.08, gold(), 0.05), -0.4, 3.31, 0.05, g);
  put(box(0.6, 0.12, 0.44, paint(LILAC, 0.4), 0.03), 0.35, 3.35, 0.05, g, 0, 0.2); put(box(0.52, 0.11, 0.4, paint(ROSE, 0.4), 0.03), 0.35, 3.47, 0.05, g, 0, -0.1);
});
export const armchair = () => group((g) => {
  const m = paint('#6fcfb4', 0.12), d = paint('#58b89d', 0.12), leg = paint(WOOD_D, 0.4);
  put(box(1.5, 1.55, 0.5, m, 0.24), 0, 1.0, -0.36, g, -0.12); put(box(1.3, 0.4, 1.0, d, 0.16), 0, 0.52, 0.1, g); for (const s of [-1, 1]) { put(box(0.36, 0.72, 1.12, m, 0.17), s * 0.72, 0.6, 0.06, g); put(cone(0.05, 0.22, leg, 0.07), s * 0.6, 0.1, 0.45, g); }
  put(heart(0.66, paint('#ff9fbf', 0.1), 0.18), -0.22, 1.02, 0.08, g, -0.3, 0.15, 0.15);
  const pg = paper((c, w, h) => { c.fillStyle = '#fffdf4'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c9b9d9'; c.lineWidth = 8; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(30, 60 + i * 34); c.lineTo(i === 4 ? 140 : 226, 60 + i * 34); c.stroke(); } });
  const b = new THREE.Group(); put(b, 0.2, 0.86, 0.42, g, -0.75, -0.15, 0.05);
  for (const s of [-1, 1]) { put(box(0.5, 0.62, 0.05, paint(ROSE, 0.4), 0.02), s * 0.25, 0, 0, b, 0, -s * 0.22); const p = sheet(0.45, 0.56, pg); put(p, s * 0.245, 0, 0.05, b, 0, -s * 0.22); }
});
export const easel = () => group((g) => {
  const w = paint(WOOD, 0.3);
  for (const s of [-1, 1]) put(pill(0.055, 2.5, w), s * 0.5, 1.25, 0.05, g, -0.1, 0, s * 0.13); put(pill(0.05, 2.3, w), 0, 1.15, -0.45, g, 0.24);
  put(box(1.62, 0.1, 0.24, w, 0.04), 0, 0.86, 0.24, g);
  const c = new THREE.Group(); put(c, 0, 1.62, 0.18, g, -0.12); put(box(1.52, 1.3, 0.08, paint('#ffffff', 0.15), 0.04), 0, 0, 0, c);
  const art = paper((k, W, H) => { k.fillStyle = '#fffef9'; k.fillRect(0, 0, W, H); k.lineCap = 'round'; k.lineWidth = 13; [['#ff5f8f', 40], ['#ffd637', 62], ['#43bdf5', 84]].forEach(([s, y]) => { k.strokeStyle = s; k.beginPath(); k.moveTo(40, y + 16); k.bezierCurveTo(90, y - 34, 150, y + 40, 216, y - 8); k.stroke(); }); k.fillStyle = '#6fdc6a'; k.beginPath(); k.arc(74, 164, 25, 0, 7); k.fill(); k.fillStyle = '#a77bf3'; k.beginPath(); k.arc(182, 160, 30, 0, 7); k.fill(); }, 256, 218);
  put(sheet(1.42, 1.2, art), 0, 0, 0.045, c); quad(c, 'canvas', 1.42, 1.2, 0, 0, 0.05);
  put(box(0.44, 0.12, 0.14, paint('#8fd3f7', 0.6), 0.05), 0, 0.68, 0, c);
  [ROSE, SUN, SKY, '#6fdc6a'].forEach((k, i) => { put(turned([[0, 0], [0.1, 0], [0.11, 0.03], [0.11, 0.2], [0.09, 0.22], [0, 0.22]], paint('#fff', 0.5)), -0.52 + i * 0.35, 0.9, 0.28, g); put(ball(0.095, paint(k, 0.8), 1, 0.35, 1), -0.52 + i * 0.35, 1.12, 0.28, g); });
});
export const desk = () => group((g) => { // where she makes her own books
  const m = paint('#ffd9a8', 0.35), leg = paint('#fff6ec', 0.35);
  put(box(2.0, 0.14, 1.05, m, 0.07), 0, 0.92, 0, g); for (const s of [-1, 1]) for (const z of [-0.36, 0.36]) put(cone(0.07, 0.86, leg, 0.1), s * 0.82, 0.43, z, g); put(box(1.5, 0.24, 0.12, leg, 0.05), 0, 0.76, 0.4, g); put(ball(0.06, gold()), 0, 0.76, 0.48, g);
  const b = new THREE.Group(); put(b, -0.18, 1.16, 0.12, g, -0.95, 0, 0.06);
  put(box(1.28, 0.96, 0.05, paint('#8b5cf0', 0.45), 0.04), 0, 0, -0.03, b);
  const left = paper((c, w, h) => { c.fillStyle = '#fffdf4'; c.fillRect(0, 0, w, h); c.fillStyle = '#ff8fb4'; c.beginPath(); c.moveTo(w / 2, h * 0.72); c.bezierCurveTo(10, h * 0.44, 50, 30, w / 2, 86); c.bezierCurveTo(206, 30, 246, h * 0.44, w / 2, h * 0.72); c.fill(); });
  const right = paper((c, w, h) => { c.fillStyle = '#fffdf4'; c.fillRect(0, 0, w, h); c.strokeStyle = '#b7a3d9'; c.lineWidth = 11; c.lineCap = 'round'; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(34, 62 + i * 46); c.quadraticCurveTo(100, 48 + i * 46, i === 3 ? 140 : 218, 62 + i * 46); c.stroke(); } });
  for (const [s, p] of [[-1, left], [1, right]]) { put(box(0.58, 0.86, 0.06, paint('#fffdf4', 0.1), 0.02), s * 0.3, 0, 0.02, b, 0, -s * 0.1); put(sheet(0.56, 0.84, p), s * 0.302, 0, 0.056, b, 0, -s * 0.1); }
  const pen = group((p) => { put(pill(0.05, 0.6, paint(SUN, 0.6)), 0, 0, 0, p); put(ball(0.06, paint(ROSE, 0.5)), 0, 0.35, 0, p); put(cone(0.05, 0.14, paint('#ffe3c2', 0.2), 0.008), 0, -0.4, 0, p, Math.PI); }); put(pen, 0.42, 1.42, 0.35, g, 0.2, 0, -0.7);
  put(turned([[0, 0], [0.16, 0], [0.17, 0.04], [0.17, 0.36], [0.14, 0.36], [0, 0.3]], paint(MINT, 0.6)), 0.76, 0.99, -0.12, g); [ROSE, SKY, SUN, LILAC].forEach((c, i) => put(pill(0.032, 0.42, paint(c, 0.5)), 0.7 + i * 0.045, 1.42 + (i % 2) * 0.06, -0.12 + (i % 2) * 0.05, g, 0, 0, 0.18 - i * 0.12));
});
export const lamp = (lit = true) => group((g) => {
  put(turned([[0, 0], [0.36, 0.01], [0.36, 0.06], [0.1, 0.13], [0.05, 0.2], [0, 0.2]], paint('#fff6ec', 0.5)), 0, 0, 0, g); put(pill(0.04, 1.75, gold()), 0, 1.05, 0, g);
  const shade = lit ? new THREE.MeshPhysicalMaterial({ color: '#ffd873', emissive: '#ffb52e', emissiveIntensity: 0.55, roughness: 0.6, side: THREE.DoubleSide }) : paint('#ffc95e', 0.15, { side: THREE.DoubleSide });
  put(cone(0.52, 0.66, shade, 0.3), 0, 2.2, 0, g); put(ring(0.52, 0.03, paint('#fff', 0.4)), 0, 1.87, 0, g, Math.PI / 2); put(ring(0.3, 0.03, paint('#fff', 0.4)), 0, 2.53, 0, g, Math.PI / 2);
  face(g, { y: 2.16, z: 0.43, gap: 0.14, size: 0.95, tilt: -0.3, mood: lit ? 'smile' : 'sleep' });
});

// ---------- toys on the floor ----------
export const slime = () => group((g) => {
  const glass = new THREE.MeshPhysicalMaterial({ color: '#d9f4ff', roughness: 0.04, transparent: true, opacity: 0.26, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }), goo = paint('#5fe08d', 0.98, { emissive: '#1f9e5a', emissiveIntensity: 0.25 });
  put(turned([[0, 0], [0.6, 0], [0.62, 0.08], [0.52, 0.4], [0.5, 0.56], [0, 0.56]], paint(LILAC, 0.6)), 0, 0, 0, g); put(ring(0.53, 0.06, gold()), 0, 0.56, 0, g, Math.PI / 2);
  put(ball(0.56, goo, 1, 0.82, 1), 0, 1.02, 0, g); put(ball(0.26, goo), -0.18, 1.42, 0.05, g); put(ball(0.18, goo), 0.2, 1.46, 0.08, g);
  for (const [x, y, z, c] of [[-0.32, 1.12, 0.42, SUN], [0.36, 1.2, 0.36, ROSE], [0.1, 1.38, 0.33, SKY], [-0.1, 0.72, 0.46, ROSE], [0.36, 0.84, 0.4, SUN]]) put(star(0.13, paint(c, 0.8), 0.02), x, y, z, g, -0.2, x, y * 3);
  const gl = put(ball(0.66, glass, 1, 1.02, 1), 0, 1.14, 0, g); gl.castShadow = false; put(lock([[-0.44, 1.18, 0.43], [-0.36, 1.46, 0.42], [-0.18, 1.62, 0.4]], 0.04, 0.025, new THREE.MeshBasicMaterial({ color: '#fff' })), 0, 0, 0, g);
  put(turned([[0, 0], [0.36, 0], [0.38, 0.06], [0.3, 0.16], [0, 0.24]], paint(ROSE, 0.6)), 0, 1.76, 0, g); put(ball(0.09, gold()), 0, 2.05, 0, g);
  put(box(0.42, 0.26, 0.1, paint('#7a5bd6', 0.4), 0.07), 0, 0.28, 0.56, g, -0.2); put(ball(0.13, goo, 1.4, 0.7, 1), 0.05, 0.12, 0.72, g); put(ball(0.2, goo, 1.8, 0.3, 1.1), 0.1, 0.04, 0.86, g);
  face(g, { y: 1.02, z: 0.57, gap: 0.19, size: 1.05 });
});
export const blocks = () => group((g) => {
  const S = 0.36, cube = (x, y, z, top, side) => { put(box(S * 0.985, S * 0.985, S * 0.985, paint(side, 0.3), 0.035), x * S, y * S + S / 2, z * S, g); if (top) put(box(S * 0.99, S * 0.3, S * 0.99, paint(top, 0.3), 0.035), x * S, y * S + S * 0.86, z * S, g); };
  for (let x = -2; x <= 2; x++) for (let z = -1; z <= 1; z++) { const water = x === 2 && z > -1; if (water) cube(x, 0, z, '#5cc8f7', '#ecd49a'); else cube(x, 0, z, (x + z) % 2 ? '#7fdc6a' : '#72cf5e', '#b97e4f'); }
  for (let y = 1; y <= 2; y++) cube(-1, y, -1, null, '#9b683e'); for (const [x, y, z] of [[-1, 3, -1], [-2, 3, -1], [0, 3, -1], [-1, 3, 0], [-1, 4, -1], [-2, 3, 0], [0, 3, 0]]) cube(x, y, z, null, (x + y + z) % 2 ? '#3fae5c' : '#4cc06b');
  cube(1, 1, -1, null, '#ffd9a0'); cube(1, 2, -1, null, '#ff6f8f'); put(box(0.13, 0.2, 0.03, paint('#8a4f30', 0.3), 0.02), S, S + 0.12, -S + S / 2 + 0.01, g);
  const pig = new THREE.Group(); put(pig, 0.05, S, S * 0.9, g, 0, 0.35); put(box(0.34, 0.3, 0.42, paint('#ffb1c9', 0.3), 0.04), 0, 0.22, 0, pig); put(box(0.15, 0.1, 0.06, paint('#ff8fb0', 0.3), 0.02), 0, 0.2, 0.23, pig); for (const s of [-1, 1]) { put(box(0.055, 0.06, 0.02, paint('#3a2140', 0.7), 0.01), s * 0.11, 0.29, 0.215, pig); put(box(0.09, 0.1, 0.09, paint('#ff8fb0', 0.3), 0.02), s * 0.1, 0.05, 0.12, pig); }
});
export const toybox = () => group((g) => {
  const m = paint(SKY, 0.45), trim = paint('#fff6ec', 0.4);
  put(box(2.1, 1.0, 1.15, m, 0.14), 0, 0.55, 0, g); put(box(2.22, 0.17, 1.27, trim, 0.08), 0, 1.03, 0, g); put(box(2.16, 0.16, 1.2, trim, 0.07), 0, 0.12, 0, g);
  const lid = new THREE.Group(); put(lid, 0, 1.12, -0.6, g, -1.22); put(box(2.22, 0.18, 1.2, paint('#5bb9ee', 0.45), 0.09), 0, 0, 0.6, lid); put(star(0.6, gold(), 0.05), 0, -0.12, 0.62, lid, Math.PI / 2);
  // toys peeping out
  const bear = new THREE.Group(), f = paint('#d99a5e', 0.12); put(bear, -0.55, 1.34, 0.08, g, 0, 0.12, 0.08); put(ball(0.33, f), 0, 0, 0, bear); for (const s of [-1, 1]) { put(ball(0.12, f), s * 0.25, 0.26, 0, bear); put(ball(0.065, paint('#ffe0bd', 0.1)), s * 0.25, 0.27, 0.08, bear); } put(ball(0.14, paint('#ffe8cc', 0.1), 1.1, 0.8, 0.7), 0, -0.08, 0.26, bear); put(ball(0.04, paint('#3a2140', 0.8)), 0, -0.02, 0.36, bear); face(bear, { y: 0.06, z: 0.3, gap: 0.13, size: 0.75 });
  const b = new THREE.Group(); put(b, 0.22, 1.28, 0.06, g, 0.3, 0, 0.5); put(ball(0.3, paint(ROSE, 0.75)), 0, 0, 0, b); put(ring(0.295, 0.045, paint('#fff', 0.7)), 0, 0, 0, b, Math.PI / 2); put(ring(0.295, 0.045, paint(SUN, 0.7)), 0, 0, 0, b);
  put(box(0.42, 0.42, 0.42, paint(LILAC, 0.45), 0.06), 0.72, 1.3, 0.02, g, 0.2, 0.5, 0.25); put(star(0.24, paint('#fff', 0.5), 0.02), 0.78, 1.32, 0.27, g, 0, 0.45, 0.25);
  put(lock([[-0.02, 1.1, 0.3], [-0.05, 1.5, 0.36], [0.02, 1.72, 0.36]], 0.05, 0.05, paint(MINT, 0.6)), -0.12, 0, 0, g);
  face(g, { y: 0.56, z: 0.6, gap: 0.28, size: 1.35 });
});
export const chest = () => group((g) => {
  const m = paint('#c9824a', 0.4), d = paint('#a9653a', 0.4), gd = gold();
  put(box(1.72, 0.82, 1.05, m, 0.09), 0, 0.45, 0, g); for (const s of [-1, 1]) put(box(0.2, 0.88, 1.11, gd, 0.06), s * 0.62, 0.45, 0, g); put(box(1.78, 0.12, 1.1, gd, 0.05), 0, 0.86, 0, g);
  const lid = new THREE.Group(); put(lid, 0, 0.92, -0.5, g, -0.82);
  const arc = new THREE.Shape(); arc.moveTo(0, 0); arc.lineTo(1.04, 0); arc.absarc(0.52, 0, 0.52, 0, Math.PI, false);
  const lidGeo = (w) => { const e = new THREE.ExtrudeGeometry(arc, { depth: w, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 5, curveSegments: 30 }); e.translate(0, 0, -w / 2); e.rotateY(-Math.PI / 2); return e; };
  put(new THREE.Mesh(lidGeo(1.64), d), 0, 0, 0, lid); for (const s of [-1, 1]) { const st = new THREE.Mesh(lidGeo(0.16), gd); st.scale.set(1, 1.05, 1.03); put(st, s * 0.62, 0, -0.01, lid); }
  let k = 5; const rnd = () => { k = (k * 16807) % 2147483647; return k / 2147483647; };
  for (let i = 0; i < 46; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 28), gd); put(c, (rnd() - 0.5) * 1.34, 0.88 + rnd() * 0.2 * (1 - Math.abs(i - 23) / 40), -0.24 + rnd() * 0.62, g, rnd() * 1.1 - 0.2, 0, rnd() * 1.2 - 0.6); }
  for (const [x, c] of [[-0.36, ROSE], [0.12, SKY], [0.46, '#6fdc6a']]) put(new THREE.Mesh(new THREE.OctahedronGeometry(0.15), paint(c, 1)), x, 1.12, 0.12, g, 0.3, x * 3, 0.2);
  put(box(0.34, 0.36, 0.1, gd, 0.07), 0, 0.72, 0.55, g); put(heart(0.17, paint(ROSE, 0.8), 0.03), 0, 0.72, 0.62, g);
});
export const letters = () => group((g) => { // spelling blocks
  const cube = (ch, c, ink, x, y, z, ry, rz = 0) => { const t = paper((k, w, h) => { k.fillStyle = '#fffaf0'; k.fillRect(0, 0, w, h); k.fillStyle = ink; k.font = '700 208px Fredoka'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(ch, w / 2, h / 2 + 14); }); const b = new THREE.Group(); put(b, x, y, z, g, 0, ry, rz); put(box(0.74, 0.74, 0.74, paint(c, 0.4), 0.09), 0, 0, 0, b); put(box(0.56, 0.56, 0.05, paint('#fffaf0', 0.2), 0.05), 0, 0, 0.36, b); put(sheet(0.48, 0.48, t), 0, 0, 0.387, b); };
  cube('A', ROSE, '#e0356f', -0.42, 0.37, 0.05, 0.16); cube('B', SKY, '#1f86c9', 0.42, 0.37, 0.0, -0.14); cube('C', SUN, '#e08a00', 0.0, 1.1, 0.0, 0.05, 0.05);
});
export const typer = () => group((g) => { // a little computer with a keyboard: Typing Academy
  const shell = paint('#8fd3f7', 0.5), cream = paint('#fff6ec', 0.4);
  put(box(1.7, 0.16, 1.1, paint('#ffd9a8', 0.35), 0.07), 0, 0.09, 0, g);
  put(box(1.34, 1.02, 0.34, shell, 0.16), 0, 1.0, -0.18, g); put(pill(0.12, 0.18, shell), 0, 0.32, -0.18, g);
  const t = paper((c, w, h) => { c.fillStyle = '#123d2a'; c.fillRect(0, 0, w, h); c.fillStyle = '#8dffb0'; c.font = '700 92px Fredoka'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('f j', w / 2, h / 2); }, 256, 192);
  put(sheet(1.06, 0.76, t), 0, 1.02, 0.0, g);
  put(box(1.36, 0.1, 0.48, cream, 0.05), 0, 0.24, 0.36, g, 0.14);
  const caps = [ROSE, SUN, SKY, '#6fdc6a', LILAC];
  for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) put(box(0.12, 0.07, 0.11, paint(caps[(r + i) % caps.length], 0.6), 0.025), -0.53 + i * 0.152, 0.33 - r * 0.018, 0.22 + r * 0.135, g, 0.14);
});
export const study = () => group((g) => { // Brain Grower: an owl on a stack of books
  [['#5bb9ee', 1.5], ['#ffcf40', 1.34], ['#ff8fb3', 1.2]].forEach(([c, w], i) => { put(box(w, 0.2, 0.92, paint(c, 0.35), 0.05), 0, 0.11 + i * 0.21, 0, g, 0, i * 0.12 - 0.12); put(box(w - 0.1, 0.12, 0.05, paint('#fffdf4', 0.1), 0.02), 0, 0.11 + i * 0.21, 0.45, g, 0, i * 0.12 - 0.12); });
  const coat = paint('#9a7bd8', 0.35), white = paint('#fff6ec', 0.3), dark = paint('#2b2148', 0.6), bill = paint('#ffb000', 0.4);
  put(ball(0.5, coat), 0, 1.12, 0, g); put(ball(0.32, white), 0, 1.0, 0.24, g);
  for (const x of [-0.19, 0.19]) { put(ball(0.19, white), x, 1.33, 0.36, g); put(ball(0.09, dark), x, 1.33, 0.53, g); put(cone(0.11, 0.26, coat), x * 1.7, 1.62, 0, g, 0, 0, -x * 1.6); put(ball(0.19, coat), x * 2.4, 1.03, 0, g); put(ball(0.08, bill), x * 0.8, 0.68, 0.24, g); }
  put(cone(0.08, 0.17, bill), 0, 1.17, 0.54, g, Math.PI);
});
export const notebook = () => group((g) => { // "Dad, Can You..." on its own little stool
  put(turned([[0, 0], [0.66, 0.02], [0.72, 0.16], [0.72, 0.42], [0.62, 0.55], [0, 0.6]], paint('#ffb3cf', 0.08)), 0, 0, 0, g); put(ring(0.71, 0.03, gold()), 0, 0.3, 0, g, Math.PI / 2);
  const b = new THREE.Group(); put(b, 0, 0.98, 0.1, g, -0.62, 0, 0.07);
  put(box(1.04, 1.26, 0.13, paint('#ffcf40', 0.4), 0.06), 0, 0, 0, b); put(box(0.96, 1.2, 0.1, paint('#fffdf4', 0.1), 0.03), 0.03, 0, -0.01, b);
  const t = paper((c, w, h) => { c.fillStyle = '#fffdf6'; c.fillRect(0, 0, w, h); c.fillStyle = '#e0356f'; c.font = '700 74px Fredoka'; c.textAlign = 'center'; c.fillText('Dad,', w / 2, 92); c.fillText('can', w / 2, 166); c.fillText('you…', w / 2, 240); }, 256, 290);
  put(box(0.78, 0.9, 0.03, paint('#fffdf6', 0.1), 0.06), 0.05, 0.02, 0.07, b); put(sheet(0.7, 0.8, t), 0.05, 0.02, 0.09, b);
  for (let i = 0; i < 6; i++) put(ring(0.075, 0.02, paint('#b9b3d0', 0.9)), -0.52, 0.48 - i * 0.19, 0, b, 0, 0, 0);
  const pen = group((p) => { put(pill(0.05, 0.6, paint('#5bb9ee', 0.6)), 0, 0, 0, p); put(ball(0.06, paint(ROSE, 0.5)), 0, 0.35, 0, p); put(cone(0.05, 0.14, paint('#ffe3c2', 0.2), 0.008), 0, -0.4, 0, p, Math.PI); }); put(pen, 0.66, 0.85, 0.35, g, -0.4, 0, -0.35);
});
export const diary = () => group((g) => { // her journal on a little bedside table
  put(turned([[0, 0], [0.4, 0.01], [0.38, 0.07], [0.1, 0.14], [0.08, 0.5], [0.12, 0.72], [0, 0.72]], paint('#fff6ec', 0.4)), 0, 0, 0, g); put(turned([[0, 0], [0.7, 0], [0.74, 0.05], [0.7, 0.11], [0, 0.11]], paint(MINT, 0.4)), 0, 0.72, 0, g);
  const b = new THREE.Group(); put(b, 0, 1.12, 0.12, g, -0.7, 0, -0.1); put(box(0.8, 0.96, 0.16, paint('#fffdf4', 0.1), 0.03), 0.02, 0, 0, b); put(box(0.86, 1.02, 0.05, paint(LILAC, 0.5), 0.04), 0, 0, 0.09, b); put(box(0.86, 1.02, 0.05, paint(LILAC, 0.5), 0.04), 0, 0, -0.09, b); put(heart(0.42, paint(ROSE, 0.7), 0.05), 0, 0.04, 0.14, b); put(box(0.2, 0.22, 0.09, gold(), 0.05), 0.42, 0, 0.06, b);
});
export const cushion = () => group((g) => { put(star(1.2, paint(SUN, 0.1), 0.24), 0, 0.2, 0, g, -Math.PI / 2 + 0.32); });

// ---------- the present ----------
const wrap = () => new THREE.MeshPhysicalMaterial({ map: drawn(256, 256, (c, w, h) => { c.fillStyle = '#ff6fa3'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd0e2'; for (const [x, y] of [[64, 64], [192, 192]]) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 15 : 34; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.fill(); } c.fillStyle = '#ffe98f'; for (const [x, y] of [[192, 64], [64, 192]]) { c.beginPath(); c.arc(x, y, 13, 0, 7); c.fill(); } }, [2, 2]), roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.2 });
const satin = () => paint('#ffd23f', 0.75, { metalness: 0.15 });
export const giftbox = () => group((g) => {
  const b = box(3, 2.3, 3, wrap(), 0.08); put(b, 0, 1.15, 0, g); put(box(0.56, 2.32, 3.05, satin(), 0.03), 0, 1.15, 0, g); put(box(3.05, 2.32, 0.56, satin(), 0.03), 0, 1.15, 0, g);
  put(box(2.8, 0.06, 2.8, paint('#7a2450', 0.05), 0.02), 0, 2.3, 0, g);
});
export const giftlid = () => group((g) => {
  put(box(3.3, 0.62, 3.3, wrap(), 0.1), 0, 0, 0, g); put(box(0.58, 0.65, 3.35, satin(), 0.04), 0, 0, 0, g); put(box(3.35, 0.65, 0.58, satin(), 0.04), 0, 0, 0, g);
  for (const s of [-1, 1]) {
    for (const [rz, k] of [[0.55, 1], [0.05, 0.86]]) { const shape = new THREE.Shape(); shape.moveTo(0, 0); shape.bezierCurveTo(0.5, 0.75, 1.5, 0.8, 1.55, 0.1); shape.bezierCurveTo(1.5, -0.55, 0.5, -0.45, 0, 0); const hole = new THREE.Path(); hole.moveTo(0.42, 0.06); hole.bezierCurveTo(0.7, 0.4, 1.22, 0.45, 1.25, 0.1); hole.bezierCurveTo(1.2, -0.25, 0.7, -0.2, 0.42, 0.06); shape.holes.push(hole); const e = new THREE.ExtrudeGeometry(shape, { depth: 0.4, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 6, curveSegments: 26 }); e.translate(0, 0, -0.2); const m = new THREE.Mesh(e, satin()); m.scale.set(s * k, k, k); if (s < 0) m.material = paint('#ffd23f', 0.75, { metalness: 0.15, side: THREE.DoubleSide }); put(m, 0, 0.42, 0, g, 0, s * -0.25, s * rz); }
    put(slab([[0, 0], [0.3, 0.05], [0.55, -1.0], [0.25, -0.85], [-0.02, -1.1]], 0.06, 0.03, satin()), s * 0.55, 0.32, 1.1, g, -1.15, 0, s * 0.45);
  }
  put(ball(0.33, satin(), 1, 0.85, 1), 0, 0.5, 0.1, g);
});

// Two more friends, the same size as Floofers so they can stand in the same place.
function pal(g, { fur, pale, dark, arms, mood, head }) {
  put(turned([[0, 0], [0.42, 0.03], [0.56, 0.3], [0.5, 0.68], [0.34, 1.0], [0.2, 1.12], [0, 1.14]], fur), 0, 0.02, 0, g);
  put(ball(0.4, pale, 1, 1.12, 0.6), 0, 0.46, 0.33, g);
  for (const s of [-1, 1]) {
    put(ball(0.22, fur, 1, 0.85, 1.35), s * 0.36, 0.17, 0.4, g);
    const arm = new THREE.Group();
    if (arms === 'up') put(arm, s * 0.4, 0.96, 0.12, g, -0.35, 0, s * 2.25); else put(arm, s * 0.38, 0.92, 0.2, g, -0.75, 0, s * 0.32);
    put(pill(0.125, 0.3, fur), 0, -0.2, 0, arm); put(ball(0.14, pale, 1, 0.8, 1), 0, -0.4, 0, arm);
  }
  const h = new THREE.Group(); put(h, 0, 1.6, 0.08, g); head(h);
  return h;
}
function eye(e, mood, r = 0.14) {
  const lash = paint('#4a2a55', 0.6), white = new THREE.MeshBasicMaterial({ color: '#fff' });
  if (mood === 'sleep' || mood === 'happy') { put(ring(r * 0.9, 0.028, lash, Math.PI), 0, mood === 'sleep' ? 0.03 : -0.05, 0.05, e, 0, 0, mood === 'sleep' ? Math.PI : 0); return; }
  const k = mood === 'wow' ? 1.14 : 1;
  put(ball(r * k, paint('#33204a', 0.95), 1, 1.25, 0.5), 0, 0, 0, e); put(ball(r * 0.38, white, 1, 1.15, 0.4), -0.04, 0.07, 0.065 * k, e); put(ball(r * 0.18, white, 1, 1, 0.4), 0.045, -0.05, 0.075 * k, e);
}
function mouth(h, mood, y, z) {
  const line = paint('#4a2a55', 0.6);
  if (mood === 'wow') put(ball(0.07, paint('#b13a66', 0.5), 1, 1.15, 0.4), 0, y - 0.04, z, h);
  else if (mood === 'happy') { const m = new THREE.Shape(); m.absarc(0, 0, 0.125, Math.PI, 0, false); m.closePath(); put(new THREE.Mesh(new THREE.ExtrudeGeometry(m, { depth: 0.03, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012 }), paint('#b13a66', 0.5)), 0, y, z - 0.02, h, -0.1); }
  else put(ring(0.08, 0.018, line, Math.PI), 0, y, z, h, 0.1, 0, Math.PI);
}
export const kitty = (mood = 'smile', arms = 'down') => group((g) => {
  const fur = paint('#ffb866', 0.3), pale = paint('#fff3e0', 0.25), dark = paint('#e8903f', 0.3);
  put(lock([[0.3, 0.25, -0.4], [0.85, 0.3, -0.4], [1.0, 0.8, -0.35], [0.8, 1.15, -0.3]], 0.13, 0.1, dark), 0, 0, 0, g);
  pal(g, { fur, pale, dark, arms, mood, head: (h) => {
    put(ball(0.66, fur, 1.1, 0.94, 0.92), 0, 0, 0, h); put(ball(0.3, pale, 1.25, 0.72, 0.7), 0, -0.24, 0.42, h);
    for (const s of [-1, 1]) {
      put(cone(0.25, 0.46, fur, 0.04), s * 0.42, 0.66, 0, h, 0, 0, -s * 0.32); put(cone(0.15, 0.3, paint(PINK), 0.03), s * 0.41, 0.63, 0.12, h, 0, 0, -s * 0.32);
      const e = new THREE.Group(); put(e, s * 0.28, 0.04, 0.54, h, 0, s * 0.42); eye(e, mood);
      put(ball(0.11, paint('#ff8db4', 0.1), 1.15, 0.7, 0.25), s * 0.48, -0.17, 0.42, h, 0.1, s * 0.75);
    }
    for (const s of [-1, 0, 1]) put(pill(0.04, 0.16, dark), s * 0.16, 0.52, 0.34, h, -0.7);
    put(ball(0.055, paint('#ff6f96', 0.6), 1.3, 0.8, 0.8), 0, -0.13, 0.645, h); mouth(h, mood, -0.25, 0.64);
  } });
  put(ring(0.3, 0.06, paint('#ff6f9f', 0.5)), 0, 1.08, 0.04, g, Math.PI / 2); put(ball(0.1, gold()), 0, 1.0, 0.36, g);
});
export const chammy = (mood = 'smile', arms = 'down') => group((g) => {
  const fur = paint('#8fe45a', 0.55), pale = paint('#e4ffc9', 0.4), dark = paint('#54c23a', 0.5);
  put(tube([[0.35, 0.22, -0.4], [0.8, 0.28, -0.4], [1.05, 0.62, -0.38], [0.86, 0.94, -0.36], [0.62, 0.78, -0.34], [0.76, 0.6, -0.32]], 0.1, dark), 0, 0, 0, g);
  pal(g, { fur, pale, dark, arms, mood, head: (h) => {
    put(ball(0.62, fur, 1.12, 0.88, 0.94), 0, -0.04, 0, h); put(lock([[0, 0.38, -0.42], [0, 0.78, -0.24], [0, 0.72, 0.1]], 0.24, 0.1, dark), 0, 0, 0, h);
    for (const s of [-1, 1]) {
      const e = new THREE.Group(); put(e, s * 0.44, 0.26, 0.3, h, 0, s * 0.12); put(ball(0.29, fur), 0, 0, 0, e);
      if (mood === 'sleep' || mood === 'happy') { const k = new THREE.Group(); put(k, 0, 0, 0.26, e); eye(k, mood, 0.15); }
      else { put(ball(0.235, paint('#fff', 0.7)), 0, 0.01, 0.1, e); put(ball(mood === 'wow' ? 0.15 : 0.13, paint('#33204a', 0.95), 1, 1.1, 0.5), -s * 0.03, 0.0, 0.29, e); put(ball(0.048, new THREE.MeshBasicMaterial({ color: '#fff' }), 1, 1, 0.5), -0.06, 0.06, 0.35, e); }
      put(ball(0.12, paint('#ff9fbd', 0.1), 1.15, 0.7, 0.25), s * 0.5, -0.22, 0.4, h, 0.1, s * 0.75);
    }
    mouth(h, mood, -0.2, 0.575);
    for (const [x, y, c] of [[-0.12, 0.42, SUN], [0.13, 0.38, ROSE], [0, 0.28, SKY]]) put(ball(0.065, paint(c, 0.6), 1, 1, 0.5), x, y, 0.42, h);
  } });
  for (const [x, y, c] of [[-0.42, 0.62, SUN], [0.44, 0.5, SKY], [-0.47, 0.34, ROSE]]) put(ball(0.075, paint(c, 0.6), 1, 1, 0.6), x, y, 0.3, g);
});
