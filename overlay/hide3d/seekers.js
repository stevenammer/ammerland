// Each room has its own seeker: a 3D body for the room and a drawn face for the cards.
import * as THREE from './vendor/three.module.js';
import { makeHoot, rimmed } from './critter.js';
import * as art from './art.js';

export const SEEKERS = {
  pantry: { name: 'Hoot', kind: 'owl', voice: 392 },
  studio: { name: 'Pip', kind: 'cat', voice: 660, fur: '#ff9f45', dark: '#d96d1f', belly: '#fff0d6', hat: '#e8484f' },
  market: { name: 'Clover', kind: 'rabbit', voice: 740, fur: '#e9e3f5', dark: '#b7aad8', belly: '#ffffff', hat: '#ffd257' },
  train: { name: 'Biscuit', kind: 'dog', voice: 262, fur: '#d9a066', dark: '#8d5a3b', belly: '#fbe6c4', hat: '#3f86e8' },
  theater: { name: 'Flick', kind: 'bat', voice: 880, fur: '#8a63d2', dark: '#4c2f8f', belly: '#cdb8f5', hat: '#e8484f' },
  lab: { name: 'Bolt', kind: 'robot', voice: 494, fur: '#b9c6dc', dark: '#5a6a8a', belly: '#35d0e0', hat: '#8ee53f' },
  fort: { name: 'Snooze', kind: 'bear', voice: 196, fur: '#b98a63', dark: '#7d563a', belly: '#f3dcbc', hat: '#6a7ff0' },
  cove: { name: 'Wobble', kind: 'octopus', voice: 587, fur: '#ff8f7a', dark: '#e0634f', belly: '#ffd0c4', hat: '#ffd257' },
};

const INK = '#2b1c48';

function makeAnimal(s) {
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
  const fur = lam(s.fur), dark = lam(s.dark), belly = lam(s.belly), hat = lam(s.hat), gold = lam('#ffc23c');
  const white = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: 0x333333 }), ink = new THREE.MeshBasicMaterial({ color: INK });
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = body) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const ball = (r, mat, x, y, z, sx = 1, sy = 1, sz = 1, parent = body) => { const m = add(new THREE.SphereGeometry(r, 20, 14), mat, x, y, z, parent); m.scale.set(sx, sy, sz); return m; };
  const cone = (r, h, mat, x, y, z, turn = 0) => { const m = add(new THREE.ConeGeometry(r, h, 10), mat, x, y, z); m.rotation.z = turn; return m; };
  const tube = (r1, r2, h, mat, x, y, z) => add(new THREE.CylinderGeometry(r1, r2, h, 18), mat, x, y, z);
  const robot = s.kind === 'robot';
  if (robot) {
    add(new THREE.BoxGeometry(1.05, 0.9, 0.8), fur, 0, 0.12, 0);
    add(new THREE.BoxGeometry(0.7, 0.34, 0.6), dark, 0, -0.47, 0);
    ball(0.12, belly, 0, -0.45, 0.32);
  } else {
    ball(0.55, fur, 0, 0, 0, 1, 1.08, 0.92);
    ball(0.38, belly, 0, -0.2, 0.24, 1, 1, 0.8);
  }
  const eyes = [], lids = [];
  for (const d of [-1, 1]) {
    eyes.push(ball(0.17, white, d * 0.2, 0.2, 0.44, 1, 1.1, 0.55));
    eyes.push(ball(0.085, ink, d * 0.18, 0.19, 0.54, 1, 1.15, 0.5));
    eyes.push(ball(0.03, white, d * 0.18 + 0.03, 0.23, 0.6));
    const lid = add(new THREE.TorusGeometry(0.1, 0.022, 6, 14, Math.PI), ink, d * 0.2, 0.18, 0.55);
    lid.visible = false;
    lids.push(lid);
    ball(0.13, robot ? dark : fur, d * 0.22, -0.62, 0.12, 1.1, 0.6, 1.3);
    if (s.kind === 'cat') { cone(0.2, 0.42, fur, d * 0.33, 0.66, 0, -d * 0.4); cone(0.1, 0.24, belly, d * 0.32, 0.64, 0.12, -d * 0.4); }
    if (s.kind === 'rabbit') { ball(0.15, fur, d * 0.2, 0.92, 0, 0.8, 2.7, 0.6).rotation.z = -d * 0.18; ball(0.09, lam('#ff9ac4'), d * 0.2, 0.92, 0.1, 0.7, 3.1, 0.3).rotation.z = -d * 0.18; }
    if (s.kind === 'dog') ball(0.2, dark, d * 0.56, 0.18, 0.05, 0.75, 1.9, 0.6).rotation.z = d * 0.35;
    if (s.kind === 'bear') { ball(0.19, fur, d * 0.38, 0.55, 0, 1, 1, 0.6); ball(0.11, belly, d * 0.38, 0.55, 0.09, 1, 1, 0.5); }
    // A ring of curly arms under a big round head.
    if (s.kind === 'octopus') for (const [x, z, r] of [[0.16, 0.36, 0.16], [0.44, 0.24, 0.17], [0.52, -0.08, 0.16], [0.26, -0.34, 0.15]]) { ball(r, fur, d * x, -0.58, z, 0.9, 1.35, 0.9); ball(r * 0.8, dark, d * (x + 0.1), -0.78, z + 0.05, 1.25, 0.65, 1); }
    if (s.kind === 'bat') cone(0.22, 0.55, fur, d * 0.36, 0.72, 0, -d * 0.35);
  }
  if (robot) {
    add(new THREE.BoxGeometry(0.5, 0.09, 0.05), ink, 0, -0.08, 0.41);
    tube(0.03, 0.03, 0.34, dark, 0, 0.72, 0);
    ball(0.11, hat, 0, 0.93, 0);
    for (const d of [-1, 1]) tube(0.11, 0.11, 0.12, gold, d * 0.58, 0.2, 0).rotation.z = Math.PI / 2;
  } else {
    ball(0.17, belly, 0, -0.04, 0.47, 1.25, 0.85, 0.8);
    ball(0.065, s.kind === 'dog' || s.kind === 'bear' ? ink : lam('#ff6f91'), 0, 0.02, 0.63);
  }
  if (s.kind === 'cat') { tube(0.3, 0.34, 0.13, hat, -0.06, 0.62, 0.02).rotation.z = 0.2; ball(0.06, ink, -0.08, 0.74, 0); }
  if (s.kind === 'rabbit') { tube(0.42, 0.42, 0.05, hat, 0, 0.55, 0.05); tube(0.2, 0.24, 0.16, hat, 0, 0.65, 0); ball(0.2, white, 0, -0.3, -0.5); }
  if (s.kind === 'dog') { tube(0.3, 0.26, 0.2, hat, 0, 0.68, 0); tube(0.34, 0.34, 0.05, ink, 0, 0.57, 0.1); ball(0.06, gold, 0, 0.69, 0.29); }
  // A floppy nightcap with a pompom; a captain's straw hat.
  if (s.kind === 'bear') { tube(0.3, 0.36, 0.14, white, 0, 0.56, 0); const cap = cone(0.3, 0.62, hat, 0.08, 0.86, 0, -0.35); cap.scale.z = 0.9; ball(0.1, white, 0.25, 1.14, 0); }
  if (s.kind === 'octopus') { tube(0.44, 0.44, 0.05, hat, 0, 0.55, 0.02); tube(0.24, 0.27, 0.18, hat, 0, 0.66, 0); tube(0.275, 0.28, 0.06, lam('#e8484f'), 0, 0.6, 0); }
  if (s.kind === 'bat') { tube(0.2, 0.23, 0.22, hat, 0, 0.66, 0); tube(0.235, 0.235, 0.05, gold, 0, 0.6, 0); for (const d of [-1, 1]) cone(0.035, 0.1, white, d * 0.07, -0.19, 0.55, Math.PI); }
  const wings = [-1, 1].map((d) => {
    const pivot = new THREE.Group();
    pivot.position.set(d * 0.48, 0, 0);
    body.add(pivot);
    if (s.kind === 'bat') {
      for (const [x, y, r] of [[0.3, 0.02, 0.3], [0.62, 0.1, 0.24], [0.88, 0.2, 0.16]]) ball(r, dark, d * x, y, -0.1, 1, 0.8, 0.2, pivot);
    } else ball(0.17, robot ? dark : fur, d * 0.12, -0.14, 0.05, 0.75, 1.6, 0.7, pivot);
    return pivot;
  });
  const glass = new THREE.Group();
  add(new THREE.TorusGeometry(0.21, 0.04, 8, 26), gold, 0, 0, 0, glass);
  add(new THREE.CircleGeometry(0.2, 26), new THREE.MeshBasicMaterial({ color: '#bfeaff', transparent: true, opacity: 0.4 }), 0, 0, 0, glass);
  add(new THREE.CylinderGeometry(0.035, 0.045, 0.3, 10), dark, 0, -0.35, 0, glass);
  glass.position.set(0.74, -0.08, 0.45);
  glass.rotation.z = -0.35;
  body.add(glass);
  // tails that swing, and whiskers for the cat
  const tail = new THREE.Group();
  if (s.kind === 'cat' || s.kind === 'dog') {
    tail.position.set(0, -0.3, -0.42);
    const long = s.kind === 'cat';
    [[0, 0.02, -0.12, 0.13], [0.06, 0.12, -0.24, 0.12], [0.13, 0.27, -0.3, 0.11], [0.19, 0.43, -0.3, 0.1]].slice(0, long ? 4 : 3)
      .forEach(([x, y, z, r], i) => ball(r, i === (long ? 3 : 2) ? belly : fur, x, y, z, 1, 1, 1, tail));
    body.add(tail);
  }
  if (s.kind === 'cat') for (const d of [-1, 1]) for (const k of [-1, 0, 1]) add(new THREE.CylinderGeometry(0.007, 0.007, 0.3, 4), white, d * 0.33, -0.05 + k * 0.05, 0.55).rotation.z = Math.PI / 2 + d * k * 0.2;
  rimmed(root);
  root.traverse((o) => { if (o.isMesh && !o.material.transparent) o.castShadow = true; });
  return {
    root,
    update(dt, t, busy) {
      const flap = Math.sin(t * (busy ? 13 : 7)) * (s.kind === 'bat' ? 0.5 : 0.22);
      wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * (0.35 + flap); });
      body.position.y = Math.sin(t * 3) * 0.08;
      const shut = t % 3.4 > 3.26;
      eyes.forEach((e) => { e.visible = !shut; });
      lids.forEach((l) => { l.visible = shut; });
      body.rotation.z = Math.sin(t * (busy ? 2.3 : 0.8)) * (busy ? 0.16 : 0.05);
      tail.rotation.z = Math.sin(t * (s.kind === 'dog' ? 11 : 2.2)) * (s.kind === 'dog' ? 0.4 : 0.25);
      glass.rotation.y = busy ? Math.sin(t * 4) * 0.4 : 0;
    },
  };
}

const made = new Map();
export function finder(id) {
  if (!made.has(id)) made.set(id, id === 'pantry' ? makeHoot() : makeAnimal(SEEKERS[id]));
  return made.get(id);
}

export function face(id, mood = 'peek') {
  const s = SEEKERS[id];
  if (id === 'pantry' || !s) return art.hoot(mood, 'pantry');
  const k = s.kind, line = `stroke="${INK}" stroke-width="4" stroke-linejoin="round"`;
  const both = (f) => f(-1) + f(1);
  const ears = {
    cat: both((d) => `<path d="M${60 + d * 42} 52L${60 + d * 38} 8l${-d * 30} 26z" fill="${s.fur}" ${line}/>`),
    rabbit: both((d) => `<ellipse cx="${60 + d * 18}" cy="24" rx="11" ry="30" transform="rotate(${d * 12} ${60 + d * 18} 24)" fill="${s.fur}" ${line}/>`),
    dog: '',
    bat: both((d) => `<path d="M${60 + d * 40} 56L${60 + d * 42} 4l${-d * 30} 34z" fill="${s.fur}" ${line}/><path d="M${60 + d * 36} 86q${d * 30} -34 ${d * 24} 10q${-d * 8} -10 ${-d * 14} 4q${-d * 2} -10 ${-d * 14} -2z" fill="${s.dark}" ${line}/>`),
    bear: both((d) => `<circle cx="${60 + d * 32}" cy="38" r="14" fill="${s.fur}" ${line}/>`),
    octopus: [22, 41, 60, 79, 98].map((x) => `<path d="M${x} 104q-10 20 4 20t8-14" fill="${s.fur}" ${line}/>`).join(''),
    robot: `<path d="M60 34V14" ${line}/><circle cx="60" cy="12" r="9" fill="${s.hat}" ${line}/>`,
  }[k];
  const head = k === 'robot'
    ? `<rect x="20" y="32" width="80" height="72" rx="16" fill="${s.fur}" ${line}/><rect x="36" y="104" width="48" height="18" rx="6" fill="${s.dark}" ${line}/>`
    : `<ellipse cx="60" cy="76" rx="42" ry="46" fill="${s.fur}" ${line}/><ellipse cx="60" cy="96" rx="24" ry="21" fill="${s.belly}"/>`;
  const shock = mood === 'shock';
  const eye = (x) => `<circle cx="${x}" cy="62" r="${shock ? 15 : 13}" fill="#fff" ${line}/>${mood === 'proud'
    ? `<path d="M${x - 8} 65q8-12 16 0" fill="none" ${line}/>`
    : `<circle cx="${x + 1}" cy="63" r="${shock ? 4 : 7}" fill="${INK}"/><circle cx="${x + 3}" cy="60" r="2.4" fill="#fff"/>`}`;
  const nose = k === 'robot'
    ? `<path d="M44 88h32" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>`
    : `<ellipse cx="60" cy="81" rx="7" ry="5" fill="${k === 'dog' || k === 'bear' ? INK : '#ff6f91'}"/><path d="${shock ? 'M55 96a5 6 0 1 0 10 0a5 6 0 1 0-10 0' : 'M50 90q5 8 10 0q5 8 10 0'}" fill="none" ${line}/>`;
  const flop = k === 'dog' ? both((d) => `<ellipse cx="${60 + d * 44}" cy="68" rx="12" ry="28" transform="rotate(${-d * 16} ${60 + d * 44} 68)" fill="${s.dark}" ${line}/>`) : '';
  const hat = {
    cat: `<path d="M34 36c2-18 46-22 56-8-8 10-42 14-56 8z" fill="${s.hat}" ${line}/>`,
    rabbit: `<path d="M24 42h72" stroke="${s.hat}" stroke-width="9" stroke-linecap="round"/>`,
    dog: `<path d="M38 36V20q22-10 44 0v16z" fill="${s.hat}" ${line}/>`,
    bat: `<path d="M44 34V18q16-6 32 0v16z" fill="${s.hat}" ${line}/>`,
    bear: `<path d="M32 38q28-44 60-22l14 18-24 4z" fill="${s.hat}" ${line}/><circle cx="104" cy="36" r="9" fill="#fff" ${line}/><path d="M32 38h54" stroke="#fff" stroke-width="9" stroke-linecap="round"/>`,
    octopus: `<path d="M22 40h76" stroke="${s.hat}" stroke-width="9" stroke-linecap="round"/><path d="M40 36V18q20-8 40 0v18z" fill="${s.hat}" ${line}/>`,
    robot: '',
  }[k];
  return `<svg viewBox="0 0 120 130" aria-hidden="true">${ears}${head}${eye(42)}${eye(78)}${nose}${flop}${hat}</svg>`;
}
