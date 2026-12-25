// Slime lab: pour glue, stir colours, stretch and poke it, sprinkle things on, keep it in a jar.
import { THREE, shadowDisc } from '../squish3d/soft.js';
import { makeStage } from '../squish3d/stage.js';
import { makeSparks } from '../squish3d/fx.js';
import * as audio from '../squish3d/audio.js';
import { $, el, button, ICON, wireTop, toast, ask } from '../squish3d/ui.js';
import { Slime, RADIUS } from './body.js';
import { Deco, KINDS } from './deco.js';
import * as L from './logic.js';

const CURRENT = 'slime3d.current', FOUND = 'slime3d.recipes';
const read = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };

const tray = $('#tray'), over = $('#over'), canvas = $('#view');
const nothing = () => ({ color: null, kind: made?.kind || 'glossy', colors: [], addins: [], changed: false });
let made = null;
made = nothing();
let tool = 'play', slime = null, deco = null, sticker = 'hearts', area = { w: 1, h: 1 };

const stage = makeStage(canvas, {
  onPause: () => { keep(); audio.pause(); letGo(); },
  onResume: () => audio.resume(),
  onResize: (w, h) => { area = { w, h }; frame(); },
  onFrame: tick,
});
const { scene, camera, renderer } = stage;
const sparks = makeSparks(scene);

// A round tray for the slime to sit on. It never moves, so it's drawn once, on a canvas behind.
const still = new THREE.Scene(), behind = el('canvas', 'behind');
canvas.before(behind);
const plate = new THREE.Group();
{
  // Glazed china with a ring of dots, so there's something to see through the clear ones.
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d'), glaze = g.createRadialGradient(236, 226, 40, 256, 256, 256);
  glaze.addColorStop(0, '#fffdfb'); glaze.addColorStop(0.7, '#fff1f6'); glaze.addColorStop(0.9, '#f6dcea'); glaze.addColorStop(1, '#fff3f8');
  g.fillStyle = glaze; g.fillRect(0, 0, 512, 512);
  for (const [count, far, size] of [[36, 222, 5], [24, 170, 7], [16, 112, 6], [8, 56, 5]]) for (let i = 0; i < count; i++) {
    const a = ((i + (far % 3) / 2) / count) * Math.PI * 2;
    g.fillStyle = ['#ffb3d3', '#bfe3ff', '#ffe39a', '#cdbcff'][i % 4]; g.beginPath(); g.arc(256 + Math.cos(a) * far, 256 + Math.sin(a) * far, size, 0, Math.PI * 2); g.fill();
  }
  const top = new THREE.Mesh(new THREE.CircleGeometry(RADIUS * 1.34, 72), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), depthWrite: false, transparent: true }));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(RADIUS * 1.34, 0.09, 12, 96), new THREE.MeshBasicMaterial({ color: '#ff9fcb' }));
  const shine = new THREE.Mesh(new THREE.TorusGeometry(RADIUS * 1.34, 0.025, 6, 96), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  top.rotation.x = rim.rotation.x = shine.rotation.x = -Math.PI / 2;
  top.position.y = -0.03; shine.position.y = 0.085;
  const under = shadowDisc(RADIUS * 3.7, 0.4); under.position.y = -0.12; under.renderOrder = -2; top.renderOrder = -1;
  plate.add(under, top, rim, shine);
  still.add(plate);
}
// The stirring spoon.
const spoon = new THREE.Group();
{
  const wood = new THREE.MeshBasicMaterial({ color: '#e7a864' }), light = new THREE.MeshBasicMaterial({ color: '#ffd29a' });
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 14), wood); bowl.scale.set(1, 0.45, 1.25);
  const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 1.7, 4, 12), wood); handle.position.set(0.42, 0.72, -0.1); handle.rotation.z = -0.55;
  const gleam = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 1.4, 3, 8), light); gleam.position.set(0.38, 0.75, 0); gleam.rotation.z = -0.55;
  // One piece, with its colours in it.
  const pos = [], col = [];
  for (const part of [bowl, handle, gleam]) {
    part.updateMatrix();
    const g = part.geometry.toNonIndexed().applyMatrix4(part.matrix), c = part.material.color;
    pos.push(...g.attributes.position.array); for (let i = 0; i < g.attributes.position.count; i++) col.push(c.r, c.g, c.b);
  }
  const whole = new THREE.BufferGeometry();
  whole.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); whole.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  spoon.add(new THREE.Mesh(whole, new THREE.MeshBasicMaterial({ vertexColors: true })));
  spoon.visible = false;
  scene.add(spoon);
}
// Glue falling from the bottle.
const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.1, 3.4, 14), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
stream.visible = false; stream.position.y = 2; scene.add(stream);

function frame() {
  const t = Math.tan((15 * Math.PI) / 180), dist = Math.max(1.95 / t, (RADIUS * 1.42) / (t * camera.aspect));
  camera.position.set(0, dist * 0.74, dist * 0.68);
  camera.lookAt(0, 0.12, 0.05);
  sparks.resize(area.h * renderer.getPixelRatio());
  if (slime) slime.material.uniforms.uDot.value = renderer.getPixelRatio();
  layPlate();
}

// The picture is taken in the same moment it's drawn, before the screen gets it.
let laid = '';
function layPlate() {
  if (laid === `${area.w}x${area.h}`) return;
  laid = `${area.w}x${area.h}`;
  renderer.render(still, camera);
  const from = renderer.domElement;
  behind.width = from.width; behind.height = from.height;
  behind.getContext('2d').drawImage(from, 0, 0);
}

const has = (id) => made.addins.includes(id);
function look() { if (slime) { slime.setKind(made.kind); slime.setGlitter(has('glitter')); } audio.feel(made.kind); }

function start(color, from) {
  clearSlime();
  slime = new Slime(from ? from.kind : made.kind);
  deco = new Deco(slime.skin);
  scene.add(slime.group);
  made = { color, kind: slime.kind, colors: from ? from.colors.slice() : [color], addins: from ? from.addins.slice() : L.addinsFor(slime.kind, []), changed: !from };
  if (from?.shape) slime.goo.loadShape(from.shape);
  slime.fill(L.colorOf(color).hex);
  if (!(from?.dye && slime.goo.loadDye(from.dye)) && from?.tex) slime.loadTex(from.tex);
  if (from) deco.unpack(from.deco, from.spots);
  // Old jars only remember what went in, so sprinkle those back on.
  if (!deco.items.length) for (const id of made.addins) if (KINDS[id]) shower(id, false);
  look();
  slime.material.uniforms.uDot.value = renderer.getPixelRatio();
  slime.poured = 0; slime.refresh();
  audio.sfx.pour();
  renderOver();
  // Run once now, so the first save under a finger isn't the slow one.
  setTimeout(() => { if (slime) for (let i = 0; i < 3; i++) { slime.goo.dye(); slime.goo.shape(); } }, 300);
}
function clearSlime() {
  if (deco) deco.dispose();
  if (slime) slime.dispose();
  slime = deco = null;
}

// The slime on the table is saved the moment anything changes, not only on the way out,
// so Back, Home or the tablet stopping the app never loses it.
let owed = 0;
// quick: the colours go in as they are, not as a picture. A few times faster, for the moment a finger lifts.
// The picture follows once the slime has come to rest.
function keep(quick = false) {
  owed = 0;
  if (!slime) return;
  // Still opening its own picture: what's saved already is the truth.
  if (slime.loading) return;
  write(CURRENT, JSON.stringify({ color: made.color, kind: made.kind, colors: made.colors, addins: made.addins, changed: made.changed, look: { ...(quick === true ? { dye: slime.goo.dye() } : { tex: slime.texData() }), shape: slime.goo.shape(), ...deco.pack() } }));
}
// During one long drag: now and then, since writing takes a moment.
let resting = 0;
function keepSoon() { made.changed = true; owed = owed || performance.now(); }
function changed() { made.changed = true; keep(); discover(); }

// Somewhere on the middle of the skin.
function shower(id, sound = true) {
  const k = KINDS[id];
  if (!k || !deco) return;
  const { cx, cz } = slime.goo;
  if (id === 'eyes') { deco.add('eyes', cx - 0.32, cz + 0.35, 0); deco.add('eyes', cx + 0.32, cz + 0.35, 0); }
  else for (let i = 0; i < k.shower; i++) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * RADIUS * 0.86; deco.add(id, cx + Math.cos(a) * r, cz + Math.sin(a) * r); }
  if (sound) audio.sfx.sprinkle();
}
function addMixin(id) {
  if (!slime) return;
  if (id === 'fizz') {
    for (let i = 0; i < 40 && slime.bubbles.length < 12; i++) { const a = Math.random() * 6.28, r = Math.random() * 1.35; slime.bubble(slime.goo.cx + Math.cos(a) * r, slime.goo.cz + Math.sin(a) * r); }
    audio.sfx.pour(); slime.wobbleV += 1; return;
  }
  if (has(id)) {
    made.addins = made.addins.filter((a) => a !== id);
    deco.remove(id); look(); audio.sfx.tap();
  } else {
    made.addins.push(id);
    shower(id); look(); slime.wobbleV += 1.4;
    sparks.burst(0, 1.6, 0, 24, 2.4, 0.14);
  }
  changed();
  renderTray();
}
function setKind(id) {
  const old = made.kind;
  made.kind = id;
  if (slime && old !== id) {
    if (old === 'crunchy') deco.remove('foam');
    made.addins = L.addinsFor(id, made.addins);
    if (id === 'crunchy') shower('foam', false);
    slime.wobbleV -= 1.6;
    look(); changed();
  } else audio.feel(id);
  audio.press(0, 0.8); audio.say(L.KINDS.find((k) => k.id === id).name);
  renderTray();
}

// ---------- named slimes ----------
function found() { try { const v = JSON.parse(read(FOUND)); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
function recipeNow() { return slime && L.findRecipe({ kind: made.kind, colors: made.colors, extras: made.addins.concat(deco.items.map((d) => d.kind)) }); }
function discover() {
  const hit = recipeNow(), got = found();
  if (!hit || got.includes(hit.id)) return;
  write(FOUND, JSON.stringify(got.concat(hit.id)));
  setTimeout(() => { audio.sfx.fanfare(); audio.say(`You made ${hit.name}!`); toast(`📖 ${hit.name}!`, 2600); sparks.burst(0, 1.4, 0, 130, 3.6, 0.2); if (slime) slime.wobbleV += 2; if (tool === 'book') renderTray(); }, 700);
}

// ---------- the trays ----------
const bottle = (hex, dark) => `<svg viewBox="0 0 76 100"><rect x="29" y="4" width="18" height="16" rx="5" fill="#ff8a3d" stroke="#3a1d63" stroke-width="3"/><path d="M26 20h24l4 9q12 6 12 18v38q0 11-11 11H21q-11 0-11-11V47q0-12 12-18z" fill="${hex}" stroke="${dark}" stroke-width="3.5"/><path d="M19 48q0-9 8-13" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none" opacity=".75"/><rect x="16" y="54" width="44" height="28" rx="10" fill="#fff" opacity=".9"/><path d="M38 58c6 8 9 11 9 15a9 9 0 0 1-18 0c0-4 3-7 9-15z" fill="${hex}" stroke="${dark}" stroke-width="2.5"/></svg>`;
function pickColor(id) {
  const c = L.colorOf(id);
  if (!slime) { start(id); audio.say(c.name); changed(); renderTray(); return; }
  made.color = id;
  if (!made.colors.includes(id)) made.colors.push(id);
  // A new glue lands as a blob: stir it in, or fold it through.
  const x = slime.goo.cx + (Math.random() - 0.5) * 1.3, z = slime.goo.cz + (Math.random() - 0.5) * 1.1;
  slime.goo.pour(c.hex, x, z);
  stream.material.color.set(c.hex); stream.position.x = x; stream.position.z = z; stream.visible = true;
  audio.sfx.pour(); audio.say(c.name);
  changed();
  look();
  toast('🥄 ✨');
  renderTray();
}
function colorTray() {
  const kinds = el('div', 'kinds');
  for (const k of L.KINDS) kinds.append(button(`kind ${k.id}${made.kind === k.id ? ' on' : ''}`, `<i></i><span>${k.name}</span>`, `${k.name} slime`, () => setKind(k.id)));
  const box = el('div', 'bottles');
  for (const c of L.COLORS) box.append(button(`bottle${made.color === c.id && slime ? ' on' : ''}`, bottle(c.hex, c.dark), `${c.name} glue`, () => pickColor(c.id)));
  const any = el('label', 'bottle', `${bottle('url(#rain)', '#3a1d63').replace('<rect x="29"', '<defs><linearGradient id="rain" x2="0" y2="1"><stop offset="0" stop-color="#ff5f9f"/><stop offset=".35" stop-color="#ffd329"/><stop offset=".65" stop-color="#42df9a"/><stop offset="1" stop-color="#5a7bff"/></linearGradient></defs><rect x="29"')}<input type="color" value="#37b64c" aria-label="Pick any color">`);
  any.querySelector('input').addEventListener('change', (e) => { if (L.isHex(e.target.value)) pickColor('custom:' + e.target.value.toLowerCase()); });
  box.append(any);
  const all = el('div'); all.append(kinds, box);
  return all;
}
const MIXINS = [['glitter', '✨', 'Glitter'], ['beads', '🔮', 'Rainbow beads'], ['stars', '⭐', 'Stars'], ['fizz', '🫧', 'Bubbles']];
const STICKERS = [['hearts', '💖', 'Hearts'], ['gems', '💎', 'Gems'], ['flowers', '🌸', 'Flowers'], ['sprinkles', '🍭', 'Sprinkles'], ['eyes', '👀', 'Silly eyes']];
function mixTray() {
  const box = el('div', 'bits');
  for (const [id, icon, name] of MIXINS) box.append(button(`bit${has(id) ? ' on' : ''}`, icon, name, () => { audio.say(name); addMixin(id); }));
  return box;
}
function decoTray() {
  const box = el('div', 'bits');
  for (const [id, icon, name] of STICKERS) box.append(button(`bit${sticker === id ? ' on' : ''}`, icon, name, () => { sticker = id; audio.sfx.tap(); audio.say(name); renderTray(); toast(`${icon} 👆`); }));
  box.append(button('bit', '🧽', 'Wipe the decorations', () => { if (!deco) return; deco.clear(); made.addins = made.addins.filter((a) => !KINDS[a] || a === 'foam'); if (has('foam')) shower('foam', false); look(); audio.press(0, 0.5); changed(); renderTray(); }));
  return box;
}
// The recipe book: every named slime, what goes in it, and a star on the ones already made.
function bookTray() {
  const box = el('div', 'book'), got = found();
  for (const r of L.RECIPES) {
    const done = got.includes(r.id), hex = r.colors.map((c) => L.colorOf(c));
    const card = button(`recipe${done ? ' done' : ''}`, `<i style="background:linear-gradient(120deg,${hex.map((c, i) => `${c.hex} ${Math.round((i / hex.length) * 100 + 8)}%`).join(',')},${hex[hex.length - 1].hex})">${done ? '⭐' : ''}</i><b>${r.name}</b>`, r.name, () => {
      audio.sfx.tap();
      const names = hex.map((c) => c.name).join(' and '), kind = L.KINDS.find((k) => k.id === r.kind).name, extra = r.extras.map((x) => [...MIXINS, ...STICKERS].find((m) => m[0] === x)[2]).join(' and ');
      audio.say(`${r.name}. ${kind} slime, ${names}${extra ? ', and ' + extra : ''}.`);
    });
    const parts = el('span', 'parts', `<em class="kind ${r.kind}"><i></i></em>${hex.map((c) => `<u style="background:${c.hex};border-color:${c.dark}"></u>`).join('')}${r.extras.map((x) => [...MIXINS, ...STICKERS].find((m) => m[0] === x)[1]).join('')}`);
    card.append(parts); box.append(card);
  }
  return box;
}
function shelf() {
  return L.readShelf(read(L.STORE_KEY)).concat(L.fromTrade(read(L.TRADE_KEY))).sort((a, b) => String(b.made_at || '').localeCompare(String(a.made_at || '')));
}
function jarsTray() {
  const all = shelf(), box = el('div', 'jars');
  if (!all.length) return el('p', 'hint', '🫙');
  for (const s of all) {
    const jar = el('div', 'jar'), r = L.restore(s);
    const open = button('open', '<div class="lid"></div><div class="glass"></div>', s.label || 'Slime', async () => {
      if (slime && made.changed && !(await ask('🫙', 'Put this one away without saving?'))) return;
      start(r.color, r); write(CURRENT, JSON.stringify({ ...s, changed: false })); setTool('play'); audio.say(s.label);
    });
    const glass = open.querySelector('.glass');
    if (typeof s.thumb === 'string' && s.thumb.startsWith('data:image/')) { const img = el('img'); img.src = s.thumb; img.alt = ''; glass.append(img); }
    else { const goo = el('div', 'goo'); goo.style.background = `linear-gradient(150deg,${L.isHex(s.hex) ? s.hex : '#ff6fb0'},${L.isHex(s.dark) ? s.dark : '#c23e77'})`; glass.append(goo); }
    const del = button('del', ICON.no, `Throw away ${s.label || 'slime'}`, async () => {
      if (!(await ask('🗑️', 'Throw this slime away?'))) return;
      if (s.from === 'trade') { const next = L.removeFromTrade(read(L.TRADE_KEY), s.id); if (next) write(L.TRADE_KEY, next); }
      else write(L.STORE_KEY, L.removeFromShelf(read(L.STORE_KEY), s.id));
      renderTray(); renderCount();
    });
    jar.append(open, del);
    box.append(jar);
  }
  return box;
}
function renderTray() {
  const scroll = tray.scrollTop;
  tray.innerHTML = '';
  tray.append(tool === 'mix' ? mixTray() : tool === 'deco' ? decoTray() : tool === 'jars' ? jarsTray() : tool === 'book' ? bookTray() : colorTray());
  tray.scrollTop = scroll;
}
function renderCount() { $('#made').innerHTML = `🫙 <span>${shelf().length}</span>`; }

// A picture of the slime for its jar.
function snapshot() {
  const size = 180, target = new THREE.WebGLRenderTarget(size, size, { samples: 4 }), pixels = new Uint8Array(size * size * 4);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 40);
  cam.position.set(0, 4.6, 6); cam.lookAt(0, 0.1, 0);
  spoon.visible = stream.visible = false;
  renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, cam);
  renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels);
  renderer.setRenderTarget(null);
  target.dispose();
  const c = document.createElement('canvas'); c.width = size; c.height = size;
  const g = c.getContext('2d'), data = g.createImageData(size, size);
  for (let y = 0; y < size; y++) data.data.set(pixels.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
  g.putImageData(data, 0, 0);
  const flat = document.createElement('canvas'); flat.width = flat.height = size;
  const f = flat.getContext('2d'); f.fillStyle = '#eef8ff'; f.fillRect(0, 0, size, size); f.drawImage(c, 0, 0);
  return flat.toDataURL('image/jpeg', 0.8);
}
function save() {
  if (!slime) return;
  const entry = L.makeEntry({ color: made.color, kind: made.kind, colors: made.colors, name: recipeNow()?.name, addins: made.addins, ...deco.pack(), tex: slime.texData(), shape: slime.goo.shape(), thumb: snapshot() });
  if (!write(L.STORE_KEY, L.addToShelf(read(L.STORE_KEY), entry))) { audio.sfx.nope(); return; }
  made.changed = false; keep();
  audio.sfx.fanfare(); sparks.burst(0, 1.4, 0, 110, 3.6, 0.2); slime.wobbleV += 2.4;
  toast('🫙 Saved!');
  renderCount(); if (tool === 'jars') renderTray();
}
async function fresh() {
  if (!slime) return;
  if (made.changed && !(await ask('🆕', 'Start a new slime without saving this one?'))) return;
  clearSlime(); made = nothing();
  try { localStorage.removeItem(CURRENT); } catch (e) { /* it just comes back */ }
  setTool('color');
}
function renderOver() {
  over.innerHTML = '';
  if (!slime) { over.append(el('div', 'hint', '👇')); return; }
  const side = el('div', 'side-btns');
  const jar = button('', '<svg viewBox="0 0 48 48"><rect x="13" y="4" width="22" height="8" rx="3" fill="#ff5f9f" stroke="#3a1d63" stroke-width="2.6"/><path d="M11 14h26v24q0 6-6 6H17q-6 0-6-6z" fill="#dff4ff" stroke="#3a1d63" stroke-width="2.6"/><path d="M24 36c-7-5-10-8-10-11a5 5 0 0 1 10-1 5 5 0 0 1 10 1c0 3-3 6-10 11z" fill="#ff5f9f"/></svg>', 'Save in a jar', save);
  jar.id = 'save';
  const again = button('', '<svg viewBox="0 0 48 48"><path d="M37 15a16 16 0 1 0 3 12" fill="none" stroke="#3a1d63" stroke-width="6" stroke-linecap="round"/><path d="M40 6v13H27z" fill="#3a1d63"/></svg>', 'New slime', fresh);
  again.id = 'fresh';
  side.append(jar, again);
  over.append(side);
}

// ---------- tools ----------
const TOOLS = [
  ['color', ICON.make, 'Glue'], ['play', '<svg viewBox="0 0 48 48"><path d="M17 24V9a4 4 0 0 1 8 0v12l10 3q6 2 5 9l-2 9q-1 3-5 3H21q-3 0-5-3L8 30q-2-4 2-5t7 4z" fill="#ffd9b0" stroke="#3a1d63" stroke-width="2.8" stroke-linejoin="round"/></svg>', 'Squish'],
  ['stir', '<svg viewBox="0 0 48 48"><ellipse cx="15" cy="33" rx="10" ry="12" transform="rotate(45 15 33)" fill="#e7a864" stroke="#3a1d63" stroke-width="2.8"/><path d="m22 26 17-18" stroke="#3a1d63" stroke-width="9" stroke-linecap="round"/><path d="m22 26 17-18" stroke="#e7a864" stroke-width="4.5" stroke-linecap="round"/></svg>', 'Stir'],
  ['mix', '<svg viewBox="0 0 48 48"><path d="m17 6 6 12 12 4-12 5-6 13-4-13L3 22l10-4z" fill="#ffd329" stroke="#3a1d63" stroke-width="2.6" stroke-linejoin="round"/><circle cx="36" cy="10" r="5" fill="#ff5f9f" stroke="#3a1d63" stroke-width="2.4"/><circle cx="37" cy="36" r="7" fill="#31b9ff" stroke="#3a1d63" stroke-width="2.4"/></svg>', 'Mix in'],
  ['deco', '<svg viewBox="0 0 48 48"><path d="M24 42C10 32 5 25 5 17a10 10 0 0 1 19-4 10 10 0 0 1 19 4c0 8-5 15-19 25z" fill="#ff5f9f" stroke="#3a1d63" stroke-width="2.8" stroke-linejoin="round"/><path d="M11 17q1-5 6-5" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round"/></svg>', 'Decorate'],
  ['book', '<svg viewBox="0 0 48 48"><path d="M24 12Q16 6 5 8v30q11-2 19 4 8-6 19-4V8q-11-2-19 4z" fill="#fff3d0" stroke="#3a1d63" stroke-width="2.8" stroke-linejoin="round"/><path d="M24 12v30" stroke="#3a1d63" stroke-width="2.4"/><path d="m34 16 2 5 5 .5-4 3.500 1.200 5-4.200-2.700-4.200 2.700 1.200-5-4-3.500 5-.5z" fill="#ff5f9f"/></svg>', 'Recipes'],
  ['jars', '<svg viewBox="0 0 48 48"><rect x="13" y="4" width="22" height="8" rx="3" fill="#a77bff" stroke="#3a1d63" stroke-width="2.6"/><path d="M11 14h26v24q0 6-6 6H17q-6 0-6-6z" fill="#dff4ff" stroke="#3a1d63" stroke-width="2.6"/><path d="M13 27q6-5 11 0t11 0v11q0 4-4 4H17q-4 0-4-4z" fill="#8ee53f"/></svg>', 'My jars'],
];
function setTool(id) {
  if (!slime && !['jars', 'color', 'book'].includes(id)) { toast('👇 🧴'); id = 'color'; }
  tool = id; letGo();
  for (const b of $('#dock').children) b.classList.toggle('on', b.dataset.tool === id);
  tray.scrollTop = 0;
  renderTray(); renderOver();
}
for (const [id, icon, name] of TOOLS) {
  const b = button('', `${icon}<span>${name}</span>`, name, () => { audio.sfx.tap(); setTool(id); });
  b.dataset.tool = id;
  $('#dock').append(b);
}
wireTop($('#top'));
$('#top').firstChild.after(button('round', ICON.play, 'Squishy game', () => { keep(); location.href = '/fidget-trade/index.html'; }));

// ---------- fingers ----------
const fingers = new Map();
const ndc = new THREE.Vector2();
let spotOf = null; // where the canvas is, measured once per touch
function ndcOf(e) {
  const r = spotOf || (spotOf = canvas.getBoundingClientRect());
  return ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
}
const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), spotAt = new THREE.Vector3();
// Where the finger is on the plate, seen at the height it first touched.
function onTable(e, y = 0.4) {
  ray.setFromCamera(ndcOf(e), camera); ground.constant = -y;
  return ray.ray.intersectPlane(ground, spotAt) || spotAt.set(0, 0, 0);
}
function stickOn(f, hit) {
  if (f.last && Math.hypot(f.last.x - hit.x, f.last.z - hit.z) < (sticker === 'sprinkles' ? 0.14 : 0.34)) return;
  f.last = hit;
  for (let i = 0, many = sticker === 'sprinkles' ? 4 : 1; i < many; i++) deco.add(sticker, hit.x + (i ? (Math.random() - 0.5) * 0.3 : 0), hit.z + (i ? (Math.random() - 0.5) * 0.3 : 0));
  slime.goo.dent(hit.x, hit.z, 0.2, 0.12);
  audio.pop(0.4, f.pan);
  changed();
}
function popped(x, z, pan) {
  const b = slime.popAt(x, z);
  if (!b) return false;
  audio.pop(b.size * 4, pan);
  sparks.burst(b.x, slime.goo.high(b.x, b.z) + 0.1, b.z, 7, 1.3, 0.09);
  return true;
}
// How hard: how flat the fingertip is, where the screen can tell.
const hard = (e) => Math.min(1, 0.45 + (e.width > 8 ? Math.min(0.45, (e.width - 8) / 90) : 0));
canvas.addEventListener('pointerdown', (e) => {
  audio.unlock();
  if (!slime) return;
  spotOf = null;
  const ndc = ndcOf(e), hit = slime.hit(ndc, camera), id = e.pointerId;
  const f = { pan: ndc.x * 0.6, x: e.clientX, y: e.clientY, t: e.timeStamp, hit: !!hit, stretch: 0, power: hard(e), top: hit ? hit.y : 0.4, mode: tool === 'stir' ? 'stir' : tool === 'deco' ? 'deco' : 'play' };
  fingers.set(id, f);
  try { canvas.setPointerCapture(id); } catch (err) { /* finger already gone */ }
  if (!hit) return;
  if (popped(hit.x, hit.z, f.pan)) { if (f.mode === 'deco') f.hit = false; } else if (f.mode === 'deco') return stickOn(f, hit);
  else { audio.press(f.pan, f.power); audio.toot(); }
  if (f.mode === 'deco') return;
  slime.press(id, hit.x, hit.z, f.mode);
  if (f.mode === 'stir') { spoon.position.set(hit.x, hit.y, hit.z); spoon.visible = true; }
  audio.rubStart();
});
canvas.addEventListener('pointermove', (e) => {
  const f = fingers.get(e.pointerId);
  if (!f || !slime || !f.hit) return;
  const gone = Math.hypot(e.clientX - f.x, e.clientY - f.y), speed = gone / Math.max(8, e.timeStamp - f.t);
  f.x = e.clientX; f.y = e.clientY; f.t = e.timeStamp;
  if (f.mode === 'deco') { const hit = slime.hit(ndcOf(e), camera); if (hit) stickOn(f, hit); return; }
  const at = onTable(e, f.top), x = at.x, z = at.z, len = slime.move(e.pointerId, x, z);
  popped(x, z, f.pan);
  f.pan = ndcOf(e).x * 0.6;
  if (gone > 1) keepSoon();
  audio.rubMove(speed, f.pan, f.power);
  if (f.mode === 'stir') { spoon.position.set(x, slime.goo.high(x, z) + 0.05, z); return; }
  // It creaks as it stretches further, like real slime.
  if (len - f.stretch > 0.34) { f.stretch = len; audio.pull(f.pan, Math.min(1, len / 2.4)); }
  if (len < f.stretch - 0.4) f.stretch = len;
});
function lift(e) {
  const f = fingers.get(e.pointerId);
  if (!f) return;
  fingers.delete(e.pointerId);
  if (f.hit && f.mode !== 'deco' && slime) {
    // The last bit of the stroke may still be waiting for the next picture. Take it in now, so what's saved has all of it.
    if (f.mode === 'play' || owed) slime.catchUp();
    const did = slime.release(e.pointerId);
    if (did === 'fold') deco.turnOver(slime.goo);
    // Saved before anything else happens, sounds included.
    if (f.mode === 'play' || owed) { made.changed = true; keep(true); resting = performance.now(); }
    if (did === 'fold') audio.sfx.fold(); else if (f.mode === 'play') audio.letGo(f.pan, Math.min(1, 0.4 + f.stretch * 0.4));
  }
  if (f.mode === 'stir') spoon.visible = false;
  if (!fingers.size) audio.rubStop();
}
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, lift);
function letGo() { fingers.clear(); spoon.visible = false; audio.rubStop(); if (slime) slime.releaseAll(); }

function tick(dt) {
  if (slime) {
    const snapped = slime.step(dt);
    if (snapped) { audio.sfx.snap(); slime.wobbleV += 0.8; }
    deco.step(slime, dt, slime.moved || slime.poured < 1);
    if (stream.visible && !slime.goo.pours.length) stream.visible = false;
    if (owed && performance.now() - owed > 900) keep(true);
    // Once more after it has flowed on a little by itself.
    else if (resting && !fingers.size && performance.now() - resting > 600) { resting = 0; keep(); discover(); }
  }
  sparks.step(dt);
}

addEventListener('pagehide', () => keep());
let resumed = null;
try { resumed = JSON.parse(read(CURRENT)); } catch (e) { resumed = null; }
if (resumed && typeof resumed.color === 'string') {
  const r = L.restore(resumed);
  start(r.color, r);
  made.changed = !!resumed.changed;
  slime.poured = 1;
}
renderCount();
setTool(slime ? 'play' : 'color');
requestAnimationFrame(() => requestAnimationFrame(() => { $('#boot').classList.add('gone'); setTimeout(() => $('#boot').remove(), 400); window.slimeReady = true; }));
window.slimeLab = { get slime() { return slime; }, get deco() { return deco; }, get made() { return made; }, stage };
