// Pup Trainer: Nova in her yard. Pet her, feed her, play fetch, teach her tricks, dress her, open her book.
// She is always glad to see you. Nothing runs down while you're away.
import { THREE } from '../squish3d/soft.js';
import { makeStage, covered } from '../squish3d/stage.js';
import { makeSparks } from '../squish3d/fx.js';
import * as audio from '../squish3d/audio.js';
import { coinNote } from '../squish3d/coin-note.js';
import { $, el, button, ICON, wireTop, toast } from '../squish3d/ui.js';
import { Pup } from './pup.js';
import { COATS, EARS, COLLARS, HATS } from './coat.js';
import { makeYard } from './yard.js';
import { FOODS, TOYS, make, bowl, hat, portrait } from './props.js';
import { warm, sound } from './voice.js';
import { TRICKS, thinking, worth } from './tricks.js';
import { Record, readPlay, PLAY, FULL } from './record.js';
import { I } from './icons.js';
import { openBook, minding } from './book.js';

const D = window.NOVA, tray = $('#tray'), dock = $('#dock'), over = $('#over'), panel = $('#panel'), canvas = $('#view');
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);
const record = new Record(D, localStorage);
let kept = null; try { kept = localStorage.getItem(PLAY); } catch (e) { /* a fresh yard */ }
const play = readPlay(kept, { coats: COATS.map((c) => c.id), ears: EARS.map((c) => c.id), collars: COLLARS, hats: HATS.map((h) => h.id), tricks: TRICKS.map((t) => t.id) });
const keep = () => { try { localStorage.setItem(PLAY, JSON.stringify(play)); } catch (e) { /* the save warning tells her */ } };
const coins = (...a) => { try { window.KidRewards?.done(...a); } catch (e) { /* a bonus */ } };
const lively = () => !!record.s.prefs.fx && !matchMedia('(prefers-reduced-motion: reduce)').matches;

let mode = 'love', tool = 'hand', act = null, idle = 0, book = null;
const stage = makeStage(canvas, { onFrame: tick, onResize: frame, onPause: () => { audio.pause(); letGo(true); }, onResume: () => audio.resume() });
const { scene, camera, renderer } = stage;
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // colours are painted as they should look
const sparks = makeSparks(scene), yard = makeYard(scene), pup = new Pup(scene, { shells: 6 });
const pos = pup.group.position;
const at = { dist: 6, shift: V(), look: V(0, 0.8, 0) }, view = { l: 0, t: 0, w: 1, h: 1 };

// ---------- the look of her ----------
function wear() {
  pup.setCoat(COATS.find((c) => c.id === play.coat)); pup.earStyle = EARS.findIndex((e) => e.id === play.ears); pup.band.material.uniforms.uC.value.set(play.collar);
  pup.hat.clear(); if (play.hat !== 'none') pup.hat.add(hat(play.hat));
}
wear();

// ---------- hearts that float up ----------
const hearts = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#ff4f93'; g.strokeStyle = '#fff'; g.lineWidth = 5; const p = new Path2D('M32 55C14 42 8 33 8 23c0-8 6-13 12-13 5 0 9 3 12 8 3-5 7-8 12-8 6 0 12 5 12 13 0 10-6 19-24 32z'); g.stroke(p); g.fill(p);
  const map = new THREE.CanvasTexture(c), all = Array.from({ length: 16 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false })); s.visible = false; s.renderOrder = 6; scene.add(s); return { s, t: 9 }; });
  let n = 0;
  return {
    up(from, many = 1) { if (!lively()) many = 1; for (let i = 0; i < many; i++) { const h = all[n++ % all.length]; h.t = -i * 0.07; h.x = from.x + rnd(-0.22, 0.22); h.y = from.y + rnd(0, 0.1); h.z = from.z + 0.15; h.k = rnd(0.16, 0.28); h.w = rnd(0, 6); } },
    step(dt) { for (const h of all) { h.t += dt; const k = h.t / 1.3; h.s.visible = k > 0 && k < 1; if (!h.s.visible) continue; h.s.position.set(h.x + Math.sin(h.w + k * 5) * 0.08, h.y + k * 0.75, h.z); h.s.scale.setScalar(h.k * Math.min(1, k * 7)); h.s.material.opacity = Math.min(1, (1 - k) * 3); } },
  };
})();
const headAt = () => pup.bones.head.getWorldPosition(V()).add(V(0, 0.55, 0));
function cheer(big = false) { pup.joy = 1; pup.bounce(1); hearts.up(headAt(), big ? 9 : 4); if (big && lively()) sparks.burst(pos.x, pos.y + 1.5, pos.z + 0.3, 90, 3.2, 0.16); }

// ---------- the camera keeps her in the open part of the screen ----------
function frame() {
  const w = innerWidth, h = innerHeight, wide = w > h, sheet = book ? $('#book') : panel, box = { left: sheet.offsetLeft, top: sheet.offsetTop };
  Object.assign(view, wide ? { l: 0, t: 40, w: Math.max(200, box.left), h: h - 50 } : { l: 0, t: 74, w, h: Math.max(160, box.top - 74) });
}
function place(dt) {
  const w = innerWidth, h = innerHeight, t = Math.tan((15 * Math.PI) / 180), far = mode === 'fetch' && !book ? 1.42 : 1;
  const tall = (2.2 * far) / (view.h / h) / (2 * t), wide = (1.92 * far) / (view.w / w) / (2 * t * (w / h)), ease = dt ? Math.min(1, dt * 3.4) : 1;
  at.dist += (clamp(Math.max(tall, wide), 3.8, 15) - at.dist) * ease;
  const x = pos.x * (mode === 'fetch' ? 0.35 : 0.8), z = mode === 'fetch' ? 0 : pos.z * 0.8;
  at.look.lerp(V(x, 0.84 * (far > 1 ? 0.95 : 1), z), ease);
  camera.position.set(at.look.x * 0.75, 0.84 + at.dist * 0.17, at.look.z + at.dist); camera.lookAt(at.look);
  const sx = w / 2 - (view.l + view.w / 2), sy = h / 2 - (view.t + view.h / 2);
  at.shift.x += (sx - at.shift.x) * ease; at.shift.y += (sy - at.shift.y) * ease;
  camera.setViewOffset(w, h, at.shift.x, at.shift.y, w, h);
  sparks.resize(h * renderer.getPixelRatio());
}
const screen = (p) => { const v = p.clone().project(camera); return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight }; };
const ray = new THREE.Raycaster(), aim = (x, y) => { ray.setFromCamera({ x: (x / innerWidth) * 2 - 1, y: 1 - (y / innerHeight) * 2 }, camera); return ray.ray; };
const onPlane = (x, y, normal, d) => aim(x, y).intersectPlane(new THREE.Plane(normal, d), V());
const ground = (x, y) => onPlane(x, y, V(0, 1, 0), 0), upright = (x, y, z) => onPlane(x, y, V(0, 0, 1), -z);

// ---------- things she does, one at a time ----------
const run = (g) => { act?.return?.(); act = g; act?.next(); }, busy = () => !!act;
function* wait(s) { for (let t = 0; t < s;) t += yield; }
function* until(fn, most = 9) { for (let t = 0; t < most && !fn();) t += yield; }
function turnTo(angle, dt, rate = 7) { const r = pup.group.rotation; const d = Math.atan2(Math.sin(angle - r.y), Math.cos(angle - r.y)); r.y += clamp(d, -rate * dt, rate * dt); return Math.abs(d); }
function* face(angle = 0) { let dt = 0.016; for (let t = 0; t < 1.5 && turnTo(angle, dt) > 0.05;) { pup.speed = 0.35; dt = yield; t += dt; } pup.speed = 0; }
let tread = 0;
// to: a point, or something that moves. Stops when she's near enough.
function* go(to, speed = 1.3, near = 0.12) {
  if (pup.pose !== 'stand') { pup.setPose('stand'); yield* wait(0.22); }
  let dt = 0.016;
  for (let t = 0; t < 7; t += dt) {
    const p = typeof to === 'function' ? to() : to, dx = p.x - pos.x, dz = p.z - pos.z, d = Math.hypot(dx, dz);
    if (d <= near) break;
    const off = turnTo(Math.atan2(dx, dz), dt, 5 + speed * 2.4), want = Math.min(speed, 0.4 + (d - near) * 3.4) * (off > 1.2 ? 0.35 : 1);
    pup.speed += (want - pup.speed) * Math.min(1, dt * 7);
    pos.x += Math.sin(pup.group.rotation.y) * pup.speed * dt; pos.z += Math.cos(pup.group.rotation.y) * pup.speed * dt;
    if ((tread += dt * pup.speed) > 0.42) { tread = 0; sound('steps', { gain: 0.4 }); }
    dt = yield;
  }
  pup.speed = 0;
}
const HOME = V(0, 0, 0);
function* home(speed = 1.5) { if (Math.hypot(pos.x, pos.z) > 0.18) yield* go(HOME, speed); yield* face(0); }
function* bark(n = 1) { for (let i = 0; i < n; i++) { pup.bark = 0.16; pup.bounce(0.8); sound(Math.random() < 0.5 ? 'yip' : 'arf', { gain: 0.8 }); yield* wait(0.34); } }
function* zoom() { const loops = [V(1.3, 0, -0.9), V(0, 0, -1.9), V(-1.3, 0, -0.8), V(0.2, 0, 0.1)]; for (const p of loops) yield* go(p, 3, 0.4); yield* home(2); pup.setPose('bow'); yield* bark(1); yield* wait(0.8); pup.setPose('stand'); }
function* tummy(time = 7) { yield* home(); pup.setPose('down'); yield* wait(0.4); pup.setPose('belly'); sound('purr'); const from = performance.now(); idle = 0; yield* until(() => !drag && performance.now() - from > time * 1000 && idle > 2.5, 40); pup.setPose('stand'); yield* wait(0.6); pup.shakeOff = 0.7; }
function* nap() { yield* home(); pup.setPose('down'); yield* wait(0.5); sound('yawn', { gain: 0.8 }); pup.bark = 0.7; yield* wait(1); pup.setPose('nap'); for (let i = 0; i < 9; i++) { sound('purr', { gain: 0.5, rate: 0.8 }); yield* wait(2.4); } pup.setPose('stand'); yield* wait(0.5); pup.shakeOff = 0.8; }
const IDLES = [
  function* () { pup.lookTo(yard.fly.position); for (let t = 0; t < 4;) { pup.lookTo(yard.fly.position); t += yield; } },
  function* () { pup.scratch = 1.6; pup.bliss = 0.6; yield* wait(1.6); },
  function* () { yield* go(V(rnd(-1, 1), 0, rnd(-1.4, -0.4)), 0.8); pup.setPose('sniff'); sound('sniff'); yield* wait(1.1); sound('sniff'); yield* wait(0.9); pup.setPose('stand'); yield* home(1); },
  function* () { pup.shakeOff = 0.8; yield* wait(1); },
  function* () { pup.setPose('bow'); yield* wait(0.3); yield* bark(2); yield* wait(1.2); pup.setPose('stand'); },
  function* () { pup.tiltTo = 0.32; sound('hmm', { gain: 0.6 }); yield* wait(1.2); pup.tiltTo = -0.28; yield* wait(1.1); },
  function* () { for (let a = 0, dt = 0.016; a < 9;) { a += dt * 6; pup.group.rotation.y += dt * 6; pup.speed = 0.7; dt = yield; } pup.speed = 0; pup.group.rotation.y %= Math.PI * 2; yield* face(0); pup.tiltTo = 0.25; yield* wait(0.7); },
  function* () { pup.setPose('sit'); yield* wait(3.5); },
];

// ---------- petting ----------
let drag = null, love = 0, rubbed = 0, lastZone = '';
const camAt = () => camera.position;
function reach(hit) { pup.uniforms.uHand.value.set(hit.point.x, hit.point.y, hit.point.z, 1); }
function petStart(e, hit) { drag = { id: e.pointerId, kind: 'pet', x: e.clientX, y: e.clientY, t: performance.now(), from: performance.now(), far: 0, zone: hit.zone }; reach(hit); lastZone = hit.zone; audio.feel('plush'); audio.press(0, 0.3); audio.rubStart(); if (pup.pose === 'nap') { run(null); pup.setPose('down'); } }
function petMove(e) {
  const hit = pup.touch(aim(e.clientX, e.clientY)), now = performance.now(), d = Math.hypot(e.clientX - drag.x, e.clientY - drag.y), dt = Math.max(1, now - drag.t);
  drag.x = e.clientX; drag.y = e.clientY; drag.t = now; drag.far += d;
  if (!hit) { drag.off = true; return; }
  drag.off = false; reach(hit); audio.rubMove(d / dt, (e.clientX / innerWidth) * 2 - 1, 0.5);
  lastZone = hit.zone; rubbed += d;
  love += d * (tool === 'brush' ? 0.0004 : 0.00033);
  if (rubbed > 230) {
    rubbed = 0; hearts.up(hit.point, 1); pup.joy = Math.min(1, pup.joy + 0.35);
    if (tool === 'brush' && lively()) sparks.burst(hit.point.x, hit.point.y, hit.point.z + 0.1, 8, 1.2, 0.08);
    if (hit.zone === 'belly' || (hit.zone === 'back' && Math.random() < 0.4)) pup.kick = 0.7;
    if (Math.random() < 0.3) sound('purr', { gain: 0.7 });
  }
  if (love >= 1) { love = 0; play.hearts++; keep(); letGo(); paintPill(); cheer(true); audio.sfx.chime(); if (!busy() || pup.pose === 'belly') run([zoom, () => tummy(5), function* () { pup.lick = 1.2; sound('lick'); yield* wait(0.5); sound('lick'); yield* wait(0.6); yield* bark(2); }][play.hearts % 3]()); }
}
function tapped(zone) {
  if (busy() && !['belly', 'sit', 'down', 'stand'].includes(pup.pose)) return;
  if (zone === 'nose') { play.boops++; keep(); hearts.up(headAt(), 2); run(function* () { pup.blink = 0; pup.bark = 0; if (play.boops % 4 === 0) { pup.headP.v += 3; yield* wait(0.25); sound('sneeze'); pup.bounce(1.4); pup.shakeOff = 0.35; } else { pup.lick = 0.9; sound('lick'); } audio.pop(0.2); yield* wait(0.9); }()); toast('Boop!', 900); }
  else if (zone === 'earL' || zone === 'earR') { pup.twitch = { i: zone === 'earL' ? 0 : 1, t: 0.4 }; audio.sfx.tap(); }
  else if (zone === 'pawL' || zone === 'pawR') run(function* () { yield* home(); pup.setPose('shake'); sound('hmm', { gain: 0.6 }); yield* wait(1.6); hearts.up(headAt(), 2); pup.setPose('stand'); }());
  else if (zone === 'tail') run(IDLES[6]());
  else { pup.joy = Math.min(1, pup.joy + 0.4); pup.bounce(0.6); if (Math.random() < 0.5) sound('yip', { gain: 0.6 }); pup.bark = 0.12; }
}

// ---------- treats and dinner ----------
let food = null; // { mesh, thing, state: 'held' | 'palm' | 'ground', ... }
const palm = (on) => { let p = $('#palm'); if (on && !p) { p = el('div', '', I.hand); p.id = 'palm'; over.append(p); } if (!on && p) p.remove(); return on ? p : null; };
function dropFood() { if (food) { food.mesh.removeFromParent(); food.mesh.geometry?.dispose(); } food = null; palm(false); }
function* eat(after) {
  const f = food; if (!f) return;
  f.state = 'mouth'; palm(false); pup.grip.attach(f.mesh); f.mesh.position.set(0, 0.02, 0.0); f.mesh.scale.setScalar(0.8); pup.chew = 1.5;
  for (let i = 0; i < 5; i++) { sound('munch', { gain: 0.9 }); f.mesh.scale.multiplyScalar(0.72); if (lively()) { const m = pup.mouthAt(); sparks.burst(m.x, m.y, m.z + 0.05, 3, 0.8, 0.05); } yield* wait(0.26); }
  if (food === f) dropFood(); else f.mesh.removeFromParent();
  play.meals++; keep(); pup.lick = 0.9; sound('lick'); cheer(); yield* wait(0.7); if (after) yield* after();
}
function* takePalm() { yield* go(() => V(food ? food.mesh.position.x : 0, 0, (food ? food.mesh.position.z : 1) - 0.92), 1.4, 0.06); yield* face(0); if (!food) return; pup.setPose('sniff'); pup.bones && sound('sniff', { gain: 0.7 }); yield* wait(0.55); if (!food) { pup.setPose('stand'); return; } pup.setPose('stand'); yield* eat(); }
function* takeGround() { yield* go(() => (food ? V(food.mesh.position.x - Math.sin(pup.group.rotation.y) * 0.62, 0, food.mesh.position.z - Math.cos(pup.group.rotation.y) * 0.62) : pos.clone()), 2, 0.12); if (!food) return; pup.setPose('eat'); yield* wait(0.45); yield* eat(); pup.setPose('stand'); yield* home(); }
function* dine(kind) {
  dropFood(); const b = bowl(kind); b.position.set(0, 0, 0.98); b.scale.setScalar(0.01); scene.add(b);
  try {
    for (let t = 0; t < 0.3;) { t += yield; b.scale.setScalar(Math.min(1, t / 0.3)); } audio.sfx.sprinkle();
    yield* go(V(0, 0, 0.12), 1.8, 0.06); yield* face(0); pup.setPose('eat'); yield* wait(0.4);
    for (let i = 0; i < 9; i++) { if (kind === 'water') { sound('lap'); pup.lick = 0.3; } else { sound('munch'); pup.chew = 0.3; } const k = 1 - (i + 1) / 9; b.userData.fill.scale.set(0.35 + k * 0.65, 0.3 + k * 0.7, 0.35 + k * 0.65); yield* wait(0.3); }
    b.userData.fill.visible = false; pup.setPose('stand'); pup.lick = 0.9; sound('lick'); play.meals++; keep(); cheer(); yield* wait(0.7);
  } finally { scene.remove(b); }
}
function takeFood(thing, e) {
  if (busy() && !food) { if (pup.pose === 'nap' || pup.pose === 'belly') pup.setPose('stand'); } run(null); pup.speed = 0;
  dropFood(); const mesh = make(thing); mesh.scale.setScalar(1.25); scene.add(mesh); food = { mesh, thing, state: 'held', high: 0 };
  drag = { id: e.pointerId, kind: 'food', x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, from: performance.now() };
  if (['nap', 'belly', 'down'].includes(pup.pose)) pup.setPose('stand');
  if (Math.hypot(pos.x, pos.z) > 0.2) run(home(2)); audio.sfx.tap(); holdFood(e.clientX, e.clientY);
}
function holdFood(x, y) { const p = upright(x, y - 46, pos.z + 0.98); if (p && food) { p.y = Math.max(0.1, p.y); food.mesh.position.copy(p); } }
function heldStep(dt) {
  if (!food) return;
  const m = food.mesh.position, mouth = pup.mouthAt();
  if (food.state === 'held') {
    food.mesh.rotation.y += dt; const lure = m.y > 1.42 && Math.abs(m.x - pos.x) < 0.5 && !busy();
    // Up over her head: that's how a sit is taught, so she sits.
    food.high = lure ? food.high + dt : 0;
    if (food.high > 0.55 && pup.pose === 'stand') { pup.setPose('sit'); toast('She sat! That’s how you teach it.', 1700); sound('hmm', { gain: 0.6 }); }
    if (m.distanceTo(V(mouth.x, mouth.y, m.z)) < 0.17 && !busy()) { food.state = 'eaten'; drag = null; run(eat(function* () { if (pup.pose === 'sit') { yield* wait(0.4); pup.setPose('stand'); } })); }
  } else if (food.state === 'fall') { food.v -= 9 * dt; m.y += food.v * dt; if (m.y < 0.07) { m.y = 0.07; if (food.v < -1) { food.v *= -0.3; audio.sfx.tap(); } else food.state = 'ground'; } }
  if (food.state === 'palm') { const s = screen(m), p = palm(true); p.style.left = `${s.x}px`; p.style.top = `${s.y + 34}px`; }
}

// ---------- fetch ----------
let toy = null; // { mesh, thing, state: 'hand' | 'air' | 'mouth' | 'back', v }
function newToy() { if (toy) toy.mesh.removeFromParent(); const thing = TOYS.find((t) => t.id === play.toy) || TOYS[0], mesh = make(thing); scene.add(mesh); toy = { mesh, thing, state: 'hand', v: V(), spin: 0 }; }
function noToy() { if (toy) toy.mesh.removeFromParent(); toy = null; }
const handSpot = () => { const p = ground(view.l + view.w / 2, view.t + view.h - 46) || V(0, 0, 1.6); p.y = (toy?.thing.r || 0.1) + 0.02; return p; };
const heldSpot = () => { const p = upright(drag.x, drag.y - 20, handSpot().z); if (p) p.y = Math.max(toy.thing.r, p.y); return p; };
function throwToy(v) {
  if (!toy || toy.state !== 'hand') return;
  toy.state = 'air'; toy.v.copy(v); toy.spin = 9; sound('whoosh', { gain: 0.9 }); if (toy.thing.squeak) sound('squeak', { gain: 0.6 });
  run(fetchIt());
}
function toyStep(dt) {
  if (!toy) return;
  const m = toy.mesh.position, r = toy.thing.r;
  if (toy.state === 'hand') { m.lerp(drag?.kind === 'throw' ? heldSpot() || m : handSpot(), Math.min(1, dt * 14)); toy.mesh.rotation.y += dt * 0.8; toy.mesh.rotation.z *= 1 - dt * 5; toy.mesh.rotation.x *= 1 - dt * 5; }
  if (toy.state === 'air') {
    toy.v.y -= (toy.thing.glide && toy.v.y < 0 ? 3.2 : 8.5) * dt; m.addScaledVector(toy.v, dt);
    if (toy.thing.glide) { toy.mesh.rotation.y += dt * 14; } else { toy.mesh.rotation.x -= toy.v.z * -dt * 4; toy.mesh.rotation.z += toy.v.x * -dt * 4; }
    if (m.y < r) { m.y = r; if (toy.v.y < -0.9) { sound(toy.thing.squeak ? 'squeak' : 'bounce', { gain: clamp(-toy.v.y * 0.16, 0.15, 0.8) }); toy.v.y *= -toy.thing.bounce; } else toy.v.y = 0; toy.v.x *= 0.72; toy.v.z *= 0.72; if (toy.thing.glide) toy.v.multiplyScalar(0.4); }
    if (Math.abs(m.x) > 2.3) { m.x = Math.sign(m.x) * 2.3; toy.v.x *= -0.4; } if (m.z < -3.4) { m.z = -3.4; toy.v.z *= -0.35; }
    if (toy.v.y === 0) { const k = Math.exp(-dt * 2.4); toy.v.x *= k; toy.v.z *= k; }
  }
  if (toy.state === 'back') { m.lerp(handSpot(), Math.min(1, dt * 7)); if (m.distanceTo(handSpot()) < 0.12) toy.state = 'hand'; }
}
function* fetchIt() {
  const t = toy, still = () => toy === t; hint('');
  pup.setPose('stand'); yield* wait(0.12); pup.pant = 1;
  yield* go(() => V(t.mesh.position.x, 0, t.mesh.position.z), 3.3, 0.5); if (!still()) return;
  // In the air when she gets there: up she goes.
  if (t.mesh.position.y > 0.5) { pup.jump(0.8); yield* wait(0.14); yield* until(() => t.mesh.position.y < 1.5, 0.8); } else { pup.setPose('sniff'); yield* wait(0.16); }
  if (!still()) return;
  t.state = 'mouth'; pup.grip.attach(t.mesh); t.mesh.position.set(0, -0.02, 0.03); t.mesh.rotation.set(0, 0, 0); pup.holding = true; if (t.thing.squeak) sound('squeak'); audio.sfx.tap(); pup.setPose('stand'); hearts.up(headAt(), 2);
  yield* go(V(0, 0, 0.25), 2.5, 0.16); yield* face(0); if (!still()) return;
  scene.attach(t.mesh); t.mesh.scale.setScalar(1); pup.holding = false; t.state = 'air'; t.v.set(0, 0.5, 1.4); play.fetches++; keep(); pup.lick = 0.6;
  pup.setPose('bow'); cheer(play.fetches % 5 === 0); yield* bark(play.fetches % 3 ? 1 : 2); if (play.fetches % 5 === 0) toast(`${play.fetches} fetches!`, 1400);
  yield* wait(0.35); if (!still()) return; t.state = 'back'; yield* wait(0.5); pup.setPose('stand'); pup.pant = 0.4;
}

// ---------- teaching ----------
let lesson = null, thumbs = null;
function cue(html) { $('#cue')?.remove(); if (!html) return; const c = el('div', '', html); c.id = 'cue'; c.style.top = `${view.t + 14}px`; c.style.left = `${view.l + view.w / 2}px`; over.append(c); }
function yesButton() { const b = button('', 'Yes!', 'Yes! She did it', () => lesson?.yes()); b.id = 'yes'; b.style.top = `${view.t + view.h - 136}px`; b.style.left = `${view.l + view.w / 2}px`; over.append(b); return b; }
function endLesson() { lesson = null; cue(''); $('#yes')?.remove(); palm(false); pup.reach = null; pup.tiltTo = 0; }
function* teach(t) {
  const level = play.tricks[t.id], b = yesButton(); let did = 0, said = 0, treat = false;
  lesson = { yes() {
    if (treat) { treat = 'given'; return; }
    if (said) return;
    if (!did) { audio.sfx.tap(); cue(`${t.word}<small>Wait till she does it…</small>`); return; }
    said = performance.now(); audio.sfx.chime(); audio.say('Yes!');
  } };
  try {
    pup.pant = 0; yield* home(2); pup.setPose('stand'); pup.lookTo(camAt());
    cue(`${t.word}`); audio.say(t.word.replace(/[!…]/g, '')); if (t.id === 'touch') { palm(true); }
    const showPalm = () => { const p = $('#palm'); if (p) { const s = screen(V(0, 0.98, 1.05)); p.style.left = `${s.x}px`; p.style.top = `${s.y}px`; } }; showPalm();
    // Working it out. Early on she may try something else first, and that's fine.
    const think = thinking(level); pup.tiltTo = 0.3; sound('hmm', { gain: 0.5 }); yield* wait(think * 0.45); pup.tiltTo = -0.22;
    if (level < 2 && Math.random() < 0.6) { yield* [function* () { pup.setPose('sniff'); sound('sniff'); yield* wait(0.8); pup.setPose('stand'); }, function* () { pup.scratch = 0.9; yield* wait(0.9); }, function* () { pup.lookTo(yard.fly.position); yield* wait(1); pup.lookTo(camAt()); }][Math.floor(Math.random() * 3)](); }
    yield* wait(think * 0.55); pup.tiltTo = 0;
    yield* perform(t);
    did = performance.now(); b.classList.add('now'); cue(`${t.word}<small>She did it! Say Yes!</small>`);
    yield* until(() => said, t.hold + 1.6);
    b.classList.remove('now');
    if (!said) { cue(''); b.remove(); toast('She did it! Tap Yes! right when she does.', 2200); cheer(); yield* wait(0.8); return; }
    const got = worth((said - did) / 1000), was = play.tricks[t.id]; play.tricks[t.id] = Math.min(FULL, was + got);
    // Written now, so what she just learned is safe whatever happens next.
    if (was < FULL && play.tricks[t.id] === FULL) { const s = record.learned(); keep(); paintPill(); setTimeout(() => { audio.sfx.fanfare(); audio.say(`Nova knows ${t.name}!`); toast(`${s} Nova knows ${t.name}!`, 2600); cheer(true); }, 900); } else keep();
    cue(got === 2 ? 'Perfect timing!' : 'Yes!'); renderTray(); treat = true; b.className = 'treat'; b.textContent = 'Treat!';
    yield* until(() => treat === 'given', 3.2); cue(''); b.remove(); palm(false); pup.reach = null;
    dropFood(); const mesh = make(FOODS[play.meals % FOODS.length]); mesh.scale.setScalar(1.1); scene.add(mesh); food = { mesh, state: 'toss' }; const from = V(0, 0.5, 2), m = V();
    for (let k = 0; k < 1;) { k += (yield) / 0.4; pup.mouthAt(m); mesh.position.lerpVectors(from, m, Math.min(1, k)); mesh.position.y += Math.sin(Math.PI * Math.min(1, k)) * 0.4; }
    yield* eat(); pup.setPose('stand'); yield* wait(0.3);
  } finally { endLesson(); if (food?.state === 'toss') dropFood(); pup.lookTo(null); }
}
function* perform(t) {
  if (t.id === 'spin') { const from = pup.group.rotation.y; for (let a = 0, dt = 0.016; a < Math.PI * 2;) { a += dt * 7.5; pup.group.rotation.y = from + a; pup.speed = 1; dt = yield; } pup.group.rotation.y = from; pup.speed = 0; pup.bounce(1); return; }
  if (t.id === 'speak') { yield* bark(2); return; }
  if (t.id === 'touch') { yield* go(V(0, 0, 0.22), 1.6, 0.05); yield* face(0); pup.headP.v -= 1; pup.lookTo(V(0, 1.02, 1.2)); yield* wait(0.25); audio.pop(0.3); pup.bounce(0.7); return; }
  if (t.id === 'focus') { pup.lookTo(camAt()); pup.bounce(0.8); pup.p.ear.v += 5; yield* wait(0.3); return; }
  if (t.id === 'wait') { pup.setPose('sit'); yield* wait(0.5); for (const n of ['3', '2', '1']) { cue(`Wait…<small>${n}</small>`); audio.sfx.tap(); yield* wait(0.75); } return; }
  if (t.id === 'roll') { pup.setPose('down'); yield* wait(0.35); pup.setPose('belly'); yield* wait(0.75); return; }
  pup.setPose(t.pose); if (t.id === 'five') { yield* wait(0.35); audio.pop(0.4); } yield* wait(0.3);
}

// ---------- trays ----------
const thingPics = {}, cache = new Map();
const thingPic = (kind, thing) => (thingPics[`${kind}.${thing.id}`] ||= portrait(renderer, kind === 'food' || kind === 'toy' ? make(thing) : kind === 'bowl' ? bowl(thing.id) : hat(thing.id)));
// Little pictures of Nova herself, posed by a second Nova nobody else sees. One a frame, as they're wanted.
let twin = null; const wants = [];
function pose(img, name, look = {}) {
  const l = { coat: play.coat, ears: play.ears, hat: 'none', ...look }, key = [name, l.coat, l.ears, l.hat].join(); img.alt = '';
  if (cache.has(key)) img.src = cache.get(key); else wants.push({ img, name, l, key });
}
function takeOne() {
  const w = wants.shift(); if (!w) return; if (!w.img.isConnected && !w.stay) return;
  if (!cache.has(w.key)) {
    if (!twin) { const s = new THREE.Scene(); twin = new Pup(s, { shells: 4 }); twin.s = s; twin.cam = new THREE.PerspectiveCamera(25, 1, 0.1, 20); twin.target = new THREE.WebGLRenderTarget(150, 150, { samples: 4 }); }
    const low = ['down', 'nap', 'belly', 'green'].includes(w.name), close = w.name === 'face';
    if (twin.look1 !== w.l.coat) { twin.setCoat(COATS.find((c) => c.id === w.l.coat)); twin.look1 = w.l.coat; } twin.earStyle = EARS.findIndex((e) => e.id === w.l.ears); twin.hat.clear(); if (w.l.hat !== 'none') twin.hat.add(hat(w.l.hat));
    twin.setPose(close ? 'sit' : w.name, true); twin.group.rotation.y = w.name === 'belly' ? 0.9 : w.name === 'spin' ? -2.1 : close ? 0.25 : 0.5; for (let i = 0; i < 14; i++) { twin.blink = 5; twin.step(0.05); }
    const c = twin.cam; if (close) { c.position.set(0, 1.35, 2.9); c.lookAt(0, 1.2, 0.05); } else { c.position.set(0, low ? 1.2 : 1.35, 4.7); c.lookAt(0, low ? 0.55 : 0.86, 0); }
    const size = 150, px = new Uint8Array(size * size * 4); renderer.setRenderTarget(twin.target); renderer.clear(); renderer.render(twin.s, c); renderer.readRenderTargetPixels(twin.target, 0, 0, size, size, px); renderer.setRenderTarget(null);
    const o = document.createElement('canvas'); o.width = o.height = size; const g = o.getContext('2d'), d = g.createImageData(size, size); for (let y = 0; y < size; y++) d.data.set(px.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4); g.putImageData(d, 0, 0); cache.set(w.key, o.toDataURL());
  }
  w.img.src = cache.get(w.key);
}
const face1 = (look) => { const i = new Image(); pose(i, 'face', look); return i; };
function pickBtn(cls, name, pic, onTap) { const b = button(`pick ${cls}`, '', name, onTap); b.append(pic, el('span', '', name)); return b; }
const img = (src) => { const i = new Image(); i.alt = ''; i.src = src; i.draggable = false; return i; }, svg = (s) => el('span', '', s).firstChild;
const TRAYS = {
  love() {
    return [
      pickBtn(tool === 'hand' ? 'on' : '', 'Pet', svg(I.hand), () => { tool = 'hand'; audio.sfx.tap(); renderTray(); hint('Rub her ears. She loves that.'); }),
      pickBtn(tool === 'brush' ? 'on' : '', 'Brush', svg(I.brush), () => { tool = 'brush'; audio.sfx.tap(); renderTray(); hint('Brush her fur till it sparkles.'); }),
      (() => { const i = new Image(); pose(i, 'belly'); return pickBtn('', 'Tummy rub', i, () => { run(tummy()); hint('Rub that tummy!'); }); })(),
      (() => { const i = new Image(); pose(i, 'nap'); return pickBtn('', 'Nap time', i, () => run(nap())); })(),
    ];
  },
  feed() {
    const all = FOODS.map((f) => { const b = pickBtn('drag', f.name, img(thingPic('food', f))); b.addEventListener('pointerdown', (e) => { if (drag) return; e.preventDefault(); b.releasePointerCapture?.(e.pointerId); takeFood(f, e); }); b.addEventListener('click', (e) => { if (e.detail === 0) { takeFood(f, { pointerId: -1, clientX: 0, clientY: innerHeight }); foodUp({ clientX: 0, clientY: innerHeight }); } }); return b; });
    return [pickBtn('', 'Dinner', img(thingPic('bowl', { id: 'kibble' })), () => run(dine('kibble'))), pickBtn('', 'Water', img(thingPic('bowl', { id: 'water' })), () => run(dine('water'))), el('i', 'gap'), ...all];
  },
  fetch() { return TOYS.map((t) => pickBtn(play.toy === t.id ? 'on' : '', t.name, img(thingPic('toy', t)), () => { play.toy = t.id; keep(); run(null); pup.speed = 0; pup.holding = false; pup.setPose('stand'); newToy(); audio.sfx.pop(); if (t.squeak) sound('squeak'); renderTray(); })); },
  tricks() {
    return TRICKS.map((t) => { const i = new Image(); pose(i, { focus: 'face', speak: 'speak', spin: 'spin', touch: 'sniff' }[t.id] || t.pose); const b = pickBtn('', t.name, i, () => { if (lesson) return; run(teach(t)); }), n = play.tricks[t.id]; if (t.id === 'touch' || t.id === 'wait') b.append(el('em', '', I.hand)); b.append(el('div', 'dots', Array.from({ length: FULL }, (_, k) => (k < n ? I.heart : I.none)).join(''))); b.setAttribute('aria-label', `${t.name}, ${n} of ${FULL} hearts`); return b; });
  },
  dress() {
    const set = (k, v) => () => { play[k] = v; keep(); wear(); audio.sfx.pop(); cheer(); renderTray(); }, rank = record.rankIndex();
    return [...COATS.map((c) => pickBtn(play.coat === c.id ? 'on' : '', c.name, face1({ coat: c.id }), set('coat', c.id))), el('i', 'gap'),
      ...EARS.map((e) => pickBtn(play.ears === e.id ? 'on' : '', e.name, face1({ ears: e.id }), set('ears', e.id))), el('i', 'gap'),
      ...COLLARS.map((c, i) => { const s = el('i', 'sw'); s.style.background = c; return pickBtn(play.collar === c ? 'on' : '', ['Pink', 'Purple', 'Blue', 'Green', 'Gold', 'Red'][i], s, set('collar', c)); }), el('i', 'gap'),
      ...HATS.map((h) => (h.rank <= rank ? pickBtn(play.hat === h.id ? 'on' : '', h.name, face1({ hat: h.id }), set('hat', h.id)) : (() => { const b = pickBtn('later', h.name, img(thingPic('hat', h)), () => { audio.sfx.tap(); toast(`Comes with ${D.RANKS[h.rank].name}`, 1900); audio.say(`The ${h.name} comes when you are a ${D.RANKS[h.rank].name}.`); }); b.append(el('small', '', D.RANKS[h.rank].name)); return b; })()))];
  },
};
function renderTray() { const x = tray.scrollLeft, y = tray.scrollTop; wants.length = 0; tray.replaceChildren(...TRAYS[mode]()); tray.scrollLeft = x; tray.scrollTop = y; frame(); }
const HINTS = { love: 'Pet her! Try her ears, nose and tummy.', feed: 'Drag a treat to Nova.', fetch: 'Flick the toy up to throw it.', tricks: 'Pick a trick. Say Yes! the second she does it.', dress: 'Make her look like your Nova.' };
let hintTimer = 0;
function hint(text, ms = 4200) { let h = $('.hintline'); if (!h) { h = el('div', 'hintline off'); over.append(h); } clearTimeout(hintTimer); if (!text) { h.classList.add('off'); return; } h.textContent = text; h.style.top = `${view.t + 12}px`; h.style.left = `${view.l + view.w / 2}px`; h.classList.remove('off'); hintTimer = setTimeout(() => h.classList.add('off'), ms); }
function setMode(m, quiet = false) {
  if (m === 'book') { audio.sfx.tap(); showBook(); return; }
  if (lesson) { run(null); endLesson(); } if (drag) letGo(true);
  mode = m; dropFood(); noToy(); pup.holding = false; pup.lookTo(null); pup.pant = 0;
  run(null); pup.speed = 0; pup.setPose('stand'); if (Math.hypot(pos.x, pos.z) > 0.2 || Math.abs(pup.group.rotation.y) > 0.1) run(home(2));
  if (m === 'fetch') newToy();
  tray.scrollLeft = 0; renderTray();
  for (const b of dock.children) { b.classList.toggle('on', b.dataset.id === m); b.setAttribute('aria-pressed', String(b.dataset.id === m)); }
  hint(HINTS[m]); if (!quiet) { audio.sfx.tap(); audio.say(HINTS[m]); }
}
function paintPill() { const r = record.rankIndex(), R = D.RANKS[r], n = D.RANKS[r + 1], k = n ? (record.s.points - R.min) / (n.min - R.min) : 1; $('#rankpill').innerHTML = `${I.paw}<span>${R.name}<i><b style="width:${Math.round(k * 100)}%"></b></i></span>`; $('#rankpill').setAttribute('aria-label', `My rank: ${R.name}. Open my trainer page.`); }

// ---------- Nova's book ----------
const DEMO = { focus: 'focus', sit: 'sit', feet: 'sit', touch: 'touch', wait: 'wait', backdoor: 'wait' };
function showBook(tab) {
  setModeQuiet(); panel.style.visibility = 'hidden'; hint('');
  book = openBook($('#book'), { D, record, tab, pose, coins, thing: thingPic, say: audio.say, sfx: audio.sfx, muted: audio.muted, covered, rankPics: HATS,
    party() { cheer(true); audio.sfx.chime(); }, changed: paintPill,
    feel(id) { run(function* () { yield* home(2); pup.setPose({ playbow: 'bow', green: 'green', yellow: 'yellow', red: 'red' }[id] || 'stand'); if (id === 'playbow') yield* bark(1); if (id === 'warnings') { pup.setPose('red'); } yield* until(() => false, 600); }()); },
    show(id) { const t = TRICKS.find((x) => x.id === DEMO[id]); run(function* () { pup.setPose('stand'); yield* home(2); if (t) yield* perform(t); else if (id === 'jumping') { for (let i = 0; i < 3; i++) { pup.jump(0.8); pup.bark = 0.12; sound('yip', { gain: 0.6 }); yield* wait(0.7); } } else if (id === 'biting') { const m = make(TOYS[3]); pup.grip.add(m); pup.holding = true; try { for (let i = 0; i < 6; i++) { pup.chew = 0.4; yield* wait(0.4); } } finally { m.removeFromParent(); pup.holding = false; } } else if (id === 'race') yield* zoom(); else if (['kibble', 'hvtreat', 'jackpot', 'flathand'].includes(id)) yield* dine('kibble'); else if (id === 'digging') { pup.setPose('eat'); for (let i = 0; i < 5; i++) { pup.kick = 0.4; sound('steps'); yield* wait(0.35); } } else { pup.setPose('sit'); pup.joy = 0.6; } yield* wait(4); pup.setPose('stand'); }()); },
    rest() { run(null); pup.speed = 0; pup.setPose('stand'); if (Math.hypot(pos.x, pos.z) > 0.2) run(home(2)); },
    onClose() { book = null; panel.style.visibility = ''; setMode(mode, true); paintPill(); },
  });
  frame();
}
function setModeQuiet() { if (lesson) endLesson(); if (drag) letGo(true); dropFood(); noToy(); run(null); pup.holding = false; pup.speed = 0; pup.setPose('stand'); }

// ---------- fingers ----------
function foodUp(e) {
  if (!food || food.state !== 'held') return;
  const inTray = e.clientY > panel.getBoundingClientRect().top || (innerWidth > innerHeight && e.clientX > panel.getBoundingClientRect().left);
  if (inTray) { food.state = 'palm'; food.mesh.position.set(0, 0.62, 1.1); food.mesh.rotation.set(0, 0.4, 0); run(takePalm()); } else { food.state = 'fall'; food.v = 0; const m = food.mesh.position; m.x = clamp(m.x, -1, 1); run(takeGround()); }
}
canvas.addEventListener('pointerdown', (e) => {
  idle = 0; if (drag || !e.isPrimary) return;
  const hit = pup.touch(aim(e.clientX, e.clientY));
  if (mode === 'fetch' && toy?.state === 'hand' && !book) { const s = screen(toy.mesh.position); if (!hit || Math.hypot(s.x - e.clientX, s.y - e.clientY) < 90) { drag = { id: e.pointerId, kind: 'throw', x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, from: performance.now(), trail: [[performance.now(), e.clientX, e.clientY]] }; try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* lifted */ } return; } }
  if (hit) { if (!lesson) { petStart(e, hit); try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* lifted */ } } return; }
  if (book || lesson || busy() || mode === 'fetch') return;
  const p = ground(e.clientX, e.clientY); if (!p) return;
  p.x = clamp(p.x, -1.1, 1.1); p.z = clamp(p.z, -2, 0.4); audio.sfx.tap(); run(function* () { yield* go(p, 1.7); pup.setPose('sniff'); sound('sniff'); yield* wait(1); pup.setPose('stand'); yield* home(1.4); }());
});
addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return; idle = 0;
  if (drag.kind === 'pet') petMove(e);
  else if (drag.kind === 'food') { drag.x = e.clientX; drag.y = e.clientY; holdFood(e.clientX, e.clientY); }
  else { drag.x = e.clientX; drag.y = e.clientY; drag.trail.push([performance.now(), e.clientX, e.clientY]); if (drag.trail.length > 8) drag.trail.shift(); }
});
const lift = (e) => {
  if (!drag || e.pointerId !== drag.id) return; const d = drag; letGo();
  if (d.kind === 'pet') { if (e.type === 'pointerup' && d.far < 14 && performance.now() - d.from < 420) tapped(d.zone); }
  else if (d.kind === 'food') foodUp(e);
  else if (e.type === 'pointerup') {
    const now = performance.now(), old = d.trail.find((t) => now - t[0] < 130) || d.trail[0], dt = Math.max(16, now - old[0]), vx = ((e.clientX - old[1]) / dt) * (800 / innerWidth), vy = ((old[2] - e.clientY) / dt) * (1280 / innerHeight), far = d.sy - e.clientY;
    if (vy > 0.35) throwToy(V(clamp(vx * 1.7, -2.2, 2.2), clamp(2 + vy * 1.1, 2, 4.4), -clamp(1.6 + vy * 1.8, 1.8, 5)));
    // A tap throws it there; no flick needed.
    else if (Math.abs(far) < 26) { const p = ground(e.clientX, e.clientY), from = toy?.mesh.position; if (p && from && p.z < 1.2) { const T = 0.95; throwToy(V((clamp(p.x, -2, 2) - from.x) / T, 3.7, (clamp(p.z, -3, 0.4) - from.z) / T)); } else throwToy(V(rnd(-0.8, 0.8), 3.2, -3.6)); }
  }
};
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
function letGo(all = false) { if (!drag) return; if (drag.kind === 'pet') { audio.rubStop(); audio.letGo(0, 0.2); } if (all && food?.state === 'held') dropFood(); drag = null; }

// ---------- every frame ----------
let shells = 6, slow = 8, panting = 0, worn = 0;
function tick(dt, t) {
  idle += dt;
  if (act && act.next(dt).done) act = null;
  const hand = pup.uniforms.uHand.value, petting = drag?.kind === 'pet' && !drag.off;
  hand.w += ((petting ? 1 : 0) - hand.w) * Math.min(1, dt * 10);
  const moving = petting && performance.now() - drag.t < 260;
  pup.bliss = (pup.bliss || 0) + ((moving && !['nose', 'tail'].includes(lastZone) ? 1 : 0) - (pup.bliss || 0)) * Math.min(1, dt * (moving ? 3 : 2));
  if (petting) { const side = clamp((hand.x - pos.x) * 1.6, -0.5, 0.5); pup.tiltTo = -side * (['head', 'earL', 'earR', 'chin'].includes(lastZone) ? 0.7 : 0.2); pup.lookTo(lastZone === 'chin' || lastZone === 'neck' ? V(hand.x, hand.y + 1.4, hand.z + 1) : moving ? null : V(hand.x, hand.y, hand.z + 0.6)); if (['back', 'tail'].includes(lastZone)) pup.joy = Math.min(1, pup.joy + dt); }
  else if (!busy()) {
    pup.tiltTo *= 1 - dt * 2;
    if (food) pup.lookTo(food.mesh.position); else if (toy && toy.state !== 'mouth') pup.lookTo(toy.mesh.position); else if (pup.pose !== 'belly') pup.lookTo(pup.time % 9 < 7 ? camera.position : null);
    if (idle > 7 && !book && !lesson && !food && mode !== 'fetch') { idle = 0; if (mode === 'love' || Math.random() < 0.6) run(IDLES[Math.floor(Math.random() * IDLES.length)]()); }
  } else if (food && food.state !== 'mouth') pup.lookTo(food.mesh.position); else if (toy && toy.state === 'air') pup.lookTo(toy.mesh.position); else if (!lesson && pup.speed > 0.5) pup.lookTo(null);
  if (book && !busy()) pup.lookTo(camera.position);
  if (pup.pant > 0.3 && (panting += dt) > 0.5) { panting = 0; sound('pant', { gain: 0.6 }); }
  if (!busy() && mode !== 'fetch') pup.pant *= 1 - dt;
  heldStep(dt); toyStep(dt); hearts.step(dt); sparks.step(dt); yard.step(dt, t, pos); pup.step(dt); place(dt);
  // Shorter on fur when the tablet is slow; it goes before the sharpness does.
  if ((worn += dt) - slow > 1) { slow = worn; if (stage.fps && stage.fps < 48 && shells > 2) { shells--; pup.layers(shells); } }
  if (wants.length && !lesson && !drag) takeOne();
}

record.told = (what, x) => setTimeout(() => { audio.sfx.fanfare(); cheer(true); if (what === 'rank') { toast(`New rank: ${x.name}!`, 2800); audio.say(`New rank! ${x.name}!`); paintPill(); if (mode === 'dress') renderTray(); } else toast(`${x.emoji} ${x.name}!`, 2400); }, 1500);
for (const [id, name] of [['love', 'Love'], ['feed', 'Feed'], ['fetch', 'Fetch'], ['tricks', 'Tricks'], ['dress', 'Dress'], ['book', 'Book']]) { const b = button('', `${I[id]}<span>${name}</span>`, name === 'Book' ? "Nova's book" : name, () => setMode(id)); b.dataset.id = id; dock.append(b); }
// Her old Sounds switch was only for this page: off then is quiet here now, and the other games keep their sound.
if (!record.s.prefs.sound && !audio.muted()) { audio.setMuted(true); try { localStorage.setItem('wow.muted', '0'); } catch (e) { /* quiet for now */ } }
coinNote(); wireTop($('#top')); $('#rankpill').addEventListener('click', () => { audio.sfx.tap(); if (!book) showBook('me'); }); paintPill();
addEventListener('pointerdown', warm, { once: true, capture: true });
$('#top .round:last-child').addEventListener('click', () => { const on = audio.muted() ? 0 : 1; if (record.s.prefs.sound !== on) { record.s.prefs.sound = on; record.save(); } });
addEventListener('pageshow', () => record.roll()); document.addEventListener('visibilitychange', () => { if (!document.hidden) record.roll(); });
minding({ covered, record, coins, say: audio.say, changed: paintPill, party() { cheer(true); audio.sfx.fanfare(); toast('Great practice!'); } });
setMode('love', true); frame(); place(0); pup.step(0.016);
requestAnimationFrame(() => requestAnimationFrame(() => { $('#boot').classList.add('gone'); setTimeout(() => $('#boot')?.remove(), 400); window.novaReady = true; }));
run(function* () { pos.set(-1.5, 0, -1.6); yield* go(HOME, 2.6, 0.15); yield* face(0); yield* bark(2); pup.joy = 1; }());
window.nova = { pup, record, play, state: () => ({ mode, busy: busy(), pose: pup.pose, toy: toy?.state, food: food?.state, fps: stage.fps, shells, love, lesson: !!lesson }), screen, setMode, bone: (n) => screen(pup.bones[n].getWorldPosition(V())) };
