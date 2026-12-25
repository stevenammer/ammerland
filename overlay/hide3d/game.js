import * as THREE from './vendor/three.module.js';
import { L, PATTERNS, drawPattern, makeBuilder, makeTexture, batch, releasePaint, lookKey } from './kit.js';
import { ROOMS } from './rooms.js';
import { makeDab, POSES, START_LOOK } from './critter.js';
import * as audio from './audio.js';
import * as R from './rules.js';
import * as art from './art.js';
import { SIZES, texel } from './brush.js';
import { PRINTS, inPrint, printNo } from './prints.js';
import { GEAR, starsOf, toggleGear } from './gear.js';
import { makeFloor } from './walk.js';
import * as keep from './keep.js';
import * as act from './acting.js';
import { SEEKERS, finder, face } from './seekers.js';
import { blob } from './kit.js';
import { crawl, letGo, heading, stance } from './crawl.js';
import { makeSight } from './sight.js';
import { makeHunter, standsOut, hidingStars, huntTime, keenness, crewSize, PREP } from './hunt.js';

const { sfx } = audio;
const $ = (s) => document.querySelector(s);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- saved stars and stickers ----------
const SAVE = 'hide3d.v1';
let stored = null;
try { stored = localStorage.getItem(SAVE); } catch (e) { /* storage blocked */ }
const save = R.cleanSave(stored);
// A full or blocked tablet must not stop the result from showing.
const store = () => { try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch (e) { /* keep playing */ } };
const STICKERS = [
  ['first', 'First Clear', 'Finish any round'],
  ['vanish', 'Neon Vanish', 'The seeker gives up'],
  ['three', 'Crown Secured', 'Hide for 3 stars'],
  ['color', 'Prism Prowler', 'Fool every single look'],
  ['eagle', 'Eagle Eyes', 'Find every chameleon'],
  ['quick', 'Rocket Reflex', 'Find all, fast'],
  ['stripe', 'Mirror Trick', '3 stars in stripes'],
  ['dot', 'Crystal Cloak', '3 stars in dots'],
  ['nose', 'Zero Trace', 'Win down on the floor'],
  ['moon', 'Moon Hider', 'Win at Movie Night'],
  ['legend', 'Infinity Loop', 'Stars in every level'],
  ['hall', 'Top of the World', '3 stars in every level'],
  ...R.QUESTS.map((q) => [q.key, q.name, q.goal]),
];
const HIDE_LINES = ['So sneaky! Hoot had no idea.', 'You vanished like magic!', 'Invisible looks good on you.', 'Best spot ever!', 'Poof! Where did you go?'];
const SEEK_LINES = ['Super seeker!', 'Nobody can hide from you!', 'Wow, sharp eyes!', 'You found every single one!', 'Hoot wants your glasses now.'];
const HOOT_LINES = [
  'I can smell hiding. It smells like socks and secrets.', 'Nobody move. Especially you, mysterious statue.', 'I have checked behind the door twice. Third time is the charm.',
  'That pillow just blinked. Pillows should not blink.', 'I am not fooled by furniture. Only mostly fooled.', 'If I were a hider, I would be right here. Wait. I am here.',
  'I heard a giggle. Giggles are basically maps.', 'That shadow has feet. Shadows should not have feet.', 'One chair, two chairs, three… a chair that is breathing?',
  'My seeker senses are tingling. Or my foot fell asleep.', 'I will find you. I have snacks riding on this.', 'That is a very good hiding spot, or a very weird lamp.',
  'I checked the obvious places. Now the sneaky places.', 'Hold still all you want. I have all day and a juice box.', 'Something is too quiet. It might also be me.',
];
const SEEK_TIPS = ['Look for eyes. Eyes are the hardest part to hide.', 'Look for a shape that does not belong.', 'Look slowly once, then fast. You catch different things.'];

// ---------- renderer ----------
const canvas = $('#view');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (e) {
  $('#loading b').textContent = 'This tablet could not start 3D.';
  window.noGL?.();
  throw e;
}
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, 1.6, 0.1, 80);
// Warm sun against cool shade, so every shape in the room has a lit side.
scene.add(new THREE.HemisphereLight(0xfff6ee, 0x7f6ab4, 0.68));
const sun = new THREE.DirectionalLight(0xffe6c0, 0.56);
sun.position.set(-3.5, 9, 7);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -7.5, right: 7.5, top: 8, bottom: -7, near: 1, far: 24 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
sun.shadow.radius = 4;
scene.add(sun);
const beam = new THREE.SpotLight(0xfff2b0, 0, 14, 0.2, 0.55, 1);
scene.add(beam, beam.target);

let owl = finder('pantry'), who = SEEKERS.pantry; // whoever is seeking in this room
owl.root.scale.setScalar(0.85);
scene.add(owl.root);
const named = (text) => text.replaceAll('Hoot', who.name);

// ---------- room ----------
// Slow specks of light drifting in every room, all drawn in one go.
const MOTES = 46;
const motes = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 1, 16, 16, 15);
  r.addColorStop(0, '#fff'); r.addColorStop(0.35, 'rgba(255,255,255,.7)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 32, 32);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MOTES * 3), 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), color: '#fff2b8', size: 0.13, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  points.frustumCulled = false;
  scene.add(points);
  return points;
})();
function drift(t) {
  const at = motes.geometry.attributes.position, p = at.array;
  for (let i = 0; i < MOTES; i++) {
    p[i * 3] = -4.4 + ((i * 3.83) % 8.8) + Math.sin(t * 0.3 + i * 1.7) * 0.5;
    p[i * 3 + 1] = 0.3 + ((t * (0.1 + (i % 4) * 0.03) + i * 0.618) % 4.4);
    p[i * 3 + 2] = -2.8 + ((i * 1.37) % 4.8);
  }
  at.needsUpdate = true;
}
let room = null, roomGroup = null, builder = null;
function loadRoom(index) {
  const next = ROOMS[index];
  if (room === next) return;
  if (roomGroup) {
    scene.remove(roomGroup);
    roomGroup.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) { if (o.parent === inside) o.material.map?.dispose(); o.material.dispose(); }
    });
    releasePaint();
  }
  room = next;
  $('#sky').innerHTML = art.sky(room.id);
  $('#flash').style.background = room.flash;
  scene.remove(owl.root);
  owl = finder(room.id);
  who = SEEKERS[room.id];
  scene.add(owl.root);
  roomGroup = new THREE.Group();
  scene.add(roomGroup);
  builder = makeBuilder(roomGroup);
  room.build(builder);
  floor = null;
  closeRoom();
  roomGroup.updateMatrixWorld(true);
  batch(roomGroup, builder.surfaces);
  document.body.style.background = `linear-gradient(180deg,${room.sky[0]},${room.sky[1]})`;
}

// From the outside a room is an open toy box. From the inside it needs its fourth wall and a ceiling.
let inside = null, floor = null;
function closeRoom() {
  inside = new THREE.Group();
  const [wall, ground] = [builder.surfaces.find((m) => m.position.z === -3.55 && m.position.y === 2.6), builder.surfaces.find((m) => m.position.y === -0.2)].map((m) => m.userData.look);
  const lam = (color) => new THREE.MeshLambertMaterial({ color });
  const flat = (w, h, mat, x, y, z, turn = 0, tip = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.set(tip, turn, 0); inside.add(m); return m; };
  const paper = lam('#ffffff');
  paper.map = makeTexture(wall);
  paper.map.repeat.set(10, 5.2);
  flat(10.2, 5.4, paper, 0, 2.6, 3.52, Math.PI);
  flat(10.2, 7.4, new THREE.MeshBasicMaterial({ color: new THREE.Color(wall.c1).lerp(new THREE.Color('#fff4dc'), 0.45) }), 0, 5.2, 0, 0, Math.PI / 2);
  // A door with a round window, a doormat and a picture of the seeker who lives here.
  const wood = lam(ground.c2), trim = lam('#fff4dc'), glass = new THREE.MeshBasicMaterial({ color: room.sky[0] });
  flat(1.9, 3.5, trim, 0, 1.75, 3.5, Math.PI); flat(1.6, 3.3, wood, 0, 1.65, 3.48, Math.PI);
  for (const [r, m, z] of [[0.5, trim, 3.46], [0.4, glass, 3.44]]) { const c = new THREE.Mesh(new THREE.CircleGeometry(r, 28), m); c.position.set(0, 2.4, z); c.rotation.y = Math.PI; inside.add(c); }
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), lam('#ffc93c')); knob.position.set(0.6, 1.5, 3.42); inside.add(knob);
  for (const [x, c] of [[-3, room.colors[4]], [3, room.colors[5]]]) { flat(1.7, 1.3, trim, x, 2.7, 3.49, Math.PI); flat(1.5, 1.1, lam(c), x, 2.7, 3.47, Math.PI); }
  inside.visible = false;
  roomGroup.add(inside);
}
function floorPlan() {
  const box = new THREE.Box3();
  return (floor ||= makeFloor(builder.surfaces.filter((m) => m.position.y > -2 && Math.abs(m.position.x) < 12).map((m) => { box.setFromObject(m); return { x0: box.min.x, x1: box.max.x, y0: box.min.y, y1: box.max.y, z0: box.min.z, z1: box.max.z }; })));
}

// The room reacts to something: its own movement, a flash and sometimes a rumble.
let stir = null;
function startle(seconds = 1.8) { stir = { t: 0, dur: seconds }; }
function calmRoom() {
  stir = null;
  $('#flash').hidden = true;
  builder.events.forEach((fn) => fn(1));
}
function updateStir(dt) {
  if (!stir) return 0;
  stir.t += dt;
  const k = Math.min(1, stir.t / stir.dur);
  builder.events.forEach((fn) => fn(k));
  $('#flash').hidden = false;
  $('#flash').style.opacity = (Math.abs(Math.sin(k * Math.PI * 3)) * (1 - k) * 0.25).toFixed(3);
  const jolt = k < 1 ? Math.sin(stir.t * 38) * (1 - k) * Math.max(0.05, room.shake) : 0;
  if (k >= 1) { stir = null; $('#flash').hidden = true; }
  return jolt;
}

// ---------- camera framing ----------
const ROOM_LENS = 34;
let lensNow = 'room';
// How wide she sees: under 1 is closer, over 1 takes in more of the room.
let zoom = 1;
const ZOOM = { min: 0.55, max: 1.45 };
const setZoom = (v) => { zoom = Math.max(ZOOM.min, Math.min(ZOOM.max, v)); };
// Fewer picture dots, but only if the tablet stays under 30 pictures a second for about four seconds. Never below three quarters.
const RATIOS = [1.5, 1.25, 1, 0.87, 0.75];
const quality = { top: RATIOS[0], hold: false, t: 0, n: 0, bad: 0 };
const ratio = () => Math.min(devicePixelRatio || 1, innerWidth > 1500 ? 1 : 1.5, quality.top);
function watchSpeed(ms) {
  if (quality.hold || ms > 1500) return;
  quality.t += ms; quality.n++;
  if (quality.t < 1000) return;
  const mean = quality.t / quality.n;
  quality.t = quality.n = 0;
  quality.bad = mean > 33.4 ? quality.bad + 1 : 0;
  if (quality.bad < 4) return;
  const now = ratio(), next = RATIOS.find((x) => x < now - 0.01);
  quality.bad = 0;
  if (next) { quality.top = next; renderer.setPixelRatio(next); }
}
const LOOK_AT = V(0, 1.75, -0.6);
const DIR = V(0, 0.36, 1).normalize();
const home = V(0, 0, 0), homeLens = new THREE.Matrix4(); // where the seeker looks from
let peek = 0, peekTarget = 0, camDist = 14;
const lens = { x: 0, y: 0 };
let fit = null; // the size the room was framed to while painting
function frame() {
  lensNow = 'room';
  camera.fov = ROOM_LENS;
  const w = innerWidth, h = innerHeight, screen = document.body.dataset.screen;
  renderer.setPixelRatio(ratio());
  renderer.setSize(w, h, false);
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  // Keep the room clear of the controls on each screen.
  const area = { left: 0, top: 0, right: w, bottom: h };
  const tall = h > w;
  DIR.set(0, tall ? 0.78 : 0.36, 1).normalize();
  if (tall) {
    area.top = 9 * rem;
    if (screen === 'menu') { area.top = (w >= 700 ? 14.5 : 9.5) * rem; area.bottom = $('#menu').offsetTop; }
    // Sit a little high, so the Freeze button and the friends row have the grass to themselves.
    else if (screen === 'search' || screen === 'seek') { area.top = 8 * rem; area.bottom = h - (w >= 700 ? 19 : 9) * rem; }
  }
  else if (screen === 'hide') { area.right = w - 24.5 * rem; area.top = 3.2 * rem; }
  else if (screen === 'seek') { area.top = 4.2 * rem; area.bottom = h - 5 * rem; }
  else if (screen === 'menu') { area.right = w - $('#menu').offsetWidth; area.top = (w > 1100 ? 9 : 10.5) * rem; }
  else if (screen === 'search') { area.top = 4.2 * rem; }
  let aw = area.right - area.left, ah = area.bottom - area.top;
  const cx = area.left + aw / 2, cy = area.top + ah / 2;
  // Hoot looks from exactly where she painted from, so the blend score cannot change on "Hide!".
  // Only the picture slides over into the room the panel left.
  if (screen === 'hide') fit = { key: `${w}x${h}`, aw, ah };
  else if (screen === 'search' && fit && fit.key === `${w}x${h}`) ({ aw, ah } = fit);
  camera.aspect = w / h;
  camera.clearViewOffset();
  const corners = [];
  const half = tall ? 4.45 : 5.2; // phones trim the side walls
  for (const x of [-half, half]) for (const [y, z] of [[-0.3, 3.5], [4.9, -3.5], [-0.3, -3.5]]) corners.push(V(x, y, z));
  let lo = 6, hi = 60, box;
  for (let i = 0; i < 22; i++) {
    camDist = (lo + hi) / 2;
    camera.position.copy(DIR).multiplyScalar(camDist).add(LOOK_AT);
    camera.lookAt(LOOK_AT);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    box = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 };
    for (const c of corners) {
      const p = c.clone().project(camera), sx = (p.x + 1) / 2 * w, sy = (1 - p.y) / 2 * h;
      box.x0 = Math.min(box.x0, sx); box.x1 = Math.max(box.x1, sx); box.y0 = Math.min(box.y0, sy); box.y1 = Math.max(box.y1, sy);
    }
    if (box.x1 - box.x0 > aw * 0.99 || box.y1 - box.y0 > ah * 0.99) lo = camDist; else hi = camDist;
  }
  lens.x = (box.x0 + box.x1) / 2 - cx;
  lens.y = (box.y0 + box.y1) / 2 - cy;
  camera.setViewOffset(w, h, lens.x, lens.y, w, h);
  camera.updateProjectionMatrix();
  home.copy(camera.position);
  homeLens.copy(camera.projectionMatrix);
}

function screen(name) {
  leaveStudio();
  leaveEyes();
  leaveWalk();
  if (spy) { spy.back = false; endSpy(); }
  if (name === 'menu' || name === 'pass' || name === 'seek' || mode === 'mine') { endPlan(); clearHunters(); round = null; }
  owl.flying = null;
  owl.root.visible = true;
  inside && (inside.visible = false);
  glass.visible = false;
  document.body.dataset.screen = name;
  document.body.classList.remove('counting');
  document.body.classList.toggle('mine', mode === 'mine');
  $('#confetti').textContent = '';
  audio.quiet();
  $('#result').hidden = true;
  $('#timer').hidden = !(name === 'search' || name === 'seek');
  $('#bubble').classList.remove('show');
  $('#toast').classList.remove('show');
  peek = peekTarget = 0;
  zoom = 1;
  beam.intensity = 0;
  owl.root.scale.setScalar(0.85);
  $('#restart').hidden = name === 'menu' || mode === 'mine';
  for (const q of ['#boo', '#sure', '#acts', '#stick', '#whistle', '#drop', '#skipWatch', '#crew', '#posebox', '#verdict']) $(q).hidden = true;
  stick.x = stick.y = 0; stick.id = null;
  $('#pass').hidden = true;
  $('#look').hidden = true;
  owl.acting = null;
  $('#count').hidden = true;
  $('#reveal').hidden = true;
  $('#coach').hidden = true;
  document.querySelectorAll('.glow').forEach((el) => el.classList.remove('glow'));
  calmRoom();
  // Lets the tablet's Back button return to this menu.
  if (name !== 'menu' && !history.state) history.pushState({ play: 1 }, '');
  owl.root.rotation.y = 0;
  frame();
}

// ---------- picking and placing ----------
const ray = new THREE.Raycaster();
function rayAt(x, y, cam = camera) {
  ray.setFromCamera({ x: (x / innerWidth) * 2 - 1, y: 1 - (y / innerHeight) * 2 }, cam);
  return ray;
}
function surfaceAt(x, y) {
  const hit = rayAt(x, y).intersectObjects(builder.surfaces, false)[0];
  if (!hit) return null;
  const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
  return { point: hit.point, normal: n, object: hit.object, uv: hit.uv, look: hit.object.userData.look };
}
function toScreen(v) {
  const p = v.clone().project(camera);
  return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight, z: p.z };
}
const axisOf = (n) => {
  const a = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)];
  return a[1] >= a[0] && a[1] >= a[2] ? V(0, Math.sign(n.y), 0) : a[0] >= a[2] ? V(Math.sign(n.x), 0, 0) : V(0, 0, Math.sign(n.z));
};
const kindOf = (spot) => R.kindOf(spot.normal.y, spot.point.y);

const shadeGeo = new THREE.PlaneGeometry(1, 1);
const shadeMat = new THREE.MeshBasicMaterial({ map: blob(), transparent: true, depthWrite: false });
// A soft shadow just below and beside Dab, so it looks like a solid thing and not a sticker.
function cast(dab) {
  if (!dab.shadow) { dab.shadow = new THREE.Mesh(shadeGeo, shadeMat); scene.add(dab.shadow); }
  const { point, normal } = dab.spot, m = dab.shadow, wall = kindOf(dab.spot) === 'wall';
  m.position.copy(point).addScaledVector(normal, 0.03);
  if (wall) { m.position.x += 0.16; m.position.y = Math.max(0.3, dab.root.position.y - 0.2); }
  m.quaternion.setFromUnitVectors(V(0, 0, 1), normal);
  m.scale.set(wall ? 1.35 : 1.6, wall ? 1.6 * POSES[dab.pose].s[1] : 1.35, 1);
}
function place(dab, spot) {
  dab.spot = { point: spot.point.clone(), normal: axisOf(spot.normal), raw: spot.normal.clone() };
  settle(dab);
}
// Puts Dab against its spot; the height depends on the pose.
function settle(dab) {
  const { point, normal } = dab.spot, r = dab.root, kind = kindOf(dab.spot), half = dab.halfHeight();
  const from = dab.eye || home;
  if (kind === 'wall') {
    // A pose that suits a wall lies flat on it. One that doesn't sticks out, and can be seen from the side.
    const thin = !dab.crawl || dab.goal ? null : R.fits(kind, dab.pose);
    r.position.copy(point).addScaledVector(normal, thin === null ? 0.2 : thin ? 0.09 : 0.46);
    r.position.y = Math.max(r.position.y, half + 0.02);
    r.rotation.set(0, Math.atan2(normal.x, normal.z) * (dab.eye ? 1 : 0.55), 0);
    r.scale.set(0.92, 0.92, thin === null ? 0.6 : thin ? 0.4 : 1.05);
  } else {
    r.position.copy(point);
    r.position.y += half * 0.92;
    r.position.z = Math.max(r.position.z, -3.05);
    r.rotation.set(0, Math.atan2(from.x - point.x, from.z - point.z) * (dab.eye ? 1 : 0.6), 0);
    r.scale.setScalar(0.92);
  }
  r.updateMatrixWorld(true);
  dab.rest = r.position.clone();
  cast(dab);
}
// Shows her hop over instead of popping up there. Everything is measured at the end of the hop.
function hopFrom(dab, from) { dab.travel = { from: from.clone(), k: 0 }; }

// ---------- how well does Dab blend? ----------
// The real paint color at the spot a ray hit: the stripe or dot itself.
const pixels = new WeakMap();
function colorAt(hit) {
  const look = hit.object.userData.look, image = hit.object.material.map?.image;
  if (!image || !hit.uv) return look.c1;
  let data = pixels.get(image);
  if (!data) { data = image.getContext('2d').getImageData(0, 0, image.width, image.height).data; pixels.set(image, data); }
  const seen = texel(data, image.width, image.height, hit.uv.x, hit.uv.y);
  // Snap the soft edge of a shape to whichever of the two paints it is nearer.
  return R.alike(seen, look.c2) > R.alike(seen, look.c1) ? look.c2 : look.c1;
}
// Looks along the seeker's eye line through Dab and notes what is behind each point.
const eyeCam = new THREE.PerspectiveCamera();
function behind(dab) {
  const job = looking(dab);
  let turn = job.next();
  while (!turn.done) turn = job.next();
  return turn.value;
}
// The same look, a few rays at a time, so scoring never holds up a finger.
function* looking(dab) {
  const from = dab.eye || home;
  dab.root.updateMatrixWorld(true);
  eyeCam.copy(camera);
  eyeCam.position.copy(from);
  eyeCam.lookAt(dab.eye ? dab.root.position : LOOK_AT);
  eyeCam.updateMatrixWorld();
  if (dab.eye) { eyeCam.clearViewOffset(); eyeCam.fov = 60; eyeCam.aspect = 1; eyeCam.near = 0.05; eyeCam.updateProjectionMatrix(); }
  else {
    eyeCam.projectionMatrix.copy(homeLens);
    eyeCam.projectionMatrixInverse.copy(homeLens).invert();
  }
  const box = new THREE.Box3().setFromObject(dab.body);
  const xs = [], ys = [];
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
    const p = V(x, y, z).project(eyeCam);
    xs.push(p.x); ys.push(p.y);
  }
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const hits = new Map();
  let total = 0, covered = 0;
  const marks = [];
  for (let i = 0; i < 9; i++) for (let j = 0; j < 11; j++) {
    yield;
    ray.setFromCamera({ x: x0 + (x1 - x0) * (i + 0.5) / 9, y: y0 + (y1 - y0) * (j + 0.5) / 11 }, eyeCam);
    const me = ray.intersectObjects(dab.skin, false)[0];
    if (!me) continue;
    const wall = ray.intersectObjects(builder.surfaces, false);
    total++;
    // Something in front of Dab counts as perfectly hidden.
    if (wall[0] && wall[0].distance < me.distance - 0.25) { covered++; continue; }
    const back = wall.find((h) => h.distance > me.distance - 0.25);
    if (!back) continue;
    if (dab.brush) marks.push({ me, back });
    const key = back.object.uuid;
    const entry = hits.get(key) || { n: 0, hit: back, object: back.object };
    entry.n++;
    hits.set(key, entry);
  }
  const list = [...hits.values()].sort((a, b) => b.n - a.n);
  // Merge meshes that are painted the same.
  const looks = new Map();
  for (const e of list) {
    const k = lookKey(e.object.userData.look);
    const m = looks.get(k) || { n: 0, look: e.object.userData.look, main: e };
    m.n += e.n;
    looks.set(k, m);
  }
  return { total: total || 1, covered, marks, painted: [], list, looks: [...looks.values()].sort((a, b) => b.n - a.n) };
}
// Where a spot on her lines up with the wall behind, in the wall pattern's own units. The shader does the same sum.
const lineN = V(0, 0, 1), lineQ = V(0, 0, 0);
function linedUp(dab, point) {
  const u = dab.paint.u, n = u.planeN.value;
  lineQ.copy(point).sub(u.eye.value);
  const den = lineQ.dot(n), k = Math.abs(den) > 0.001 ? (u.planeD.value - u.eye.value.dot(n)) / den : 1;
  lineQ.multiplyScalar(k).add(u.eye.value);
  const a = lineN.set(Math.abs(n.x), Math.abs(n.y), Math.abs(n.z));
  return a.y >= a.x && a.y >= a.z ? [lineQ.x, -lineQ.z] : a.x >= a.z ? [lineQ.z, lineQ.y] : [lineQ.x, lineQ.y];
}
// Reads her hand paint at every spot the seeker looked at. Call after aim, which decides how patterns line up.
function readPaint(dab, info) {
  info.painted = [];
  for (const { me: hit, back } of info.marks) {
    const brushed = dab.brush.sample(hit, linedUp(dab, hit.point));
    if (brushed) info.painted.push({ ...brushed, t: colorAt(back), look: back.object.userData.look });
  }
  info.marks = [];
}
function aim(dab, info) {
  const main = info.looks[0] && info.looks[0].main;
  const u = dab.paint.u, from = dab.eye || home;
  u.eye.value.copy(from);
  if (main) {
    let n = axisOf(main.hit.face.normal.clone().transformDirection(main.object.matrixWorld));
    // A side the eye only grazes would smear the paint into stripes: face it forward instead.
    if (Math.abs(n.dot(main.hit.point.clone().sub(from).normalize())) < 0.5) n = V(0, 0, 1);
    u.planeN.value.copy(n);
    u.planeD.value = n.dot(main.hit.point);
  }
}
const posed = (dab) => R.fits(kindOf(dab.spot), dab.pose);
const scoreOf = (dab, info) => R.blendScore(dab.look, info, posed(dab));

// ---------- Dabs on stage ----------
let dabs = [];
function clearDabs() {
  dabs.forEach((d) => { scene.remove(d.root); if (d.shadow) scene.remove(d.shadow); d.dispose(); });
  dabs = [];
}
function addDab(look, options) {
  const d = makeDab(look, options);
  d.paint.u.eye.value.copy(home);
  scene.add(d.root);
  dabs.push(d);
  return d;
}

// Random places where a Dab can sit in plain view, spread apart.
function findSpots(count, probe) {
  const spots = [];
  for (let tries = 0; tries < 700 && spots.length < count; tries++) {
    const s = surfaceAt(innerWidth * (0.08 + Math.random() * 0.84), innerHeight * (0.12 + Math.random() * 0.76));
    if (!s || s.point.y > 3.6 || Math.abs(s.point.x) > 4.5 || s.point.z > 2.7 || s.normal.z < -0.3) continue;
    if (s.normal.y < 0.6 && s.normal.y > -0.1 && s.point.y < 0.55) continue;
    if (s.normal.y < -0.1) continue;
    if (probe && tries < 500 && R.kindOf(s.normal.y, s.point.y) === 'floor' && Math.random() < 0.8) continue;
    if (spots.some((o) => Math.hypot(toScreen(o.point).x - toScreen(s.point).x, toScreen(o.point).y - toScreen(s.point).y) < innerHeight * 0.17)) continue;
    if (probe) {
      probe.pose = pick(R.BEST_POSE[kindOf(s)].concat(kindOf(s) === 'wall' ? 'climb' : 'long'));
      probe.setHidden(true);
      probe.snap();
      place(probe, s);
      const info = behind(probe);
      // Needs to be mostly visible and mostly in front of one paint.
      if (!info.looks[0] || info.covered / info.total > 0.12 || info.looks[0].n / info.total < (tries < 450 ? 0.62 : 0.4)) continue;
      s.pose = probe.pose;
      s.look = info.looks[0].look;
    }
    spots.push(s);
  }
  return spots;
}

// ---------- little effects ----------
const puffs = [];
const puffGeo = new THREE.IcosahedronGeometry(0.09, 0);
function burst(at, color, n = 16) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(puffGeo, new THREE.MeshBasicMaterial({ color: Array.isArray(color) ? color[i % color.length] : color, transparent: true }));
    m.position.copy(at);
    const v = V(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).normalize().multiplyScalar(2 + Math.random() * 2.5);
    scene.add(m);
    puffs.push({ m, v, life: 0.8 });
  }
}
function confetti(n = 110) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const colors = ['#ff6fae', '#ffd23f', '#31c8ff', '#8ee53f', '#a267ff', '#ff8a3d'];
  for (let i = 0; i < n; i++) {
    const c = document.createElement('i'), size = 8 + Math.random() * 12;
    c.style.cssText = `width:${size}px;height:${size * 0.6}px;background:${colors[i % 6]}`;
    $('#confetti').append(c);
    const x = Math.random() * innerWidth, drift = (Math.random() - 0.5) * 260;
    c.animate([
      { transform: `translate(${x}px,-30px) rotate(0)`, opacity: 1 },
      { transform: `translate(${x + drift}px,${innerHeight * 0.8}px) rotate(${drift / 20}rad)`, opacity: 1, offset: 0.8 },
      { transform: `translate(${x + drift * 1.2}px,${innerHeight + 30}px) rotate(${drift / 12}rad)`, opacity: 0 },
    ], { duration: 1500 + Math.random() * 1500, delay: Math.random() * 500, fill: 'backwards', easing: 'cubic-bezier(.3,.4,.6,1)' }).onfinish = () => c.remove();
  }
}
let toastTimer = 0;
function toast(text, ms = 2200) {
  // The coach is already talking: one voice at a time.
  if (lesson && mode === 'hide') return;
  const t = $('#toast');
  t.textContent = named(text);
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}
let said = 0;
function say(text) {
  const b = $('#bubble');
  b.textContent = named(text);
  b.classList.add('show');
  said = 3.2;
}

// Delayed steps run on game time, and leaving a screen cancels them.
let later = [];
const after = (seconds, fn) => later.push({ t: seconds, fn });

// ---------- menu ----------
let roomIndex = 0, mode = 'menu';
const level = () => ROOMS[roomIndex].level ?? roomIndex;
const lockedRoom = (r) => (r.stars || 0) > starsOf(save);
const roundName = (i, tier) => (ROOMS[i].bonus ? 'Bonus room' : `Round ${R.roundNo(i, tier)}`);
const starText = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
function buildMenu() {
  const host = $('#rooms');
  host.textContent = '';
  ROOMS.forEach((r, i) => {
    const b = document.createElement('button');
    b.className = 'room' + (i === roomIndex ? ' on' : '');
    b.dataset.room = r.id;
    const tier = tierOf(r.id), seek = save.seek[r.id] || 0;
    b.innerHTML = `<img src="thumbs/${r.id}.jpg" alt=""><i class="buddy">${face(r.id, 'peek')}</i><span>${r.name}</span><em>${lockedRoom(r) ? `Opens at ★ ${r.stars}` : roundName(i, tier)}</em><small>Hide ${starText(Math.max(save.hide[r.id] || 0, save.two[r.id] || 0))}</small><small>Seek ${starText(seek)}</small>`;
    b.classList.toggle('locked', lockedRoom(r));
    b.onclick = () => {
      if (lockedRoom(r)) { const more = r.stars - starsOf(save); sfx.nope(); toast(`${r.name} opens with ${more} more star${more > 1 ? 's' : ''}!`, 2200); return; }
      roomIndex = i; sfx.tap(); showMenu();
    };
    if (i === roomIndex) b.setAttribute('aria-pressed', 'true');
    host.append(b);
  });
  const quest = R.questFor(new Date());
  $('#quest').textContent = `${save.stickers.includes(quest.key) ? '✓ ' : ''}Today's quest: ${quest.goal}`;
  $('#stickerCount').textContent = `${save.stickers.length}/${STICKERS.length}`;
  $('#goHide small').textContent = `${who.name} the ${who.kind} looks for you`;
  $('#goSeek .ico').innerHTML = face(room.id, 'peek');
}
const tierOf = (id) => (save.won[id] ? 1 : 0);
// A second tap landing just after we reach the menu must not start or leave anything.
let menuAt = -1e9;
function showMenu() {
  if (mode !== 'menu') menuAt = performance.now();
  if (lesson) lesson = null;
  unopened = [];
  if (owed) keepNow();
  mode = 'menu';
  friend = null;
  later = [];
  loadRoom(roomIndex);
  clearDabs();
  audio.setTune(0);
  audio.setRoom(null);
  $('#chip').textContent = '';
  screen('menu');
  buildMenu();
  frame();
  me = null;
  const d = addDab(START_LOOK, { brush: !!mine.paint });
  putOnMine(d);
  d.spot = { point: V(0.3, 0.05, 1.9), normal: V(0, 1, 0) };
  settle(d);
  d.root.scale.setScalar(1.25);
  d.root.position.y += 0.2;
  owl.root.position.set(3.1, 3.3, 0.6);
}

// ---------- hide mode ----------
let me = null;
const POSE_NAMES = { stand: 'Stand', stretch: 'Tall', squish: 'Flat', ball: 'Ball', star: 'Star', climb: 'Climb', hang: 'Hang', long: 'Stretchy' };
const LIZARD = '<path d="M3 11c0-3 3-4 5-3 3-1 7-1 9 1 3 0 5 2 5 4s-2 3-3 2 0-2 1-2c-1-1-2-1-3 0-3 2-8 2-10 0-2 1-4 0-4-2z"/><path d="M8 14l-1 4m6-4 1 4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>';
const POSE_ICONS = {
  climb: `<path d="M20 2v20" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" opacity=".45"/><g transform="rotate(90 12 12)">${LIZARD}</g>`,
  hang: `<path d="M2 4h20" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" opacity=".45"/><g transform="rotate(180 12 12)">${LIZARD}</g>`,
  long: `<g transform="translate(0 6) scale(1 .75)">${LIZARD}</g>`,
  stand: '<path d="M12 3c2 3 5 5 5 10a5 5 0 0 1-10 0c0-5 3-7 5-10z"/><path d="M8 20h3m2 0h3" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  stretch: '<path d="M12 2c1 3 3 6 3 12a3 3 0 0 1-6 0c0-6 2-9 3-12z"/><path d="M8 9 7 3m9 6 1-6M10 19v3m4-3v3" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  squish: '<path d="M12 9c3 2 10 3 10 8 0 2-4 3-10 3S2 19 2 17c0-5 7-6 10-8z"/>',
  ball: '<circle cx="12" cy="13" r="8"/>',
  star: '<path d="M12 6c2 2 4 4 4 7a4 4 0 0 1-8 0c0-3 2-5 4-7z"/><path d="M9 12 3 6m12 6 6-6M10 16l-5 6m9-6 5 6" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
};

function syncPanel() {
  document.querySelectorAll('#poses button').forEach((b) => {
    b.classList.toggle('on', !!me && b.dataset.pose === me.pose);
    b.classList.toggle('fits', !!me?.spot && R.fits(kindOf(me.spot), b.dataset.pose));
  });
}
function setPose(pose) {
  if (mode !== 'hide' && mode !== 'search') return;
  me.pose = pose;
  tuckIn();
  if (mode === 'search') round.moved = 0.8;
  keepCamo();
  me.bounce(mode === 'search' ? 1 : 5);
  sfx.pose();
  syncPanel();
  learned('pose');
}

// ---------- on her own feet ----------
// She walks wherever she likes, floor, walls and furniture, and presses herself flat when she stops.
const WHITE = '#ffffff', SKIN = L(WHITE);
// The page is only touched when something on it really changes. Writing the same thing again still costs a new layout.
const setHidden = (el, on) => { if (el.hidden !== on) el.hidden = on; };
const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };
const setStep = (el, step) => { if (el.dataset.step !== String(step)) el.dataset.step = step; };
const places = new WeakMap(), sizes = new WeakMap();
const moveTo = (el, x, y) => { const at = `translate(${Math.round(x)}px,${Math.round(y)}px)`; if (places.get(el) !== at) { places.set(el, at); el.style.transform = at; } };
// How big a tag or bubble is: measured once for each thing it says.
function sizeOf(el) {
  const key = `${el.textContent}|${el.className}|${innerWidth}x${innerHeight}`, was = sizes.get(el);
  if (was?.key === key && was.h) return was;
  const now = { key, w: el.offsetWidth, h: el.offsetHeight };
  sizes.set(el, now);
  return now;
}
const castHit = (from, dir, reach) => {
  ray.set(from, dir);
  ray.far = reach;
  const hit = ray.intersectObjects(builder.surfaces, false).find((h) => !h.object.userData.moves);
  ray.far = Infinity;
  return hit ? { point: hit.point, normal: hit.face.normal.clone().transformDirection(hit.object.matrixWorld), object: hit.object } : null;
};
const VIEWS = [[0, 0], [0.45, 0], [-0.45, 0], [0, 0.4], [0.9, 0.1], [-0.9, 0.1], [0, 0.8], [0.6, 0.5], [-0.6, 0.5], [1.4, 0.3], [-1.4, 0.3]];
const cam = { trying: 0, top: -Infinity, pick: VIEWS[0], yaw: 0, pitch: 0.35, far: 2.9, rest: 0, at: V(0, 1, 2) };
const inRoom = (v) => { v.x = Math.max(-4.6, Math.min(4.6, v.x)); v.y = Math.max(0.3, Math.min(4.7, v.y)); v.z = Math.max(-3.2, Math.min(3.3, v.z)); return v; };
const go = V(0, 0, 0), upright = V(0, 1, 0), q1 = new THREE.Quaternion();
function onFeet(d, point, up, dir) {
  d.crawl = { p: point.clone(), up: up.clone(), dir: dir.clone(), idle: 0, speed: 0 };
}
// Where someone hunting her would most likely stand to look at this spot: eye height, a few steps away.
function viewOf(d) {
  const { point, normal } = d.spot, out = V(0, 0, 0);
  if (kindOf(d.spot) === 'wall') out.copy(normal).setY(0);
  else out.set(camera.position.x - point.x, 0, camera.position.z - point.z);
  if (out.lengthSq() < 0.01) out.set(0, 0, 1);
  out.normalize();
  const eye = inRoom(out.clone().multiplyScalar(3).add(point).setY(1.5));
  // A corner can leave no room that way, so look along the wall from further off.
  if (Math.hypot(eye.x - point.x, eye.z - point.z) < 1.5) eye.addScaledVector(V(point.x > 0 ? -1 : 1, 0, point.z > 0 ? -1 : 1), 1.2);
  return inRoom(eye);
}
// The surface behind her, seen from there: her paint lies in line with it.
function lineUpWith(d) {
  const u = d.paint.u, from = d.eye, at = d.root.position, found = new Map();
  u.eye.value.copy(from);
  for (const [x, y] of [[0, 0], [-0.35, 0], [0.35, 0], [0, 0.25], [0, -0.25]]) {
    const side = V(from.z - at.z, 0, at.x - from.x).normalize(), to = at.clone().addScaledVector(side, x).add(V(0, y, 0)), reach = from.distanceTo(to);
    ray.set(from, to.sub(from).normalize());
    const hit = ray.intersectObjects(builder.surfaces, false).find((h) => h.distance > reach - 0.3);
    if (!hit) continue;
    const key = lookKey(hit.object.userData.look), e = found.get(key) || { n: 0, hit };
    e.n++;
    found.set(key, e);
  }
  const best = [...found.values()].sort((a, b) => b.n - a.n)[0];
  if (!best) return;
  let n = axisOf(best.hit.face.normal.clone().transformDirection(best.hit.object.matrixWorld));
  if (Math.abs(n.dot(best.hit.point.clone().sub(from).normalize())) < 0.3) n = kindOf(d.spot) === 'wall' ? d.spot.normal.clone() : V(0, 1, 0);
  u.planeN.value.copy(n);
  u.planeD.value = n.dot(best.hit.point);
}
const glueTo = (d) => ({ p: d.root.position.clone(), q: d.root.quaternion.clone(), s: d.root.scale.clone() });
// She stops: feet in, flat against the surface, in the pose she picked.
function tuckIn(quick = false) {
  const c = me.crawl, was = glueTo(me);
  me.loose = false;
  me.flat = true;
  me.spot = { point: c.p.clone(), normal: axisOf(c.up), raw: c.up.clone() };
  me.eye = viewOf(me);
  settle(me);
  lineUpWith(me);
  me.ease = quick ? null : { from: was, to: glueTo(me), k: 0 };
  if (me.ease) easeIn(me, 0);
  syncPanel();
}
function easeIn(d, dt) {
  const e = d.ease;
  e.k = Math.min(1, e.k + dt / 0.22);
  d.root.position.lerpVectors(e.from.p, e.to.p, e.k);
  d.root.quaternion.slerpQuaternions(e.from.q, e.to.q, e.k);
  d.root.scale.lerpVectors(e.from.s, e.to.s, e.k);
  if (e.k >= 1) d.ease = null;
}
function finishEase() { if (me?.ease) { me.ease.k = 1; easeIn(me, 0); } if (me?.loose) tuckIn(true); me?.root.updateMatrixWorld(true); }
// Stands a walker on its surface, nose first.
function stand(d, dt) {
  const c = d.crawl, k = Math.min(1, dt * 14);
  stance(q1, c.up, c.dir);
  d.root.quaternion.slerp(q1, k);
  d.root.position.lerp(lineQ.copy(c.p).addScaledVector(c.up, 0.46), Math.min(1, dt * 18));
  d.root.scale.lerp(lineN.setScalar(0.84), k);
  if (d.shadow) { d.shadow.position.copy(c.p).addScaledVector(c.up, 0.03); d.shadow.quaternion.setFromUnitVectors(V(0, 0, 1), c.up); d.shadow.scale.set(1.3, 1.3, 1); }
}
const upAndAbout = () => me && !studio && !spy && !me.caught && round && (round.phase === 'prep' || round.phase === 'hunt');
function updateMe(dt) {
  if (!me?.crawl || !round) return;
  const c = me.crawl, push = Math.min(1, Math.hypot(stick.x, stick.y));
  round.moved = Math.max(0, (round.moved || 0) - dt);
  c.speed = 0;
  if (upAndAbout() && push > 0.14) {
    setHidden($('#posebox'), true);
    if (!me.loose) { me.loose = true; me.ease = null; me.flat = false; if (round.phase === 'hunt') { round.creeps++; leaveEyes(); } }
    heading(go, camera, c.up, stick.x / push, stick.y / push);
    if (go.lengthSq()) {
      const was = c.up.clone(), before = c.p.clone(), what = crawl(castHit, c.p, c.up, go, Math.min(0.14, (round.phase === 'prep' ? 2.7 : 1.9) * push * dt));
      if (what === 'climb') { c.dir.copy(was); learned('climb'); }
      else if (what === 'over') c.dir.copy(was).negate();
      else c.dir.lerp(go, Math.min(1, dt * 12));
      if (what === 'drop') sfx.hop();
      const went = Math.min(0.2, before.distanceTo(c.p));
      if (what !== 'stop') { me.stride += went; c.speed = push; c.idle = 0; round.steps += went; if (round.steps > 1.2) learned('walk'); }
      const foot = Math.floor(me.stride / 0.45);
      if (foot !== c.foot) { c.foot = foot; sfx.step(foot); if (round.phase === 'hunt') hearMe(push > 0.6 ? 'run' : 'creep'); }
    }
  } else if (me.loose && (c.idle += dt) > 0.28) { tuckIn(); keepCamo(); }
  if (me.loose) stand(me, dt); else if (me.ease) easeIn(me, dt);
  setHidden($('#drop'), !upAndAbout() || !$('#posebox').hidden || c.up.y > 0.6 && c.p.y < 0.3);
}
function dropDown() {
  if (!upAndAbout()) return;
  if (!letGo(castHit, me.crawl.p, me.crawl.up)) return;
  me.loose = true; me.ease = null; me.flat = false; me.crawl.idle = 0;
  sfx.hop();
  if (round.phase === 'hunt') { round.moved = 0.6; hearMe('run'); }
}
// Walks behind her, inside the room, and swings round to face whatever wall she is on.
function followCamera(dt) {
  const c = me.crawl, look = lineQ.copy(me.root.position).addScaledVector(c.up, 0.12);
  cam.at.lerp(look, Math.min(1, dt * 9));
  cam.rest += dt;
  if (cam.rest > 0.5) {
    let want = null, rate = 0;
    if (c.up.y < 0.6) { want = Math.atan2(c.up.x, c.up.z); rate = 3.2; } else if (c.speed && Math.hypot(c.dir.x, c.dir.z) > 0.4 && stick.y < 0.5) { want = Math.atan2(-c.dir.x, -c.dir.z); rate = 0.9; }
    if (want !== null) cam.yaw += Math.atan2(Math.sin(want - cam.yaw), Math.cos(want - cam.yaw)) * Math.min(1, dt * rate);
    cam.pitch += ((c.up.y < 0.6 ? 0.12 : 0.42) - cam.pitch) * Math.min(1, dt * 1.5);
  }
  const want = innerHeight > innerWidth ? 3.4 : 2.9, aimed = (turn, lift) => { const p = Math.min(1.35, cam.pitch + lift), y = cam.yaw + turn; return V(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)); };
  const space = (dir) => { const far = room4(cam.at, dir, want), hit = castHit(cam.at, dir, far); return inWay(cam.at, dir, hit ? cam.at.distanceTo(hit.point) - 0.2 : far); };
  // A cupboard in the way: swing round it, or look over it.
  // Two directions a frame, then a short rest.
  if ((cam.look -= dt) <= 0) {
    for (let i = 0; i < 2 && cam.trying < VIEWS.length; i++) {
      const [turn, lift] = VIEWS[cam.trying++];
      const score = Math.min(2.4, space(aimed(turn, lift))) - Math.abs(turn) * 0.7 - lift * 0.8 - Math.hypot(turn - cam.wantDodge, lift - cam.wantLift) * 0.15;
      if (score > cam.top) { cam.top = score; cam.pick = VIEWS[cam.trying - 1]; }
    }
    if (cam.trying >= VIEWS.length) { [cam.wantDodge, cam.wantLift] = cam.pick; cam.trying = 0; cam.top = -Infinity; cam.look = 0.12; }
  }
  cam.dodge += (cam.wantDodge - cam.dodge) * Math.min(1, dt * 4);
  cam.lift += (cam.wantLift - cam.lift) * Math.min(1, dt * 4);
  const dir = aimed(cam.dodge, cam.lift), far = Math.max(0.8, space(dir));
  cam.far += (far - cam.far) * Math.min(1, dt * (far < cam.far ? 14 : 3));
  insideLens(cam.at.clone().addScaledVector(dir, cam.far), 62);
  camera.lookAt(cam.at);
  // Never inside his hat.
  for (const h of hunters) h.body.root.visible = h.body.root.position.distanceTo(camera.position) > 1.15;
}
// A seeker standing between her and the picture is in the way too.
function inWay(at, dir, far) {
  for (const h of hunters) {
    const p = h.body.root.position, x = p.x - at.x, y = p.y - at.y, z = p.z - at.z, along = x * dir.x + y * dir.y + z * dir.z;
    if (along > 0.9 && along < far + 0.8 && Math.sqrt(Math.max(0, x * x + y * y + z * z - along * along)) < 0.85) far = along - 0.9;
  }
  return Math.max(0.5, far);
}
// How far you can back away before a wall.
function room4(at, dir, want) {
  let far = want;
  for (const [axis, lo, hi] of [['x', -4.75, 4.75], ['y', 0.2, 4.9], ['z', -3.35, 3.4]]) {
    if (dir[axis] > 0.001) far = Math.min(far, (hi - at[axis]) / dir[axis]);
    else if (dir[axis] < -0.001) far = Math.min(far, (lo - at[axis]) / dir[axis]);
  }
  return Math.max(0.7, far);
}

// ---------- the seeker's view, before time is up ----------
const sight = makeSight(renderer, scene);
let spy = null;
const VERDICT = [['Gone! I can’t see you.', 'shut'], ['Hmm… I nearly see you.', 'half'], ['I can see you!', 'wide']];
function startSpy() {
  if (spy || mode !== 'hide' || !me) return;
  const back = !!studio;
  if (back) { leaveStudio(); }
  finishEase();
  spy = { t: 0, back };
  owl.root.visible = false;
  document.body.classList.add('spying');
  blink();
  me.setHidden(true);
  me.snap();
  sight.drop();
  sight.look(me.eye, me, (seen) => {
    if (!spy) return;
    const out = standsOut(seen), step = out < 0.13 ? 0 : out < 0.4 ? 1 : 2;
    spy.step = step;
    $('#verdict').dataset.step = VERDICT[step][1];
    $('#verdict b').textContent = VERDICT[step][0];
    $('#verdict').hidden = false;
    audio.speak(VERDICT[step][0], act.HABITS[room.id].pitch);
    if (!step) sfx.sparkle(); else sfx.tap();
  });
}
function endSpy() {
  if (!spy) return;
  const { back } = spy;
  spy = null;
  $('#verdict').hidden = true;
  document.body.classList.remove('spying');
  if (me) { me.setHidden(false); me.snap(); }
  blink();
  if (back && mode === 'hide') openStudio();
  learned('spy');
}
function spyCamera(dt) {
  spy.t += dt;
  insideLens(me.eye, 52);
  camera.lookAt(me.root.position);
  if (spy.t > 3.2) endSpy();
}

// ---------- hand painting ----------
// studio: the close-up, while she paints. stroke: the finger that is painting right now.
let studio = null, stroke = null;
const tip = { color: '#ffffff', size: 'medium', tool: 'brush', print: 'dots', look: null };
const RAINBOW = ['#ff5f6d', '#ff9330', '#ffd257', '#62bb47', '#35b7b0', '#3f86e8', '#8a63d2', '#ff6fae'];
const painter = () => (mode === 'hide' || mode === 'mine') && me;
// A ray can slip through the hairline between two triangles, so a miss looks again half a dot over.
const skinAt = (x, y) => rayAt(x, y).intersectObjects(me.skin, false)[0] || rayAt(x + 0.6, y + 0.4).intersectObjects(me.skin, false)[0];
// What the seeker would see through this spot on her.
function lookBehind(point) {
  const from = me.eye || home;
  ray.set(from, point.clone().sub(from).normalize());
  const reach = from.distanceTo(point);
  const hit = ray.intersectObjects(builder.surfaces, false).find((h) => h.distance > reach - 0.1);
  return hit && hit.object.userData.look;
}
function dabPaint(x, y) {
  const hit = skinAt(x, y);
  if (!hit) return;
  const size = SIZES[tip.size] * me.root.scale.x, eye = camera.position, at = hit.point;
  if (tip.tool === 'print') me.brush.print(at, size * 1.35, tip.color, tip.print, eye);
  else if (tip.tool === 'smudge') me.brush.smudge(at, size, eye);
  else if (tip.tool === 'rainbow') me.brush.stamp(at, size, RAINBOW[Math.floor(stroke.trail / (size * 0.9)) % RAINBOW.length], eye);
  else if (tip.tool === 'sponge') {
    // The seeker sees her facing forward, so the sponge always looks from there, whichever way she is turned.
    if (!stroke.look || stroke.trail > stroke.lookAt + size * 0.6) { stroke.look = tip.look || (mode === 'hide' && lookBehind(at)) || L(tip.color); stroke.lookAt = stroke.trail; }
    me.brush.copy(at, size * 1.2, stroke.look, eye, mode === 'hide' ? (p) => linedUp(me, p) : null);
  } else me.brush.stamp(at, size, tip.color, eye);
  if (stroke.last) stroke.trail += Math.min(size, stroke.last.distanceTo(at));
  stroke.last = at.clone();
}
function startStroke(e) {
  if (!skinAt(e.clientX, e.clientY)) return false;
  stroke = { id: e.pointerId, x: e.clientX, y: e.clientY, to: null, trail: 0, last: null, room: !studio, scrubbed: 0 };
  // The first touch in the room view only brings her up close, unless it paints a stroke.
  me.squash = me.squashV = 0;
  me.travel = null;
  me.brush.begin();
  dabPaint(e.clientX, e.clientY);
  sfx.paint();
  return true;
}
// Fills in between two touch reports, so a fast finger leaves a line and not dots.
function moveStroke(x, y) {
  stroke.to = [...(stroke.to || []), [x, y]].slice(-24);
}
function flushStroke() {
  if (!stroke?.to) return;
  // How many screen dots half a brush is, so big brushes take fewer steps.
  const reach = SIZES[tip.size] * innerHeight / (2 * Math.tan(camera.fov * Math.PI / 360) * camera.position.distanceTo(me.root.position));
  const gap = Math.max(5, reach * 0.45);
  for (const [x, y] of stroke.to) {
    const far = Math.hypot(x - stroke.x, y - stroke.y), steps = Math.floor(far / gap);
    if (!steps) continue;
    for (let i = 1; i <= steps; i++) dabPaint(stroke.x + (x - stroke.x) * i / steps, stroke.y + (y - stroke.y) * i / steps);
    stroke.x = x;
    stroke.y = y;
  }
  stroke.to = null;
  if (clock - stroke.scrubbed > 0.13) { stroke.scrubbed = clock; sfx.scrub(); }
}
function endStroke() {
  flushStroke();
  stroke = null;
  painted();
}
function painted() {
  syncStudio();
  if (stroke === null) learned('rub');
  keepCamo();
}
// Where Dab stands while she paints: facing her, turned as far as she likes, never squeezed flat.
function studioPose() {
  if (mode !== 'mine') return;
  const r = me.root;
  r.scale.setScalar(1);
  r.rotation.set(0, Math.atan2(home.x - r.position.x, home.z - r.position.z) + studio.spin, 0);
  r.updateMatrixWorld(true);
}

// ---------- what she keeps ----------
let mine = keep.mine();
// Saved a moment after each change, and at once when the app goes away.
let owed = null;
function keepCamo() {
  if (mode === 'mine') owed = { t: 0.15, what: 'mine' };
  else if (mode === 'hide' && !friend) owed = { t: 0.15, what: 'camo' };
}
function keepNow() {
  const what = owed?.what;
  owed = null;
  if (!what || !me?.brush || !me.spot) return;
  const paint = me.brush.empty() ? '' : me.brush.save();
  if (what === 'mine') { mine = { look: me.look, gear: mine.gear, paint }; keep.keepMine(mine); return; }
  const { point, raw } = me.spot;
  keep.keepCamo({ room: room.id, look: me.look, second: me.look.c2, pose: me.pose, at: point.toArray(), n: raw.toArray(), paint });
}
// Puts on the Dab she designed: colors, hand paint and gear.
function putOnMine(d) {
  d.setLook(mine.look || START_LOOK);
  if (d.brush && !(mine.paint && d.brush.load(mine.paint))) d.brush.wipe();
  d.wear(mine.gear);
}

// Draws Dab over anything standing between her and the close-up.
const inFront = new THREE.Mesh(new THREE.PlaneGeometry(0.001, 0.001), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
inFront.frustumCulled = false;
inFront.renderOrder = 9;
inFront.onBeforeRender = () => renderer.clearDepth();
function studioCamera() {
  // Picking a color shows the whole room, the way the seeker sees it.
  if (studio.picking) { if (mode !== 'mine') pickCamera(); return; }
  const w = innerWidth, h = innerHeight, tall = h > w, tools = $('#studio');
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  const right = tall ? w : tools.offsetLeft, top = (tall ? 5 : 1) * rem, bottom = tall ? tools.offsetTop : h;
  const space = Math.max(120, Math.min(right, bottom - top));
  const distance = 1.7 * h / (2 * Math.tan(camera.fov * Math.PI / 360) * space * 0.85);
  const at = me.root.position, from = home.clone().sub(at).normalize();
  if (mode === 'mine') from.set(0, 0.22, 1).normalize();
  else { orbitCamera(at, w, h, space, right, (top + bottom) / 2); studio.window = { left: 0, top: 0, right: tall ? w : Math.min(w, right + 24), bottom: tall ? Math.min(h, bottom + 24) : h }; return; }
  studio.window = { left: 0, top: 0, right: tall ? w : Math.min(w, right + 24), bottom: tall ? Math.min(h, bottom + 24) : h };
  camera.position.copy(at).addScaledVector(from, distance);
  camera.lookAt(at);
  camera.setViewOffset(w, h, w / 2 - right / 2, h / 2 - (top + bottom) / 2, w, h);
  camera.updateMatrixWorld();
}
// Up close in the room itself: she stays put on her wall and the picture swings round her.
function orbitCamera(at, w, h, space, right, middle) {
  const s = studio, dir = V(Math.sin(s.yaw) * Math.cos(s.pitch), Math.sin(s.pitch), Math.cos(s.yaw) * Math.cos(s.pitch)), far = room4(at, dir, 3);
  insideLens(at.clone().addScaledVector(dir, far), 60);
  camera.fov = Math.min(88, 2 * Math.atan(1.75 * h / (2 * far * space * 0.9)) * 180 / Math.PI);
  camera.lookAt(at);
  camera.setViewOffset(w, h, w / 2 - right / 2, h / 2 - middle, w, h);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
// Picking a color: step back to where a seeker would stand and look all round.
function pickCamera() {
  studio.window = null;
  insideLens(me.eye, 72);
  camera.rotation.set(studio.lookY, studio.lookX, 0, 'YXZ');
  camera.updateMatrixWorld();
}
function swing(dx, dy, from) {
  const wall = me.spot && kindOf(me.spot) === 'wall', mid = wall ? Math.atan2(me.spot.normal.x, me.spot.normal.z) : 0, yaw = from.yaw - dx * 0.009;
  studio.yaw = wall ? mid + Math.max(-1.25, Math.min(1.25, Math.atan2(Math.sin(yaw - mid), Math.cos(yaw - mid)))) : yaw;
  studio.pitch = Math.max(wall ? -0.7 : 0.02, Math.min(1.1, from.pitch + dy * 0.007));
}
// Back to the seeker's own view of the room.
function roomLens() {
  if (lensNow === 'room') return;
  lensNow = 'room';
  camera.fov = ROOM_LENS;
  camera.up.set(0, 1, 0);
  camera.setViewOffset(innerWidth, innerHeight, lens.x, lens.y, innerWidth, innerHeight);
  inside.visible = false;
}
function roomCamera() {
  peek = peekTarget = 0;
  if (studio) studio.window = null;
  camera.position.copy(home);
  camera.lookAt(LOOK_AT);
  camera.setViewOffset(innerWidth, innerHeight, lens.x, lens.y, innerWidth, innerHeight);
  camera.updateMatrixWorld();
}
function openStudio() {
  if (studio || !painter()) return;
  if (mode === 'hide') { if (spy || round?.phase !== 'prep') return; finishEase(); }
  const eye = me.eye || home, p0 = me.root.position;
  studio = { spin: 0, picking: false, yaw: Math.atan2(eye.x - p0.x, eye.z - p0.z), pitch: Math.max(0.05, Math.min(0.6, Math.atan2(eye.y - p0.y, Math.hypot(eye.x - p0.x, eye.z - p0.z)))), lookX: Math.atan2(eye.x - p0.x, eye.z - p0.z), lookY: -0.1 };
  $('#posebox').hidden = true;
  peek = peekTarget = 0;
  me.still = true;
  me.travel = null;
  if (mode === 'mine') settle(me);
  me.squash = me.squashV = 0;
  document.body.classList.add('painting');
  me.root.traverse((o) => { o.renderOrder = 10; });
  scene.add(inFront);
  owl.root.visible = false;
  $('#toast').classList.remove('show');
  buildStudio();
  studioPose();
  studioCamera();
  learned('paint');
}
function leaveStudio() {
  if (!studio) return;
  studio = null;
  stroke = null;
  document.body.classList.remove('painting');
  scene.remove(inFront);
  owl.root.visible = mode !== 'hide';
  if (me) { me.still = false; me.root.traverse((o) => { o.renderOrder = 0; }); }
}
function closeStudio() {
  if (!studio) return;
  if (mode === 'mine') { keepNow(); goMenu(); return; }
  leaveStudio();
  cam.rest = -2;
  cam.yaw = Math.atan2(me.eye.x - me.root.position.x, me.eye.z - me.root.position.z);
  syncPanel();
  learned('done');
}
function turn(by) {
  if (!studio || stroke) return;
  if (studio.picking) setPicking(false);
  if (mode === 'mine') { studio.spin += by; studioPose(); } else swing(-by / 0.009, 0, { ...studio });
  sfx.hop();
}
function setPicking(on) {
  studio.picking = on;
  if (on) {
    if (mode === 'mine') roomCamera(); else pickCamera();
    toast('Tap any color in the room!', 3000);
  } else {
    $('#toast').classList.remove('show');
    studioCamera();
  }
  syncStudio();
}
function pickColor(x, y) {
  const s = surfaceAt(x, y);
  if (!s) return;
  tip.color = colorAt(s);
  // The sponge soaks up the whole pattern, not just a color.
  if (tip.tool === 'sponge') tip.look = s.look;
  else if (s.look.pat !== 'plain' && tip.tool === 'print') tip.print = s.look.pat;
  if (tip.tool === 'smudge' || tip.tool === 'rainbow') tip.tool = 'brush';
  sfx.slurp();
  burst(s.point, tip.color, 14);
  setPicking(false);
}
const printPictures = new Map();
function printPicture(pat, color) {
  const key = pat + color;
  if (!printPictures.has(key)) {
    const c = document.createElement('canvas'), g = c.getContext('2d'), n = printNo(pat), size = 48;
    c.width = c.height = size;
    const back = g.createImageData(size, size), light = R.lab(color)[0] > 72, rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) back.data.set([...(inPrint(n, x / size * 0.5, 1 - y / size * 0.5) > 0 ? rgb : light ? [92, 76, 140] : [246, 240, 255]), 255], (y * size + x) * 4);
    g.putImageData(back, 0, 0);
    if (printPictures.size > 60) printPictures.clear();
    printPictures.set(key, `url(${c.toDataURL()})`);
  }
  return printPictures.get(key);
}
function buildGear() {
  const host = $('#gear'), stars = starsOf(save);
  host.textContent = '';
  for (const g of GEAR) {
    const b = document.createElement('button'), locked = stars < g.stars;
    b.className = (mine.gear.includes(g.id) ? 'on' : '') + (locked ? ' locked' : '');
    b.innerHTML = `${art.gear(g.id)}<small>${locked ? `★ ${g.stars}` : g.name}</small>`;
    b.setAttribute('aria-label', locked ? `${g.name}, needs ${g.stars} stars` : g.name);
    b.onclick = () => {
      if (locked) { toast(`${g.name}: ${g.stars - stars} more star${g.stars - stars > 1 ? 's' : ''}!`, 1800); sfx.nope(); return; }
      mine.gear = toggleGear(mine.gear, g.id);
      me.wear(mine.gear);
      me.root.traverse((o) => { o.renderOrder = 10; });
      me.bounce(3);
      sfx.pose();
      keepCamo();
      buildGear();
    };
    host.append(b);
  }
}
// "My Dab": her own chameleon, painted and kitted out, who shows up on the menu and pops out when she wins.
function startMine() {
  mode = 'mine';
  friend = null;
  later = [];
  clearDabs();
  audio.setTune(0);
  screen('hide');
  $('#chip').textContent = 'My Chameleon';
  frame();
  me = newMe();
  place(me, { point: V(0.2, 0.05, 1.7), normal: V(0, 1, 0) });
  putOnMine(me);
  tip.color = room.colors[3];
  tip.look = null;
  if (tip.tool === 'sponge') tip.tool = 'brush';
  openStudio();
  buildGear();
}
function newMe() {
  const d = addDab(START_LOOK, { brush: true });
  d.snapShape = () => { const p = POSES[d.pose]; d.cur = { s: [...p.s], arm: p.arm, spread: p.spread, roll: p.roll }; d.update(0, 0); };
  d.restoreShape = (c) => { d.cur = c; d.update(0, 0); };
  return d;
}
function buildStudio() {
  const host = $('#brushes');
  host.textContent = '';
  for (const c of [...new Set([...room.colors, '#ffffff', '#2b1c48'])]) {
    const b = document.createElement('button');
    b.style.background = c;
    b.dataset.c = c;
    b.setAttribute('aria-label', 'brush color ' + c);
    b.onclick = () => { tip.color = c; if (tip.tool === 'sponge' || tip.tool === 'rainbow' || tip.tool === 'smudge') tip.tool = 'brush'; if (studio.picking) setPicking(false); syncStudio(); };
    host.append(b);
  }
  syncStudio();
}
function syncStudio() {
  if (!me?.brush) return;
  document.querySelectorAll('#brushes button').forEach((b) => b.classList.toggle('on', b.dataset.c === tip.color));
  document.querySelectorAll('#sizes button').forEach((b) => b.classList.toggle('on', b.dataset.size === tip.size));
  document.querySelectorAll('#kit button').forEach((b) => b.classList.toggle('on', b.dataset.tool === tip.tool));
  document.querySelectorAll('#prints button').forEach((b) => { b.classList.toggle('on', b.dataset.print === tip.print); b.style.backgroundImage = printPicture(b.dataset.print, tip.color); });
  $('#studio').dataset.tool = tip.tool;
  const chosen = tip.tool === 'sponge' && tip.look;
  $('#pick span').textContent = tip.tool === 'sponge' ? (mode === 'mine' ? 'Soak up a pattern' : chosen ? 'Copy what is behind me' : 'Copy something else') : 'Color from room';
  $('#toolTip').textContent = { brush: mode === 'mine' ? 'Paint with your finger!' : 'Paint me! Tap the wall to copy its color.', sponge: chosen ? 'Rub to copy that pattern!' : mode === 'mine' ? 'Soak up a pattern, then rub it on!' : 'Rub me and I turn into the wall!', print: 'Rub on a pattern!', rainbow: 'Every color at once!', smudge: 'Swirl the wet paint!' }[tip.tool];
  $('#tipColor').style.background = tip.color;
  $('#pick').classList.toggle('on', !!studio?.picking);
  $('#undo').disabled = !me.brush.canUndo();
  $('#wipePaint').disabled = me.brush.empty();
}

// ---------- first-time help ----------
const LESSONS = [
  ['walk', 'Push the round stick to walk!', ['#stick']],
  ['climb', 'Now walk right up a wall!', ['#stick']],
  ['paint', 'Good spot! Tap Paint.', ['#paintMe']],
  ['rub', 'Rub me all over with your finger!', []],
  ['done', 'Looking good! Tap Done.', ['#paintDone']],
  ['spy', 'See what the seeker sees!', ['#spy']],
  ['pose', 'Tap Pose and pick one.', ['#poseBtn', '#poses']],
];
let lesson = null; // a Set of the steps she has done, while the help is showing
function coach(text, glow = []) {
  document.querySelectorAll('.glow').forEach((el) => el.classList.remove('glow'));
  $('#coach').hidden = !text;
  if (!text) return;
  $('#coach p').textContent = text;
  audio.speak(named(text));
  glow.forEach((q) => $(q).classList.add('glow'));
}
function teach() {
  if (!lesson) return;
  const next = LESSONS.find((l) => !lesson.has(l[0]));
  if (next) coach(next[1], next[2]);
  else coach('Ready? Tap Go!', ['#hideNow']);
}
function learned(step) {
  if (!lesson || mode !== 'hide' || lesson.has(step)) return;
  lesson.add(step);
  // Doing a later step shows she knows the ones before it.
  if (step === 'paint') { lesson.add('walk'); lesson.add('climb'); }
  if (step === 'climb') lesson.add('walk');
  if (step === 'paint' && me.brush.empty()) { tip.tool = 'sponge'; tip.size = 'big'; syncStudio(); }
  teach();
}
function endLesson() {
  lesson = null;
  coach(null);
  if (!save.taught) { save.taught = true; store(); }
}

// ---------- one round: hide, hunt, and who is left at the bell ----------
// phase: prep (she walks, sticks, poses, paints), hunt, watch (she is caught, the others are still hidden), over.
let round = null;
const PALS = [['Moss', '#62bb47'], ['Dot', '#3f86e8'], ['Fizz', '#ff9330'], ['Plum', '#8a63d2'], ['Pebble', '#35b7b0']];
const setting = (key, otherwise) => { try { return localStorage.getItem(key) || otherwise; } catch (e) { return otherwise; } };
const easy = () => setting('hide3d.pace', 'easy') === 'easy';
const tagging = () => setting('hide3d.tag', 'off') === 'on';
let hunters = [];
function clearHunters() { for (const h of hunters) if (h.pal) h.pal.hunting = false; hunters = []; sight.drop(); }

function startHide(fresh) {
  endPlan();
  round = null;
  mode = 'hide';
  owed = null;
  if (fresh === true) keep.dropCamo();
  later = [];
  loadRoom(roomIndex);
  sight.room(roomGroup);
  clearDabs();
  clearHunters();
  audio.setTune(0);
  audio.setRoom(room.id);
  screen('hide');
  frame();
  inside.visible = true;
  owl.root.visible = false;
  me = newMe();
  me.name = 'You';
  me.setLook(SKIN);
  tip.color = room.colors[0];
  tip.look = null;
  tip.tool = 'brush';
  const open = floorPlan().cells.reduce((a, b) => (Math.hypot(a.x, a.z - 0.9) < Math.hypot(b.x, b.z - 0.9) ? a : b));
  onFeet(me, V(open.x, 0.05, open.z), upright, V(0, 0, -1));
  Object.assign(cam, { yaw: 0, pitch: 0.42, far: 2.6, rest: 0, dodge: 0, lift: 0, wantDodge: 0, wantLift: 0, look: 0 });
  // Paint she was in the middle of, before a phone call or a bedtime, is still on her.
  const was = !friend && !lesson && save.taught && fresh !== true && keep.camo(), back = was && was.room === room.id;
  if (back) {
    me.setLook(L(was.look.c1, was.look.c2, was.look.pat));
    me.pose = was.pose;
    onFeet(me, V(...was.at), V(...was.n).normalize(), V(0, 1, 0.01));
  }
  if (!save.taught) lesson = lesson || new Set();
  round = { phase: 'prep', t: 0, tier: tierOf(room.id), prep: lesson || friend ? Infinity : PREP[easy() ? 'easy' : 'real'], pals: [], plan: null, steps: 0, creeps: 0, whistles: 0, whistleAt: -9, fooled: 0, looks: 0, stood: 0, lastTick: 0, lesson: !!lesson, tag: tagging() && !friend && !lesson, moved: 0 };
  tuckIn(true);
  me.snap();
  if (back && was.paint && me.brush.load(was.paint)) { me.root.updateMatrixWorld(true); me.brush.lineUp((p) => linedUp(me, p)); }
  cam.at.copy(me.root.position);
  if (!friend) callPals(R0(level()));
  crewRow();
  $('#stick').hidden = false;
  $('#acts').hidden = false;
  $('#timer').hidden = !Number.isFinite(round.prep);
  setTimer(round.prep, round.prep);
  chip(friend ? `Player ${friend.turn + 1} hides` : room.name);
  me.bounce(6);
  sfx.call(who.voice);
  if (lesson) { lesson.clear(); teach(); }
  else toast(friend ? `No peeking, Player ${2 - friend.turn}!` : back ? 'Your paint is still on! Keep going.' : 'Find a spot, then paint yourself!', 3000);
}
const chip = (text) => { $('#chip').textContent = text; };
const R0 = (l) => Math.min(crewSize(l) + (save.won[room.id] ? 1 : 0), 4);

// The others hide too. They run off, find a spot, and paint themselves while she does.
function callPals(count) {
  const plan = floorPlan(), picks = [...PALS].sort(() => Math.random() - 0.5).slice(0, count);
  picks.forEach(([name, color], i) => {
    const d = addDab(SKIN);
    d.name = name;
    d.color = color;
    d.skill = 0.3 + Math.random() * 1.5;
    const side = i % 2 ? 1 : -1, near = plan.cells.reduce((a, b) => (Math.hypot(a.x - side * (1.3 + (i >> 1)), a.z - 0.2) < Math.hypot(b.x - side * (1.3 + (i >> 1)), b.z - 0.2) ? a : b));
    onFeet(d, V(near.x, 0.05, near.z), upright, V(0, 0, -1));
    d.loose = true;
    d.root.position.copy(d.crawl.p).y += 0.46;
    stand(d, 1);
    cast(Object.assign(d, { spot: { point: d.crawl.p.clone(), normal: upright.clone(), raw: upright.clone() } }));
    round.pals.push(d);
  });
  const probe = makeDab(START_LOOK);
  scene.add(probe.root);
  probe.root.visible = false;
  round.plan = { job: spotsAround(count, probe), probe };
}
function endPlan() {
  const p = round?.plan;
  if (!p) return;
  scene.remove(p.probe.root);
  if (p.probe.shadow) scene.remove(p.probe.shadow);
  p.probe.dispose();
  round.plan = null;
}
function updatePals(dt, rush) {
  const plan = round.plan;
  if (plan) {
    const until = performance.now() + 4;
    let turn;
    do turn = plan.job.next(); while (!turn.done && (rush || performance.now() < until));
    if (plan.probe.shadow) plan.probe.shadow.visible = false;
    if (turn.done) {
      endPlan();
      const spots = turn.value;
      round.pals.forEach((d, i) => { if (spots[i]) { d.goal = spots[i]; d.path = floorPlan().path(d.crawl.p, d.goal.point); d.wait = 0.4 + i * 0.7; } });
      // Nowhere good left for the last one: he sits this round out.
      for (const d of round.pals.filter((p) => !p.goal)) { scene.remove(d.root); if (d.shadow) scene.remove(d.shadow); d.dispose(); dabs.splice(dabs.indexOf(d), 1); round.pals.splice(round.pals.indexOf(d), 1); }
      crewRow();
    }
  }
  for (const d of round.pals) {
    if (!d.goal || d.tucked) continue;
    if ((d.wait -= dt) > 0) continue;
    const c = d.crawl;
    if (d.path.length) {
      const to = d.path[0], x = to.x - c.p.x, z = to.z - c.p.z, far = Math.hypot(x, z), step = Math.min(far, 2.2 * dt);
      if (far < 0.05) { d.path.shift(); continue; }
      c.p.x += x / far * step; c.p.z += z / far * step;
      c.dir.lerp(go.set(x / far, 0, z / far), Math.min(1, dt * 8));
      d.stride += step;
      stand(d, dt);
      continue;
    }
    tuckPal(d);
    d.painted = 3 + Math.random() * 6;
  }
  for (const d of round.pals) if (d.tucked && d.painted > 0 && (d.painted -= dt) <= 0) paintPal(d);
}
function tuckPal(d, quick) {
  const from = d.root.position.clone();
  d.tucked = true;
  d.loose = false;
  d.eye = d.goal.eye || home.clone();
  d.pose = d.goal.pose;
  d.setHidden(true);
  d.solid = true;
  place(d, d.goal);
  d.root.scale.multiplyScalar(0.85 + Math.random() * 0.15);
  aim(d, d.goal.info);
  d.crawl.p.copy(d.goal.point);
  if (quick) d.snap(); else hopFrom(d, from);
}
// Some paint better than others, so there is always somebody to find.
function paintPal(d) {
  d.painted = 0;
  const off = R.seekOffset(level(), 0) * d.skill * (Math.random() < 0.5 ? -1 : 1), l = d.goal.look;
  d.setLook(L(shade(l.c1, off), shade(l.c2, off), l.pat));
  if (mode === 'hide') burst(d.root.position, [l.c1, l.c2], 8);
}
// Everyone still hiding, and everyone found, in a row along the top.
function crewRow() {
  const host = $('#crew'), all = round ? [me, ...round.pals] : [];
  host.textContent = '';
  for (const d of all) {
    const s = document.createElement('span');
    s.className = (d.caught ? 'caught' : '') + (d === me ? ' you' : '');
    s.innerHTML = `${art.dab(L(d === me ? mine.look?.c1 || START_LOOK.c1 : d.color), d.caught ? 'oops' : 'wink')}<small>${d === me ? 'You' : d.name}</small>`;
    host.append(s);
  }
  host.hidden = !all.length || !!friend;
}

// Ready, or out of time: in comes the seeker.
function startSearch() {
  if (mode !== 'hide' || !round || round.phase !== 'prep') return;
  if (spy) { spy.back = false; endSpy(); }
  if (studio) { leaveStudio(); }
  finishEase();
  me.travel = null;
  keepNow();
  if (friend) { me.snap(); passOver(); return; }
  mode = 'search';
  while (round.plan) updatePals(0, true);
  for (const d of round.pals) { if (!d.tucked) tuckPal(d, true); d.travel = null; settleAt(d); if (d.painted) paintPal(d); d.snap(); }
  const first = round.lesson;
  audio.setTune(1);
  screen('search');
  inside.visible = true;
  owl.root.visible = true;
  round.phase = 'hunt';
  round.t = 0;
  round.time = huntTime(level());
  me.setHidden(true);
  me.snap();
  sfx.hide();
  if (first) endLesson(); else coach(null);
  hunters = [newHunter(owl, { x: 0, z: 3.1, yaw: Math.PI, keen: keenness(level(), easy()) * (first ? 0.6 : 1) })];
  $('#stick').hidden = false;
  $('#whistle').hidden = false;
  $('#look').hidden = false;
  lookButton();
  chip('Shh… hide!');
  crewRow();
  setTimer(round.time, round.time);
  sfx.call(who.voice);
  chat(act.HABITS[room.id].hello);
  toast(first ? 'Stay very, very still!' : 'Here he comes! Stay still.'.replace('he comes', `comes ${who.name}`), 2600);
}
function settleAt(d) { if (d.rest) d.root.position.copy(d.rest); }

// Anyone who seeks: the room's own seeker, or a hider who was caught and joined in.
const stillHiding = () => (mode === 'seek' ? dabs.filter((d) => !d.found) : dabs.filter((d) => !d.caught));
function newHunter(body, options) {
  const plan = floorPlan(), world = { plan, cells: plan.cells, hiders: stillHiding, at: (h) => h.root.position, tell: (what, data) => told(what, data) };
  const h = { body, brain: makeHunter(world, { pace: easy() ? 0.85 : 1, ...options }), pal: null, eye: V(0, 0, 0), last: new Map() };
  body.root.scale.setScalar(1.2);
  return h;
}
function joinHunt(d) {
  const at = d.root.position, cell = floorPlan().cells.reduce((a, b) => (Math.hypot(a.x - at.x, a.z - at.z) < Math.hypot(b.x - at.x, b.z - at.z) ? a : b));
  d.setHidden(false);
  d.setLook(L(d.color));
  d.outline?.(false);
  d.hopTo = null;
  d.flat = false;
  d.solid = false;
  d.loose = true;
  d.hunting = true;
  onFeet(d, V(cell.x, 0.05, cell.z), upright, V(0, 0, 1));
  const h = newHunter(d, { x: cell.x, z: cell.z, keen: 0.7 * keenness(level(), easy()) });
  h.pal = d;
  hunters.push(h);
  toast(`${d.name} is seeking now!`, 1500);
}
const eyeOf = (h) => h.eye.set(h.brain.x, 1.5, h.brain.z);
const clear = (eye, d) => {
  for (const y of [0.05, 0.3, -0.2]) {
    sightTo.copy(d.root.position).sub(eye); sightTo.y += y;
    const far = sightTo.length();
    ray.set(eye, sightTo.normalize());
    const hit = ray.intersectObjects(builder.surfaces, false)[0];
    if (!hit || hit.distance > far - 0.5) return true;
  }
  return false;
};
let turnOf = 0, lastLook = 0;
function updateHunters(dt, now, rush) {
  for (const h of hunters) {
    h.brain.update(dt);
    const b = h.brain;
    if (h.pal) { const c = h.pal.crawl; c.p.set(b.x, 0.05, b.z); c.dir.set(Math.sin(b.yaw), 0, Math.cos(b.yaw)); h.pal.stride = b.walked; stand(h.pal, dt); }
    else if (!h.body.flying) {
      h.body.root.position.set(b.x, 0.98 + Math.abs(Math.sin(b.walked * 4)) * 0.09, b.z);
      h.body.root.rotation.y = b.yaw;
    }
  }
  sight.pump();
  if (now < lastLook) lastLook = 0;
  if (sight.busy || now - lastLook < 0.15) return;
  // One look at a time, taking turns, so the drawing is spread out.
  const pairs = [];
  for (const h of hunters) for (const d of stillHiding()) pairs.push([h, d]);
  for (let i = 0; i < pairs.length; i++) {
    const [h, d] = pairs[(turnOf + i) % pairs.length];
    if (h.brain.mood === 'enter' || h.brain.mood === 'tag' || !h.brain.sees(d) || !clear(eyeOf(h), d)) { h.last.delete(d); continue; }
    turnOf = (turnOf + i + 1) % pairs.length;
    lastLook = now;
    sight.look(h.eye, d, (seen) => {
      if (!hunters.includes(h) || !stillHiding().includes(d)) return;
      const out = standsOut(seen), since = Math.min(0.8, now - (h.last.get(d) ?? now - 0.12));
      h.last.set(d, now);
      const moving = d === me && round && mode === 'search' ? (me.crawl.speed || (round.moved ? 0.6 : 0)) : 0;
      if (d === me && round && mode === 'search') { round.looks++; round.stood += out; }
      h.brain.saw(d, out, since, moving);
    });
    if (rush) sight.pump(true);
    return;
  }
}
// Said out loud in the seeker's own voice, as well as shown.
function chat(text) { say(text); audio.speak(named(text), act.HABITS[room.id].pitch); }
const perform = (name) => act.start(owl, name);
const lines = (list) => { const l = list.filter((x) => x !== lines.last); return (lines.last = pick(l)); };
function told(what, { hunter, hider, how }) {
  const h = hunters.find((x) => x.brain === hunter), boss = h && !h.pal, mineToo = hider && hider === me && mode === 'search';
  if (what === 'tag') { caught(hider, h); return; }
  if (!boss) { if (what === 'curious') sfx.tap(); return; }
  if (what === 'look' && Math.random() < 0.7) { if (Math.random() < 0.4) { const [name, words] = pick(act.HABITS[room.id].gags); chat(words); perform(name); } else chat(lines(HOOT_LINES)); }
  if (what === 'heard') { chat(how === 'whistle' ? pick(['Who whistled?', 'Ooh! A whistle! Coming!']) : pick(act.PATTER)); }
  if (what === 'nobody') { chat(pick(act.COLD_TRAIL)); perform('sniff'); }
  if (what === 'curious') { chat(pick(act.NEAR)); if (mineToo) sfx.almost(); }
  if (what === 'stare') { perform('lean'); if (mineToo) { round.stare = true; if (wanted !== 'room' && !me.loose) openEyes(); } }
  if (what === 'fooled') {
    chat(pick(act.HABITS[room.id].fooled)); perform('think');
    if (mineToo) { round.fooled++; round.stare = false; after(0.9, () => toast('You fooled him!'.replace('him', who.name), 1600)); sfx.sparkle(); }
  }
  if (what === 'spot') { chat('Wait… I see you!'); sfx.alarm(); if (mineToo) leaveEyes(); }
}
function hearMe(how) { for (const h of hunters) h.brain.hear(me.root.position, how, me); }
function whistle() {
  if (mode !== 'search' || round?.phase !== 'hunt' || me.caught || round.t - round.whistleAt < 5) return;
  round.whistleAt = round.t;
  round.whistles++;
  sfx.whistle();
  me.bounce(1);
  for (let i = 0; i < 3; i++) after(i * 0.14, () => burst(me.root.position.clone().add(V(0, 0.5, 0)), ['#ffd23f'], 3));
  hearMe('whistle');
}
// Found! Up they jump, laughing. In tag mode they grab a glass and join the seeker.
function caught(d, h) {
  if (mode === 'seek') { if (!d.found) foundDab(d, h); return; }
  if (!round || d.caught || round.phase === 'over') return;
  d.caught = true;
  d.travel = null;
  if (d === me) { round.caughtAt = round.t; round.wore = { pat: wornPrint(), pose: me.pose, kind: kindOf(me.spot) }; leaveEyes(); popOut(); me.loose = false; for (const q of ['#whistle', '#drop', '#look', '#stick', '#posebox']) $(q).hidden = true; stick.x = stick.y = 0; stick.id = null; }
  else { d.setHidden(false); d.solid = false; d.setLook(L(d.color)); d.pose = 'star'; d.bounce(10); after(0.2, sfx.giggle); burst(d.root.position, ['#ffd23f', d.color], 20); }
  sfx.found();
  if (h) { chat(d === me ? 'Peekaboo! I see you!' : `Found you, ${d.name}!`); if (!h.pal) perform('dance'); }
  crewRow();
  const left = stillHiding();
  if (!left.length) { overIn(2.2); return; }
  if (round.tag) after(2, () => { if (round?.phase === 'hunt' || round?.phase === 'watch') { if (d === me) joinIn(); else joinHunt(d); } });
  else if (d === me) after(2, startWatch);
}
// Out, but not gone: she follows the seeker round, or skips to the end.
function startWatch() {
  if (mode !== 'search' || round.phase !== 'hunt') return;
  round.phase = 'watch';
  $('#stick').hidden = $('#look').hidden = true;
  $('#skipWatch').hidden = false;
  glass.userData.skin.color.set(SEEKERS[room.id].fur || '#a9714b');
  chip('Who else is hiding?');
  toast('Shh! The others are still hiding.', 2200);
  blink();
}
// Caught in a tag round: now she seeks as well, on foot.
function joinIn() {
  if (mode !== 'search' || round.phase !== 'hunt') return;
  round.phase = 'join';
  me.hunting = true;
  me.root.visible = false;
  if (me.shadow) me.shadow.visible = false;
  startWalk();
  const at = floorPlan().path({ x: me.root.position.x, z: me.root.position.z }, me.root.position);
  walk.x = at[0]?.x ?? walk.x; walk.z = at[0]?.z ?? walk.z;
  $('#look').hidden = true;
  chip('Now you seek!');
  toast('You’re a seeker now! Find the others.', 2600);
}
const watchAt = V(0, 0, 0);
// Through the seeker's own eyes, glass in hand. At the bell, a look at whoever was never found.
function watchCamera(dt) {
  const show = round.phase === 'over' && round.show, b = hunters[0].brain;
  owl.root.visible = false;
  glass.visible = !show;
  if (show) { insideLens(inRoom(watchAt.copy(show.eye).lerp(show.root.position, 0.25)), 60); camera.lookAt(show.root.position); return; }
  const bob = Math.sin(b.walked * 4);
  insideLens(watchAt.set(b.x, 1.55 + Math.abs(bob) * 0.04, b.z), 70);
  camera.rotation.set(b.pitch, b.yaw + Math.PI, 0, 'YXZ');
  holdGlass(bob);
}
function updateHunt(dt, rush) {
  if (round.phase === 'over') return;
  round.t += dt;
  const left = Math.max(0, round.time - round.t);
  setTimer(left, round.time);
  if (left < 6 && Math.ceil(left) !== round.lastTick) { round.lastTick = Math.ceil(left); sfx.tick(); }
  if (round.overAt === undefined) updateHunters(dt, round.t, rush);
  const boss = hunters[0]?.brain, sure = Math.max(0, ...hunters.map((h) => (me.caught ? 0 : h.brain.mind(me).sure)));
  round.sure = sure;
  const step = me.caught ? 0 : boss?.mood === 'tag' && boss.on === me ? 3 : sure > 0.65 ? 2 : sure > 0.16 ? 1 : 0;
  setHidden($('#sure'), !step);
  setText($('#sure'), ['', '?', '??', '!'][step]);
  setStep($('#sure'), step);
  if (round.stare) { if ((round.beat = (round.beat || 0) - dt) <= 0) { round.beat = 0.85; sfx.heart(); } if (boss.mood !== 'check') round.stare = false; }
  else if (eyes && wanted !== 'eyes' && (eyes.away = (eyes.away || 0) + dt) > 0.8) leaveEyes();
  if (wanted === 'eyes' && !me.loose && !me.caught && !eyes) openEyes();
  // The light goes where the seeker looks.
  if (boss) {
    beam.intensity = 0.5;
    beam.position.set(boss.x, 1.6, boss.z);
    beam.target.position.lerp(lineQ.set(boss.x + Math.sin(boss.yaw) * 3, 1.5 + Math.sin(boss.pitch) * 3, boss.z + Math.cos(boss.yaw) * 3), Math.min(1, dt * 6));
  }
  updateBubbles(dt);
  if (left <= 0 && round.overAt === undefined) overIn(0);
}
function overIn(seconds) { round.overAt = round.t; after(seconds, () => finishRound()); }
// The bell. One hider still hidden wins it for all the hiders.
function finishRound() {
  if (mode !== 'search' || round.phase === 'over') return;
  const joined = round.phase === 'join';
  round.phase = 'over';
  hunters.forEach((h) => { h.last.clear(); });
  sight.drop();
  for (const q of ['#sure', '#look', '#whistle', '#drop', '#skipWatch', '#stick', '#timer']) $(q).hidden = true;
  $('#toast').classList.remove('show');
  beam.intensity = 0;
  leaveEyes();
  owl.root.visible = true;
  if (joined) { leaveWalk(); inside.visible = true; me.root.visible = true; }
  const left = stillHiding();
  round.won = left.length > 0;
  if (me.caught) {
    for (const d of left) { d.setHidden(false); d.solid = false; d.setLook(L(d.color)); d.pose = 'star'; d.bounce(9); burst(d.root.position, ['#ffd23f', d.color], 20); }
    if (left.length) { chat('I give up! Where is everyone?'); sfx.giggle(); gaze.copy(left[0].root.position); round.show = left[0]; }
    after(left.length ? 2.6 : 0.8, () => hideResult());
    return;
  }
  round.wore = { pat: wornPrint(), pose: me.pose, kind: kindOf(me.spot) };
  finishEase();
  shoot();
  keep.dropCamo();
  // The seeker gives up right beside her, back turned. The best moment is hers: BOO!
  const from = owl.root.position.clone();
  owl.flying = { from, to: beside(me), k: 0 };
  Object.assign(cam, { yaw: Math.atan2(me.eye.x - me.root.position.x, me.eye.z - me.root.position.z), pitch: 0.2, rest: -9 });
  chat('I give up! Where are you?');
  sfx.call(who.voice);
  after(1.4, () => { $('#boo').hidden = false; });
  after(7, boo);
}
// The free bit of floor nearest her, on the side the picture is taken from.
function beside(d) {
  const p = d.root.position, to = lineQ.copy(d.eye).sub(p).setY(0).normalize(), side = V(to.z, 0, -to.x);
  let best = null, top = Infinity;
  for (const c of floorPlan().cells) for (const s of [-1, 1]) {
    const far = Math.hypot(c.x - (p.x + to.x * 0.7 + side.x * 1.15 * s), c.z - (p.z + to.z * 0.7 + side.z * 1.15 * s));
    if (far < top) { top = far; best = c; }
  }
  return V(best.x, 0.98, best.z);
}

// ---------- looking out through her own eyes ----------
// When he comes to stare, the picture cuts to what she sees. A button picks one view to keep.
let eyes = null, wanted = 'auto';
const gaze = V(0, 0, 0), eyeAt = V(0, 0, 0);
function blink() { const l = $('#lids'); l.classList.remove('blink'); void l.offsetWidth; l.classList.add('blink'); }
function openEyes() {
  if (eyes || !me || me.caught) return;
  finishEase();
  eyes = { t: 0 };
  me.root.visible = false;
  if (me.shadow) me.shadow.visible = false;
  gaze.copy(owl.root.position);
  document.body.classList.add('eyes');
  blink();
  lookButton();
}
function leaveEyes() {
  if (!eyes) return;
  eyes = null;
  if (me) { me.root.visible = true; if (me.shadow) me.shadow.visible = true; }
  document.body.classList.remove('eyes', 'held');
  blink();
  lookButton();
}
function eyesCamera(dt) {
  const n = me.spot.normal, wall = kindOf(me.spot) === 'wall';
  eyeAt.copy(me.root.position);
  if (wall) eyeAt.addScaledVector(n, 0.42); else eyeAt.y += 0.28;
  eyeAt.y = Math.max(0.35, eyeAt.y);
  inRoom(eyeAt);
  gaze.lerp(lineN.copy(owl.root.position).setY(owl.root.position.y + 0.25), Math.min(1, dt * 5));
  insideLens(eyeAt, 74);
  camera.lookAt(gaze);
}
// A wide lens for standing in the room.
function insideLens(at, wide) {
  lensNow = 'inside';
  camera.clearViewOffset();
  camera.up.set(0, 1, 0);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = Math.min(105, (camera.aspect < 1 ? wide : wide * 0.8) * zoom);
  camera.updateProjectionMatrix();
  camera.position.copy(at);
}
function lookButton() {
  $('#look span').textContent = mode === 'seek' ? (walk ? 'Whole room' : 'My eyes') : eyes ? 'See me' : 'My eyes';
}
function switchLook() {
  if (mode === 'search' && round?.phase === 'hunt') {
    wanted = eyes ? 'room' : 'eyes';
    if (eyes) leaveEyes(); else openEyes();
  } else if (mode === 'seek' && seek && !seek.done) {
    if (walk) leaveWalk(); else startWalk();
    try { localStorage.setItem('hide3d.view', walk ? 'eyes' : 'room'); } catch (e) { /* just this time */ }
  }
  lookButton();
}

// Out of hiding, back in the colors she designed for herself.
function popOut() {
  me.setHidden(false);
  me.flat = false;
  me.pose = 'star';
  me.bounce(10);
  sfx.giggle();
  burst(me.root.position, ['#ff6fae', '#ffd23f', '#31c8ff', '#8ee53f'], 30);
}
function boo() {
  if ($('#boo').hidden || mode !== 'search') return;
  $('#boo').hidden = true;
  popOut();
  toast('BOO!', 1000);
  perform('boo');
  chat(pick(['Waaah! Ha ha! You were RIGHT THERE!', 'Eek! Oh, you clever lizard!', 'Yikes! Ha! I looked at you TWICE!']));
  owl.root.rotation.y = Math.atan2(me.root.position.x - owl.root.position.x, me.root.position.z - owl.root.position.z);
  confetti(50);
  for (const d of round.pals) if (!d.caught) { d.setHidden(false); d.solid = false; d.setLook(L(d.color)); d.pose = 'star'; d.bounce(9); }
  after(2.5, () => hideResult());
}
// A photo of the hiding place with her in it, taken from where a seeker looks.
let photo = null;
function shoot() {
  photo = null;
  try {
    const seen = [owl.root, motes, glass].map((o) => [o, o.visible]);
    seen.forEach(([o]) => { o.visible = false; });
    insideLens(me.eye, 60);
    // She is never in the exact middle, so it stays a puzzle.
    camera.lookAt(me.root.position.clone().add(V((Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.5, 0)));
    camera.updateMatrixWorld();
    renderer.setScissorTest(false);
    renderer.render(scene, camera);
    seen.forEach(([o, v]) => { o.visible = v; });
    const side = Math.min(canvas.width, canvas.height), size = 264, c = document.createElement('canvas');
    c.width = c.height = size;
    c.getContext('2d').drawImage(canvas, (canvas.width - side) / 2, (canvas.height - side) / 2, side, side, 0, 0, size, size);
    photo = c.toDataURL('image/jpeg', 0.78);
    keep.addPhoto({ img: photo, room: room.id, blend: vanished() });
    sfx.shutter();
  } catch (e) { owl.root.visible = motes.visible = true; }
}
// How invisible she really was, averaged over every look a seeker took at her. 100 if nobody ever looked her way.
const vanished = () => Math.round(100 - 100 * (round.looks ? round.stood / round.looks : 0));
// The pattern she is wearing by the time it matters: whatever covers most of her.
function wornPrint() { return me.brush.mostly() || me.look.pat; }

function hideResult() {
  const id = room.id, tier = round.tier, got = [], best = tier ? save.two : save.hide, number = R.roundNo(roomIndex, tier), prize = R.BONUS[id] || R.ROUNDS[number - 1];
  const out = !!me.caught, lasted = out ? round.caughtAt / round.time : 1;
  const stars = hidingStars({ caught: out, lasted, fooled: round.fooled, whistles: round.whistles });
  best[id] = Math.max(best[id] || 0, stars);
  if (!out) save.won[id] = 1;
  award(got, R.hideStickers({ found: out, score: round.looks > 5 ? vanished() : 0, stars, ...round.wore, room: id, moves: round.creeps }));
  medals(got);
  store();
  const left = round.pals.filter((d) => !d.caught), names = left.map((d) => d.name).join(' and ');
  const title = !out ? 'You won!' : left.length ? 'Your team won!' : 'Everyone found!';
  const line = !out ? (round.fooled ? `${who.name} looked right at you and saw a wall!` : pick([prize.win, ...HIDE_LINES]))
    : left.length ? `${names} stayed hidden for the whole team!`
      : pick(['So close! Paint a bit more next time.', 'Good hiding! Try a flatter pose next time.', 'He saw something move. Stay very still!'].filter((l) => round.creeps || !/move/.test(l))).replace('He saw', `${who.name} saw`);
  showResult(title, stars, line, got, {
    photo: out ? null : photo,
    dab: art.dab(me.brush.mainColor() ? L(me.brush.mainColor()) : me.look, out ? (stars || left.length ? 'wink' : 'oops') : 'cheer'), sad: out && !left.length,
    hoot: face(id, round.won ? 'shock' : 'proud'),
    crew: out ? round.pals.map((d) => `<div class="crew">${art.dab(L(d.color), d.caught ? 'wink' : 'cheer')}</div>`) : null,
    next: 'Swap! I seek',
    prize: out ? null : { title: room.bonus ? 'Bonus prize' : `Round ${number} prize`, name: prize.prize, top: stars === 3 },
  });
}
function award(got, keys) {
  for (const key of keys) if (!save.stickers.includes(key)) { save.stickers.push(key); got.push(key); }
}
function medals(got) {
  award(got, R.medalStickers(ROOMS.filter((r) => !r.bonus).map((r) => Math.max(save.hide[r.id] || 0, save.seek[r.id] || 0))));
}
const STAR_PATH = '<svg viewBox="0 0 24 24"><path d="M12 2l3 6.3 6.9.9-5 4.8 1.3 6.8L12 17.5 5.8 20.8 7.1 14l-5-4.8 6.9-.9z" stroke-linejoin="round"/></svg>';
let unopened = [];
function showResult(title, stars, line, got, scene) {
  $('#bubble').classList.remove('show');
  $('#toast').classList.remove('show');
  $('#rDab').innerHTML = scene.dab;
  $('#rDab').hidden = !scene.dab;
  document.querySelectorAll('#rScene .crew').forEach((el) => el.remove());
  if (scene.crew) $('#rDab').insertAdjacentHTML('beforebegin', scene.crew.join(''));
  $('#rDab').classList.toggle('sad', !!scene.sad);
  $('#rHoot').innerHTML = scene.hoot;
  $('#rPhoto').hidden = !scene.photo;
  if (scene.photo) $('#rPhoto img').src = scene.photo;
  $('#again b').textContent = scene.again || 'Again';
  $('#next b').textContent = scene.next || 'Next: I hide';
  const prize = scene.prize;
  $('#rPrize').hidden = !prize;
  $('#rPrize').innerHTML = prize ? `${art.trophy(prize.top)}<b>${prize.title}: ${prize.name}</b>` : '';
  if (prize) after(0.6, balloons);
  $('#rTitle').textContent = title;
  $('#rStars').innerHTML = STAR_PATH.repeat(3);
  $('#rLine').textContent = named(line);
  audio.speak(named(`${title} ${line}`));
  $('#rStars').hidden = !stars;
  $('#rSticker').hidden = !got.length;
  $('#rSticker').innerHTML = got.length ? `<b>New sticker${got.length > 1 ? 's' : ''}!</b>${got.map((k) => art.badge(k)).join('')}` : '';
  $('#chip').textContent = room.name;
  // Keep the card off your own Dab.
  const onRight = mode !== 'seek' && me?.root.visible && toScreen(me.root.position).x > innerWidth * 0.55;
  $('#result').classList.toggle('left', !!onRight);
  $('#result').hidden = false;
  [...$('#rStars').children].slice(0, stars).forEach((s, i) => {
    s.style.animationDelay = `${0.35 + i * 0.32}s`;
    s.classList.add('lit');
    after(0.35 + i * 0.32, () => sfx.star(i));
  });
  if (stars) after(0.3, () => { confetti(stars * 45); sfx.win(); });
  // New stickers get their own moment once the stars have landed.
  unopened = [...got];
  if (got.length) after(2.4, reveal);
}
function reveal() {
  const key = unopened.shift();
  if (!key) { $('#reveal').hidden = true; return; }
  const [, name, how] = STICKERS.find((s) => s[0] === key);
  $('#reveal').hidden = true;
  $('#bigBadge').innerHTML = art.badge(key);
  $('#stickerName').textContent = name;
  $('#stickerHow').textContent = how;
  $('#collect b').textContent = unopened.length ? `Next (${unopened.length})` : 'Yay!';
  void $('#reveal').offsetWidth;
  $('#reveal').hidden = false;
  sfx.sparkle();
  confetti(60);
}

// ---------- seek mode ----------
// Balloons float up past the card after a win.
function balloons() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const colors = ['#ff6fae', '#ffd23f', '#31c8ff', '#8ee53f', '#a267ff', '#ff8a3d'];
  for (let i = 0; i < 9; i++) {
    const b = document.createElement('i');
    b.className = 'balloon';
    b.style.cssText = `left:${i % 2 ? 89 + Math.random() * 6 : Math.random() * 5}%;background:${colors[i % 6]}`;
    $('#confetti').append(b);
    b.animate([{ transform: 'translateY(0) rotate(-6deg)' }, { transform: `translateY(${-innerHeight - 220}px) rotate(6deg)` }],
      { duration: 3200 + Math.random() * 1800, delay: Math.random() * 700, easing: 'ease-in', fill: 'backwards' }).onfinish = () => b.remove();
  }
}

let seek = null;
function shade(hex, amount) {
  const c = new THREE.Color(hex), hsl = {};
  c.getHSL(hsl, THREE.SRGBColorSpace);
  c.setHSL((hsl.h + amount * 0.25 + 1) % 1, hsl.s, Math.max(0.08, Math.min(0.94, hsl.l + amount)), THREE.SRGBColorSpace);
  return '#' + c.getHexString(THREE.SRGBColorSpace);
}
// ---------- walking around inside (first person) ----------
let walk = null;
const stick = { x: 0, y: 0, id: null };
const glass = (() => {
  const g = new THREE.Group(), gold = new THREE.MeshLambertMaterial({ color: 0xffc23c, emissive: 0x4a3000 }), wood = new THREE.MeshLambertMaterial({ color: 0x8d5a3b });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  add(new THREE.TorusGeometry(0.05, 0.008, 10, 36), gold, 0, 0, 0);
  add(new THREE.CircleGeometry(0.046, 32), new THREE.MeshBasicMaterial({ color: 0xdff6ff, transparent: true, opacity: 0.22, depthWrite: false }), 0, 0, 0);
  add(new THREE.CylinderGeometry(0.0075, 0.0095, 0.07, 12), wood, 0, -0.09, 0);
  // Her own green chameleon hand holding it.
  const skin = new THREE.MeshLambertMaterial({ color: 0xff6fae });
  g.userData.skin = skin;
  for (const [x, y, z, r] of [[-0.013, -0.106, 0.006, 0.017], [0.014, -0.1, 0.006, 0.015], [0.014, -0.121, 0.006, 0.015]]) add(new THREE.SphereGeometry(r, 14, 10), skin, x, y, z);
  const arm = add(new THREE.CylinderGeometry(0.018, 0.026, 0.16, 14), skin, 0.045, -0.18, 0.02); arm.rotation.z = 0.5;
  g.visible = false;
  camera.add(g);
  scene.add(camera);
  return g;
})();
function startWalk() {
  const plan = floorPlan();
  walk ||= { x: plan.start.x, z: plan.start.z, yaw: 0, pitch: -0.06, path: [], stride: 0, foot: 0, turn: null };
  inside.visible = true;
  glass.visible = true;
  glass.userData.skin.color.set(mine.look?.c1 || START_LOOK.c1);
  owl.root.visible = mode === 'search';
  document.body.classList.add('walking');
  $('#stick').hidden = false;
  blink();
  lookButton();
}
function leaveWalk() {
  if (!walk) return;
  walk = null;
  inside.visible = false;
  glass.visible = false;
  owl.root.visible = true;
  document.body.classList.remove('walking');
  $('#stick').hidden = true;
  stick.x = stick.y = 0;
  stick.id = null;
  blink();
  roomLens();
}
const walkAt = V(0, 0, 0);
function walkCamera(dt) {
  const w = walk, plan = floorPlan();
  if ((mode === 'seek' && seek && !seek.done && !(seek.count > 0)) || (mode === 'search' && round?.phase === 'join')) {
    let dx = 0, dz = 0;
    const push = Math.min(1, Math.hypot(stick.x, stick.y));
    if (push > 0.12) {
      w.path = [];
      const c = Math.cos(w.yaw), n = Math.sin(w.yaw), speed = 2.9 * dt;
      dx = (stick.x * c + stick.y * n) * speed;
      dz = (-stick.x * n + stick.y * c) * speed;
    } else if (w.path.length) {
      const to = w.path[0], far = Math.hypot(to.x - w.x, to.z - w.z), go = Math.min(far, 2.7 * dt);
      if (far < 0.08) w.path.shift(); else { dx = (to.x - w.x) / far * go; dz = (to.z - w.z) / far * go; }
    }
    if (dx || dz) {
      const x = w.x, z = w.z;
      plan.move(w, dx, dz);
      const went = Math.hypot(w.x - x, w.z - z);
      w.stride += went;
      if (went < 1e-4) w.path = [];
      if (w.stride > (w.foot + 1) * 0.75) { w.foot++; sfx.step(w.foot); }
    }
  }
  if (w.turn) {
    const p = w.turn.at, yaw = Math.atan2(w.x - p.x, w.z - p.z), k = Math.min(1, dt * 5), d = yaw - w.yaw;
    w.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * k;
    w.pitch += (Math.atan2(p.y - 1.7, Math.hypot(p.x - w.x, p.z - w.z)) - w.pitch) * k;
    if ((w.turn.t -= dt) <= 0) w.turn = null;
  }
  const bob = Math.sin(w.stride / 0.75 * Math.PI);
  walkAt.set(w.x, 1.7 + Math.abs(bob) * 0.045, w.z);
  insideLens(walkAt, 70);
  camera.rotation.set(w.pitch, w.yaw, 0, 'YXZ');
  holdGlass(bob);
}
function holdGlass(bob) {
  const wide = Math.tan(camera.fov * Math.PI / 360) * 0.36 * camera.aspect;
  glass.position.set(Math.min(0.17, wide * 0.62) + bob * 0.004, -0.115 + Math.abs(bob) * 0.006, -0.36);
  glass.rotation.set(0, -0.25, -0.25 + Math.sin(clock * 1.3) * 0.02);
}
// Hiding places all round the room, chosen from places she can stand, so some only show when she walks.
function findSpotsAround(count, probe) {
  const job = spotsAround(count, probe);
  let turn = job.next();
  while (!turn.done) turn = job.next();
  return turn.value;
}
function* spotsAround(count, probe) {
  const plan = floorPlan(), spots = [];
  for (let tries = 0; tries < 900 && spots.length < count; tries++) {
    yield;
    const from = pick(plan.cells), eye = V(from.x, 1.6, from.z), a = Math.random() * Math.PI * 2;
    ray.set(eye, V(Math.sin(a), -0.55 + Math.random() * 0.9, Math.cos(a)).normalize());
    const hit = ray.intersectObjects(builder.surfaces, false)[0];
    if (!hit || hit.distance < 1.5 || hit.distance > 6 || hit.object.userData.moves) continue;
    const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld), p = hit.point;
    if (n.y < -0.1 || (n.y > 0.2 && n.y < 0.6) || p.y > 3.7 || (n.y < 0.6 && p.y < 0.5) || Math.abs(p.x) > 4.86 || p.z > 3) continue;
    // Walls and furniture make better hiding places than the middle of the floor.
    if (R.kindOf(n.y, p.y) === 'floor' && (tries < 500 ? Math.random() < 0.85 : Math.random() < 0.4)) continue;
    if (spots.some((o) => o.point.distanceTo(p) < (tries < 600 ? 1.9 : 1.3))) continue;
    const s = { point: p, normal: n, object: hit.object, look: hit.object.userData.look };
    probe.pose = pick(R.BEST_POSE[kindOf(s)].concat(kindOf(s) === 'wall' ? 'climb' : 'long'));
    probe.eye = eye;
    probe.setHidden(true);
    probe.snap();
    if (me && mode === 'hide' && me.root.position.distanceTo(p) < 1.2) continue;
    place(probe, s);
    const info = yield* looking(probe);
    if (!info.looks[0] || info.total < 25 || info.covered / info.total > 0.15 || info.looks[0].n / info.total < (tries < 550 ? 0.62 : 0.42)) continue;
    spots.push({ ...s, pose: probe.pose, look: info.looks[0].look, eye, info });
  }
  return spots;
}
function startSeek() {
  const target = friend ? me : null;
  mode = 'seek';
  later = [];
  loadRoom(roomIndex);
  if (!target) { clearDabs(); me = null; }
  audio.setTune(0);
  audio.setRoom(room.id);
  screen('seek');
  sight.room(roomGroup);
  if (target) { me.travel = null; me.flat = true; }
  let view = 'eyes';
  try { view = localStorage.getItem('hide3d.view') || 'eyes'; } catch (e) { /* first person */ }
  if (friend) view = 'eyes';
  if (target) {
    target.setHidden(true);
    target.found = false;
    target.peekAt = 9;
  } else hideDabs(view === 'eyes');
  const time = friend ? R.FRIEND_TIME : view === 'eyes' ? 110 : 75;
  seek = { count: friend ? 0 : 3.6, shown: 9, tag: tagging() && !friend, stirAt: friend ? 20 : 7, misses: [], restUntil: 0, t: 0, time, left: dabs.length, total: dabs.length, done: false, hintAt: friend ? 25 : 8, lastTick: 0, warm: 0 };
  $('#chip').textContent = friend ? `Player ${2 - friend.turn} seeks` : `${room.name}: find ${seek.total} chameleons`;
  setTimer(time, time);
  const friends = $('#friends');
  friends.textContent = '';
  for (let i = 0; i < seek.total; i++) friends.append(Object.assign(document.createElement('span'), { textContent: '?' }));
  $('#hint').disabled = true;
  $('#look').hidden = !!friend;
  owl.root.position.set(-4.2, 4.3, 0.8);
  document.body.classList.toggle('counting', !friend);
  if (view === 'eyes') { startWalk(); sfx.call(who.voice); toast('Walk with the round stick. Drag to look. Tap a hiding chameleon!', 4200); }
  else toast('Tap a hiding chameleon! Watch for blinks and wiggles.', 3200);
  lookButton();
}
// A new set of little Dabs tuck themselves away.
function hideDabs(around) {
  const extra = Math.min(1, save.seekPlays[room.id] || 0);
  const count = R.seekCount(level(), extra);
  const probe = makeDab(START_LOOK);
  scene.add(probe.root);
  probe.paint.u.eye.value.copy(home);
  let spots = around ? findSpotsAround(count, probe) : [];
  probe.eye = null;
  if (spots.length < 3) spots = findSpots(count, probe);
  scene.remove(probe.root);
  if (probe.shadow) scene.remove(probe.shadow);
  probe.dispose();
  // A small color difference keeps early rounds findable.
  const off = R.seekOffset(level(), extra);
  const firstLook = easy() && !Object.values(save.seekPlays || {}).some(Boolean);
  const crew = [...PALS].sort(() => Math.random() - 0.5);
  for (const [i, s] of spots.entries()) {
    const a = Math.random() < 0.5 ? -off : off;
    const d = addDab(L(shade(s.look.c1, a), shade(s.look.c2, a), s.look.pat));
    [d.name, d.color] = crew[i % crew.length];
    d.eye = s.eye || null;
    d.pose = s.pose;
    d.setHidden(true);
    d.snap();
    place(d, s);
    d.solid = true;
    d.snap();
    d.root.scale.multiplyScalar(0.8 + Math.random() * 0.2);
    // An edge drawn round them only on Easy, until she has once found everyone. After that it's paint against her eyes.
    d.outline(firstLook);
    aim(d, behind(d));
    d.peekAt = 1 + Math.random() * 6;
    d.found = false;
  }
}
// Which hidden Dab a tap means. From inside the room it has to be in plain sight.
const sightTo = V(0, 0, 0);
function inSight(d) {
  if (!walk) return true;
  sightTo.copy(d.root.position).sub(camera.position);
  const far = sightTo.length();
  if (sightTo.dot(camera.getWorldDirection(lineN)) < 0.2) return false;
  ray.set(camera.position, sightTo.normalize());
  const hit = ray.intersectObjects(builder.surfaces, false)[0];
  return !hit || hit.distance > far - 0.55;
}
// A soap bubble she flicks at a guess. It pops where it lands.
const bubbles = [], bubbleGeo = new THREE.SphereGeometry(0.11, 14, 10), bubbleMat = new THREE.MeshBasicMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.6 });
function toss(to) {
  const m = new THREE.Mesh(bubbleGeo, bubbleMat), from = camera.position.clone().add(camera.getWorldDirection(V(0, 0, 0)).multiplyScalar(0.5));
  from.y -= 0.25;
  m.position.copy(from);
  scene.add(m);
  bubbles.push({ m, from, to: to.clone(), k: 0, far: from.distanceTo(to) });
  sfx.throw();
}
function updateBubbles(dt) {
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i];
    b.k = Math.min(1, b.k + dt * 14 / Math.max(2, b.far));
    b.m.position.lerpVectors(b.from, b.to, b.k);
    b.m.position.y += Math.sin(b.k * Math.PI) * 0.3;
    if (b.k >= 1) { scene.remove(b.m); bubbles.splice(i, 1); burst(b.to, ['#ffffff', '#bfeaff'], 6); sfx.pop(); }
  }
}
function tapSeek(x, y) {
  if (seek.done || seek.count > 0 || seek.t < seek.restUntil) return;
  let best = null, dist = Infinity;
  for (const d of dabs) {
    if (d.found) continue;
    // Close up she looks bigger, so there is more of her to tap.
    const near = walk ? 0.62 * innerHeight / (2 * Math.tan(camera.fov * Math.PI / 360) * camera.position.distanceTo(d.root.position)) : 0;
    const p = toScreen(d.root.position), r = Math.hypot(p.x - x, p.y - y);
    if (r < Math.max(44, walk ? near : innerHeight * 0.065) && r < dist && inSight(d)) { best = d; dist = r; }
  }
  if (!best) {
    const s = surfaceAt(x, y);
    // A tap on open floor walks there.
    if (walk && s && s.normal.y > 0.6 && s.point.y < 0.3) { walk.path = floorPlan().path(walk, s.point); walk.turn = null; burst(s.point, '#fff2b8', 5); sfx.tap(); return; }
    if (s && walk) toss(s.point);
    else if (s) burst(s.point, '#ffffff', 5);
    if (!walk) sfx.nope();
    const { recent, rest } = R.missRest(seek.misses, seek.t);
    seek.misses = recent;
    seek.restUntil = seek.t + rest;
    toast(rest ? 'Slow down and look carefully…' : pick(['Not there!', 'Keep looking!', 'Just paint.', 'Try another spot!']), rest ? 1500 : 900);
    return;
  }
  if (walk) { toss(best.root.position); walk.path = []; walk.turn = { at: best.root.position.clone(), t: 0.9 }; }
  foundDab(best);
}
// by: whoever found them, when it was not her.
function foundDab(d, by) {
  d.found = true;
  d.outline(false);
  d.setHidden(false);
  d.solid = false;
  if (friend) putOnMine(d);
  d.pose = 'star';
  d.bounce(10);
  const slot = $('#friends').children[seek.total - seek.left];
  slot.classList.add('found');
  slot.innerHTML = art.dab(d.look, 'cheer');
  seek.left--;
  // Show off: hop forward and turn bright so the find is obvious.
  d.hopFrom = d.root.position.clone();
  d.hopTo = d.root.position.clone().add(walk && !by ? V(0, 0.3, 0).add(lineQ.copy(camera.position).sub(d.root.position).setY(0).normalize().multiplyScalar(0.5)) : V(0, 0.45, 0.45));
  // Whichever way she was facing, she turns to whoever found her.
  if (walk) d.root.rotation.set(0, Math.atan2(camera.position.x - d.root.position.x, camera.position.z - d.root.position.z), 0);
  d.hopK = 0;
  d.paint.mat.emissive.set(0x333333);
  burst(d.root.position, ['#ff6fae', '#ffd23f', '#ffffff', d.look.c1], 26);
  sfx.found();
  after(0.25, sfx.giggle);
  toast(by ? `${by.pal?.name || 'Your helper'} found one!` : seek.left ? pick(['You found me!', 'Eek! Hee hee!', 'Good eyes!', 'Aww, you got me!']) : 'You found everyone!', 1100);
  if (seek.left && seek.tag) after(1.6, () => { if (mode === 'seek' && seek && !seek.done) { d.paint.mat.emissive.set(0); joinHunt(d); } });
  if (!seek.left) endSeek();
}
// In a tag round she hunts the others herself once she is caught.
function tapJoin(x, y) {
  let best = null, dist = Infinity;
  for (const d of stillHiding()) {
    const near = 0.62 * innerHeight / (2 * Math.tan(camera.fov * Math.PI / 360) * camera.position.distanceTo(d.root.position)), p = toScreen(d.root.position), far = Math.hypot(p.x - x, p.y - y);
    if (far < Math.max(44, near) && far < dist && inSight(d)) { best = d; dist = far; }
  }
  const s = surfaceAt(x, y);
  if (best) { toss(best.root.position); walk.turn = { at: best.root.position.clone(), t: 0.9 }; caught(best); toast(`You found ${best.name}!`, 1200); return; }
  if (s && s.normal.y > 0.6 && s.point.y < 0.3) { walk.path = floorPlan().path(walk, s.point); burst(s.point, '#fff2b8', 5); sfx.tap(); }
  else if (s) toss(s.point);
}

// ---------- two players, one tablet ----------
// One hides and paints, then hands the tablet over. Then they swap.
let friend = null;
function startFriend() { friend = { turn: 0, times: [] }; startHide(); }
function passOver() {
  mode = 'pass';
  screen('pass');
  me.setHidden(true);
  me.snap();
  frame();
  const seeker = 2 - friend.turn;
  $('#pass h2').textContent = `Player ${seeker}, your turn!`;
  $('#pass p').textContent = `Pass the tablet. Player ${friend.turn + 1} is hiding. Can you find them in ${R.FRIEND_TIME} seconds?`;
  audio.speak(`Pass the tablet! Player ${seeker}, can you find the hidden chameleon?`);
  $('#pass').hidden = false;
}
function endFriend() {
  const hid = Math.min(R.FRIEND_TIME, Math.round(seek.t)), found = !seek.left, hider = friend.turn + 1;
  friend.times.push(hid);
  const last = friend.turn === 1, [a, b] = friend.times;
  const title = !last ? (found ? `Found in ${hid} seconds!` : `Player ${hider} vanished!`) : a === b ? 'It’s a tie!' : `Player ${a > b ? 1 : 2} hid the longest!`;
  const line = !last ? `Now swap: Player ${2 - friend.turn} hides and Player ${hider} seeks.` : `Player 1 hid for ${a} seconds. Player 2 hid for ${b}. Great painting, both of you!`;
  after(1.8, () => { leaveWalk(); showResult(title, 0, line, [], { dab: art.dab(L(me.brush.mainColor() || '#ffffff'), found ? 'wink' : 'cheer'), hoot: art.trophy(true), again: last ? 'Play again' : 'Start over', next: last ? 'New room' : `Player ${2 - friend.turn} hides` }); sfx.win(); confetti(70); });
}
function endSeek() {
  seek.done = true;
  if (friend) {
    $('#timer').hidden = true;
    if (seek.left) { const d = me; d.setHidden(false); d.pose = 'star'; d.bounce(9); if (walk) walk.turn = { at: d.root.position.clone(), t: 2 }; toast('Here I am!', 1500); sfx.giggle(); }
    endFriend();
    return;
  }
  const found = seek.total - seek.left, spare = seek.time - seek.t;
  const stars = R.seekStars(found, seek.total, spare, seek.time);
  const got = [], id = room.id;
  save.seek[id] = Math.max(save.seek[id] || 0, stars);
  if (!seek.left) save.seekPlays[id] = (save.seekPlays[id] || 0) + 1;
  award(got, R.seekStickers(found, seek.total, stars));
  medals(got);
  store();
  // Anyone still hidden waves hello.
  for (const d of dabs) if (!d.found) { d.outline(false); d.setHidden(false); d.pose = 'stretch'; d.bounce(8); d.paint.mat.emissive.set(0x444444); }
  $('#timer').hidden = true;
  const crew = dabs.slice(0, 5).map((d) => `<div class="crew">${art.dab(d.look, d.found ? 'cheer' : 'wink')}</div>`);
  after(1.6, () => { leaveWalk(); showResult(seek.left ? 'Time is up!' : 'All found!', stars,
    seek.left ? `You found ${found} of ${seek.total}. The hiders win! ${pick(SEEK_TIPS)}` : pick(SEEK_LINES), got,
    { dab: '', hoot: face(id, seek.left ? 'proud' : 'shock'), crew }); });
}
function updateSeek(dt, t) {
  if (seek.done) return;
  // Eyes shut while the last ones scamper into place.
  if (seek.count > 0) {
    seek.count -= dt;
    const n = Math.min(3, Math.ceil(seek.count)), box = $('#count');
    if (n !== seek.shown) { seek.shown = n; box.hidden = true; void box.offsetWidth; box.hidden = !n; $('#count b').textContent = n; $('#count span').textContent = 'No peeking!'; if (n) sfx.count(n); if (n === 2) sfx.patter(); if (n === 1) sfx.giggle(); }
    if (seek.count <= 0) { document.body.classList.remove('counting'); box.hidden = true; blink(); sfx.call(who.voice); }
    return;
  }
  seek.t += dt;
  if (hunters.length) updateHunters(dt, seek.t, false);
  const left = Math.max(0, seek.time - seek.t);
  setTimer(left, seek.time);
  if (left < 6 && Math.ceil(left) !== seek.lastTick) { seek.lastTick = Math.ceil(left); sfx.tick(); }
  if (seek.t > seek.hintAt && $('#hint').disabled) $('#hint').disabled = false;
  // Now and then the room jumps, and hidden Dabs jump with it.
  if (seek.t > seek.stirAt) {
    seek.stirAt = seek.t + 11;
    startle();
    sfx.alarm();
    toast(`${room.startle} Who wobbled?`, 2000);
    for (const d of dabs) if (!d.found) d.peekAt = Math.min(d.peekAt, 0.2 + Math.random() * 0.6);
  }
  updateBubbles(dt);
  if (walk) {
    let near = Infinity;
    for (const d of dabs) if (!d.found) near = Math.min(near, Math.hypot(d.root.position.x - walk.x, d.root.position.z - walk.z));
    const warm = R.warmth(near);
    if (warm !== seek.warm) { if (warm > seek.warm) sfx.warm(warm); seek.warm = warm; $('#warm').dataset.step = warm; $('#warm b').textContent = ['Cold', 'Warm', 'Warmer', 'Hot!'][warm]; }
  }
  for (const d of dabs) {
    if (d.found) continue;
    d.peekAt -= dt;
    // Every few seconds a Dab peeks and wiggles.
    d.eyesShut = d.peekAt > 0;
    if (d.peekAt < 0 && d.peekAt + dt >= 0) d.bounce(2.6);
    if (d.peekAt < -1.3) d.peekAt = 3.5 + Math.random() * 5;
  }
  owl.root.position.x = (innerHeight > innerWidth ? -3.4 : -4.2) + Math.sin(t * 0.4) * 0.25;
  owl.root.rotation.y = 0.4;
  if (left <= 0 && !seek.done) endSeek();
}
function hint() {
  const d = pick(dabs.filter((o) => !o.found));
  if (!d || seek.done) return;
  sfx.sparkle();
  toast(pick(SEEK_TIPS), 2600);
  if (walk) walk.turn = { at: d.root.position.clone(), t: 1.6 };
  for (let i = 0; i < 4; i++) after(i * 0.35, () => burst(d.root.position, ['#ffd23f', '#ffffff'], 9));
  d.peekAt = -0.01;
  d.bounce(6);
  seek.hintAt = seek.t + 9;
  $('#hint').disabled = true;
}
const timerWas = { text: '', bar: '' };
function setTimer(left, total) {
  // Written only when it looks different: every change to the page costs a whole new layout.
  const text = `${Math.ceil(left)}s`, bar = `scaleX(${Math.ceil(left / total * 100) / 100})`;
  if (timerWas.text !== text) $('#timerText').textContent = timerWas.text = text;
  if (timerWas.bar !== bar) $('#timerBar').style.transform = timerWas.bar = bar;
}

// ---------- input ----------
let press = null;
canvas.addEventListener('pointerdown', (e) => {
  if (painter()) {
    // One painting finger at a time. A palm resting beside her never blocks it.
    if (stroke) return;
    if (studio && !studio.picking && startStroke(e)) { press = null; peekTarget = 0; return; }
  }
  if (press && press.id !== e.pointerId && (mode === 'hide' || mode === 'search')) return;
  press = { id: e.pointerId, orbit: studio ? { yaw: studio.yaw, pitch: studio.pitch, lookX: studio.lookX, lookY: studio.lookY } : { yaw: cam.yaw, pitch: cam.pitch }, x: e.clientX, y: e.clientY, peek: peekTarget, spin: studio ? studio.spin : 0, dragged: false };
  // Seeking answers on touch-down so quick taps never get lost.
  if (mode === 'seek' && seek && !seek.done) { if (walk) { press.yaw = walk.yaw; press.pitch = walk.pitch; } else tapSeek(e.clientX, e.clientY); }
});
canvas.addEventListener('pointermove', (e) => {
  if (stroke) {
    if (e.pointerId === stroke.id) moveStroke(e.clientX, e.clientY);
    return;
  }
  if (!press || e.pointerId !== press.id) return;
  if (walk && press.yaw !== undefined) {
    const x = e.clientX - press.x, y = e.clientY - press.y;
    if (Math.hypot(x, y) > 14) press.dragged = true;
    if (press.dragged) { const k = 2.6 / Math.min(innerWidth, innerHeight * 0.9); walk.turn = null; walk.yaw = press.yaw + x * k; walk.pitch = Math.max(-1.1, Math.min(0.95, press.pitch - y * k * 0.8)); }
    return;
  }
  const dx = e.clientX - press.x, dy = e.clientY - press.y;
  if (mode === 'hide' || mode === 'search') {
    if (Math.hypot(dx, dy) > 14) press.dragged = true;
    if (!press.dragged) return;
    if (studio?.picking) { studio.lookX = press.orbit.lookX + dx * 0.004; studio.lookY = Math.max(-1, Math.min(0.8, press.orbit.lookY + dy * 0.004)); }
    else if (studio) swing(dx, dy, press.orbit);
    else { cam.rest = -1.5; cam.yaw = press.orbit.yaw - dx * 0.007; cam.pitch = Math.max(-0.3, Math.min(1.2, press.orbit.pitch + dy * 0.005)); }
    return;
  }
  if (!painter()) return;
  if (Math.abs(dx) > 18) press.dragged = true;
  // In the close-up, a drag that starts beside her turns her around and never paints.
  if (studio) {
    if (press.dragged && !studio.picking) { studio.spin = press.spin + dx * 0.012; studioPose(); }
    return;
  }
  if (press.dragged) peekTarget = Math.max(-0.38, Math.min(0.38, press.peek - dx / innerWidth * 1.4));
});
addEventListener('pointerup', (e) => {
  if (stroke && e.pointerId === stroke.id) { endStroke(); return; }
  if (!press || e.pointerId !== press.id) return;
  if (!press.dragged && walk && mode === 'seek' && seek && !seek.done && e.target === canvas) tapSeek(e.clientX, e.clientY);
  if (!press.dragged && walk && round?.phase === 'join' && e.target === canvas) tapJoin(e.clientX, e.clientY);
  if (!press.dragged && painter() && e.target === canvas) {
    // Touching her brings her up close to paint. Up close, touching the room copies its color.
    if (!studio && mode === 'hide') { if (upAndAbout() && skinAt(e.clientX, e.clientY)) openStudio(); }
    else if (studio && (studio.picking || mode === 'hide')) pickColor(e.clientX, e.clientY);
  }
  peekTarget = 0;
  press = null;
});
addEventListener('pointercancel', (e) => {
  if (stroke && e.pointerId === stroke.id) { flushStroke(); stroke = null; painted(); }
  if (press && press.id !== e.pointerId) return;
  press = null;
  peekTarget = 0;
});
addEventListener('pointerdown', () => audio.unlock(), true);
addEventListener('click', (e) => { if (performance.now() - menuAt < 600) e.stopPropagation(); }, true);
// A resting finger or palm stops the browser sending clicks for other fingers, so send them.
addEventListener('pointerup', (e) => {
  const button = !e.isPrimary && e.target.closest && e.target.closest('button');
  // Only if the finger lifts on a button that is still there.
  if (button && !button.closest('#studio') && document.elementFromPoint(e.clientX, e.clientY)?.closest('button') === button) button.click();
});
// A tap just after a paint stroke can lose its click, so the paint tools answer the lifting finger
// themselves, and tell the browser not to click as well.
$('#studio').addEventListener('touchend', (e) => {
  const button = e.target.closest('button'), t = e.changedTouches[0];
  // Not cancelable means the finger was scrolling the tools, not tapping one.
  if (!button || !e.cancelable || document.elementFromPoint(t.clientX, t.clientY)?.closest('button') !== button) return;
  e.preventDefault();
  button.click();
}, { passive: false });
addEventListener('click', (e) => {
  // The app shell already clicks on buttons; only add our own when it isn't there.
  if (!window.WOW && e.target.closest('button')) sfx.tap();
});

for (const pose of Object.keys(POSES)) {
  const b = document.createElement('button');
  b.dataset.pose = pose;
  b.innerHTML = `<svg viewBox="0 0 24 24">${POSE_ICONS[pose]}</svg>${POSE_NAMES[pose]}`;
  b.onclick = () => setPose(pose);
  $('#poses').append(b);
}
for (const [tool, name, icon] of [['brush', 'Brush', '<path d="M20 3c-6 2-10 6-12 10l3 3c4-2 8-6 10-12z"/><path d="M7 14c-3 0-3 4-5 5 3 2 8 1 8-2z"/>'], ['sponge', 'Sponge', '<rect x="3" y="7" width="18" height="12" rx="4"/><g fill="#fff8"><circle cx="8" cy="11" r="1.600"/><circle cx="13" cy="14" r="1.800"/><circle cx="17" cy="10.500" r="1.300"/></g>'],
  ['print', 'Pattern', '<path d="M12 4l2 4.300 4.700.6-3.400 3.300.8 4.700L12 14.700 7.900 16.900l.8-4.700L5.300 8.900 10 8.300z"/><circle cx="5" cy="18.500" r="2"/><circle cx="19" cy="18.500" r="2"/>'], ['rainbow', 'Rainbow', '<path d="M2 18a10 10 0 0 1 20 0h-3a7 7 0 0 0-14 0z" fill="#ff5f6d"/><path d="M5 18a7 7 0 0 1 14 0h-2.500a4.500 4.500 0 0 0-9 0z" fill="#ffd257"/><path d="M7.500 18a4.500 4.500 0 0 1 9 0H14a2 2 0 0 0-4 0z" fill="#3f86e8"/>'],
  ['smudge', 'Swirl', '<path d="M12 12a2 2 0 1 1 2 2 4.500 4.500 0 1 1 3-7M12 12a5 5 0 0 0 5 5 7.500 7.500 0 1 1 2-11" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round"/>']]) {
  const b = document.createElement('button');
  b.dataset.tool = tool;
  b.innerHTML = `<svg viewBox="0 0 24 24">${icon}</svg><span>${name}</span>`;
  b.onclick = () => {
    // Tapping the sponge again goes back to copying whatever is behind her.
    if (tool === 'sponge' && tip.tool === 'sponge') tip.look = null;
    tip.tool = tool;
    if (studio?.picking) setPicking(false);
    syncStudio();
  };
  $('#kit').append(b);
}
for (const pat of PRINTS) {
  const b = document.createElement('button');
  b.dataset.print = pat;
  b.setAttribute('aria-label', pat);
  b.onclick = () => { tip.print = pat; tip.tool = 'print'; syncStudio(); };
  $('#prints').append(b);
}
// The walking stick: how far her thumb is from the middle.
const pad = $('#stick');
function knob() { const reach = (pad.offsetWidth || 160) * 0.3; pad.firstElementChild.style.transform = `translate(${stick.x * reach}px,${stick.y * reach}px)`; }
function steer(e) {
  const box = pad.getBoundingClientRect(), x = (e.clientX - box.x) / box.width * 2 - 1, y = (e.clientY - box.y) / box.height * 2 - 1, m = Math.max(0.75, Math.hypot(x, y));
  stick.x = x / m; stick.y = y / m; knob();
}
pad.addEventListener('pointerdown', (e) => { stick.id = e.pointerId; try { pad.setPointerCapture(e.pointerId); } catch (err) { /* test pointer */ } steer(e); });
pad.addEventListener('pointermove', (e) => { if (e.pointerId === stick.id) steer(e); });
for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(kind, (e) => { if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; knob(); } });
$('#look').onclick = switchLook;
$('#zoomIn').onclick = () => setZoom(zoom * 0.82);
$('#zoomOut').onclick = () => setZoom(zoom * 1.22);
// Two fingers on the room, apart to go closer and together to see more.
const pinch = new Map();
let pinchFrom = null;
const gap = () => { const [a, b] = [...pinch.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
canvas.addEventListener('pointerdown', (e) => {
  pinch.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch.size === 2 && lensNow === 'inside') { pinchFrom = { gap: Math.max(30, gap()), zoom }; if (press) press.dragged = true; }
}, true);
canvas.addEventListener('pointermove', (e) => {
  if (!pinch.has(e.pointerId)) return;
  pinch.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinchFrom && pinch.size === 2) { setZoom(pinchFrom.zoom * pinchFrom.gap / Math.max(30, gap())); if (press) press.dragged = true; e.stopImmediatePropagation(); }
}, true);
for (const kind of ['pointerup', 'pointercancel']) addEventListener(kind, (e) => { pinch.delete(e.pointerId); if (pinch.size < 2) pinchFrom = null; }, true);
$('#boo').onpointerdown = boo;
$('#boo').onclick = boo;
$('#goMine').onclick = startMine;
$('#goFriend').onclick = startFriend;
$('#passGo').onclick = startSeek;
$('#hideNow').onclick = startSearch;
$('#paintMe').onclick = openStudio;
$('#poseBtn').onclick = () => { $('#posebox').hidden = !$('#posebox').hidden; syncPanel(); if (!$('#posebox').hidden && lesson && mode === 'hide') $('#poses').classList.add('glow'); };
$('#spy').onclick = startSpy;
$('#spyToo').onclick = startSpy;
$('#drop').onclick = dropDown;
$('#whistle').onclick = whistle;
$('#skipWatch').onclick = () => { if (round?.phase === 'watch') { round.phase = 'hunt'; finishRound(); } };
// Easy gives longer to hide and a sleepier seeker. Tag: whoever is caught seeks too.
function settings() {
  $('#pace').innerHTML = easy() ? '🐢 Easy' : '🐇 Fast';
  $('#tagMode').innerHTML = tagging() ? '🏃 Tag: on' : '🏃 Tag: off';
  $('#tagMode').classList.toggle('gold', tagging());
}
const flip = (key, a, b, now) => { try { localStorage.setItem(key, now ? b : a); } catch (e) { /* only this time */ } settings(); };
$('#pace').onclick = () => { flip('hide3d.pace', 'easy', 'real', easy()); toast(easy() ? 'Lots of time to hide and paint.' : 'Quick hiding, sharp eyes!', 1800); };
$('#tagMode').onclick = () => { flip('hide3d.tag', 'on', 'off', tagging()); toast(tagging() ? 'If you are found, you seek too!' : 'Found means found.', 1800); };
settings();
$('#paintDone').onclick = closeStudio;
$('#pick').onclick = () => setPicking(!studio.picking);
$('#turnLeft').onclick = () => turn(-Math.PI / 4);
$('#turnRight').onclick = () => turn(Math.PI / 4);
for (const b of document.querySelectorAll('#sizes button')) b.onclick = () => { tip.size = b.dataset.size; syncStudio(); };
$('#fill').onclick = () => { me.brush.fill(tip.color); sfx.paint(); painted(); };
$('#undo').onclick = () => { if (me.brush.undo()) { sfx.pose(); painted(); } };
$('#wipePaint').onclick = () => { if (me.brush.clear()) { sfx.pose(); painted(); } };
$('#collect').onclick = reveal;
$('#skip').onclick = endLesson;
$('#howBtn').onclick = () => { roomIndex = 0; friend = null; lesson = new Set(); startHide(); };
$('#goMine .ico').innerHTML = art.dab(START_LOOK, 'cheer');
$('#goFriend .ico').innerHTML = art.dab(L('#3f86e8'), 'cheer');
$('#goHide .ico').innerHTML = art.dab(START_LOOK, 'wink');
$('#coach .face').innerHTML = art.dab(START_LOOK, 'cheer');
$('#goHide').onclick = () => { friend = null; startHide(); };
$('#goSeek').onclick = () => { friend = null; startSeek(); };
$('#hint').onclick = hint;
$('#again').onclick = () => (friend ? startFriend() : mode === 'seek' ? startSeek() : startHide());
$('#next').onclick = () => {
  if (friend && friend.turn === 0) { friend.turn = 1; startHide(); return; }
  // Hide, then seek in the same room, then on to the next one.
  if (!friend && mode === 'search') { startSeek(); return; }
  do roomIndex = (roomIndex + 1) % ROOMS.length; while (lockedRoom(ROOMS[roomIndex]));
  if (friend) startFriend(); else startHide();
};
// Lock further taps the moment we start leaving: going back in history takes a beat.
function goMenu() {
  menuAt = performance.now();
  if (history.state) history.back();
  else showMenu();
}
$('#toMenu').onclick = goMenu;
$('#back').onclick = () => {
  if (mode === 'menu') location.assign('/index.html');
  else goMenu();
};
addEventListener('popstate', () => {
  $('#book').hidden = true;
  if (mode !== 'menu') showMenu();
});
$('#restart').onclick = () => (friend ? startFriend() : mode === 'seek' ? startSeek() : mode === 'mine' ? null : startHide(true));
$('#stickersBtn').onclick = () => {
  const grid = $('#stickerGrid'), photos = keep.album();
  grid.textContent = '';
  $('#photos').hidden = !photos.length;
  $('#photos').innerHTML = `<b>Can you spot me?</b>${photos.map((p) => `<figure><img src="${p.img}" alt="Hidden chameleon photo"></figure>`).join('')}`;
  for (const [key, name, how] of STICKERS) {
    const d = document.createElement('div'), got = save.stickers.includes(key);
    if (got) d.className = 'got';
    d.innerHTML = `${art.badge(key, !got)}<span>${name}</span><small>${how}</small>`;
    grid.append(d);
  }
  $('#book').hidden = false;
  if (!history.state) history.pushState({ book: 1 }, '');
};
$('#closeBook').onclick = () => {
  $('#book').hidden = true;
  if (history.state) history.back();
};
const SPEAKER = '<svg viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3z"/>';
function muteIcon() {
  $('#mute').innerHTML = SPEAKER + (audio.muted()
    ? '<path d="M15 9l6 6m0-6-6 6" stroke="#e8484f" stroke-width="2.4" stroke-linecap="round"/></svg>'
    : '<path d="M15 9q3 3 0 6M18 6q6 6 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>');
}
$('#mute').onclick = () => { audio.setMuted(!audio.muted()); muteIcon(); };
muteIcon();

addEventListener('resize', () => {
  frame();
  if (studio) { if (studio.picking && mode === 'mine') roomCamera(); else studioPose(); }
});
addEventListener('pagehide', () => { if (owed) keepNow(); audio.shutdown(); });
// The loop stops when the app goes to the background, so silence it here too.
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (owed) keepNow(); audio.pause(); stick.x = stick.y = 0; stick.id = null; } });

// ---------- loop ----------
let hurry = 0; // screen checks only: play this many steps a frame
let last = 0, clock = 0, beat = 0;
function tick(now) {
  requestAnimationFrame(tick);
  // The grown-ups' time limit covers the page, or the Back question is up: the game waits and stays quiet.
  if (document.getElementById('parent-cover')?.isConnected || document.hidden || document.documentElement.hasAttribute('data-paused')) {
    audio.pause();
    last = 0;
    return;
  }
  audio.resume();
  // Real time, even when a frame is late: a long one is played as a few short steps.
  const past = Math.min(0.5, (now - last) / 1000 || 0.016), steps = Math.ceil(past / 0.1);
  if (last) watchSpeed(now - last);
  last = now;
  if (hurry) for (let i = 0; i < hurry; i++) step(1 / 30, true); else for (let i = 0; i < steps; i++) step(past / steps);
  if (hurry && ++beat % 8) return;
  // Shadows are redrawn every other frame: nothing moves fast enough to notice, and it keeps things smooth.
  // Up close with a brush only she matters, so shadows rest and nothing is drawn under the paint tray.
  renderer.shadowMap.autoUpdate = false;
  beat = (beat + 1) % 12;
  renderer.shadowMap.needsUpdate = studio && !studio.picking ? beat === 0 : walk || lensNow === 'inside' ? beat % 4 === 0 : beat % 2 === 0;
  const win = studio?.window;
  if (win) {
    renderer.setScissor(win.left, innerHeight - win.bottom, win.right - win.left, win.bottom - win.top);
    renderer.setScissorTest(true);
  } else renderer.setScissorTest(false);
  motes.visible = !win;
  indoors(lensNow === 'inside');
  renderer.render(scene, camera);
  renderer.shadowMap.autoUpdate = true;
}
function updatePrep(dt) {
  const r = round;
  r.t += dt;
  updatePals(dt);
  updateMe(dt);
  if (!Number.isFinite(r.prep)) return;
  const left = Math.max(0, r.prep - r.t);
  setTimer(left, r.prep);
  if (left < 11 && Math.ceil(left) !== r.lastTick) { r.lastTick = Math.ceil(left); if (r.lastTick === 10) audio.speak(`Ten more seconds! ${who.name} is coming.`); else if (r.lastTick < 6) sfx.tick(); }
  if (left <= 0 && !stroke) startSearch();
}
// Indoors nothing of the drifting sky shows, so the page doesn't have to draw it.
let isIn = false;
function indoors(on) { if (on !== isIn) { isIn = on; document.body.classList.toggle('indoors', on); } }
function step(dt, rush) {
  clock += dt;
  for (const item of [...later]) {
    item.t -= dt;
    if (item.t <= 0 && later.includes(item)) { later.splice(later.indexOf(item), 1); item.fn(); }
  }
  for (const fn of builder.animated) fn(clock);
  const jolt = updateStir(dt);
  updatePuffs(dt);
  flushStroke();
  if (owed && !stroke && (owed.t -= dt) <= 0) keepNow();
  if (said > 0 && (said -= dt) <= 0) $('#bubble').classList.remove('show');
  if (mode === 'hide' && round) updatePrep(dt);
  if (mode === 'search' && round) { updateHunt(dt, rush); updateMe(dt); }
  if (owl.flying) {
    const f = owl.flying;
    f.k = Math.min(1, f.k + dt / 1.1);
    owl.root.position.lerpVectors(f.from, f.to, f.k * f.k * (3 - 2 * f.k));
    owl.root.position.y += Math.sin(f.k * Math.PI) * 0.5;
    if (f.k < 1) owl.root.rotation.y += dt * 2; else if (!$('#boo').hidden) owl.root.rotation.y = Math.atan2(owl.root.position.x - me.root.position.x, owl.root.position.z - me.root.position.z);
  }
  if (mode === 'seek' && seek) updateSeek(dt, clock);
  owl.update(dt, clock, mode === 'search');
  const cue = act.perform(owl, dt);
  if (cue) { if (cue.sound) sfx[cue.sound](); if (cue.puff) burst(owl.root.position.clone().add(V(0, 0, 0.6)), ['#ffffff', '#ffe9b0'], 10); }
  drift(clock);
  if (mode === 'menu') {
    owl.root.position.set(3.1 + Math.sin(clock * 0.7) * 0.4, 3.3 + Math.sin(clock * 1.1) * 0.25, 0.6);
    owl.root.rotation.y = -0.35;
    peekTarget = Math.sin(clock * 0.25) * 0.12;
    if (dabs[0]) dabs[0].lookAtSide(Math.sin(clock), Math.cos(clock * 0.7));
    if (dabs[0] && Math.floor(clock / 4) !== Math.floor((clock - dt) / 4)) { dabs[0].pose = pick(Object.keys(POSES)); dabs[0].bounce(6); }
  }
  for (const d of dabs) {
    if (d.travel) {
      const t = d.travel;
      t.k = Math.min(1, t.k + dt / 0.5);
      d.root.position.lerpVectors(t.from, d.rest, t.k * t.k * (3 - 2 * t.k));
      d.root.position.y += Math.abs(Math.sin(t.k * Math.PI * 2)) * 0.45;
      if (t.k >= 1) { d.travel = null; d.bounce(4); }
    }
    if (d.hopTo && d.hopK < 1) {
      d.hopK = Math.min(1, d.hopK + dt * 2.2);
      d.root.position.lerpVectors(d.hopFrom, d.hopTo, d.hopK);
      d.root.position.y += Math.sin(d.hopK * Math.PI) * 0.6;
      d.root.scale.setScalar(0.92 + d.hopK * 0.15);
    }
    d.update(dt, clock);
  }
  // Peeking: swing the camera a little around the room.
  if (eyes) { eyesCamera(dt); overlays(); return; }
  if (walk) { walkCamera(dt); overlays(); return; }
  if (mode === 'hide' || mode === 'search') {
    if (spy) spyCamera(dt);
    else if (studio) studioCamera();
    else if (round?.phase === 'watch' || (round?.phase === 'over' && me.caught && round.show)) watchCamera(dt);
    else followCamera(dt);
    camera.position.y += jolt * 0.3;
    overlays();
    return;
  }
  roomLens();
  peek += (peekTarget - peek) * Math.min(1, dt * 6);
  const flat = Math.cos(Math.asin(DIR.y)) * camDist;
  camera.position.set(LOOK_AT.x + Math.sin(peek) * flat, home.y, LOOK_AT.z + Math.cos(peek) * flat);
  camera.lookAt(LOOK_AT);
  camera.position.y += jolt;
  camera.position.x += jolt * 0.5;
  if (studio) {
    if (studio.picking) roomCamera(); else studioCamera();
  }
  overlays();
}
// Name tags, speech bubbles and flying bits, whichever way the camera looks.
function overlays() {
  camera.updateMatrixWorld();
  const tag = $('#you');
  setHidden(tag, !(mode === 'hide' && me && !studio && !spy && round && round.t < 6));
  if (!tag.hidden) {
    const p = toScreen(me.root.position.clone().add(V(0, me.halfHeight() + 0.42, 0))), size = sizeOf(tag);
    moveTo(tag, p.x - size.w / 2, p.y - size.h);
  }
  const b = $('#bubble'), topEdge = topHeight();
  if (b.classList.contains('show')) {
    const p = toScreen(owl.root.position.clone().add(V(0, 1.15, 0))), size = sizeOf(b);
    const x = Math.max(8, Math.min(innerWidth - size.w - 8, p.x - size.w / 2));
    if (eyes) {
      // Up close the words go under his chin, never over his face.
      b.classList.add('below');
      moveTo(b, (innerWidth - size.w) / 2, innerHeight * (innerHeight > innerWidth ? 0.66 : 0.6));
    } else {
      // Behind us or off the edge: his words wait at the side he is on.
      const above = p.z > 1 ? innerHeight * 0.3 : p.y - size.h, below = above < topEdge + 8;
      b.classList.toggle('below', below);
      moveTo(b, x, below ? toScreen(owl.root.position.clone().add(V(0, -0.8, 0))).y + 12 : above);
    }
  }
  const mark = $('#sure');
  if (!mark.hidden) {
    const p = toScreen(owl.root.position.clone().add(V(0, 1.1, 0)));
    if (eyes) moveTo(mark, innerWidth * 0.76, innerHeight * 0.2);
    else moveTo(mark, Math.max(4, Math.min(innerWidth - 70, p.x)), Math.max(topEdge, p.y - 60));
  }
}
// The height of the bar along the top, measured again only when the screen turns or changes.
const topWas = { key: '', h: 0 };
function topHeight() {
  const key = `${innerWidth}x${innerHeight}${document.body.dataset.screen}`;
  if (topWas.key !== key || !topWas.h) { topWas.key = key; topWas.h = $('#top').offsetHeight; }
  return topWas.h;
}
function updatePuffs(dt) {
  for (let i = puffs.length - 1; i >= 0; i--) {
    const f = puffs[i];
    f.life -= dt;
    f.v.y -= 7 * dt;
    f.m.position.addScaledVector(f.v, dt);
    f.m.rotation.x += dt * 8;
    f.m.material.opacity = Math.max(0, f.life / 0.8);
    if (f.life <= 0) { scene.remove(f.m); f.m.material.dispose(); puffs.splice(i, 1); }
  }
}

if (history.state) history.replaceState(null, '');
showMenu();
renderer.compile(scene, camera);
renderer.render(scene, camera);
requestAnimationFrame(tick);
$('#loading').classList.add('gone');
setTimeout(() => $('#loading').remove(), 400);
window.hide3dReady = performance.now();

// Read-only peek for automated screen checks.
window.hide3d = {
  // Turns to face a hidden Dab, for screen checks only.
  face: (i) => { if (walk && dabs[i]) walk.turn = { at: dabs[i].root.position.clone(), t: 1.5 }; },
  // The hand paint under a point on the screen: null off Dab.
  paintAt: (x, y) => { const hit = mode === 'hide' && skinAt(x, y); return hit ? me.brush.sample(hit) || { a: 0, c: null } : null; },
  hurry: (n) => { hurry = n; },
  // What a seeker standing at her viewing place makes of her now.
  judge: () => new Promise((done) => { finishEase(); sight.drop(); sight.look(me.eye, me, (seen) => done({ ...seen, out: standsOut(seen) })); sight.pump(true); }),
  shots: () => sight.shots.map((a) => [...a]),
  state: () => ({
    mode, room: room.id, phase: round?.phase, t: round?.t, left: round && (round.phase === 'prep' ? round.prep - round.t : round.time - round.t),
    sure: round?.sure || 0, stood: round?.looks ? round.stood / round.looks : null, looks: round?.looks, fooled: round?.fooled, creeps: round?.creeps, won: round?.won, caught: !!me?.caught, caughtAt: round?.caughtAt, planned: !round?.plan,
    pals: round?.pals.map((d) => ({ name: d.name, caught: !!d.caught, tucked: !!d.tucked, hunting: !!d.hunting })),
    hunters: hunters.map((h) => ({ mood: h.brain.mood, x: h.brain.x, z: h.brain.z })), counting: seek ? seek.count > 0 : false,
    cost: { ...sight.cost }, her: me?.crawl && { p: me.crawl.p.toArray(), up: me.crawl.up.toArray(), loose: !!me.loose, pose: me.pose },
    dabs: dabs.map((d) => ({ ...toScreen(d.root.position), found: !!d.found, at: d.root.position.toArray(), sight: inSight(d) })),
    seekLeft: seek && seek.left,
    draws: renderer.info.render.calls, tool: tip.tool, look: eyes ? 'eyes' : walk ? 'walk' : spy ? 'spy' : 'room',
    walk: walk && { x: walk.x, z: walk.z, yaw: walk.yaw }, friend: friend && { ...friend },
    painting: !!studio,
    picking: !!studio?.picking,
    spin: studio ? studio.spin : 0,
    brush: tip.color,
    me: mode === 'hide' ? toScreen(me.root.position) : null,
  }),
};
