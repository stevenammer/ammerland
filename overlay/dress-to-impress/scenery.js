// The dressing room, the runway show, theme decorations and confetti. All shapes are made in code.
import { THREE, V, ball, box, cyl, cone, torus, lathe, limb, sweep, move, starShape, heartShape, collector, cloth, sheet, merge, paintStar, paintHeart } from './kit3d.js';

const L = window.DressLogic;
const PI = Math.PI;
// Carpet and drapes for each show.
const DRESSING = {
  'Unicorn Party': ['#e85aa8', '#8d5bd0'], 'Beach Day': ['#19b4ae', '#ff7a59'], 'Winter Wonderland': ['#5b8fe6', '#3d5fb8'], "Nova's Dog Park": ['#f08a3c', '#2f8f6b'],
  'Princess Party': ['#d94a93', '#b7337c'], Superhero: ['#e2424f', '#2f4fb5'], 'Space Explorer': ['#6c55d9', '#47308f'],
};
const CANDY = ['#ff6fae', '#ffd93d', '#4dabf7', '#6bd36b', '#c77dff', '#ff9f43', '#2ec4b6', '#ffffff'];
const rand = (i) => { const x = Math.sin(i * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };

export function lights(scene) {
  scene.add(new THREE.HemisphereLight('#fffaf4', '#d3a6bf', 0.7));
  // a warm key from the front and a bright edge from behind, the way a photo studio does it
  const key = new THREE.DirectionalLight('#ffeedb', 0.62);
  key.position.set(2, 3.4, 3.6);
  const back = new THREE.DirectionalLight('#bfa6ff', 0.62);
  back.position.set(-3, 2.6, -2.2);
  scene.add(key, back);
}
function blob(bag, r, opacity = 0.42) {
  const tex = bag.canvasTexture(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 2, 32, 32, 32);
    g.addColorStop(0, `rgba(40,10,50,${opacity})`); g.addColorStop(1, 'rgba(40,10,50,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  });
  const m = new THREE.Mesh(bag.keep(new THREE.PlaneGeometry(r * 2, r * 2)), bag.keep(new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })));
  m.rotation.x = -PI / 2; m.position.y = 0.004; m.renderOrder = 1;
  return m;
}
const group = (at) => { const g = new THREE.Group(); if (at) { g.position.copy(at); g.userData.at = at; } return g; };

// ---------- theme decorations, each a small model ----------
// Every maker adds shapes around (0,0,0); `put` places a copy.
function makers(bag) {
  const m = (c, o) => bag.mat(c, o);
  const glow = (c) => m(c, { glow: 0.55 });
  return {
    star: (add, p, c = '#ffd93d') => add(p, glow(c), starShape(0.28, 0.08, 0, 0, 0)),
    heart: (add, p, c = '#ff6fae') => add(p, m(c, { shine: 50, glow: 0.2 }), heartShape(0.22, 0.1, 0, 0, 0)),
    balloon: (add, p, c) => add(p, m(c, { shine: 70, glow: 0.12 }), ball(0.26, 0, 0, 0, 1, 1.18, 1, 14, 11), cone(0.05, 0.08, 0, -0.33, 0), limb([0, -0.36, 0], [0.04, -1.1, 0], 0.006, 0.006, { seg: 4, caps: false })),
    cloud: (add, p) => { for (const [x, y, r] of [[0, 0.08, 0.34], [-0.36, -0.04, 0.24], [0.36, -0.03, 0.26], [0.12, -0.08, 0.28]]) add(p, m('#ffffff', { glow: 0.25 }), ball(r, x, y, 0, 1, 0.85, 0.7, 12, 9)); },
    rainbow: (add, p) => ['#ff5f7e', '#ff9f43', '#ffd93d', '#63d471', '#4dabf7', '#a06cf0'].forEach((c, i) => add(p, glow(c), torus(2.5 - i * 0.14, 0.072, 0, 0, i * 0.002, 0, 0, 0, PI, 40))),
    palm: (add, p) => {
      add(p, m('#a8733f'), sweep([[0, 0, 0], [0.12, 0.8, 0], [0.05, 1.55, 0], [-0.12, 2.1, 0]], (t) => 0.13 - t * 0.05, { seg: 10 }));
      for (let i = 0; i < 7; i++) { const a = (i / 7) * PI * 2; add(p, m(i % 2 ? '#35a35b' : '#4cc06c', { side: 1 }), sweep([[-0.12, 2.1, 0], [-0.12 + Math.cos(a) * 0.5, 2.35, Math.sin(a) * 0.5], [-0.12 + Math.cos(a) * 1.05, 1.92, Math.sin(a) * 1.05]], (t) => 0.02 + 0.13 * Math.sin(PI * t), { seg: 10, round: 5 })); }
      add(p, m('#7a4a22'), ball(0.1, 0, 2.02, 0.08), ball(0.1, -0.2, 2.0, 0.06));
    },
    beachball: (add, p) => CANDY.slice(0, 6).forEach((c, i) => add(p, m(c, { shine: 60 }), move(new THREE.SphereGeometry(0.3, 6, 12, (i * PI) / 3, PI / 3), 0, 0.3, 0))),
    sun: (add, p) => { add(p, glow('#ffe14d'), ball(0.62, 0, 0, 0, 1, 1, 0.4, 24, 16)); for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; add(p, glow('#ffb23d'), move(new THREE.ConeGeometry(0.11, 0.34, 6), Math.cos(a) * 0.86, Math.sin(a) * 0.86, 0, 0, 0, a - PI / 2)); } },
    pine: (add, p) => {
      add(p, m('#7a5233'), cyl(0.09, 0.12, 0.3, 0, 0.15, 0, 7));
      for (let i = 0; i < 3; i++) add(p, m('#2f8a68'), cone(0.62 - i * 0.14, 0.7, 0, 0.6 + i * 0.4, 0, 9)), add(p, m('#ffffff', { glow: 0.2 }), cone(0.26 - i * 0.04, 0.24, 0, 0.86 + i * 0.4, 0, 9));
      add(p, glow('#ffd93d'), starShape(0.14, 0.05, 0, 1.8, 0));
    },
    snowman: (add, p) => {
      const white = m('#ffffff', { glow: 0.15 });
      add(p, white, ball(0.34, 0, 0.3, 0), ball(0.25, 0, 0.75, 0), ball(0.18, 0, 1.1, 0));
      add(p, m('#2b2233'), ball(0.025, -0.06, 1.15, 0.165), ball(0.025, 0.06, 1.15, 0.165), ball(0.028, 0, 0.78, 0.25), ball(0.028, 0, 0.66, 0.245), cyl(0.12, 0.12, 0.17, 0, 1.33, 0), cyl(0.19, 0.19, 0.02, 0, 1.25, 0));
      add(p, m('#ff8a2b'), cone(0.035, 0.16, 0, 1.09, 0.23, 7, PI / 2));
      add(p, m('#e5484d'), torus(0.17, 0.045, 0, 0.94, 0, PI / 2), box(0.08, 0.3, 0.05, 0.11, 0.8, 0.19, -0.25, 0, 0.1));
    },
    tree: (add, p) => { add(p, m('#8a5a35'), cyl(0.09, 0.13, 0.8, 0, 0.4, 0, 8)); for (const [x, y, r] of [[0, 1.3, 0.56], [-0.32, 1.02, 0.36], [0.34, 1.05, 0.38], [0.08, 1.68, 0.36]]) add(p, m('#57b85c'), ball(r, x, y, 0, 1, 0.95, 1, 11, 8)); for (const [x, y] of [[-0.2, 1.4], [0.3, 1.2], [0.1, 1.75]]) add(p, m('#ff5d73'), ball(0.055, x, y, 0.52)); },
    fence: (add, p) => { for (let i = -3; i <= 3; i++) add(p, m('#fffaf0'), box(0.11, 0.55, 0.05, i * 0.24, 0.28, 0), cone(0.078, 0.11, i * 0.24, 0.6, 0, 4, 0, PI / 4)); add(p, m('#fffaf0'), box(1.6, 0.07, 0.03, 0, 0.18, 0), box(1.6, 0.07, 0.03, 0, 0.42, 0)); },
    bone: (add, p) => { const w = m('#fff6e2', { glow: 0.3 }); add(p, w, limb([-0.2, 0, 0], [0.2, 0, 0], 0.055, 0.055)); for (const x of [-0.23, 0.23]) for (const y of [-0.06, 0.06]) add(p, w, ball(0.082, x, y, 0)); },
    pup: (add, p) => {
      const fur = m('#e2a35c'), cream = m('#fff0d6'), ink = m('#2b2233', { shine: 40 });
      add(p, fur, ball(0.3, 0, 0.34, -0.05, 0.9, 1.05, 1.05), ball(0.27, 0, 0.78, 0.12), limb([-0.14, 0.3, 0.2], [-0.14, 0.05, 0.25], 0.08, 0.07), limb([0.14, 0.3, 0.2], [0.14, 0.05, 0.25], 0.08, 0.07), sweep([[0, 0.25, -0.33], [0.04, 0.45, -0.52], [0.1, 0.68, -0.5]], (t) => 0.07 - t * 0.04, { seg: 8 }));
      add(p, cream, ball(0.14, 0, 0.72, 0.34, 1.05, 0.8, 0.9), ball(0.18, 0, 0.34, 0.17, 0.9, 1.1, 0.7));
      add(p, m('#a8683a'), ball(0.13, -0.24, 0.82, 0.08, 0.55, 1.35, 0.9), ball(0.13, 0.24, 0.82, 0.08, 0.55, 1.35, 0.9));
      add(p, ink, ball(0.035, -0.09, 0.85, 0.36), ball(0.035, 0.09, 0.85, 0.36), ball(0.045, 0, 0.76, 0.47, 1.2, 0.9, 1));
      add(p, m('#ff7d94'), ball(0.035, 0, 0.66, 0.44, 0.9, 1.3, 0.6));
      add(p, m('#e5484d'), torus(0.2, 0.035, 0, 0.6, 0.1, PI / 2));
    },
    tower: (add, p) => {
      add(p, m('#f4d7ee'), cyl(0.42, 0.48, 2.2, 0, 1.1, 0, 14));
      add(p, m('#8e4fc0', { shine: 30 }), cone(0.6, 1.0, 0, 2.7, 0, 14));
      add(p, glow('#ffe57a'), box(0.16, 0.3, 0.06, -0.13, 1.6, 0.42), box(0.16, 0.3, 0.06, 0.16, 1.05, 0.44));
      add(p, m('#ffc747', { shine: 60 }), cyl(0.012, 0.012, 0.4, 0, 3.38, 0, 5), box(0.28, 0.17, 0.02, 0.14, 3.48, 0), torus(0.45, 0.045, 0, 2.2, 0, PI / 2));
    },
    building: (add, p, c, h = 2.4) => {
      add(p, m('#2c3566'), box(0.8, h, 0.5, 0, h / 2, 0));
      for (let y = 0.3; y < h - 0.2; y += 0.36) for (let x = -0.22; x <= 0.23; x += 0.22) add(p, rand(x * 9 + y * 7 + h) > 0.3 ? glow('#ffd966') : m('#4a5590'), box(0.11, 0.17, 0.02, x, y, 0.26));
    },
    planet: (add, p, c = '#ff9f6b') => { add(p, m(c, { glow: 0.25 }), ball(0.55, 0, 0, 0, 1, 1, 1, 22, 16)); add(p, m('#ffe9a8', { glow: 0.45 }), move(new THREE.TorusGeometry(0.88, 0.055, 4, 36), 0, 0, 0, 1.25, 0.3, 0)); add(p, m('#e0745a'), ball(0.13, -0.2, 0.16, 0.45, 1, 1, 0.5)); },
    rocket: (add, p) => {
      add(p, m('#f4f4fa', { shine: 70 }), lathe([[0.12, 0], [0.26, 0.2], [0.27, 0.6], [0.2, 0.92], [0.02, 1.2]], { seg: 16 }));
      add(p, m('#e5484d', { shine: 50 }), cone(0.13, 0.28, 0, 1.13, 0, 12));
      for (let i = 0; i < 3; i++) { const a = (i / 3) * PI * 2; add(p, m('#e5484d'), move(new THREE.ConeGeometry(0.13, 0.42, 3), Math.sin(a) * 0.27, 0.16, Math.cos(a) * 0.27, 0, a, 0)); }
      add(p, glow('#7cf0ff'), ball(0.1, 0, 0.66, 0.24, 1, 1, 0.45));
      add(p, glow('#ffb23d'), cone(0.12, 0.45, 0, -0.22, 0, 10, PI));
    },
  };
}

// Where the decorations go for each theme: [maker, x, y, z, size, colour, extra].
const sides = (name, zs, x, y, size, extra = []) => zs.flatMap((z, i) => [[name, -x - (i % 2) * 0.5, y, z, size, ...extra], [name, x + ((i + 1) % 2) * 0.5, y, z - 0.4, size, ...extra]]);
const PLACES = {
  'Unicorn Party': [['rainbow', 0, 0.2, -10, 1.5], ['cloud', -3.6, 0.5, -9.5, 1.3], ['cloud', 3.6, 0.5, -9.5, 1.3], ['cloud', -2.8, 3.4, -7, 0.9], ['cloud', 3, 3.8, -8, 0.8], ...[0, 1, 2, 3, 4, 5].map((i) => ['balloon', (i % 2 ? 1 : -1) * (2.1 + (i % 3) * 0.35), 1.7 + (i % 3) * 0.35, -1.5 - i * 1.1, 1, CANDY[i]]), ...sides('heart', [-3, -6], 2.6, 0.8, 1.2)],
  'Beach Day': [['sun', -2.6, 4.2, -10, 1.2], ...sides('palm', [-2.5, -5.5, -8.5], 2.7, -0.3, 1.15), ['beachball', -1.9, -0.3, -1.2, 1], ['beachball', 2.1, -0.3, -3.8, 0.8], ['cloud', 2.8, 4, -10, 1], ['cloud', 0.8, 5, -11, 0.7]],
  'Winter Wonderland': [...sides('pine', [-2, -4.2, -6.4, -8.6], 2.4, -0.3, 1.15), ['snowman', -2, -0.3, -0.9, 0.9], ['snowman', 2.2, -0.3, -5, 1], ['pine', -1.4, -0.3, -10.5, 1.5], ['pine', 1.6, -0.3, -10.8, 1.8], ['cloud', 0, 4.8, -10, 1.3]],
  "Nova's Dog Park": [...sides('tree', [-3, -6.2, -9], 2.9, -0.3, 1.15), ...sides('fence', [-1.6, -4.6], 2.2, -0.3, 0.9), ['pup', -1.6, -0.3, 0.1, 0.85], ['pup', 1.9, -0.3, -2.8, 0.8], ['bone', -2.4, 1.9, -3, 0.9], ['bone', 2.6, 2.4, -5, 1], ['cloud', -2.4, 4.4, -10, 1.1], ['sun', 3, 4.6, -10.5, 0.7]],
  'Princess Party': [['tower', -1.9, -0.3, -10.5, 1.35], ['tower', 1.9, -0.3, -10.5, 1.35], ['tower', 0, -0.9, -11.5, 1.7], ...sides('tower', [-6.5], 3.4, -0.3, 0.85), ...sides('heart', [-2, -4.4], 2.3, 1.7, 1), ...sides('star', [-3.2, -5.6], 2.6, 2.6, 0.8)],
  Superhero: [...[-4.4, -3.3, -2.2, -1.1, 0, 1.1, 2.2, 3.3, 4.4].map((x, i) => ['building', x, -0.3, -10.5 - (i % 2), 1, null, 1.6 + rand(i) * 2]), ...sides('building', [-4, -7], 3.6, -0.3, 0.8), ...sides('star', [-2, -4.5], 2.3, 2.2, 0.9)],
  'Space Explorer': [['planet', 2.2, 3.5, -10, 1.3], ['planet', -2.8, 2, -9, 0.8, '#6bd3ff'], ['planet', -0.8, 5, -11, 0.5, '#c77dff'], ['rocket', -2.3, 0.7, -4, 1.1], ['rocket', 2.5, 1.6, -6.5, 0.9], ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => ['star', (i % 2 ? 1 : -1) * (1.6 + rand(i) * 2.6), 0.8 + rand(i + 9) * 3.6, -2 - rand(i + 4) * 7, 0.45])],
};
const FLOATERS = { balloon: 1, star: 1, heart: 1, cloud: 1, bone: 1, planet: 1, rocket: 1 };

// ---------- the runway ----------
export function makeRunway(bag, themeName) {
  const theme = L.THEMES[themeName];
  const scene = new THREE.Scene();
  lights(scene);
  const night = ['Superhero', 'Space Explorer'].includes(themeName);
  const ground = themeName === 'Superhero' ? '#232a4a' : themeName === 'Space Explorer' ? '#4a4468' : theme.floor;

  // sky: a big dome shading from dark at the top to pale at the horizon
  const dome = bag.keep(new THREE.SphereGeometry(30, 24, 16));
  const colors = new Float32Array(dome.attributes.position.count * 3);
  const high = new THREE.Color(L.darken(theme.backdrop, night ? 0.1 : 0.18)), low = new THREE.Color(night ? L.lighten(theme.backdrop, 0.3) : L.lighten(theme.backdrop, 0.55)), c = new THREE.Color();
  for (let i = 0; i < dome.attributes.position.count; i++) {
    c.copy(low).lerp(high, Math.min(1, Math.max(0, dome.attributes.position.getY(i) / 13)));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  dome.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  scene.add(new THREE.Mesh(dome, bag.keep(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }))));

  const fixed = group(), made = collector(bag);
  scene.add(fixed);
  const floor = new THREE.Mesh(bag.keep(new THREE.CircleGeometry(20, 40)), bag.mat(ground));
  floor.rotation.x = -PI / 2; floor.position.y = -0.3; fixed.add(floor);

  // catwalk
  const trim = bag.mat(theme.trim, { glow: 0.25, shine: 60 });
  made.add(fixed, bag.mat('#f4eefc', { shine: 60 }), box(2.0, 0.3, 11.2, 0, -0.16, -3.6));
  made.add(fixed, bag.mat(DRESSING[themeName][0], { shine: 25 }), box(1.14, 0.02, 11.2, 0, -0.004, -3.6));
  for (const x of [-0.6, 0.6, -1.0, 1.0]) made.add(fixed, trim, box(0.05, 0.04, 11.2, x, 0.0, -3.6));
  made.add(fixed, trim, box(2.05, 0.06, 0.06, 0, -0.02, 2.0));
  // the arch she walks out of, with drapes at the sides
  const velvet = bag.mat(DRESSING[themeName][1], { shine: 30, side: 1 });
  for (const s of [-1, 1]) {
    const drape = new THREE.PlaneGeometry(2.1, 3.9, 32, 10), p = drape.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      const tie = Math.exp(-((y + 0.7) ** 2) * 2.2);
      p.setXYZ(i, x * (1 - 0.45 * tie) + s * 0.5 * tie, y, Math.sin(x * 15) * 0.11);
    }
    drape.computeVertexNormals();
    made.add(fixed, velvet, drape.translate(s * 2.45, 1.65, -8.4));
    made.add(fixed, trim, torus(0.34, 0.05, s * 3.0, 0.95, -8.25, 0.2), cyl(0.09, 0.11, 3.9, s * 1.35, 1.65, -8.35, 12), ball(0.16, s * 1.35, 3.66, -8.35));
  }
  made.add(fixed, trim, torus(1.35, 0.09, 0, 3.6, -8.35, 0, 0, 0, PI, 40), starShape(0.34, 0.14, 0, 5.05, -8.3));

  // decorations
  const make = makers(bag);
  const floating = [];
  PLACES[themeName].forEach(([name, x, y, z, size, colour, extra], i) => {
    const g = group();
    g.position.set(x, y, z); g.scale.setScalar(size); scene.add(g);
    const one = collector(bag);
    make[name](one.add, g, colour || undefined, extra);
    g.userData.at = null;
    one.build();
    if (FLOATERS[name]) floating.push({ g, y, phase: i * 1.3, spin: name === 'star' || name === 'heart' });
  });
  made.build();

  // chasing lights along both edges
  const bulbs = new THREE.InstancedMesh(bag.keep(new THREE.SphereGeometry(0.055, 8, 6)), bag.keep(new THREE.MeshBasicMaterial({ color: '#ffffff' })), 44);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 44; i++) {
    dummy.position.set(i % 2 ? 1.0 : -1.0, 0.04, 1.9 - Math.floor(i / 2) * 0.47);
    dummy.updateMatrix(); bulbs.setMatrixAt(i, dummy.matrix); bulbs.setColorAt(i, new THREE.Color('#fff'));
  }
  scene.add(bulbs);

  // the crowd: different faces, hair, clothes and things to wave, all turned toward the catwalk
  const HEADS = 36, SKINS = ['#ffd9b8', '#dca070', '#8c5636', '#f5c196', '#b77a4f', '#66402b'], HAIRS = ['#4a2c1d', '#1f1a24', '#c98a3c', '#8c3b24', '#f0d072', '#6b3f8f', '#d9718f'];
  const faceTex = bag.canvasTexture(256, 128, (x) => {
    x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 128);
    for (const k of [-1, 1]) { x.fillStyle = '#ff9a9a'; x.globalAlpha = 0.5; x.beginPath(); x.ellipse(64 + k * 25, 76, 8, 5, 0, 0, 7); x.fill(); x.globalAlpha = 1; x.fillStyle = '#20121c'; x.beginPath(); x.ellipse(64 + k * 14, 62, 4.6, 6.6, 0, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(64 + k * 14 - 1.4, 59.5, 1.7, 0, 7); x.fill(); }
    x.fillStyle = '#8c2a3e'; x.beginPath(); x.arc(64, 74, 8.5, 0.1, PI - 0.1); x.fill();
  });
  const instanced = (geo, material, n) => { const m = new THREE.InstancedMesh(bag.keep(geo), material, n); m.frustumCulled = false; scene.add(m); return m; };
  const plain = bag.mat('#ffffff'), silky = bag.mat('#fdfdfd', { shine: 20 });
  const bodies = instanced(new THREE.LatheGeometry([[0.2, -0.3], [0.2, -0.1], [0.185, 0.08], [0.15, 0.2], [0.05, 0.26], [0, 0.265]].map(([r, y]) => new THREE.Vector2(r, y)), 12), plain, HEADS);
  const heads = instanced(new THREE.SphereGeometry(0.165, 14, 10), bag.mat('#ffffff', { map: faceTex, key: 'crowdface' }), HEADS);
  const cap = (r, down) => new THREE.SphereGeometry(r, 12, 7, 0, PI * 2, 0, PI * down), one = (...g) => merge(g.flat());
  const back = (y0, r) => cloth([[r * 0.9, r * 0.6, y0], [r, r * 0.75, -0.02], [r * 0.9, r * 0.7, 0.08]], { seg: 10, rows: 3, from: 1.5, arc: PI * 2 - 3, lip: 0 });
  const styles = [
    one(cap(0.183, 0.47).rotateX(-0.42)),
    one(cap(0.183, 0.47).rotateX(-0.42), back(-0.3, 0.19)),
    one(cap(0.18, 0.47).rotateX(-0.42), ball(0.085, 0, 0.19, -0.05, 1, 1, 1, 8, 6)),
    one(...[[0, 0.1, -0.03, 0.17], [-0.12, 0.04, -0.05, 0.11], [0.12, 0.04, -0.05, 0.11], [0, -0.03, -0.12, 0.13]].map(([x, y, z, r]) => ball(r, x, y, z, 1, 1, 1, 9, 6))),
  ].map((g) => instanced(g, silky, HEADS / 4));
  const hands = instanced(new THREE.SphereGeometry(0.052, 7, 5), bag.mat('#fbfbfb'), HEADS * 2);
  const shades = instanced(new THREE.CircleGeometry(0.27, 12).rotateX(-PI / 2), bag.keep(new THREE.MeshBasicMaterial({ color: '#2a0f3a', transparent: true, opacity: 0.22, depthWrite: false })), HEADS);
  // paddles with hearts and stars, held up by every fourth fan
  const signTex = bag.canvasTexture(64, 64, (x) => { x.fillStyle = '#fff'; x.beginPath(); x.arc(32, 32, 31, 0, 7); x.fill(); x.fillStyle = '#ff4f94'; paintHeart(x, 32, 33, 19); });
  const signs = instanced(new THREE.PlaneGeometry(0.24, 0.24), bag.keep(new THREE.MeshBasicMaterial({ map: signTex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide })), HEADS / 4);
  const seats = [];
  for (let i = 0; i < HEADS; i++) {
    const side = i % 2 ? 1 : -1, row = Math.floor(i / 18), n = Math.floor((i % 18) / 2);
    const s = { x: side * (1.4 + row * 0.52 + rand(i) * 0.12), z: 0.9 - n * 0.86 - row * 0.4, y: -0.1 + row * 0.18, phase: rand(i + 5) * 6, size: 0.86 + rand(i + 21) * 0.26, turn: -side * (1.0 + rand(i + 31) * 0.4), side };
    seats.push(s);
    bodies.setColorAt(i, new THREE.Color(L.lighten(CANDY[Math.floor(rand(i + 3) * 8)], 0.12)));
    const skin = new THREE.Color(SKINS[Math.floor(rand(i + 11) * 6)]);
    heads.setColorAt(i, skin); hands.setColorAt(i * 2, skin); hands.setColorAt(i * 2 + 1, skin);
    styles[i % 4].setColorAt(Math.floor(i / 4), new THREE.Color(HAIRS[Math.floor(rand(i + 17) * 7)]));
    dummy.position.set(s.x, s.y - 0.29, s.z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); shades.setMatrixAt(i, dummy.matrix);
  }

  // spotlight beams
  const beamTex = bag.canvasTexture(8, 128, (x) => { const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 8, 128); });
  const beamGeo = bag.keep(new THREE.ConeGeometry(0.85, 6, 18, 1, true).translate(0, -3, 0));
  const beams = ['#fff3c0', '#ffb8e2'].map((col, i) => {
    const m = new THREE.Mesh(beamGeo, bag.keep(new THREE.MeshBasicMaterial({ color: col, map: beamTex, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending })));
    m.position.set((i % 2 ? 1 : -1) * 2.2, 5.6, -1.5 - Math.floor(i / 2) * 3.8);
    m.renderOrder = 3; scene.add(m);
    return m;
  });

  // snow or twinkles drifting through the air
  const count = themeName === 'Winter Wonderland' ? 260 : 90;
  const points = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) points.set([(rand(i) - 0.5) * 11, rand(i + 50) * 5, 2 - rand(i + 90) * 11], i * 3);
  const dust = bag.keep(new THREE.BufferGeometry());
  dust.setAttribute('position', new THREE.BufferAttribute(points, 3));
  const dot = bag.canvasTexture(32, 32, (x) => { const g = x.createRadialGradient(16, 16, 1, 16, 16, 15); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); });
  scene.add(new THREE.Points(dust, bag.keep(new THREE.PointsMaterial({ map: dot, size: themeName === 'Winter Wonderland' ? 0.1 : 0.075, transparent: true, depthWrite: false, color: night ? '#cfe0ff' : '#ffffff' }))));

  const shadow = blob(bag, 0.56, 0.55);
  scene.add(shadow);

  // sparkles that wind up around her as she walks, and little camera flashes in the crowd
  const star = bag.canvasTexture(64, 64, (x) => {
    const g = x.createRadialGradient(32, 32, 1, 32, 32, 14);
    g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    x.fillStyle = '#fff'; x.beginPath();
    for (let i = 0; i < 8; i++) x[i ? 'lineTo' : 'moveTo'](32 + Math.cos(i * PI / 4) * (i % 2 ? 4 : 31), 32 + Math.sin(i * PI / 4) * (i % 2 ? 4 : 31));
    x.fill();
  });
  const TRAIL = 34, trail = new Float32Array(TRAIL * 3), trailGeo = bag.keep(new THREE.BufferGeometry());
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trail, 3));
  const sparkles = new THREE.Points(trailGeo, bag.keep(new THREE.PointsMaterial({ map: star, size: 0.11, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: theme.trim })));
  sparkles.frustumCulled = false; scene.add(sparkles);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const flashMat = bag.keep(new THREE.SpriteMaterial({ map: star, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  const flashes = Array.from({ length: calm ? 0 : 5 }, () => { const f = new THREE.Sprite(flashMat); f.visible = false; scene.add(f); return f; });

  const white = new THREE.Color('#ffffff'), hot = new THREE.Color(theme.trim), tint = new THREE.Color();
  function update(t, excite) {
    for (let i = 0; i < 44; i++) bulbs.setColorAt(i, tint.copy(hot).lerp(white, (Math.sin(t * 7 - Math.floor(i / 2) * 0.8) + 1) / 2));
    bulbs.instanceColor.needsUpdate = true;
    seats.forEach((s, i) => {
      const hop = Math.abs(Math.sin(t * (2.5 + excite * 4) + s.phase)) * (0.03 + excite * 0.1), y = s.y + hop, head = y + 0.4 * s.size, up = excite > 0.4 && i % 3 === 0;
      dummy.scale.setScalar(s.size);
      dummy.rotation.set(0, s.turn, Math.sin(t * 2 + s.phase) * 0.08);
      dummy.position.set(s.x, y, s.z); dummy.updateMatrix(); bodies.setMatrixAt(i, dummy.matrix);
      dummy.position.y = head; dummy.updateMatrix(); heads.setMatrixAt(i, dummy.matrix); styles[i % 4].setMatrixAt(Math.floor(i / 4), dummy.matrix);
      const clap = 0.035 + Math.abs(Math.sin(t * (4 + excite * 7) + s.phase)) * 0.07;
      dummy.rotation.set(0, 0, 0);
      for (const k of [0, 1]) {
        dummy.position.set(s.x - s.side * 0.2, head - (up ? -0.06 : 0.27), s.z + 0.06 + (k ? 1 : -1) * (up ? 0.19 : clap)); dummy.updateMatrix();
        hands.setMatrixAt(i * 2 + k, dummy.matrix);
      }
      if (i % 4 === 1) { dummy.scale.setScalar(1); dummy.rotation.set(0, s.turn * 0.45, Math.sin(t * 3 + s.phase) * 0.2); dummy.position.set(s.x - s.side * 0.05, head + 0.32 + hop, s.z); dummy.updateMatrix(); signs.setMatrixAt(Math.floor(i / 4), dummy.matrix); }
    });
    for (const m of [bodies, heads, hands, signs, ...styles]) m.instanceMatrix.needsUpdate = true;
    beams.forEach((b, i) => { b.rotation.z = (i % 2 ? -1 : 1) * (0.32 + Math.sin(t * 0.9 + i) * 0.2); b.rotation.x = Math.sin(t * 0.7 + i * 2) * 0.22; });
    for (const f of floating) { f.g.position.y = f.y + Math.sin(t * 1.3 + f.phase) * 0.12; if (f.spin) f.g.rotation.y = Math.sin(t + f.phase) * 0.7; }
    for (let i = 0; i < count; i++) {
      let y = points[i * 3 + 1] - (themeName === 'Winter Wonderland' ? 0.008 : 0.0016);
      if (y < -0.2) y = 5;
      points[i * 3 + 1] = y;
    }
    dust.attributes.position.needsUpdate = true;
    for (let i = 0; i < TRAIL; i++) {
      const up = (t * 0.24 + i / TRAIL) % 1, a = i * 2.4 + t * 0.9, r = 0.62 - up * 0.2;
      trail.set([Math.cos(a) * r, up * 1.9, shadow.position.z + Math.sin(a) * r], i * 3);
    }
    trailGeo.attributes.position.needsUpdate = true;
    flashes.forEach((f, i) => {
      const beat = t * (0.9 + excite) + i * 0.43, on = beat % 1 < 0.09;
      f.visible = on;
      if (!on) return;
      const s = seats[(Math.floor(beat) * 7 + i * 11) % HEADS];
      f.position.set(s.x, s.y + 0.55, s.z + 0.1);
      f.scale.setScalar(0.25 + (beat % 1) * 3);
    });
  }
  update(0, 0);
  return { scene, shadow, update };
}

// ---------- the judges ----------
// Three made-up animals. Each sits behind the table with a number paddle.
const JUDGE = {
  juno(add, p, m) {
    const fur = m('#f08a3c'), cream = m('#fff3e0'), ink = m('#2b1d2c', { shine: 60 });
    add(p, m('#23908f'), ball(0.27, 0, 0.12, 0, 1, 1.15, 0.8, 16, 12)); add(p, m('#ffd93d'), torus(0.15, 0.05, 0, 0.38, 0.02, PI / 2), box(0.09, 0.24, 0.05, 0.1, 0.24, 0.2, -0.1, 0, 0.15));
    add(p, fur, ball(0.27, 0, 0.66, 0, 1.1, 0.95, 0.95, 20, 14)); add(p, cream, ball(0.15, -0.13, 0.58, 0.14, 1.1, 0.8, 0.8), ball(0.15, 0.13, 0.58, 0.14, 1.1, 0.8, 0.8), cone(0.1, 0.24, 0, 0.6, 0.31, 12, PI / 2 + 0.08));
    for (const s of [-1, 1]) { add(p, fur, cone(0.115, 0.27, s * 0.19, 0.95, -0.02, 12, 0, 0, s * -0.22)); add(p, ink, cone(0.06, 0.1, s * 0.215, 1.04, -0.02, 10, 0, 0, s * -0.22)); add(p, cream, move(new THREE.ConeGeometry(0.06, 0.16, 10), s * 0.185, 0.92, 0.055, 0, 0, s * -0.22, 1, 1, 0.4)); eyes(add, p, m, s * 0.125, 0.72, 0.215, '#2f9b62'); }
    add(p, ink, ball(0.035, 0, 0.625, 0.43));
  },
  plume(add, p, m) {
    const blue = m('#2f6fe0', { shine: 50 }), teal = m('#18b3a4', { shine: 40 });
    for (let i = 0; i < 11; i++) { const a = -1.35 + i * 0.27, r = 0.66 + 0.05 * (i % 2), x = Math.sin(a) * r, y = 0.32 + Math.cos(a) * r; add(p, i % 2 ? teal : m('#3fc46b', { shine: 40 }), move(new THREE.SphereGeometry(0.13, 12, 9), x * 0.72, 0.32 + (y - 0.32) * 0.72, -0.22, 0, 0, -a, 0.75, 2.5, 0.2)); add(p, m('#ffcf3f', { shine: 60 }), move(new THREE.SphereGeometry(0.075, 12, 8), x, y, -0.19, 0, 0, -a, 1, 1.25, 0.2)); add(p, m('#5a2fb8'), move(new THREE.SphereGeometry(0.043, 10, 7), x, y, -0.172, 0, 0, -a, 1, 1.2, 0.2)); }
    add(p, blue, ball(0.24, 0, 0.12, 0, 0.95, 1.2, 0.85, 16, 12), limb([0, 0.25, 0.02], [0, 0.6, 0.04], 0.13, 0.1), ball(0.19, 0, 0.7, 0.05, 1, 1, 0.95, 18, 12));
    add(p, m('#ffb02e', { shine: 50 }), cone(0.055, 0.17, 0, 0.67, 0.28, 10, PI / 2 + 0.2)); add(p, m('#ffffff'), torus(0.13, 0.03, 0, 0.42, 0.03, PI / 2));
    for (const k of [-1, 0, 1]) add(p, blue, limb([k * 0.03, 0.86, 0.03], [k * 0.09, 1.02, 0.01], 0.01, 0.008)), add(p, teal, ball(0.038, k * 0.095, 1.04, 0.01));
    for (const s of [-1, 1]) { add(p, m('#ffffff'), ball(0.062, s * 0.09, 0.725, 0.175, 1, 1.15, 0.6)); eyes(add, p, m, s * 0.088, 0.725, 0.2, '#5a2fb8', 0.8); }
  },
  button(add, p, m) {
    const fur = m('#a8703f'), pale = m('#ecc797'), ink = m('#2b1d2c', { shine: 60 }), red = m('#c93f58');
    add(p, fur, ball(0.3, 0, 0.12, -0.02, 1.05, 1.1, 0.85, 16, 12)); add(p, red, cloth([[0.3, 0.27, -0.16], [0.325, 0.27, 0.1], [0.27, 0.225, 0.34]], { seg: 20, rows: 4, from: 0.28, arc: PI * 2 - 0.56, lip: 0 })); for (const y of [0.05, 0.17, 0.29]) add(p, m('#ffd93d', { shine: 70 }), ball(0.027, 0.115, y, 0.262 - y * 0.12, 1, 1, 0.5));
    add(p, fur, ball(0.29, 0, 0.66, 0, 1.08, 0.95, 0.95, 20, 14)); add(p, pale, ball(0.13, 0, 0.58, 0.225, 1.15, 0.85, 0.8, 14, 10)); add(p, ink, ball(0.042, 0, 0.635, 0.325, 1.2, 0.85, 0.7), torus(0.034, 0.008, -0.034, 0.555, 0.325, 0, 0, PI, PI, 8), torus(0.034, 0.008, 0.034, 0.555, 0.325, 0, 0, PI, PI, 8));
    for (const s of [-1, 1]) { add(p, fur, ball(0.1, s * 0.225, 0.89, -0.03, 1, 1, 0.6)); add(p, pale, ball(0.06, s * 0.225, 0.89, 0.025, 1, 1, 0.4)); eyes(add, p, m, s * 0.115, 0.715, 0.225, '#6b4226', 0.8); add(p, m('#ffd04a', { shine: 80 }), torus(0.08, 0.011, s * 0.115, 0.715, 0.275)); add(p, m('#3b6fd0'), move(new THREE.ConeGeometry(0.06, 0.11, 8), s * 0.06, 0.375, 0.25, 0, 0, s * PI / 2, 1, 1, 0.5)); }
    add(p, m('#3b6fd0'), ball(0.03, 0, 0.375, 0.27)); add(p, m('#ffd04a', { shine: 80 }), limb([-0.035, 0.725, 0.285], [0.035, 0.725, 0.285], 0.009, 0.009));
  },
};
function eyes(add, p, m, x, y, z, color, k = 1) { add(p, m('#2b1d2c', { shine: 80 }), ball(0.046 * k, x, y, z, 1, 1.25, 0.55, 12, 9)); add(p, m(color), ball(0.034 * k, x, y - 0.008, z + 0.012, 1, 1.2, 0.5, 10, 7)); add(p, m('#ffffff', { glow: 0.8 }), ball(0.014 * k, x - 0.014 * k, y + 0.022 * k, z + 0.03 * k, 1, 1, 0.5, 7, 5)); }
export function makeJudge(bag, id) { const g = group(), one = collector(bag); JUDGE[id](one.add, g, (c, o) => bag.mat(c, o)); one.build(); return g; }
export function makeJudges(bag, cards, drapes) {
  const set = group(), made = collector(bag), sitting = [];
  made.add(set, bag.mat(drapes, { shine: 25 }), sheet(96, 2, (i, j) => { const w = Math.sin(i * 1.05); return { p: [-4.2 + (i / 96) * 8.4, 4.6 - j * 3, -0.9 + w * 0.07] }; }));
  made.add(set, bag.mat('#ffffff', { shine: 40 }), box(6, 0.07, 0.62, 0, 0.03, 0.42)); made.add(set, bag.mat('#8d4fc4', { shine: 20 }), sheet(96, 2, (i, j) => { const w = Math.cos(i * 1.1); return { p: [-2.98 + (i / 96) * 5.96, 0.0 - j * 1.5, 0.71 + w * 0.02 * j] }; }));
  cards.forEach((card, i) => {
    const seat = group(), arm = group(), hand = collector(bag); seat.position.set((i - 1) * 0.92, 0.12, 0); set.add(seat);
    const who = makeJudge(bag, card.id); who.scale.setScalar(0.86); seat.add(who);
    arm.position.set(0.27, -0.06, 0.42); seat.add(arm);
    hand.add(arm, bag.mat('#c98a4b'), limb([0, 0, 0], [0, 0.32, 0], 0.017, 0.017)); hand.add(arm, bag.mat(['#ff9f43', '#2ec4b6', '#e8416a'][i], { shine: 40 }), cyl(0.165, 0.165, 0.028, 0, 0.45, 0, 26, false, PI / 2));
    hand.add(arm, bag.mat('#ffffff', { basic: true, key: 'points' + i, map: bag.canvasTexture(128, 128, (x) => { x.fillStyle = '#fffdf6'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#48275f'; x.font = '700 84px Fredoka, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(card.points), 64, 71); }) }), new THREE.CircleGeometry(0.145, 26).translate(0, 0.45, 0.016));
    hand.build(); sitting.push({ who, arm, phase: i * 1.9 });
  });
  made.build();
  // since[i]: seconds since that judge held up a card
  return { set, update(t, since) { sitting.forEach((s, i) => { const k = Math.min(1, Math.max(0, (since[i] ?? -1) / 0.35)), up = 1 - (1 - k) ** 3 * Math.cos(k * 5); s.arm.scale.setScalar(Math.max(0.001, up)); s.arm.visible = k > 0; s.arm.rotation.z = -0.1 + Math.sin(t * 2.4 + s.phase) * 0.05; s.who.rotation.set(0, Math.sin(t * 0.9 + s.phase) * 0.16, Math.sin(t * 1.7 + s.phase) * 0.04); s.who.position.y = Math.abs(Math.sin(t * 3 + s.phase)) * 0.02 + (k > 0 && k < 1 ? 0.05 : 0); }); } };
}
// Where first, second and third stand: [across, height].
export const STEPS = [[0, 0.4], [-0.98, 0.26], [0.98, 0.15]];

// ---------- the dressing room ----------
export function makeRoom(bag, themeName) {
  const theme = L.THEMES[themeName];
  const scene = new THREE.Scene();
  lights(scene);
  const stand = group(), made = collector(bag), shop = group(), night = ['Superhero', 'Space Explorer'].includes(themeName);
  scene.add(stand, shop);
  const wall = L.lighten(theme.color, night ? 0.1 : 0.32), warm = L.lighten(theme.trim, 0.25), [velvet] = [DRESSING[themeName][1]];
  // a round boutique wall with soft panels, lit from the middle
  const paper = bag.canvasTexture(512, 256, (x) => {
    const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, L.darken(wall, 0.2)); g.addColorStop(0.55, wall); g.addColorStop(1, L.lighten(wall, 0.25));
    x.fillStyle = g; x.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 8; i++) { x.fillStyle = 'rgba(255,255,255,.13)'; x.fillRect(i * 64, 0, 32, 190); x.strokeStyle = 'rgba(255,255,255,.4)'; x.lineWidth = 2; x.strokeRect(i * 64 + 6, 200, 52, 44); }
    x.fillStyle = 'rgba(255,255,255,.75)'; x.fillRect(0, 188, 512, 5); x.fillStyle = 'rgba(90,30,90,.14)'; x.fillRect(0, 193, 512, 3);
  });
  paper.repeat.set(2, 1);
  const flat = (map) => bag.keep(new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide }));
  const drum = new THREE.Mesh(bag.keep(new THREE.CylinderGeometry(3.4, 3.4, 4.6, 40, 1, true, PI * 0.5, PI)), flat(paper)); drum.position.set(0, 2.15, 0.9); shop.add(drum);
  const boards = bag.canvasTexture(256, 256, (x) => {
    x.fillStyle = L.lighten(theme.floor, night ? 0.45 : 0.35); x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? 'rgba(255,255,255,.12)' : 'rgba(90,40,90,.05)'; x.fillRect(i * 32, 0, 32, 256); }
    const g = x.createRadialGradient(128, 128, 10, 128, 128, 128); g.addColorStop(0, 'rgba(255,255,255,.6)'); g.addColorStop(0.5, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(70,20,80,.25)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  });
  const ground = new THREE.Mesh(bag.keep(new THREE.CircleGeometry(3.6, 40).rotateX(-PI / 2)), flat(boards)); ground.position.set(0, -0.18, 0.6); shop.add(ground);
  // the big mirror with its ring of bulbs, right behind her
  const glass = bag.canvasTexture(256, 256, (x) => { const g = x.createLinearGradient(0, 0, 256, 256); g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, L.lighten(theme.color, 0.72)); g.addColorStop(1, L.lighten(theme.color, 0.35)); x.fillStyle = g; x.fillRect(0, 0, 256, 256); x.fillStyle = 'rgba(255,255,255,.5)'; x.beginPath(); x.moveTo(40, 256); x.lineTo(150, 0); x.lineTo(190, 0); x.lineTo(80, 256); x.fill(); });
  const mirror = new THREE.Mesh(bag.keep(new THREE.CircleGeometry(1.13, 48)), flat(glass)); mirror.position.set(0, 1.22, -1.75); shop.add(mirror);
  made.add(shop, bag.mat(theme.trim, { shine: 60, glow: 0.12 }), torus(1.17, 0.062, 0, 1.22, -1.74, 0, 0, 0, PI * 2, 56));
  for (let i = 0; i < 20; i++) { const a = (i / 20) * PI * 2; made.add(shop, bag.mat('#fff7dc', { glow: 0.9 }), ball(0.044, Math.sin(a) * 1.17, 1.22 + Math.cos(a) * 1.17, -1.67, 1, 1, 1, 8, 6)); }
  // clothes rails on both sides
  for (const s of [-1, 1]) {
    const metal = bag.mat(warm, { shine: 80 });
    made.add(shop, metal, limb([s * 1.35, 1.62, -1.35], [s * 2.5, 1.62, -0.75], 0.018, 0.018), limb([s * 1.38, 1.62, -1.33], [s * 1.38, -0.16, -1.33], 0.018, 0.018), limb([s * 2.47, 1.62, -0.77], [s * 2.47, -0.16, -0.77], 0.018, 0.018));
    for (let i = 0; i < 6; i++) {
      const k = (i + 0.7) / 6.4, x = s * (1.35 + 1.15 * k), z = -1.35 + 0.6 * k, len = [0.62, 0.95, 0.45, 1.08, 0.7, 0.85][(i + (s > 0 ? 2 : 0)) % 6], c = CANDY[(i * 3 + (s > 0 ? 1 : 4)) % 7];
      const turn = s * -1.05, hung = cloth([[0.2 * (0.7 + len * 0.45), 0.055, 1.5 - len], [0.15, 0.05, 1.5 - len * 0.55], [0.13, 0.045, 1.26], [0.15, 0.04, 1.45], [0.035, 0.03, 1.53]], { seg: 18, rows: 7, fold: (a, q) => { const w = Math.cos(a * 5 + i); return [w * 0.014 * q, w * q]; }, lip: 0 });
      made.add(shop, bag.mat(L.lighten(c, 0.12)), ...hung.map((g) => move(g, x, 0, z, 0, turn, 0)));
      made.add(shop, metal, move(torus(0.026, 0.007, 0, 0, 0, 0, 0, 0, PI * 2, 10), x, 1.585, z, 0, turn, 0));
    }
    // hat boxes and a velvet curtain
    made.add(shop, bag.mat(CANDY[s > 0 ? 4 : 2]), cyl(0.21, 0.21, 0.2, s * 1.72, -0.06, -0.75, 20)); made.add(shop, bag.mat('#ffffff'), cyl(0.225, 0.225, 0.045, s * 1.72, 0.05, -0.75, 20)); made.add(shop, bag.mat(CANDY[s > 0 ? 0 : 5]), cyl(0.15, 0.15, 0.15, s * 1.72, 0.145, -0.75, 18), torus(0.045, 0.014, s * 1.72 - 0.04, 0.25, -0.75), torus(0.045, 0.014, s * 1.72 + 0.04, 0.25, -0.75));
    made.add(shop, bag.mat(velvet, { shine: 20, side: 1 }), sheet(26, 8, (i, j) => { const u = i / 26, v = j / 8, tie = Math.exp(-(((v - 0.62) / 0.2) ** 2)), w = Math.sin(u * 28); return { p: [s * (2.75 - u * 0.95 * (1 - 0.6 * tie)), 3.4 - v * 3.5, -0.62 - u * 0.62 + w * 0.05], tone: 0.86 + 0.14 * w }; }));
  }
  made.add(stand, bag.mat('#ffffff', { shine: 50 }), cyl(0.62, 0.66, 0.09, 0, -0.047, 0, 40));
  made.add(stand, bag.mat(L.darken(theme.color, 0.18), { shine: 40 }), cyl(0.71, 0.75, 0.09, 0, -0.13, 0, 40));
  made.add(stand, bag.mat(theme.trim, { glow: 0.5 }), torus(0.63, 0.016, 0, -0.004, 0, PI / 2, 0, 0, PI * 2, 48));
  // the winners' steps, shown after a show
  const steps = group(); steps.visible = false; scene.add(steps);
  const digit = (n) => bag.mat('#ffffff', { basic: true, key: 'digit' + n, map: bag.canvasTexture(128, 128, (x) => { x.fillStyle = ['#ffcf3f', '#cfd8ea', '#eab07a'][n - 1]; x.fillRect(0, 0, 128, 128); x.fillStyle = '#ffffff90'; x.beginPath(); x.arc(64, 64, 50, 0, 7); x.fill(); x.fillStyle = '#48275f'; x.font = '700 76px Fredoka, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(n), 64, 70); }) });
  STEPS.forEach(([x, h], i) => {
    made.add(steps, bag.mat(['#ffcf3f', '#cfd8ea', '#eab07a'][i], { shine: 50 }), cyl(0.44, 0.47, h + 0.17, x, h / 2 - 0.09, 0, 32));
    made.add(steps, bag.mat('#ffffff', { shine: 40 }), cyl(0.455, 0.455, 0.03, x, h - 0.012, 0, 32));
    if (h > 0.2) made.add(steps, digit(i + 1), new THREE.PlaneGeometry(h * 0.72, h * 0.72).translate(x, h / 2 - 0.03, 0.47));
  });
  made.build();
  const make = makers(bag);
  const names = { 'Unicorn Party': ['balloon', 'star', 'heart', 'cloud'], 'Beach Day': ['sun', 'beachball', 'cloud', 'star'], 'Winter Wonderland': ['star', 'cloud', 'pine', 'snowman'], "Nova's Dog Park": ['bone', 'pup', 'tree', 'cloud'], 'Princess Party': ['heart', 'star', 'balloon', 'tower'], Superhero: ['star', 'building', 'star', 'building'], 'Space Explorer': ['planet', 'rocket', 'star', 'star'] }[themeName];
  const spots = [[-1.12, 2.12, -1.2, 0.5], [1.14, 1.98, -1.2, 0.52], [-0.98, 0.5, -0.9, 0.46], [1.0, 0.35, -0.9, 0.46]];
  const floating = spots.map(([x, y, z, size], i) => {
    const name = names[i], g = group();
    const grounded = ['pine', 'snowman', 'pup', 'tree', 'tower', 'building'].includes(name);
    g.position.set(x, grounded ? -0.12 : y, z);
    g.scale.setScalar(size * ({ tower: 0.55, building: 0.55, tree: 0.85, sun: 0.7, cloud: 0.8, planet: 0.7 }[name] || 1));
    scene.add(g);
    const one = collector(bag);
    make[name](one.add, g, name === 'balloon' ? CANDY[i] : name === 'planet' ? '#6bd3ff' : undefined, 2);
    one.build();
    return { g, y: g.position.y, phase: i * 1.7, grounded };
  });
  const shadow = blob(bag, 0.55);
  scene.add(shadow);
  function update(t) {
    for (const f of floating) if (!f.grounded) { f.g.position.y = f.y + Math.sin(t * 1.4 + f.phase) * 0.06; f.g.rotation.y = Math.sin(t * 0.8 + f.phase) * 0.35; }
  }
  // winners(): the steps replace the round stand. shown(): off while a picture of the room stands in for it.
  let won = false, seen = true;
  const place = () => { shop.visible = seen; steps.visible = seen && won; stand.visible = !won; for (const f of floating) f.g.visible = seen && !(won && f.grounded); };
  return { scene, shadow, update, winners(on) { won = on; place(); }, shown(on) { seen = on; place(); } };
}

// ---------- confetti ----------
export function makeConfetti(bag, count = 220) {
  const mesh = new THREE.InstancedMesh(bag.keep(new THREE.PlaneGeometry(0.075, 0.045)), bag.keep(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), count);
  const bits = [], dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) mesh.setColorAt(i, new THREE.Color(CANDY[i % 7]));
  mesh.visible = false; mesh.frustumCulled = false;
  return {
    mesh,
    burst(x, y, z) {
      mesh.visible = true;
      bits.length = 0;
      for (let i = 0; i < count; i++) {
        const side = i % 2 ? 1 : -1;
        bits.push({ p: V(x + side * 1.2, y - 0.5 + rand(i) * 0.3, z), v: V(-side * rand(i + 1) * 2.2, 1.5 + rand(i + 2) * 3.2, (rand(i + 3) - 0.5) * 1.8), a: rand(i + 4) * 6, s: (rand(i + 5) - 0.5) * 14 });
      }
    },
    update(dt) {
      if (!mesh.visible) return;
      bits.forEach((b, i) => {
        b.v.y -= 3.4 * dt; b.v.multiplyScalar(1 - 1.6 * dt);
        b.v.y = Math.max(b.v.y, -0.6);
        b.p.addScaledVector(b.v, dt); b.a += b.s * dt;
        dummy.position.set(b.p.x + Math.sin(b.a * 0.5) * 0.05, Math.max(0.02, b.p.y), b.p.z);
        dummy.rotation.set(b.a, b.a * 0.7, b.a * 0.4); dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
