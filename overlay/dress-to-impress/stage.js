// The one 3D picture on the screen: the dressing room, the runway show and the little portraits.
import { THREE, V, makeBag, paintPattern } from './kit3d.js';
import { makeDoll } from './doll.js';
import { makeRoom, makeRunway, makeConfetti, makeJudges, makeJudge, lights, STEPS } from './scenery.js';

const PI = Math.PI;
const canvas = document.createElement('canvas');
canvas.id = 'gl';
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (e) { console.warn('no 3D here', e); window.noGL?.(); }

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Held still while a grown-up's cover or question is up, or the app is out of sight.
const paused = () => document.hidden || document.documentElement.hasAttribute('data-paused') || !!document.getElementById('parent-cover');

const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
let mode = 'room', host = null, themeName = null, look = null;
let room = null, roomBag = null, show = null, showBag = null;
let doll = null, dollKey = '';
let spin = 0, spinSpeed = 0, clock = 0, last = 0, hopAt = -9;
let focus = 'all';
const aim = { y: 1.0, h: 2.45, w: 1.35 }, now = { ...aim };
// [how high to look, how tall and how wide a picture] for each part of the wardrobe
const FOCUS = {
  glam: [1.61, 0.94, 0.94], all: [1.0, 2.4, 1.3], hair: [1.6, 1.25, 1.1], me: [1.6, 0.98, 0.95], top: [1.24, 1.72, 1.15], over: [1.24, 1.72, 1.15], skirt: [0.8, 1.9, 1.3], dress: [1.0, 2.4, 1.3],
  bottom: [0.72, 1.75, 1.15], shoes: [0.42, 1.25, 0.95], legs: [0.5, 1.35, 0.95], accessory: [1.2, 2.0, 1.4],
  head: [1.6, 1.25, 1.1], face: [1.6, 0.98, 0.95], neck: [1.35, 1.25, 1.0], back: [1.2, 1.9, 1.5], hand: [1.0, 1.7, 1.35], wrist: [1.0, 1.7, 1.35],
};
let scale = 1, slow = 0, frames = 0, behind = 0;
// Small-memory tablets start a little lower, so the first show is already smooth.
const BUDGET = (navigator.deviceMemory || 4) <= 2 ? 0.75e6 : 1.05e6;

// ---------- size ----------
let width = 0, height = 0;
let looked = 0;
// Asking the page for its size every frame is slow, so it is asked about five times a second.
function fit(now) {
  if (!renderer || !host || (!now && looked-- > 0)) return;
  looked = 11;
  const w = host.clientWidth, h = host.clientHeight;
  if (!w || !h) return;
  // Never more than about a million pixels: smooth on a small tablet, sharp enough on a big one.
  const ratio = Math.min(devicePixelRatio || 1, 1.6, Math.sqrt(BUDGET / (w * h))) * scale;
  if (w === width && h === height && ratio === renderer.getPixelRatio()) return;
  width = w; height = h;
  renderer.setPixelRatio(ratio);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
// Far enough back that `h` tall and `w` wide both fit.
const distance = (h, w) => Math.max(h, w / camera.aspect) / 2 / Math.tan((camera.fov * PI) / 360);

// ---------- the doll ----------
const home = () => (mode === 'show' && show ? show.scene : room.scene);
function dress(next, bounce) {
  look = next;
  const key = JSON.stringify(next);
  if (!renderer || key === dollKey) return;
  const old = doll;
  const bag = makeBag({ cloth: true });
  doll = makeDoll(next, bag);
  dollKey = key;
  home().add(doll.group);
  // Ready the new shaders before the old ones are let go, so they are not built twice.
  if (old) { old.group.removeFromParent(); renderer.compile(home(), camera); old.dispose(); }
  if (bounce) hopAt = clock;
  canvas.dataset.look = key;
}

function setTheme(name) {
  if (name === themeName) return;
  themeName = name;
  if (!renderer) return;
  const bag = makeBag(), next = makeRoom(bag, name);
  if (doll && mode !== 'show') next.scene.add(doll.group);
  if (podium) leavePodium();
  if (roomBag) roomBag.dispose();
  room = next; roomBag = bag;
}

// ---------- the runway show (seconds) ----------
// Two rivals walk, then she does; she strikes poses for the cameras; the judges hold up their cards.
const RIVAL = 4.4, WALK = 5.2, POSES_FOR = 8.4, POSES_MOST = 16, TWIRL = 1.7, BOW = 2.0;
// Each line stays up long enough to read, and until the voice is done with it.
const LINE = 2.3, LONGEST = 9;
const AUTO = ['hip', 'peace', 'star', 'heart', 'curtsy', 'hero'];
let acts = [], act = 0, actTime = 0, rivals = [], judges = null, hooks = null, confetti = null, building = null, moves = [];
let talking = false, cards = [];
let strike = null, struck = 0, poseEnd = 0, lastTap = 0;
const tell = (name, more) => { if (hooks) hooks.onCue(name, more); };
function startShow(themeFor, plan, hooked) {
  if (!renderer) return false;
  endShow();
  hooks = hooked;
  showBag = makeBag();
  // Built a piece at a time behind the curtain, so nothing freezes and no step stutters.
  const steps = [
    () => { show = makeRunway(showBag, themeFor); confetti = makeConfetti(showBag, calm ? 0 : 180); show.scene.add(confetti.mesh); },
    ...plan.rivals.map((r) => () => { const one = makeDoll(r.look, makeBag({ cloth: true })); one.group.visible = false; rivals.push({ ...r, doll: one }); show.scene.add(one.group); }),
    () => { judges = makeJudges(showBag, plan.cards, plan.drapes); judges.set.position.set(0, 8, 14); judges.set.visible = false; show.scene.add(judges.set); },
    () => { show.scene.add(doll.group); doll.group.visible = false; renderer.compile(show.scene, camera); },
    () => { show.scene.traverse((o) => { for (const m of [o.material].flat()) if (m && m.map) renderer.initTexture(m.map); }); },
    () => { mode = 'show'; acts = [...rivals.map((r, i) => ({ kind: 'rival', i })), { kind: 'walk' }, { kind: 'pose' }, { kind: 'twirl' }, { kind: 'judges' }]; begin(0); tell('ready'); },
  ];
  building = steps;
  return true;
}
function begin(i) {
  act = i; actTime = 0;
  const now = acts[i];
  if (!now) { const done = hooks && hooks.onDone; if (hooks) hooks.onDone = null; if (done) done(); return; }
  rivals.forEach((r, k) => { r.doll.group.visible = now.kind === 'rival' && k === now.i; });
  doll.group.visible = ['walk', 'pose', 'twirl'].includes(now.kind);
  judges.set.visible = now.kind === 'judges'; cards = []; talking = false;
  if (now.kind === 'pose') { moves = []; strike = null; struck = 0; poseEnd = POSES_FOR; lastTap = 0; }
  tell(now.kind, now.i);
}
// Skips to the next part of the show.
function next() { if (mode === 'show' && acts[act]) begin(act + 1); }
function setPoseNow(name, tapped) {
  if (mode !== 'show' || !acts[act] || acts[act].kind !== 'pose') return;
  if (strike) moves = [{ name: strike.name, from: actTime, k: strike.k }];
  strike = { name, at: actTime, k: 0, shot: false }; struck++;
  if (tapped) { lastTap = actTime; poseEnd = Math.min(POSES_MOST, Math.max(poseEnd, actTime + 3)); }
}
// The rivals stay for the winners' steps; the rest of the show is let go.
function endShow(keepRivals) {
  building = null;
  if (!keepRivals) { for (const r of rivals) { r.doll.group.removeFromParent(); r.doll.dispose(); } rivals = []; }
  if (!showBag) return;
  if (mode === 'show') mode = 'room';
  if (doll) { room.scene.add(doll.group); doll.group.visible = true; doll.group.position.set(0, 0, 0); doll.group.rotation.set(0, 0, 0); }
  showBag.dispose(); show = showBag = confetti = judges = null; acts = [];
  renderer.renderLists.dispose();
}

const eye = V(0, 1, 4), look3 = V(0, 1, 0);
const START = -6.4, FRONT = 1;
// One walk down the runway: eases to a stop at the front. Returns where she is and how much she is still walking.
function stride(t, time) {
  const k = clamp(t / time), z = START + (FRONT - START) * (k < 0.85 ? k / 0.925 : 1 - (1 - k) ** 2 / 0.2775);
  return { z: Math.min(FRONT, z), phase: (z - START) * 5.0, amount: 1 - ease((t - time + 0.55) / 0.55) };
}
function runShow(dt) {
  const now = acts[act], t = actTime += dt, far = distance(2.62, 1.6);
  if (!now) return;
  let at = FRONT, excite = 0;
  if (now.kind === 'rival') {
    const r = rivals[now.i], d = r.doll, w = stride(t + 1.1, RIVAL - 0.2), p = ease((t - RIVAL + 1.35) / 0.35);
    at = w.z;
    d.group.position.z = at;
    d.pose({ t: clock, walk: w.amount > 0.01 ? w.phase : null, amount: w.amount, poses: [[r.pose, p]], mood: p > 0.6 ? 'happy' : '' });
    const side = now.i ? -1 : 1;
    eye.set(side * (0.9 - t * 0.16), 1.25, at + far); look3.set(0, 1.0, at);
    if (t > RIVAL && (!talking || t > RIVAL + 4)) { begin(act + 1); return; }
  } else if (now.kind === 'judges') {
    const since = cards.length ? t - cards.at(-1) : 9, ready = t > 0.6 && since > LINE && (!talking || since > LONGEST);
    if (ready && cards.length < 3) { cards.push(t); tell('card', cards.length - 1); }
    else if (ready && since > LINE + 0.3) { begin(act + 1); return; }
    judges.update(clock, cards.map((at) => t - at));
    const d = distance(2.35, 3.3);
    eye.set(0.12 + Math.sin(t * 0.5) * 0.1, 8.7, 14 + d); look3.set(0.12, 8.3, 14);
  } else {
    let poses = [], walk = null, amount = 0, hop = 0, flare = 0, mood = '', turn = 0;
    if (now.kind === 'walk') {
      const w = stride(t, WALK); at = w.z; walk = w.amount > 0.01 ? w.phase : null; amount = w.amount;
      poses = [['hip', ease((t - WALK + 0.3) / 0.3) * 0.9]];
      if (t < 1.6) { const k = ease(t / 1.6); eye.set(2.4 * (1 - k), 2.7 - 1.4 * k, at + far + 2.2 * (1 - k)); look3.set(0, 1.5 - 0.5 * k, at - 0.4 * (1 - k)); }
      else { eye.set(Math.sin((t - 1.6) * 0.6) * 0.7, 1.3, at + far); look3.set(0, 1.0, at); }
      for (const [when, name] of [[1.4, 'cheer'], [3.4, 'cheer']]) if (t >= when && t - dt < when) tell(name);
      excite = 0.35;
      if (t > WALK + 0.15) { begin(act + 1); return; }
    } else if (now.kind === 'pose') {
      // Nobody has to tap: after a moment she finds a pose by herself.
      if (!strike || t - strike.at > (lastTap === strike.at && lastTap ? 3.2 : 2.3)) setPoseNow(AUTO[struck % AUTO.length]);
      strike.k = ease((t - strike.at) / 0.32);
      poses = [['hip', struck === 1 ? 0.9 * (1 - strike.k) : 0], ...moves.map((m) => [m.name, m.k * (1 - ease((t - m.from) / 0.28))]), [strike.name, strike.k]];
      if (!strike.shot && t - strike.at > 0.5) { strike.shot = true; tell('photo', strike.name); }
      mood = strike.k > 0.5 && t - strike.at < 1.7 ? 'happy' : '';
      const k = ease(t / 0.9), swing = Math.sin(t * 0.55) * 0.5, d = far + (distance(2.4, 1.75) - far) * k;
      eye.set(Math.sin(swing) * d * k, 1.3, at + Math.cos(swing) * d); look3.set(0, 1.06, at);
      excite = t - strike.at < 1.2 ? 0.9 : 0.4;
      hop = strike.name === 'star' ? Math.sin(clamp((t - strike.at) / 0.4) * PI) * 0.12 : 0;
      if (t > poseEnd) { begin(act + 1); return; }
    } else {
      const k = ease(t / TWIRL), done = t > TWIRL, q = t - TWIRL, d = distance(2.75, 1.9), a = -0.45 + ease(t / (TWIRL + BOW)) * 0.8;
      doll.group.rotation.y = k * PI * 4; flare = Math.sin(k * PI);
      poses = done ? [['star', ease(q / 0.25) * (1 - ease((q - 1.2) / 0.3))], ['wave', ease((q - 1.2) / 0.3)]] : [];
      hop = done && q < 1.2 ? Math.abs(Math.sin(q * 5.2)) * 0.15 * (1 - q / 1.4) : 0; mood = done ? 'happy' : '';
      eye.set(Math.sin(a) * d, 1.3, at + Math.cos(a) * d); look3.set(0, 1.06, at);
      excite = done ? 1 : 0.6;
      if (done && q - dt <= 0) { confetti.burst(0, 1.6, at + 0.2); tell('finale'); }
      if (q > BOW) { begin(act + 1); return; }
    }
    if (now.kind !== 'twirl') doll.group.rotation.y = 0;
    doll.group.position.set(0, 0, at);
    doll.pose({ t: clock, walk, amount, poses, hop, flare, turn, mood });
  }
  show.shadow.position.set(0, 0.012, at);
  camera.position.copy(eye);
  camera.lookAt(look3);
  confetti.update(dt);
  if (now.kind !== 'judges') show.update(clock, excite);
  canvas.dataset.act = now.kind;
}

// The way each doll stands on the winners' steps.
const WAITING = ['wave', 'hip', 'shy'];
let podium = null;
function runRoom(dt) {
  const rating = mode === 'rating', [y, h, w] = rating ? [1.24, 2.98, 2.95] : FOCUS[focus] || FOCUS.all;
  aim.y = y; aim.h = h; aim.w = w;
  const k = 1 - Math.exp(-dt * 7);
  for (const key of ['y', 'h', 'w']) now[key] += (aim[key] - now[key]) * k;
  const far = distance(now.h, now.w);
  camera.position.set(0, now.y + far * 0.07, far);
  camera.lookAt(0, now.y, 0);
  spin += spinSpeed * dt;
  spinSpeed *= Math.exp(-dt * 3);
  // Wings, capes and backpacks are looked at from behind; otherwise she settles back to face us.
  const since = clock - ratedAt, rest = rating ? Math.sin(since * 0.7) * 0.5 : focus === 'back' ? PI - 0.6 : 0;
  if (!dragging) spin += (Math.round((spin - rest) / (PI * 2)) * PI * 2 + rest - spin) * Math.min(1, dt * (rating || focus === 'back' ? 3 : 0.6));
  const hopping = clock - hopAt, hop = hopping < 0.45 ? Math.sin((hopping / 0.45) * PI) * 0.07 : 0;
  if (rating && podium) {
    podium.order.forEach((who, place) => {
      const her = who === 'her', d = her ? doll : rivals[who].doll, [x, high] = STEPS[place], jump = Math.max(0, Math.sin(since * 6 - place)) * 0.11 * (place ? 0.4 : 1) * (1 - ease((since - 2.2) / 0.6));
      d.group.position.set(x, high, 0); d.group.rotation.y = who === 'her' ? spin : -x * 0.25;
      const cheer = 1 - ease((since - 2.4) / 0.4), glad = cheer > 0.4 || Math.sin(clock * 0.8 + place * 2) > 0.5 ? 'happy' : '';
      if (her) d.pose({ t: clock, walk: null, hop: jump, poses: [[place ? 'wave' : 'star', cheer], ['hip', 1 - cheer]], mood: glad });
      else { d.group.position.y += jump; d.pose({ t: clock + place * 1.3, walk: null, poses: [[rivals[who].pose, 1], ['wave', Math.max(cheer, ease(Math.sin(clock * 0.7 + place * 2.5) * 4 - 3))]], mood: glad }); }
    });
    if (podium.confetti) podium.confetti.update(dt);
  } else {
    doll.group.position.set(0, 0, 0);
    doll.group.rotation.y = spin;
    const posing = clamp(Math.sin(clock * 0.45) * 3 - 1.4);
    doll.pose({ t: clock, walk: null, hop, poses: [['hip', posing * 0.95]], flare: hop * 3, mood: hopping < 1.1 ? 'happy' : '' });
    room.shadow.scale.setScalar(1 - hop);
  }
  room.shadow.visible = !rating;
  if (!rating) room.update(clock);
}

let ratedAt = -9;
// The room behind the winners doesn't move, so it is drawn once into a picture and the three of them stand in front of it.
function paintBackdrop() {
  const c = document.createElement('canvas'), dolls = podium.order.map((who) => (who === 'her' ? doll : rivals[who].doll).group);
  c.width = canvas.width; c.height = canvas.height;
  if (podium.confetti) podium.confetti.mesh.removeFromParent();
  room.scene.background = null; room.shown(true);
  for (const g of dolls) g.visible = false;
  renderer.render(room.scene, camera);
  c.getContext('2d').drawImage(canvas, 0, 0);
  for (const g of dolls) g.visible = true;
  if (podium.confetti) room.scene.add(podium.confetti.mesh);
  if (podium.backdrop) podium.backdrop.dispose();
  const t = podium.backdrop = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
  podium.size = c.width + 'x' + c.height;
  room.scene.background = t; room.shown(false);
}
function leavePodium() { if (podium) { if (podium.backdrop) podium.backdrop.dispose(); room.scene.background = null; room.shown(true); }
   if (podium && podium.confetti) podium.confetti.mesh.removeFromParent(); if (podium) podium.bag.dispose(); podium = null; }
function rate(places) {
  endShow(true); mode = 'rating'; ratedAt = clock; spin = 0;
  const bag = makeBag();
  podium = { order: places, bag, confetti: places[0] === 'her' && !calm ? makeConfetti(bag, 120) : null };
  for (const r of rivals) { room.scene.add(r.doll.group); r.doll.group.visible = true; r.doll.group.position.set(0, 0, 0); r.doll.group.rotation.set(0, 0, 0); r.doll.settle({ t: 0, walk: null, poses: [[r.pose, 1]] }); }
  room.winners(true);
  if (podium.confetti) { room.scene.add(podium.confetti.mesh); podium.confetti.burst(0, 2.1, 0.4); }
  now.y = 1.24; now.h = 2.98; now.w = 2.95;
}

function frame(time) {
  requestAnimationFrame(frame);
  const raw = (time - last) / 1000;
  last = time;
  if (!renderer || !doll || paused()) return;
  const dt = Math.min(0.1, Math.max(0, raw));
  clock += dt;
  fit();
  if (building) { building.shift()(); if (building && !building.length) building = null; }
  if (mode === 'show') runShow(dt); else { runRoom(dt); if (podium && podium.size !== canvas.width + 'x' + canvas.height) paintBackdrop(); }
  renderer.render(mode === 'show' ? show.scene : room.scene, camera);
  // If this tablet cannot keep up, draw fewer pixels.
  if (raw < 0.1 && !building) { slow += raw; frames++; }
  // Under about 47 frames a second for two seconds running, it draws fewer pixels rather than fewer frames.
  if (slow > 1) { behind = slow / frames > 0.0212 ? behind + 1 : 0; if (behind > 1 && scale > 0.6) { scale = Math.max(0.6, scale - 0.13); behind = 0; } slow = frames = 0; }
}

// ---------- turning her with a finger ----------
let dragging = false, dragX = 0;
canvas.addEventListener('pointerdown', (e) => { if (mode === 'show') return; dragging = true; dragX = e.clientX; try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* fine */ } });
canvas.addEventListener('pointermove', (e) => { if (!dragging) return; const d = (e.clientX - dragX) * 0.012; dragX = e.clientX; spin += d; spinSpeed = d * 20; });
for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, () => { dragging = false; });
canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());

// ---------- still pictures ----------
let studio = null;
function studioScene() {
  if (!studio) { studio = new THREE.Scene(); lights(studio); }
  return studio;
}
// Draws through the same renderer, copies the picture out, then puts the screen size back.
function still(target, scene, cam) {
  const ratio = renderer.getPixelRatio();
  renderer.setPixelRatio(1);
  renderer.setSize(target.width, target.height, false);
  renderer.setClearColor(0x000000, 0);
  renderer.render(scene, cam);
  const c = target.getContext('2d');
  c.clearRect(0, 0, target.width, target.height);
  c.drawImage(canvas, 0, 0);
  renderer.setPixelRatio(ratio);
  if (width) renderer.setSize(width, height, false);
}
function portrait(target, wanted, view) {
  if (!renderer) return;
  const bag = makeBag({ cloth: true }), one = makeDoll(wanted, bag), scene = studioScene();
  scene.add(one.group);
  one.pose({ t: 1, poses: [['hip', 0.9]] });
  const cam = new THREE.PerspectiveCamera(30, target.width / target.height, 0.1, 30);
  const [mid, high, wide] = view || [1.04, 2.36, 1.35], far = Math.max(high, wide / cam.aspect) / 2 / Math.tan(PI / 12);
  cam.position.set(0, mid + far * 0.08, far);
  cam.lookAt(0, mid, 0);
  still(target, scene, cam);
  scene.remove(one.group);
  one.dispose();
  target.dataset.look = JSON.stringify(wanted);
}
// A copy of what is on screen right now, for the photo strip.
function photo(target) {
  if (!renderer || !show) return;
  renderer.render(show.scene, camera);
  const c = target.getContext('2d');
  const side = Math.min(canvas.width, canvas.height);
  c.drawImage(canvas, (canvas.width - side) / 2, (canvas.height - side) * 0.45, side, side, 0, 0, target.width, target.height);
}
// One wardrobe tile: the piece by itself (hair and face pieces sit on a head).
function thumb(target, category, id, body) {
  const spec = window.DressLooks.SPEC[id];
  const onHead = category === 'hair' || ['glasses', 'mask', 'crown', 'tiara', 'flowers', 'headphones', 'hairbow', 'cap', 'clips'].includes(spec.kind);
  const bag = makeBag({ cloth: true }), scene = studioScene();
  const one = makeDoll({ body, items: { [category]: id }, styles: {} }, bag, { only: category, head: onHead });
  scene.add(one.group);
  one.pose({ t: 1 });
  one.group.rotation.y = category === 'shoes' || category === 'legs' ? -0.55 : ['backpack', 'cape', 'wings'].includes(spec.kind) ? PI - 0.45 : category === 'hair' ? -0.3 : -0.18;
  one.group.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(one.group), size = bounds.getSize(V(0, 0, 0)), mid = bounds.getCenter(V(0, 0, 0));
  const cam = new THREE.PerspectiveCamera(20, 1, 0.1, 30);
  const far = (Math.max(size.x, size.y) * 1.1) / 2 / Math.tan(PI / 18) + size.z / 2;
  cam.position.set(mid.x, mid.y + far * (category === 'shoes' ? 0.3 : 0.07), mid.z + far);
  cam.lookAt(mid);
  still(target, scene, cam);
  scene.remove(one.group);
  one.dispose();
}

const spot = new THREE.Vector3();
let box = null, boxed = 0;
window.DressStage = {
  ok: !!renderer,
  mount(node) { host = node; node.prepend(canvas); fit(true); },
  setTheme, dress,
  // A dress is head to toe, so it is never cut off at the knees.
  focus(next) { if (location.hash === '#glam' && ['hair', 'head', 'face', 'me'].includes(next)) next = 'glam'; focus = next === 'top' && look && window.DressLogic.isDress(look) ? 'dress' : next; },
  startShow, endShow: () => endShow(), photo, portrait, thumb,
  // places: who is first, second and third, as 'her' or a rival's number.
  rate(places) { if (renderer) rate(places); },
  // Where a point on her head is on the screen now, and how wide her head is there: the sparkles are laid over the picture.
  onHead(x, y, z) {
    if (!renderer || !doll || !doll.group.visible || !host) return null;
    if (!box || boxed-- < 0) { box = canvas.getBoundingClientRect(); boxed = 20; }
    const { head } = doll.bones;
    spot.set(x, y, z).sub(head.userData.at); head.localToWorld(spot);
    const away = z > 0.12 && Math.cos(doll.group.rotation.y) < 0, far = camera.position.distanceTo(spot);
    spot.project(camera);
    if (away || spot.z > 1 || Math.abs(spot.x) > 1 || Math.abs(spot.y) > 1) return null;
    return { x: box.left + (spot.x + 1) / 2 * box.width, y: box.top + (1 - spot.y) / 2 * box.height, wide: (0.68 * head.scale.x * box.height) / (2 * far * Math.tan((camera.fov * PI) / 360)) };
  },
  room() { if (!renderer) return; leavePodium(); endShow(); room.winners(false); scale = Math.max(scale, 0.87); /* the dressing room is lighter to draw than the show */ mode = 'room'; spin = 0; },
  next, talking(on) { talking = on; }, strike: (name) => setPoseNow(name, true),
  // A judge's own little picture, for the speech bubbles.
  judge(target, id) {
    if (!renderer) return;
    const bag = makeBag(), scene = studioScene(), one = makeJudge(bag, id), cam = new THREE.PerspectiveCamera(20, target.width / target.height, 0.1, 30);
    scene.add(one); cam.position.set(0.25, 0.72, 3.5); cam.lookAt(0, 0.56, 0);
    still(target, scene, cam); scene.remove(one); bag.dispose();
  },
  swatch(type, color, ink) {
    const c = document.createElement('canvas');
    c.width = c.height = 96;
    c.getContext('2d').scale(0.75, 0.75);
    paintPattern(c.getContext('2d'), 128, type, color, ink);
    return c.toDataURL();
  },
  get mode() { return mode; },
  info: () => renderer && { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, ratio: renderer.getPixelRatio() },
};
requestAnimationFrame((t) => { last = t; frame(t); });
dispatchEvent(new Event('dress-stage'));
