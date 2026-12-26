/* Her room, to walk around in. It sits over the painted room: tapping a thing here presses the same thing there,
   so every door, card and panel is the one that already works. If the tablet can't draw it, the painted room stays. */
import * as THREE from '/hide3d/vendor/three.module.js';
import * as M from './art/models.js';
import { THEMES } from './art/layout.js';
import { PLACES, START, step, turn, back, HALF } from './walk.js';

const OFF = 'kid.walk.off', AT = 'kid.walk.at';
const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; if (tag === 'button') n.type = 'button'; return n; };
const read = (s, k) => { try { return s.getItem(k); } catch (e) { return null; } };
const write = (s, k, v) => { try { s.setItem(k, v); } catch (e) { /* full: she just starts in the middle next time */ } };

let you = back(read(sessionStorage, AT)), third = false, scene, camera, renderer, canvas, walker, hud, dirty = true;
const signs = [], solid = [], targets = [], keys = new Set(), stick = { f: 0, s: 0 };

// ---------- making it ----------
// The painted-picture materials are too heavy to draw live, so each becomes a plain one of the same colour.
const plain = new Map();
function light(m) {
  if (plain.has(m)) return plain.get(m);
  const n = m.isMeshBasicMaterial ? m : new THREE.MeshLambertMaterial({ color: m.color, map: m.map || null, transparent: m.transparent, opacity: m.opacity, side: m.side, depthWrite: m.depthWrite, emissive: m.emissive, emissiveIntensity: m.emissiveIntensity });
  plain.set(m, n);
  return n;
}
// One shape per colour for each thing, so the tablet has far fewer pieces to draw.
function pack(group) {
  group.updateMatrixWorld(true);
  const undo = group.matrixWorld.clone().invert(), bins = new Map();
  group.traverse((o) => {
    if (!o.isMesh) return;
    const list = Array.isArray(o.material) ? o.material : [o.material], whole = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    whole.applyMatrix4(new THREE.Matrix4().multiplyMatrices(undo, o.matrixWorld));
    const parts = Array.isArray(o.material) && o.geometry.groups.length ? whole.groups : [{ start: 0, count: whole.attributes.position.count, materialIndex: 0 }];
    for (const g of parts) {
      const mat = light(list[g.materialIndex] || list[0]);
      if (!bins.has(mat)) bins.set(mat, { position: [], normal: [], uv: [] });
      const bin = bins.get(mat);
      for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
        const a = whole.attributes[name];
        for (let i = g.start; i < g.start + g.count; i++) for (let k = 0; k < size; k++) bin[name].push(a ? a.array[i * size + k] : 0);
      }
    }
    whole.dispose();
  });
  const out = new THREE.Group();
  for (const [mat, bin] of bins) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(bin.position, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(bin.normal, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(bin.uv, 2));
    out.add(new THREE.Mesh(geo, mat));
  }
  return out;
}
function drawn(w, h, paint, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
const flat = (w, h, mat) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
function shell(T) {
  const paper = drawn(128, 128, (c, w, h) => {
    c.fillStyle = T.wall; c.fillRect(0, 0, w, h); c.fillStyle = T.motif;
    for (const [x, y, r] of [[32, 32, 9], [96, 96, 9], [96, 32, 4], [32, 96, 4]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  }, [8, 4]);
  const boards = drawn(256, 256, (c) => { for (let r = 0; r < 8; r++) { c.fillStyle = T.boards[r % T.boards.length]; c.fillRect(0, r * 32, 256, 31); c.fillStyle = T.boards[(r + 2) % T.boards.length]; c.fillRect((r * 97) % 200, r * 32, 70, 31); } }, [3, 3]);
  const wall = new THREE.MeshLambertMaterial({ map: paper }), trim = new THREE.MeshLambertMaterial({ color: T.trim });
  const floor = flat(HALF * 2, HALF * 2, new THREE.MeshLambertMaterial({ map: boards })); floor.rotation.x = -Math.PI / 2; floor.name = 'floor'; scene.add(floor);
  targets.push(floor);
  for (let i = 0; i < 4; i++) {
    const side = new THREE.Group(); side.rotation.y = i * Math.PI / 2;
    const top = flat(HALF * 2, 7, wall); top.position.set(0, 3.5, -HALF); side.add(top);
    const low = flat(HALF * 2, 1.1, trim); low.position.set(0, 0.55, -HALF + 0.02); side.add(low);
    scene.add(side);
  }
  const ceiling = flat(HALF * 2, HALF * 2, new THREE.MeshLambertMaterial({ color: '#fff8fb' })); ceiling.rotation.x = Math.PI / 2; ceiling.position.y = 7; scene.add(ceiling);
  const rug = drawn(512, 512, (c, w) => { T.rug.forEach((k, i) => { c.fillStyle = k; c.beginPath(); c.arc(w / 2, w / 2, (w / 2) * (1 - i * 0.18), 0, 7); c.fill(); }); });
  const mat = new THREE.Mesh(new THREE.CircleGeometry(4, 48), new THREE.MeshLambertMaterial({ map: rug })); mat.rotation.x = -Math.PI / 2; mat.position.set(0, 0.02, -1.6); scene.add(mat);
}
let shade = null;
function blob(x, z, r) {
  shade = shade || new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: drawn(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, '#3a1f4a55'); g.addColorStop(1, '#3a1f4a00'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }) });
  const s = flat(r * 2.5, r * 2.5, shade); s.rotation.x = -Math.PI / 2; s.position.set(x, 0.03, z); scene.add(s);
}
function sign(text) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), font = '700 44px Fredoka, sans-serif';
  x.font = font; c.width = Math.ceil(x.measureText(text).width) + 56; c.height = 72;
  x.font = font; x.fillStyle = '#fff'; x.beginPath(); x.roundRect(0, 0, c.width, 72, 36); x.fill();
  x.fillStyle = '#6d3a7c'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, c.width / 2, 39);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false }));
  s.userData.size = [c.width / 190, 72 / 190];
  return s;
}
// Her own things: the toys on her shelf, the clothes in her wardrobe, the picture on her easel.
function hers(id, model, put) {
  const spots = {};
  model.traverse((o) => { if (o.userData.spot) spots[o.userData.spot] = o.getWorldPosition(new THREE.Vector3()); });
  const picture = (src, w, h, points) => {
    if (!src || points.some((p) => !p)) return;
    new THREE.TextureLoader().load(src, (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      const at = points.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(points.length);
      const q = flat(w, h, new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.05 }));
      q.position.copy(at); q.rotation.y = put; q.position.add(new THREE.Vector3(Math.sin(put), 0, Math.cos(put)).multiplyScalar(0.05));
      scene.add(q); dirty = true;
    });
  };
  const T = window.RoomThings;
  if (id === 'shelf') T.squishies(localStorage).forEach((toy, i) => picture(toy.src, 0.62, 0.62, [spots[`toy.${i}`] && spots[`toy.${i}`].clone().add(new THREE.Vector3(0, 0.3, 0.08))]));
  if (id === 'wardrobe') T.outfit(localStorage).forEach((piece, i) => picture(piece.src, 0.7, 1.1, [0, 1, 2, 3].map((n) => spots[`hang${i}.${n}`]?.clone())));
  if (id === 'easel') { const art = T.artwork(localStorage); picture(art.hung || art.newest, 1.2, 1, [0, 1, 2, 3].map((n) => spots[`canvas.${n}`]?.clone())); }
}
function furnish() {
  const names = (window.ROOM && window.ROOM.name) || {};
  const call = (id) => (id === 'buddy' ? window.ROOM.friendName() : id === 'armchair' || id === 'curtains' || id === 'window' || id === 'cat' || id === 'lamp' ? '' : id === 'typer' ? names.typing : id === 'pup' ? names.nova : (() => {
    const d = window.DOORS.find((x) => x.thing === id); return d ? names[d.name] : names[id];
  })());
  for (const [id, model, x, z, ry, size, up] of PLACES) {
    const friend = id === 'buddy' ? window.ROOM.state.friend : null;
    const raw = M[friend === 'kitty' || friend === 'chammy' ? friend : model]();
    const holder = pack(raw);
    holder.position.set(x, up || 0, z); holder.rotation.y = ry; holder.scale.setScalar(size); scene.add(holder);
    raw.position.copy(holder.position); raw.rotation.y = ry; raw.scale.setScalar(size); raw.updateMatrixWorld(true);
    hers(id, raw, ry);
    const box = new THREE.Box3().setFromObject(holder), r = Math.min(1.15, Math.max(box.max.x - box.min.x, box.max.z - box.min.z) * 0.4);
    if (id === 'typer') { const table = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1, 1.5), new THREE.MeshLambertMaterial({ color: '#ffd9a8' })); table.position.set(x, 0.5, z); scene.add(table); holder.position.y = 1; box.translate(new THREE.Vector3(0, 1, 0)); }
    if (!up) { solid.push({ x, z, r }); blob(x, z, r); }
    if (id === 'curtains') continue;
    holder.userData.id = id;
    targets.push(holder);
    const text = call(id);
    if (text) { const s = sign(text); s.position.set(x, Math.min(5.4, box.max.y + 0.3), z); s.position.add(new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)).multiplyScalar(up ? 0.2 : 0.3)); s.userData.id = id; scene.add(s); targets.push(s); signs.push(s); }
  }
}

// ---------- drawing and moving ----------
const busy = () => !!($('opening') || $('parent-cover') || $('save-stuck') || document.querySelector('.wow-card') || !$('panel').hidden);
// A name stays about the same size on screen however near she is, and never sits right in her face.
function labels() {
  for (const s of signs) {
    const far = camera.position.distanceTo(s.position), k = Math.max(0.2, Math.min(1.1, far / 8));
    s.visible = far > (third ? 3.4 : 1.6);
    s.scale.set(s.userData.size[0] * k, s.userData.size[1] * k, 1);
  }
}
function look() {
  const dir = new THREE.Vector3(-Math.sin(you.yaw) * Math.cos(you.pitch), -Math.sin(you.pitch), -Math.cos(you.yaw) * Math.cos(you.pitch));
  walker.visible = third;
  if (!third) { camera.position.set(you.x, 2.3, you.z); camera.lookAt(camera.position.clone().add(dir)); labels(); return; }
  walker.position.set(you.x, 0, you.z); walker.rotation.y = you.yaw + Math.PI;
  const eye = new THREE.Vector3(you.x + Math.sin(you.yaw) * 3.2, 4.3 + you.pitch * 2, you.z + Math.cos(you.yaw) * 3.2);
  eye.x = Math.max(-HALF + 0.4, Math.min(HALF - 0.4, eye.x)); eye.z = Math.max(-HALF + 0.4, Math.min(HALF - 0.4, eye.z));
  camera.position.copy(eye); camera.lookAt(you.x - Math.sin(you.yaw) * 1.6, 0.9, you.z - Math.cos(you.yaw) * 1.6); labels();
}
let last = 0, built = '';
// The colour, lamp or friend she picked. When one changes, the room is made again.
const picked = () => { const s = window.ROOM.state; return [s.theme, s.lamp, s.friend, window.ROOM.friendName()].join('|'); };
function frame(now) {
  requestAnimationFrame(frame);
  const dt = (now - last) / 1000; last = now;
  if (canvas.hidden || document.visibilityState !== 'visible' || busy()) return;
  if (picked() !== built) { built = picked(); write(sessionStorage, AT, JSON.stringify(you)); location.reload(); return; }
  const held = (...k) => (k.some((x) => keys.has(x)) ? 1 : 0);
  const f = stick.f + held('w', 'arrowup') - held('s', 'arrowdown'), s = stick.s + held('d') - held('a'), spin = held('arrowleft') - held('arrowright');
  if (spin) { you = turn(you, spin * dt * 420, 0); dirty = true; }
  if (f || s) { you = step(you, f, s, dt, solid); dirty = true; }
  if (!dirty) return;
  dirty = false; look(); renderer.render(scene, camera);
}
function open(id) {
  const thing = id === 'buddy' ? $('buddy') : $(`t-${id === 'pup' ? 'pup' : id}`);
  if (!thing) return;
  write(sessionStorage, AT, JSON.stringify(you));
  thing.click();
  dirty = true;
}
const ray = new THREE.Raycaster();
function tap(x, y) {
  const r = canvas.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), camera);
  const hit = ray.intersectObjects(targets, true)[0];
  if (!hit) return;
  let o = hit.object;
  while (o && !o.userData.id) o = o.parent;
  if (o) open(o.userData.id);
}
function controls() {
  let id = null, sx = 0, sy = 0, lx = 0, ly = 0, moved = 0;
  canvas.addEventListener('pointerdown', (e) => { if (id != null) return; id = e.pointerId; sx = lx = e.clientX; sy = ly = e.clientY; moved = 0; canvas.setPointerCapture(id); });
  canvas.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; you = turn(you, e.clientX - lx, ly - e.clientY); moved = Math.max(moved, Math.hypot(e.clientX - sx, e.clientY - sy)); lx = e.clientX; ly = e.clientY; dirty = true; });
  const up = (e) => { if (e.pointerId !== id) return; id = null; write(sessionStorage, AT, JSON.stringify(you)); if (e.type === 'pointerup' && moved < 12) tap(e.clientX, e.clientY); };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  const pad = $('walkstick'), knob = pad.firstChild;
  let finger = null;
  const push = (e) => {
    const r = pad.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2, far = Math.max(1, Math.hypot(dx, dy) / (r.width / 2));
    stick.s = dx / far / (r.width / 2); stick.f = -dy / far / (r.height / 2);
    knob.style.transform = `translate(${dx / far}px,${dy / far}px)`;
  };
  const rest = (e) => { if (e && e.pointerId !== finger) return; finger = null; stick.f = stick.s = 0; knob.style.transform = ''; write(sessionStorage, AT, JSON.stringify(you)); };
  pad.addEventListener('pointerdown', (e) => { finger = e.pointerId; pad.setPointerCapture(finger); push(e); });
  pad.addEventListener('pointermove', (e) => { if (e.pointerId === finger) push(e); });
  pad.addEventListener('pointerup', rest); pad.addEventListener('pointercancel', rest);
  addEventListener('keydown', (e) => { if (!canvas.hidden && !busy()) keys.add(e.key.toLowerCase()); });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => { keys.clear(); rest(); });
}

// ---------- the screen ----------
function size() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 1 ? 74 : 62;
  camera.updateProjectionMatrix(); dirty = true;
}
function show(on) {
  canvas.hidden = !on; $('walkstick').hidden = !on; $('walkview').hidden = !on; $('walksay').hidden = true;
  document.body.classList.toggle('walking', on);
  $('walkswap').textContent = on ? '🖼️ Picture' : '🚶 Walk';
  dirty = true;
}
async function start() {
  if (renderer || !window.ROOM) return;
  await document.fonts?.load('700 44px Fredoka').catch(() => {});
  try {
    canvas = el('canvas'); canvas.id = 'walk';
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
    const state = window.ROOM.state, T = THEMES[state.theme] || THEMES.rosy;
    scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(62, 1, 0.1, 80);
    const dim = state.lamp ? 1 : 0.45;
    scene.add(new THREE.HemisphereLight('#fff6fb', '#a9789c', 1.75 * dim));
    const sun = new THREE.DirectionalLight('#fff1dc', 0.95 * dim); sun.position.set(3, 8, 5); scene.add(sun);
    shell(T); furnish();
    walker = pack(M.kitty()); walker.scale.setScalar(0.62); scene.add(walker);
  } catch (e) { console.warn('No walking room', e); renderer = null; return; }
  const pad = el('div'); pad.id = 'walkstick'; pad.append(el('i')); pad.setAttribute('aria-label', 'Walk');
  const view = el('button', null, '👀 View'); view.id = 'walkview';
  const bubble = el('div'); bubble.id = 'walksay'; bubble.hidden = true; bubble.setAttribute('role', 'status');
  $('room').append(canvas, pad, view, bubble);
  view.addEventListener('click', () => { third = !third; dirty = true; });
  // The painted room's friend talks out of sight, so its words are shown here too.
  const said = $('say');
  if (said) new MutationObserver(() => { bubble.textContent = said.textContent; bubble.hidden = said.hidden || canvas.hidden; }).observe(said, { attributes: true, childList: true });
  canvas.addEventListener('webglcontextlost', () => show(false));
  controls(); size(); addEventListener('resize', size);
  // Anything that covered the room has gone: draw it again.
  new MutationObserver(() => { dirty = true; }).observe(document.body, { childList: true });
  new MutationObserver(() => { dirty = true; }).observe($('panel'), { attributes: true });
  built = picked();
  show(true);
  requestAnimationFrame(frame);
}
const swap = el('button', null, '🚶 Walk'); swap.id = 'walkswap';
document.querySelector('header .grown').before(swap);
swap.addEventListener('click', async () => {
  if (!renderer) { write(localStorage, OFF, ''); await start(); return; }
  const on = canvas.hidden; show(on); write(localStorage, OFF, on ? '' : '1');
});
// The present is opened in the painted room first.
function ready() {
  if ($('opening')) { setTimeout(ready, 500); return; }
  if (!read(localStorage, OFF)) start();
}
ready();
