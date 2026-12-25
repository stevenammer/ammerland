// Her room in 3D. Tidy: five real jobs with a five-minute clock, and a pretend pile to put away alongside.
// Decorate: furniture, wallpaper and floors, moved with a finger. Both are the same room. Nova keeps her company.
import { THREE, shadowDisc, Spring } from '../squish3d/soft.js';
import { makeStage, covered } from '../squish3d/stage.js';
import { makeSparks } from '../squish3d/fx.js';
import * as audio from '../squish3d/audio.js';
import { coinNote } from '../squish3d/coin-note.js';
import { $, el, button, ICON, wireTop, toast } from '../squish3d/ui.js';
import { drawPattern } from '../hide3d/kit.js';
import { Pup } from '../nova/pup.js';
import { COATS, EARS, COLLARS, HATS } from '../nova/coat.js';
import { portrait, hat } from '../nova/props.js';
import { warm, sound } from '../nova/voice.js';
import { readPlay, PLAY as PUP } from '../nova/record.js';
import { PIECES, MESS, TINTS, pieceOf, build, house } from './furniture.js';
import { Record, DECOR, JOBS, MOST, SECONDS, ROOM, readDecor, mmss, spot, unspot, inside, foot, settle } from './record.js';
import { R } from './icons.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);
const canvas = $('#view'), panel = $('#panel'), tray = $('#tray'), dock = $('#dock'), over = $('#over'), row = $('#clockrow'), sheet = $('#book');
const read = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const record = new Record(localStorage), known = new Set(PIECES.map((p) => p.id)), decor = readDecor(read(DECOR), known);
const keep = () => record.put(DECOR, decor);
let mode = document.body.dataset.mode, job = null, drag = null, picked = null, group = 'big', idle = 0;
const stage = makeStage(canvas, { onFrame: tick, onResize: frame, onPause: () => { audio.pause(); if (drag) finish(null); }, onResume: () => audio.resume() });
const { scene, camera, renderer } = stage; renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
const sparks = makeSparks(scene), W = ROOM.w, D = ROOM.d, H = ROOM.h;

// ---------- walls and floor ----------
export const WALLS = [['#ffd9ea', '#ffc6df', 'stripes'], ['#cdeaff', '#ffffff', 'dots'], ['#e4d8ff', '#fff3b0', 'stars'], ['#d3f5df', '#bdebcd', 'checks'], ['#fff0c2', '#ffe08f', 'waves'], ['#ffd6c2', '#ffc4a8', 'stripes'], ['#5b6fc7', '#ffe27a', 'stars'], ['#fff7ec', '#fff7ec', 'plain']];
export const FLOORS = [['#e8b27a', '#d99c61', 'wood'], ['#f3dfc3', '#e5cba8', 'wood'], ['#a9714b', '#96603c', 'wood'], ['#ffc0dc', '#ffb0d2', 'dots'], ['#bfe6ff', '#ffffff', 'checks'], ['#c9b6ff', '#bda7fb', 'dots'], ['#a8e39a', '#97d889', 'waves']];
function paper(look, size = 256) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
  if (look[2] === 'wood') { for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? look[0] : look[1]; g.fillRect(0, (i * size) / 4, size, size / 4); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, (i * size) / 4, size, 2); g.fillStyle = 'rgba(90,40,30,.28)'; g.fillRect(0, ((i + 1) * size) / 4 - 2, size, 2); g.fillRect((((i * 5) % 8) * size) / 8, (i * size) / 4, 2, size / 4); g.strokeStyle = 'rgba(120,60,30,.12)'; for (let k = 0; k < 4; k++) { g.beginPath(); for (let x = 0; x <= size; x += 16) g.lineTo(x, ((i + 0.2 + k * 0.2) * size) / 4 + Math.sin((x / size) * Math.PI * 2 + k + i) * 3); g.stroke(); } } } else drawPattern(g, size, ...look);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
// One flat side of the room, darker into the corners the way real rooms are.
function side(w, h, shade, tile) {
  const g = new THREE.PlaneGeometry(w, h, 24, 14), p = g.attributes.position, uv = g.attributes.uv, col = [];
  for (let i = 0; i < p.count; i++) { const k = shade(p.getX(i) / w + 0.5, p.getY(i) / h + 0.5); col.push(k, k * 0.985, Math.min(1, k * 1.02)); uv.setXY(i, p.getX(i) / tile, p.getY(i) / tile); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true })); scene.add(m); return m;
}
const near = (v, r = 0.16) => 1 - 0.3 * Math.exp(-v / r), walls = [
  side(W, H, (x, y) => near(x, 0.1) * near(1 - x, 0.1) * near(y, 0.08) * (0.9 + y * 0.1), 1.1), side(D, H, (x, y) => 0.9 * near(1 - x) * near(y, 0.08) * (0.9 + 0.1 * y), 1.1), side(D, H, (x, y) => 0.95 * near(x) * near(y, 0.08) * (0.9 + 0.1 * y), 1.1)], ground = side(W, D, (x, y) => near(x, 0.07) * near(1 - x, 0.07) * near(1 - y, 0.09), 1.3);
walls[0].position.set(0, H / 2, -D / 2); walls[1].position.set(-W / 2, H / 2, 0); walls[1].rotation.y = Math.PI / 2; walls[2].position.set(W / 2, H / 2, 0); walls[2].rotation.y = -Math.PI / 2; ground.rotation.x = -Math.PI / 2;
function paint() { const swap = (m, look) => { m.material.map?.dispose(); m.material.map = paper(look); m.material.needsUpdate = true; }; for (const m of walls) swap(m, WALLS[decor.wall % WALLS.length]); swap(ground, FLOORS[decor.floor % FLOORS.length]); }
{ // The cut edge of the room, skirting boards and a string of lights.
  const m = (g, c, x, y, z) => { const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c })); o.position.set(x, y, z); scene.add(o); return o; }, B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  m(B(W, 0.16, 0.05), '#fff9f0', 0, 0.08, -D / 2 + 0.025); m(B(0.05, 0.16, D), '#efe6e6', -W / 2 + 0.025, 0.08, 0); m(B(0.05, 0.16, D), '#f6eeee', W / 2 - 0.025, 0.08, 0);
  m(B(W + 0.36, 0.18, 0.18), '#ffffff', 0, H + 0.09, -D / 2 - 0.09); for (const s of [-1, 1]) { m(B(0.18, 0.18, D + 0.18), '#fbf4ff', s * (W / 2 + 0.09), H + 0.09, 0.0); m(B(0.18, H + 0.4, 0.18), s < 0 ? '#f1e8fb' : '#fffaff', s * (W / 2 + 0.09), H / 2 - 0.02, D / 2 + 0.09); }
  m(B(W + 0.36, 0.22, 0.18), '#fffaff', 0, -0.11, D / 2 + 0.09);
}
const bulbs = (() => { const n = 17, g = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 12, 8), new THREE.MeshBasicMaterial(), n), m = new THREE.Matrix4(), line = [], c = new THREE.Color(); for (let i = 0; i < n; i++) { const x = (i / (n - 1) - 0.5) * (W - 0.3), y = H - 0.2 - 0.17 * Math.abs(Math.sin((i / 4) * Math.PI)); g.setMatrixAt(i, m.makeTranslation(x, y - 0.05, -D / 2 + 0.08)); line.push(V(x, y, -D / 2 + 0.06)); } scene.add(g, new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 60, 0.008, 5), new THREE.MeshBasicMaterial({ color: '#8b78a8' }))); const cs = ['#ff8fb8', '#ffd84d', '#7fd4ff', '#9be7a6', '#c6a6ff']; return (t) => { for (let i = 0; i < n; i++) g.setColorAt(i, c.set(cs[i % 5]).lerp(new THREE.Color('#fff'), 0.25 + 0.25 * Math.sin(t * 2 + i * 1.7))); g.instanceColor.needsUpdate = true; }; })();

// ---------- furniture ----------
const things = new THREE.Group(); scene.add(things);
let placed = []; // { item, def, node, mesh, shadow, y, spring, w, d }
const SPARE = { hamper: { x: -2.2, z: 1.68, w: 0.34, d: 0.34 }, bin: { x: 2.26, z: 1.72, w: 0.27, d: 0.27 }, toybox: { x: 2.02, z: 0.5, w: 0.5, d: 0.32 } };
const DEFAULT = { bed: { x: -1.72, z: -0.98 }, shelf: { x: 1.25, z: -1.86 } };
// The covers on her own bed: pulled is 0 (all bunched up at the foot) to 1 (made).
function covers(color) {
  const nx = 22, nz = 18, g = new THREE.PlaneGeometry(1, 1, nx, nz), p = g.attributes.position, col = new Float32Array(p.count * 3); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const main = new THREE.Color(color), band = main.clone().lerp(new THREE.Color('#fff'), 0.6), c = new THREE.Color(), dark = new THREE.Color('#5a3f8c'), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  m.set = (k) => {
    const L = 0.55 + k * 0.87, mess = 1 - k;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const a = (i / nx) * 2 - 1, v = j / nz, x = clamp(a * 0.86, -0.69, 0.69), hang = Math.max(0, Math.abs(a) * 0.86 - 0.62), wr = Math.sin(a * 7 + v * 11) * Math.cos(v * 17 - a * 4) * 0.055 * mess, hump = Math.sin(Math.PI * v) * 0.2 * mess; p.setXYZ(j * (nx + 1) + i, x + wr * 0.4, Math.max(0.578, 0.585 + Math.min(0.05, (1 - Math.abs(a)) * 0.2) + wr + hump) - hang * 1.35 - (v < 0.04 || v > 0.97 ? 0.045 : 0), 0.9 - v * L + wr * mess); }
    g.computeVertexNormals(); const n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { const v = Math.floor(i / (nx + 1)) / nz, up = Math.abs(n.getY(i)), l = clamp((up * 0.8 + n.getZ(i) * 0.25 - n.getX(i) * 0.3 + 0.7) / 1.5, 0, 1); c.copy(v > 0.86 ? band : main).lerp(dark, (1 - l) * 0.42).multiplyScalar(0.72 + 0.36 * l); c.toArray(col, i * 3); }
    p.needsUpdate = true; g.attributes.color.needsUpdate = true; g.computeBoundingSphere();
  };
  return m;
}
let bed = null; // { node, covers, pillow, pull, fluff }
function makeBed(tint) { const node = new THREE.Group(), c = covers(tint || '#ff8fc0'), pillow = house('pillow'); pillow.position.set(0, 0.6, -0.64); node.add(house('bedframe'), c, pillow); bed = { node, covers: c, pillow, pull: 0, to: 0, fluff: new Spring(0, 180, 9), fluffed: false }; return node; }
const isDone = (id) => record.today().steps.includes(id), away = (id) => record.play.away.includes(id);
function arrange() {
  things.clear(); for (const p of placed) p.dispose?.(); placed = []; bed = null;
  const put = (item, def, node, x, z, turn, extra = {}) => { const s = shadowDisc(1, 0.3); s.position.y = 0.006; things.add(s); const p = { item, def, node, shadow: s, x, z, turn, spring: new Spring(0, 150, 11), ...extra }; node.traverse((o) => { o.userData.p = p; }); things.add(node); placed.push(p); return p; };
  for (const item of decor.items) { const def = pieceOf.get(item[0]), first = def.id === 'bed' && !bed, node = first ? makeBed(TINTS[item[4]]) : new THREE.Group().add(build(def, TINTS[item[4]])), at = spot(item, def.kind); put(item, def, node, at.x, def.kind === 'wall' ? at.y : at.z, item[3] || 0); }
  // Until she picks her own, there's a bed and a bookshelf here already.
  if (!bed) { const def = pieceOf.get('bed'); put(null, def, makeBed(), DEFAULT.bed.x, DEFAULT.bed.z, 0); }
  if (!placed.some((p) => p.def.id === 'bookshelf')) put(null, pieceOf.get('bookshelf'), new THREE.Group().add(build(pieceOf.get('bookshelf'))), DEFAULT.shelf.x, DEFAULT.shelf.z, 0);
  for (const id of ['hamper', 'bin', 'toybox']) { const n = new THREE.Group().add(house(id)); put(null, { id, kind: 'fixed', name: id }, n, SPARE[id].x, SPARE[id].z, 0); }
  for (const p of placed) measure(p); for (const p of placed) stand(p); bed.pull = bed.to = isDone('bed') || away('covers') ? 1 : 0; bed.fluffed = isDone('bed') || away('fluff'); bed.covers.set(bed.pull); restPillow();
}
const restPillow = () => { bed.pillow.rotation.set(bed.fluffed ? -0.12 : 0.1, bed.fluffed ? 0 : 0.7, bed.fluffed ? 0 : 0.2); bed.pillow.position.set(bed.fluffed ? 0 : 0.16, bed.fluffed ? 0.61 : 0.58, bed.fluffed ? -0.66 : -0.5); };
function measure(p) { if (!p.size) { const b = p.def.id === 'bed' ? { min: V(-0.71, 0, -1.05), max: V(0.71, 1.15, 1.04) } : p.node.children[0].geometry.boundingBox || (p.node.children[0].geometry.computeBoundingBox(), p.node.children[0].geometry.boundingBox); p.size = [Math.max(-b.min.x, b.max.x) * 2, Math.max(-b.min.z, b.max.z) * 2, b.max.y, b.min.y]; } [p.w, p.d] = foot(p.size[0], p.size[1], p.turn); }
const solid = (p) => ['floor', 'fixed'].includes(p.def.kind), boxes = (but) => placed.filter((p) => p !== but && solid(p)).map((p) => ({ x: p.x, z: p.z, w: p.w, d: p.d }));
// Small things rest on whatever is under them.
function restOn(p, x = p.x, z = p.z) { let y = 0; if (p.def.kind === 'small') for (const o of placed) if (o !== p && o.def.top && Math.abs(o.x - x) < o.w * 0.92 && Math.abs(o.z - z) < o.d * 0.92) y = Math.max(y, o.def.top); return y; }
function stand(p) {
  if (p.def.kind === 'wall') { p.x = clamp(p.x, -W / 2 + p.w, W / 2 - p.w); p.z = clamp(p.z, 0.2 - p.size[3], H - p.size[2]); p.node.position.set(p.x, p.z, -D / 2 + 0.012); p.shadow.visible = false; return; }
  p.x = clamp(p.x, -W / 2 + p.w, W / 2 - p.w); p.z = clamp(p.z, -D / 2 + p.d, D / 2 - p.d); p.y = restOn(p); p.node.position.set(p.x, p.y, p.z); p.node.rotation.y = (p.turn * Math.PI) / 4; const flat = p.def.kind === 'rug'; p.shadow.visible = !flat; p.shadow.position.set(p.x, p.y + 0.008, p.z); p.shadow.scale.set(p.w * 2.5, p.d * 2.5, 1); if (flat) p.node.position.y = 0.002;
}

// ---------- the pretend pile ----------
const mess = new Map(), pile = new THREE.Group(); scene.add(pile);
function scatter() {
  pile.clear(); mess.clear(); const full = boxes(); let shelfSlot = 0;
  for (const m of MESS) {
    const node = new THREE.Group().add(build(m)), s = shadowDisc(0.5, 0.32), spotAt = settle({ x: m.at[0], z: m.at[1], w: 0.2, d: 0.2 }, [...full], 2.4, 0), o = { ...m, node, shadow: s, x: spotAt.x, z: spotAt.z, slot: m.job === 'books' ? shelfSlot++ : 0, spin: rnd(-1.2, 1.2), in: false };
    full.push({ x: o.x, z: o.z, w: 0.16, d: 0.16 }); node.position.set(o.x, 0, o.z); node.rotation.y = o.spin; node.userData.m = o; node.children[0].userData.m = o; s.position.set(o.x, 0.007, o.z); pile.add(node, s); mess.set(m.id, o);
    if (isDone(m.job) || away(m.id)) tuck(o);
  }
}
const goal = (o) => { const p = placed.find((q) => q.def.id === { clothes: 'hamper', trash: 'bin', books: 'bookshelf', floor: 'toybox' }[o.job]); if (o.job === 'books') return { p, at: p.node.localToWorld(V(-0.31 + o.slot * 0.1, 1.33, 0.02)), up: true }; return { p, at: V(p.x + rnd(-0.08, 0.08), o.job === 'clothes' ? 0.42 : o.job === 'trash' ? 0.34 : 0.26, p.z + rnd(-0.05, 0.05)) }; };
function tuck(o) { const g = goal(o); o.in = true; o.fly = null; o.shadow.visible = false; o.node.position.copy(g.at); o.node.scale.setScalar(g.up ? 0.85 : 0.9); o.node.rotation.set(0, g.up ? g.p.node.rotation.y : o.spin, g.up ? Math.PI / 2 : 0.4); if (g.up) o.node.position.y -= 0.02; o.node.visible = o.job === 'books' || o.slot === 0; }
function flyIn(o, wait = 0) { if (o.in || o.fly) return; const g = goal(o); o.fly = { from: o.node.position.clone(), to: g.at, t: -wait, g }; o.shadow.visible = false; if (!wait) sound('whoosh', { gain: 0.6 }); }
function landed(o) { const p = o.fly.g.p; tuck(o); p.spring.v -= 5; if (!away(o.id)) { record.play.away.push(o.id); record.keep(); } audio.sfx.pop(); const s = p.node.position; sparks.burst(s.x, o.node.position.y + 0.35, s.z + 0.15, 14, 1.4, 0.09); pup.joy = Math.min(1, pup.joy + 0.5); if (Math.random() < 0.35) bark(); check(o.job); }
const pretend = (id) => (id === 'bed' ? bed.pull > 0.96 && bed.fluffed : [...mess.values()].filter((m) => m.job === id).every((m) => m.in));
function check(id) { if (!pretend(id) || isDone(id)) return; const j = JOBS.find((x) => x.id === id); audio.sfx.chime(); toast(`${j.name}: put away! Now do it in your real room.`, 2600); audio.say(`${j.name}, all put away! Now do it in your real room, then tap the circle.`); renderTray(); }
function finishPretend(id) { let k = 0; for (const o of mess.values()) if (o.job === id) flyIn(o, 0.12 * k++); if (id === 'bed') { bed.to = 1; if (!bed.fluffed) { bed.fluffed = true; bed.fluff.v = 6; restPillow(); } for (const x of ['covers', 'fluff']) if (!away(x)) record.play.away.push(x); record.keep(); } }

// ---------- Nova ----------
const pup = new Pup(scene, { shells: 3 }), look = readPlay(read(PUP), { coats: COATS.map((c) => c.id), ears: EARS.map((c) => c.id), collars: COLLARS, hats: HATS.map((h) => h.id), tricks: [] });
pup.setCoat(COATS.find((c) => c.id === look.coat)); pup.earStyle = EARS.findIndex((e) => e.id === look.ears); pup.band.material.uniforms.uC.value.set(look.collar); if (look.hat !== 'none') pup.hat.add(hat(look.hat));
const SIZE = 0.5; pup.group.scale.setScalar(SIZE);
const walk = { x: 0, z: 0, then: null }; let act = 0, lie = 0;
function bark() { pup.bark = 0.16; pup.bounce(0.9); sound(Math.random() < 0.6 ? 'yip' : 'arf', { gain: 0.6 }); }
function send(x, z, then = 'sit') { const p = settle({ x, z, w: 0.26, d: 0.42 }, boxes(), 2.6, 0.02); walk.x = p.x; walk.z = p.z; walk.then = then; if (pup.pose !== 'stand') pup.setPose('stand'); }
function herd(dt) {
  if (!walk.then) { if ((lie += dt) > 14 && !job && pup.pose !== 'nap') { lie = 0; Math.random() < 0.5 ? pup.setPose(pup.pose === 'down' ? 'nap' : 'down') : send(rnd(-1.4, 1.4), rnd(-0.2, 1.4), Math.random() < 0.5 ? 'sit' : 'down'); } return; }
  const p = pup.group.position, dx = walk.x - p.x, dz = walk.z - p.z, d = Math.hypot(dx, dz), r = pup.group.rotation, want = d > 0.06 ? Math.atan2(dx, dz) : 0, off = Math.atan2(Math.sin(want - r.y), Math.cos(want - r.y)); r.y += clamp(off, -7 * dt, 7 * dt);
  if (d > 0.06) { const s = Math.min(1.9, 0.4 + d * 3) * (Math.abs(off) > 1 ? 0.3 : 1); pup.speed = s / SIZE / 1.5; p.x += Math.sin(r.y) * Math.min(d, s * dt); p.z += Math.cos(r.y) * Math.min(d, s * dt); } else { pup.speed = 0; if (Math.abs(off) < 0.06) { pup.setPose(walk.then); walk.then = null; lie = 0; } }
}

// ---------- the camera ----------
const view = { l: 0, t: 0, w: 1, h: 1 }, at = { look: V(0, 1.1, 0), dist: 9, shift: V() };
function frame() { const w = innerWidth, h = innerHeight, open = !sheet.hidden, wide = w > h, b = open ? sheet : panel; Object.assign(view, wide ? { l: 0, t: 66, w: Math.max(200, b.offsetLeft), h: h - 70 } : { l: 0, t: 74, w, h: Math.max(150, b.offsetTop - 74) }); }
const focusAt = V(0, 1.22, 0);
function place(dt) {
  const w = innerWidth, h = innerHeight, t = Math.tan((15 * Math.PI) / 180), k = dt ? Math.min(1, dt * 3) : 1, z = 1;
  const wide = (W + 0.5) / (view.w / w) / (2 * t * (w / h)) + D / 2, tall = (H + 1.75) / (view.h / h) / (2 * t) + 0.6; at.dist += (Math.max(wide, tall) * z - at.dist) * k;
  const goal = V(job && mode === 'tidy' ? focusAt.x * 0.06 : 0, 1.22, 0); at.look.lerp(goal, k);
  camera.position.set(at.look.x, at.look.y + at.dist * 0.4, at.look.z + at.dist * 0.93); camera.lookAt(at.look);
  at.shift.x += (w / 2 - (view.l + view.w / 2) - at.shift.x) * k; at.shift.y += (h / 2 - (view.t + view.h / 2) - at.shift.y) * k; camera.setViewOffset(w, h, at.shift.x, at.shift.y, w, h); sparks.resize(h * renderer.getPixelRatio());
}
const screen = (p) => { const v = p.clone().project(camera); return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight }; };
const ray = new THREE.Raycaster(), aim = (x, y) => { ray.setFromCamera({ x: (x / innerWidth) * 2 - 1, y: 1 - (y / innerHeight) * 2 }, camera); return ray; };
const flat = (x, y, up = 0) => aim(x, y).ray.intersectPlane(new THREE.Plane(V(0, 1, 0), -up), V()), onWall = (x, y) => aim(x, y).ray.intersectPlane(new THREE.Plane(V(0, 0, 1), D / 2), V());

// ---------- tidying ----------
function pickJob(id, quiet) { const j = JOBS.find((x) => x.id === id); job = job === id && !quiet ? null : id; if (job) { const p = id === 'bed' ? placed.find((q) => q.node === bed.node) : placed.find((q) => q.def.id === { hamper: 'hamper', bin: 'bin', shelf: 'bookshelf', toybox: 'toybox' }[j.into]); focusAt.set(p.x, id === 'books' ? 1.2 : 0.4, p.z); hint(id === 'bed' ? 'Pull the covers up. Then tap the pillow.' : j.words, 5000); audio.say(j.words); } audio.sfx.tap(); renderTray(); }
function tickJob(id) {
  record.roll(); const r = record.tick(id); audio.sfx[r.on ? 'chime' : 'tap'](); if (r.on) { finishPretend(id); pup.joy = 1; bark(); hearts(); }
  if (r.on) try { window.KidRewards?.done('room', r.all ? 'all' : 'step', { key: id }); } catch (e) { /* a bonus */ }
  if (r.all) { job = null; stopClock(); record.play.left = SECONDS; record.keep(); setTimeout(() => party(r.sticker), 1100); } else if (r.on) { const next = JOBS.find((j) => !isDone(j.id)); job = null; if (next && clock.on) pickJob(next.id, true); }
  renderTray(); paintClock(); paintPill();
}
function hearts() { const p = pup.group.position; sparks.burst(p.x, 1.1, p.z + 0.2, 26, 1.8, 0.1); }
function party(sticker) {
  audio.sfx.fanfare(); for (let i = 0; i < 5; i++) setTimeout(() => sparks.burst(rnd(-1.8, 1.8), rnd(1.4, 2.6), rnd(-1, 1), 60, 3.2, 0.13), i * 220); send(0.1, 1.1, 'beg'); audio.say(sticker ? 'All five done! You earned a sticker!' : 'All five done!');
  const c = el('div', 'won', `<b>${sticker || '⭐'}</b><p>${sticker ? 'All five done! You earned a sticker!' : 'All five done!'}</p>`), r = el('div', 'row'); r.append(button('big blue', 'Decorate', 'Decorate my room', () => { c.remove(); setMode('decorate'); }), button('big yes', ICON.yes, 'Done', () => { c.remove(); audio.sfx.tap(); if (pup.pose === 'beg') pup.setPose('sit'); })); c.append(r); over.append(c);
}
const clock = { on: false, spent: 0, words: '' };
function stopClock() { clock.on = false; paintClock(); }
function paintClock() {
  if (mode !== 'tidy') return; const left = record.play.left; row.querySelector('.time').textContent = mmss(left); row.querySelector('.track i').style.width = `${(100 * (SECONDS - left)) / SECONDS}%`; const b = row.querySelector('button'); b.textContent = clock.on ? 'Pause' : left < SECONDS ? 'Keep going' : 'Start 5 minutes'; b.classList.toggle('on', clock.on); row.querySelector('.msg').textContent = clock.words || (JOBS.every((j) => isDone(j.id)) ? 'All five done today!' : 'Five small jobs. Any one is a win!');
}
function makeClock() { row.innerHTML = '<div class="time" role="timer"></div><div class="mid"><div class="track"><i></i></div><div class="msg"></div></div>'; row.append(button('go', '', 'Five minute clock', () => { audio.sfx.tap(); if (clock.on) { clock.on = false; clock.words = 'Paused. Take your time.'; record.save(); record.keep(); } else { clock.on = true; clock.spent = 0; clock.words = 'You’ve got this!'; const next = JOBS.find((j) => !isDone(j.id)); if (!job && next) pickJob(next.id, true); } paintClock(); })); }
function runClock(dt) { if (!clock.on) return; clock.spent += dt; if (clock.spent < 1) return; clock.spent -= 1; const up = record.second(); if (record.play.left === 150) { clock.words = 'Halfway there!'; audio.say('Halfway there!'); } if (up) { clock.on = false; clock.words = 'Time’s up. Great try!'; audio.sfx.chime(); audio.say('Time’s up. Great try! Anything left can wait.'); toast('Great try! Anything left can wait.', 3000); bark(); } paintClock(); }

// ---------- decorating ----------
const past = [], GROUPS = [['big', 'Big', (p) => p.kind === 'floor' || p.kind === 'rug'], ['small', 'Little', (p) => p.kind === 'small'], ['wall', 'Wall', (p) => p.kind === 'wall'], ['paint', 'Paint', null]];
function changing() { past.push(JSON.stringify(decor)); if (past.length > 30) past.shift(); }
function undo() { const p = past.pop(); if (!p) { audio.sfx.tap(); return; } const v = JSON.parse(p); decor.items = v.items; decor.wall = v.wall; decor.floor = v.floor; keep(); select(null); paint(); arrange(); scatter(); audio.sfx.pop(); renderTray(); }
// Out of the way of anything that has just been put down.
function dodge() { const p = pup.group.position; send(p.x, p.z + 0.7, ['nap', 'down', 'sit'].includes(pup.pose) ? pup.pose : 'sit'); }
function add(def) {
  if (decor.items.length >= MOST) { audio.sfx.tap(); toast('The room is full! Put something away first.', 2200); return; }
  changing(); const n = decor.items.length, item = def.kind === 'wall' ? [def.id, inside(22 + ((n * 23) % 60)), 32] : [def.id, inside(50 + ((n * 17) % 40) - 20), 62]; decor.items.push(item); arrange();
  const p = placed.find((q) => q.item === item); if (p.def.kind === 'floor') { const s = settle({ x: p.x, z: p.z, w: p.w, d: p.d }, boxes(p), 3); p.x = s.x; p.z = s.z; stand(p); write(p); arrange(); } keep(); scatter(); const q = placed.find((o) => o.item === item); q.spring.v = 9; select(q); dodge(); audio.sfx.pop(); sparks.burst(q.node.position.x, q.node.position.y + 0.4, q.node.position.z + 0.2, 18, 1.6, 0.09); renderTray();
}
function write(p) { const at = unspot(p.x, p.z, p.def.kind); if (!p.item) { p.item = [p.def.id, 0, 0]; decor.items.push(p.item); } p.item[1] = at[0]; p.item[2] = at[1]; if (p.turn || p.item.length > 3) p.item[3] = p.turn; }
const edit = (fn) => { if (!picked) return; changing(); const p = picked; write(p); const item = p.item; fn(p, item); keep(); arrange(); scatter(); const q = placed.find((o) => o.item === item); if (q) { q.spring.v = 6; select(q); dodge(); } else select(null); renderTray(); };
const TOOLS = [['turn', 'Turn', () => edit((p, i) => { i[3] = ((i[3] || 0) + 1) % 8; audio.sfx.tap(); })], ['tint', 'Colour', () => edit((p, i) => { i[3] = i[3] || 0; i[4] = i[4] === undefined ? 0 : i[4] + 1; if (i[4] >= TINTS.length) i.length = 4; audio.sfx.pop(); })], ['away', 'Put away', () => { if (picked && !picked.item) { audio.sfx.tap(); toast('Your room needs this one. You can move it!', 2000); return; } edit((p, i) => { decor.items.splice(decor.items.indexOf(i), 1); audio.sfx.pop(); }); }]];
function select(p) { picked = p; $('#tools')?.remove(); if (!p) return; const t = el('div'); t.id = 'tools'; for (const [id, name, fn] of TOOLS) { if (id === 'turn' && p.def.kind === 'wall') continue; const b = button('round', R[id], name, fn); b.dataset.id = id; t.append(b); } over.append(t); }
function drawTools() { const t = $('#tools'); if (!t || !picked) return; const n = picked.node.position, s = screen(V(n.x, n.y + (picked.def.kind === 'wall' ? picked.size[3] : 0), n.z)), w = t.offsetWidth / 2 + 8; t.style.left = `${clamp(s.x, view.l + w, view.l + view.w - w)}px`; t.style.top = `${clamp(s.y + 24, view.t + 60, view.t + view.h - 76)}px`; t.style.visibility = drag ? 'hidden' : ''; }

// ---------- trays ----------
const pics = {}, pic = (key, make) => (pics[key] ||= portrait(renderer, make())), img = (src) => { const i = new Image(); i.alt = ''; i.draggable = false; i.src = src; return i; };
const jobPic = (j) => pic(`job.${j.id}`, () => { if (j.id === 'bed') return build(pieceOf.get('bed')); const g = new THREE.Group().add(j.into === 'shelf' ? build(pieceOf.get('bookshelf')) : house(j.into)); return g; });
function swatch(look) { const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'); g.drawImage(paper(look).image, 0, 0, 96, 96); return c; }
function renderTray() {
  const x = tray.scrollLeft; tray.className = mode; row.hidden = mode !== 'tidy';
  if (mode === 'tidy') tray.replaceChildren(...JOBS.map((j) => { const on = isDone(j.id), d = el('div', `job${on ? ' done' : ''}${job === j.id ? ' on' : ''}${!on && pretend(j.id) ? ' ready' : ''}`), b = button('see', '', `${j.name}. ${j.words}`, () => pickJob(j.id)); b.append(img(jobPic(j)), el('span', '', j.name)); const c = button('tick', on ? ICON.yes : '', `${j.name}, done in my real room`, () => tickJob(j.id)); c.setAttribute('aria-pressed', String(on)); d.append(b, c); return d; }));
  else {
    const tabs = el('div', 'tabs2'); for (const [id, name] of GROUPS) { const b = button(id === group ? 'on' : '', name, name, () => { group = id; audio.sfx.tap(); tray.querySelector('.shelf').scrollLeft = 0; renderTray(); }); tabs.append(b); }
    const u = button('undo', R.undo, 'Undo', undo); u.disabled = !past.length; tabs.append(u);
    const shelf = el('div', 'shelf'), use = GROUPS.find((g) => g[0] === group)[2], was = tray.querySelector('.shelf')?.scrollLeft || 0;
    if (use) for (const p of PIECES.filter(use)) { const b = button('pick', '', `Add ${p.name}`, () => add(p)); b.append(img(pic(p.id, () => build(p))), el('span', '', p.name)); shelf.append(b); }
    else { const set = (k, i) => () => { changing(); decor[k] = i; keep(); paint(); audio.sfx.pop(); renderTray(); }; WALLS.forEach((l, i) => { const b = button(`pick sw2${decor.wall === i ? ' on' : ''}`, '', `Wall ${i + 1}`, set('wall', i)); b.append(swatch(l), el('span', '', 'Wall')); shelf.append(b); }); shelf.append(el('i', 'gap')); FLOORS.forEach((l, i) => { const b = button(`pick sw2${decor.floor === i ? ' on' : ''}`, '', `Floor ${i + 1}`, set('floor', i)); b.append(swatch(l), el('span', '', 'Floor')); shelf.append(b); }); }
    tray.replaceChildren(tabs, shelf); shelf.scrollLeft = was;
  }
  tray.scrollLeft = x; frame();
}
let hintTimer = 0;
function hint(text, ms = 4200) { let h = $('.hintline'); if (!h) { h = el('div', 'hintline off'); over.append(h); } clearTimeout(hintTimer); if (!text) { h.classList.add('off'); return; } h.textContent = text; h.style.top = `${view.t + 8}px`; h.style.left = `${view.l + view.w / 2}px`; h.classList.remove('off'); hintTimer = setTimeout(() => h.classList.add('off'), ms); }
function setMode(m, quiet) {
  if (m === 'stickers') { openSheet(); return; } mode = m; document.body.dataset.mode = m; job = null; select(null); pile.visible = m === 'tidy'; if (m === 'decorate' && clock.on) { clock.on = false; clock.words = 'Paused. Take your time.'; } if (m === 'tidy') { scatter(); paintClock(); }
  if (m === 'decorate') { shutNote(); bed.to = 1; bed.fluffed = true; restPillow(); } else { bed.to = isDone('bed') || away('covers') ? 1 : 0; bed.fluffed = isDone('bed') || away('fluff'); restPillow(); }
  renderTray(); for (const b of dock.children) b.classList.toggle('on', b.dataset.id === m); const words = m === 'tidy' ? 'Tap a job, or put things away with your finger.' : 'Pick something to add. Drag things to move them.'; hint(words); if (!quiet) { audio.sfx.tap(); audio.say(words); }
}
function paintPill() { const n = record.s.stickers.length, b = $('#starpill'); b.innerHTML = `${R.star}<span>${n}</span>`; b.setAttribute('aria-label', `My stickers: ${n}`); }
function openSheet() {
  audio.sfx.tap(); select(null); const page = el('div', 'page'), head = el('div', 'tabs'), t = el('h2', '', 'My stickers'); head.append(t, button('shut', ICON.no, 'Close', () => { audio.sfx.tap(); sheet.hidden = true; panel.style.visibility = ''; frame(); }));
  const n = record.total(), s = record.s.streak, wall = el('div', 'wall', record.s.stickers.map((x) => `<i>${String(x?.icon ?? '').replace(/[<>&]/g, '')}</i>`).join('') || '<p>Do all five jobs to earn one.</p>');
  const grown = el('div', 'grown'), g = button('grownBtn', 'Grown-up view: last 7 days', 'Grown-up view: last 7 days', () => { audio.sfx.tap(); if (table.hidden) table.innerHTML = `<table><tr><th>Day</th><th>Jobs</th><th></th><th>Timer</th></tr>${record.week().map((d) => `<tr><td>${d.date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</td><td class="dots">${JOBS.map((j) => `<span class="${d.steps.includes(j.id) ? 'on' : ''}"></span>`).join('')}</td><td>${d.done ? 'All done' : d.steps.length ? `${d.steps.length} of 5` : '·'}</td><td>${d.seconds ? `${Math.max(1, Math.round(d.seconds / 60))} min` : ''}</td></tr>`).join('')}</table><p class="from">Saved on this tablet only. A day with no dots just means it wasn’t opened that day.</p>`; table.hidden = !table.hidden; }), table = el('div', ''); table.hidden = true; grown.append(g, table);
  page.append(el('p', '', `${n} room reset day${n === 1 ? '' : 's'}${s >= 2 ? `. ${s} days in a row!` : ''}`), wall, grown); sheet.replaceChildren(head, page); sheet.hidden = false; panel.style.visibility = 'hidden'; frame();
}

// ---------- fingers ----------
const hitOf = (e) => { const list = aim(e.clientX, e.clientY).intersectObjects([things, pile], true).filter((h) => h.object.visible && h.object.parent?.visible !== false && (h.object.userData.p || h.object.userData.m)); return list[0]; };
// Little things are hard to hit, so the nearest one within a fingertip counts.
function nearMess(e) { let best = null, far = 46; for (const o of mess.values()) { if (o.in || o.fly) continue; const s = screen(o.node.position.clone().setY(0.1)), d = Math.hypot(s.x - e.clientX, s.y - e.clientY); if (d < far) { far = d; best = o; } } return best; }
canvas.addEventListener('pointerdown', (e) => {
  if (drag || !e.isPrimary || !sheet.hidden) return; idle = 0; const base = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, from: performance.now(), far: 0 };
  const dog = screen(pup.group.position.clone().setY(0.45)), onDog = Math.hypot(dog.x - e.clientX, dog.y - e.clientY) < 46;
  if (mode === 'tidy') {
    const o = nearMess(e); if (o) { drag = { ...base, kind: 'mess', o }; o.shadow.visible = true; audio.feel('plush'); audio.press(0, 0.4); }
    else { const h = hitOf(e); if (h?.object.userData.p?.node === bed.node) { const local = bed.node.worldToLocal(h.point.clone()); drag = { ...base, kind: local.z < -0.38 ? 'pillow' : 'covers', z: local.z, pull: bed.pull }; } else if (onDog) drag = { ...base, kind: 'dog' }; else if (h?.object.userData.p) drag = { ...base, kind: 'tap', p: h.object.userData.p }; }
  } else { const h = hitOf(e), p = h?.object.userData.p; if (p && p.def.kind !== 'fixed') { drag = { ...base, kind: 'move', p, was: [p.x, p.z] }; const s = p.def.kind === 'wall' ? onWall(e.clientX, e.clientY) : flat(e.clientX, e.clientY, h.point.y); drag.up = h.point.y; drag.dx = p.x - s.x; drag.dz = p.z - (p.def.kind === 'wall' ? s.y : s.z); if (picked && picked !== p) select(null); } else if (onDog) drag = { ...base, kind: 'dog' }; else select(null); if (drag?.kind === 'move') shutNote(); }
  if (drag) try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* already lifted */ }
});
addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return; idle = 0; drag.x = e.clientX; drag.y = e.clientY; drag.far = Math.max(drag.far, Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy));
  if (drag.kind === 'covers') { const p = flat(e.clientX, e.clientY, 0.6); if (p) { const z = bed.node.worldToLocal(p).z, was = bed.pull; bed.pull = bed.to = clamp(drag.pull + (drag.z - z) / 0.85, was, 1); if (bed.pull !== was) { bed.covers.set(bed.pull); if (Math.random() < 0.2) audio.rubMove?.(1, 0, 0.4); if (bed.pull > 0.94 && !away('covers')) { bed.pull = bed.to = 1; bed.covers.set(1); record.play.away.push('covers'); record.keep(); audio.sfx.pop(); sparks.burst(bed.node.position.x, 0.9, bed.node.position.z, 20, 1.6, 0.09); check('bed'); } } } }
  if (drag.kind === 'move' && drag.far > 8) { const p = drag.p, s = p.def.kind === 'wall' ? onWall(e.clientX, e.clientY) : flat(e.clientX, e.clientY, drag.up); if (!s) return; if (!drag.moved) { drag.moved = true; changing(); audio.sfx.tap(); if (picked) select(null); } drag.out = p.item && e.clientY > view.t + view.h + 26 && innerWidth < innerHeight; p.x = clamp(s.x + drag.dx, -W / 2 + p.w, W / 2 - p.w); p.z = p.def.kind === 'wall' ? clamp(s.y + drag.dz, 0.2 - p.size[3], H - p.size[2]) : clamp(s.z + drag.dz, -D / 2 + p.d, D / 2 - p.d); }
});
function finish(e) {
  const d = drag; drag = null; const quick = e?.type === 'pointerup' && d.far < 14;
  if (d.kind === 'mess') { const o = d.o; if (quick) { flyIn(o); return; } const n = o.node.position, g = goal(o); if (e?.type === 'pointerup' && Math.hypot(n.x - g.p.x, n.z - g.p.z) < 0.85) { flyIn(o); return; } const wrong = placed.find((p) => ['hamper', 'bin', 'toybox', 'bookshelf'].includes(p.def.id) && p !== g.p && Math.hypot(n.x - p.x, n.z - p.z) < 0.55); const s = settle({ x: n.x, z: n.z, w: 0.18, d: 0.18 }, boxes(), 2.4, 0); o.drop = { from: n.clone(), to: V(s.x, 0, s.z), t: 0 }; o.x = s.x; o.z = s.z; if (wrong) { const j = JOBS.find((x) => x.id === o.job); toast(j.words, 1800); audio.say(j.words); } else audio.sfx.tap(); }
  else if (d.kind === 'pillow' && quick) { bed.fluff.v = 7; audio.feel('plush'); audio.press(0, 0.7); sparks.burst(bed.node.position.x, 0.9, bed.node.position.z - 0.6, 10, 1.1, 0.07); if (!bed.fluffed) { bed.fluffed = true; restPillow(); if (!away('fluff')) record.play.away.push('fluff'); record.keep(); check('bed'); } }
  else if (d.kind === 'dog' && quick) { pup.joy = 1; bark(); const p = pup.group.position; sparks.burst(p.x, 1, p.z + 0.2, 12, 1.2, 0.08); if (pup.pose === 'nap' || pup.pose === 'down') pup.setPose('sit'); }
  else if (d.kind === 'tap' && quick) { d.p.spring.v = 5; audio.sfx.tap(); }
  else if (d.kind === 'move') {
    const p = d.p; if (!d.moved) { if (quick) { audio.sfx.tap(); p.spring.v = 4; select(picked === p ? null : p); } return; }
    if (d.out) { decor.items.splice(decor.items.indexOf(p.item), 1); keep(); arrange(); audio.sfx.pop(); renderTray(); return; }
    if (p.def.kind === 'floor') { const s = settle({ x: p.x, z: p.z, w: p.w, d: p.d }, boxes(p)); p.x = s.x; p.z = s.z; }
    write(p); decor.items.splice(decor.items.indexOf(p.item), 1); decor.items.push(p.item); keep(); const item = p.item; arrange(); const q = placed.find((o) => o.item === item); q.spring.v = -4; select(q); audio.press(0, 0.5); renderTray(); dodge();
  }
}
const lift = (e) => { if (drag && e.pointerId === drag.id) finish(e); }; addEventListener('pointerup', lift); addEventListener('pointercancel', lift);

// ---------- every frame ----------
let shells = 3, slow = 8, worn = 0;
function tick(dt, t) {
  idle += dt; runClock(dt); bulbs(t);
  for (const p of placed) { const s = p.spring.step(dt), held = drag?.kind === 'move' && drag.p === p && drag.moved; p.node.scale.set(1 - s * 0.05, 1 + s * 0.1, 1 - s * 0.05); if (held) { if (p.def.kind === 'wall') p.node.position.set(p.x, p.z, -D / 2 + 0.12); else { const y = restOn(p); p.node.position.lerp(V(p.x, y + (p.def.kind === 'rug' ? 0.01 : 0.14), p.z), Math.min(1, dt * 18)); p.shadow.position.set(p.x, y + 0.008, p.z); } p.node.visible = !drag.out || Math.sin(t * 14) > -0.3; } else if (picked === p) p.node.position.y = (p.def.kind === 'wall' ? p.z : p.y || 0) + 0.02 + 0.02 * Math.sin(t * 5); }
  for (const o of mess.values()) {
    if (o.fly) { o.fly.t += dt / 0.5; const k = clamp(o.fly.t, 0, 1); if (k > 0) { o.node.position.lerpVectors(o.fly.from, o.fly.to, k); o.node.position.y += Math.sin(Math.PI * k) * (1 + o.fly.to.y * 0.2); o.node.rotation.x = k * 7; o.node.scale.setScalar(1 - k * 0.12); } if (k >= 1) landed(o); continue; }
    if (o.in) continue; const held = drag?.kind === 'mess' && drag.o === o && drag.far > 8;
    if (held) { const p = flat(drag.x, drag.y - 26, 0.5); if (p) { p.x = clamp(p.x, -W / 2 + 0.15, W / 2 - 0.15); p.z = clamp(p.z, -D / 2 + 0.2, D / 2); o.node.position.lerp(p, Math.min(1, dt * 20)); } } else if (o.drop) { o.drop.t += dt / 0.28; const k = Math.min(1, o.drop.t); o.node.position.lerpVectors(o.drop.from, o.drop.to, k); if (k >= 1) o.drop = null; } else { const wob = job === o.job ? Math.abs(Math.sin(t * 4 + o.x * 3)) * 0.13 : 0; o.node.position.y += (wob - o.node.position.y) * Math.min(1, dt * 12); }
    o.shadow.position.set(o.node.position.x, 0.007, o.node.position.z);
  }
  if (Math.abs(bed.to - bed.pull) > 0.002) { bed.pull += (bed.to - bed.pull) * Math.min(1, dt * 6); if (Math.abs(bed.to - bed.pull) < 0.01) bed.pull = bed.to; bed.covers.set(bed.pull); } const f = bed.fluff.step(dt); bed.pillow.scale.set(1 - f * 0.12, 1 + f * 0.3, 1 - f * 0.12);
  const eye = drag?.kind === 'mess' ? drag.o.node.position : drag?.kind === 'move' ? drag.p.node.position : null; if (pup.pose !== 'nap') pup.lookTo(eye || (Math.sin(t * 0.7) > -0.4 ? camera.position : null)); herd(dt);
  sparks.step(dt); pup.step(dt); place(dt); drawTools();
  if ((worn += dt) - slow > 1) { slow = worn; if (stage.fps && stage.fps < 48 && shells > 1) pup.layers(--shells); }
}

for (const [id, name] of [['tidy', 'Tidy up'], ['decorate', 'Decorate'], ['stickers', 'Stickers']]) { let b = id === 'decorate' ? dock.querySelector('a') : button('', '', name, () => setMode(id)); b.innerHTML = `${R[id]}<span>${name}</span>`; b.dataset.id = id; if (id === 'decorate') b.addEventListener('click', (e) => { e.preventDefault(); setMode('decorate'); }); dock.append(b); }
const shutNote = coinNote(); wireTop($('#top')); $('#starpill').addEventListener('click', openSheet); paintPill(); makeClock(); addEventListener('pointerdown', warm, { once: true, capture: true });
const newDay = () => { if (record.roll()) { clock.on = false; clock.words = ''; arrange(); scatter(); setMode(mode, true); } }; document.addEventListener('visibilitychange', () => { if (document.hidden) { record.keep(); if (clock.on) record.save(); } else newDay(); });
paint(); arrange(); scatter(); setMode(mode === 'decorate' ? 'decorate' : 'tidy', true); frame(); place(0); pup.group.position.set(0.3, 0, 1.4); send(0.2, 0.9); pup.step(0.016);
requestAnimationFrame(() => requestAnimationFrame(() => { $('#boot').classList.add('gone'); setTimeout(() => $('#boot')?.remove(), 400); window.roomReady = true; }));
window.room = { record, decor, pup, mess, placed: () => placed, bed: () => bed, screen, state: () => ({ mode, job, fps: stage.fps, shells, clock: clock.on, left: record.play.left, picked: picked?.def.id, items: decor.items.length }) };
