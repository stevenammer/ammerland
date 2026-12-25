// The squishy game: squish your toys, open packs, swap with made-up friends, make your own, pop bubbles.
import { THREE, SoftBody, Spring } from '../squish3d/soft.js';
import { makeStage } from '../squish3d/stage.js';
import { makeSparks } from '../squish3d/fx.js';
import * as audio from '../squish3d/audio.js';
import { $, el, button, ICON, stars, wireTop, toast, ask } from '../squish3d/ui.js';
import * as L from './logic.js';
import { FIDGETS, PACKS, inPack, madeOf } from './catalog.js';
import { buildToy, buildFriend, buildPresent, buildBubble, glitterFor, kindOf, FRIENDS } from './models.js';

let raw = null;
try { raw = localStorage.getItem(L.SAVE_KEY); } catch (e) { /* no storage: play without saving */ }
if (raw) try { JSON.parse(raw); } catch (e) { try { localStorage.setItem(L.SAVE_KEY + '.broken', raw); } catch (x) { /* full */ } }
const state = L.loadSave(raw);
function persist() { try { localStorage.setItem(L.SAVE_KEY, L.serialize(state)); return true; } catch (e) { return false; /* saves.js warns */ } }
// The one wallet, shared with every other game. The toy is saved before its coins are taken, so being
// stopped in between can only ever be in her favour.
const purse = window.KidCoins, coins = () => purse.balance();

const tray = $('#tray'), over = $('#over'), canvas = $('#view'), app = $('#app');
const stars4 = (toy) => stars(Math.max(1, L.RARITY_ORDER.indexOf(toy.rarity) + 1));
let tab = 'play', body = null, board = null, current = null, spin = 0, drop = null, opening = false;

// ---------- stage ----------
let area = { w: 1, h: 1 };
const stage = makeStage(canvas, {
  onPause: () => { audio.pause(); },
  onResume: () => { audio.resume(); },
  onResize: (w, h) => { area = { w, h }; frame(); if (sparks) sparks.resize(h * stage.renderer.getPixelRatio()); if (tab === 'pop' && board) layoutBoard(); },
  onFrame: tick,
});
const { scene, camera, renderer } = stage;
let sparks = makeSparks(scene);
sparks.resize(area.h * renderer.getPixelRatio());

function frame() {
  if (tab === 'pop') {
    const tall = area.h > area.w, half = tall ? [2.75, 3.35] : [3.35, 2.75];
    const t = Math.tan((15 * Math.PI) / 180), dist = Math.max(half[1] / t, half[0] / (t * camera.aspect));
    camera.position.set(0, dist * 0.9, dist * 0.44);
    camera.lookAt(0, 0, 0);
    return;
  }
  const t = Math.tan((15 * Math.PI) / 180), dist = Math.max(1.85 / t, 1.7 / (t * camera.aspect));
  camera.position.set(0, 1.05 + dist * 0.2, dist);
  camera.lookAt(0, 1.12, 0);
}

function show(geometry, { glitter = 0, fall = false, made = 'rubber' } = {}) {
  if (body) body.dispose();
  body = new SoftBody(geometry, { glitter, made });
  audio.feel(made);
  const h = geometry.userData.height, w = geometry.userData.width, fit = Math.min(1, 2.5 / h, 3 / w);
  body.group.scale.setScalar(fit);
  body.fit = fit;
  scene.add(body.group);
  spin = -0.6;
  if (fall) { body.group.position.y = 4; drop = 0; } else { drop = null; body.bounce(0.7); }
}
function clearBody() { if (body) body.dispose(); body = null; drop = null; }
function showToy(toy, opts) { current = toy; show(buildToy(toy, 1), { glitter: glitterFor(toy), made: madeOf(toy), ...opts }); }
function label(toy) {
  const n = $('#name');
  if (!n) return;
  n.textContent = '';
  if (!toy) return;
  const b = el('b'); b.textContent = stars4(toy);
  n.append(b, document.createTextNode(toy.name));
}

// ---------- little pictures, painted by the same renderer, a few per frame ----------
const thumbs = new Map(), waiting = [];
const shotScene = new THREE.Scene(), shotCamera = new THREE.PerspectiveCamera(26, 1, 0.1, 40);
const SIZE = 200, target = new THREE.WebGLRenderTarget(SIZE, SIZE, { samples: 4 }), pixels = new Uint8Array(SIZE * SIZE * 4);
const paper = document.createElement('canvas'); paper.width = paper.height = SIZE;
function picture(key, make, made, glitter) {
  const img = el('img');
  img.alt = '';
  if (thumbs.has(key)) img.src = thumbs.get(key);
  else { img.dataset.key = key; if (!waiting.some((w) => w.key === key)) waiting.push({ key, make, made, glitter }); }
  return img;
}
const toyKey = (t) => (t.custom ? `${t.id}:${t.category}:${t.hue}` : t.id);
// Built-in toys and friends come ready-painted; only homemade ones are painted on the tablet.
function ready(name) { const img = el('img'); img.alt = ''; img.loading = 'lazy'; img.src = `thumbs/${name}.webp`; return img; }
const toyPicture = (t) => (t.custom ? picture(toyKey(t), () => buildToy(t, 0.45), madeOf(t), glitterFor(t)) : ready(t.id));
const friendPicture = (f) => ready('friend-' + f.id);
function paintOne() {
  const job = waiting.shift();
  if (!job) return;
  const soft = new SoftBody(job.make(), { shadow: false, made: job.made, glitter: job.glitter });
  soft.breathe = 0; soft.step(0);
  soft.material.uniforms.uSquash.value.set(1, 1, 1);
  const h = soft.material.uniforms.uHeight.value, w = soft.mesh.geometry.userData.width;
  soft.group.rotation.y = -0.22;
  shotScene.add(soft.group);
  const dist = (Math.max(h, w * 0.92) * 0.54) / Math.tan((13 * Math.PI) / 180) + 0.6;
  shotCamera.position.set(0, h / 2 + dist * 0.2, dist);
  shotCamera.lookAt(0, h / 2, 0);
  renderer.setRenderTarget(target);
  renderer.clear();
  renderer.render(shotScene, shotCamera);
  renderer.readRenderTargetPixels(target, 0, 0, SIZE, SIZE, pixels);
  renderer.setRenderTarget(null);
  soft.dispose();
  const g = paper.getContext('2d'), data = g.createImageData(SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) data.data.set(pixels.subarray((SIZE - 1 - y) * SIZE * 4, (SIZE - y) * SIZE * 4), y * SIZE * 4);
  g.putImageData(data, 0, 0);
  const url = paper.toDataURL();
  thumbs.set(job.key, url);
  for (const img of document.querySelectorAll('img[data-key]')) if (img.dataset.key === job.key) { img.src = url; delete img.dataset.key; }
}

function card(toy, { onTap, n, on, name = true, locked } = {}) {
  const c = button(`card ${toy.rarity}${on ? ' on' : ''}${locked ? ' locked' : ''}`, '', locked ? 'Mystery toy' : toy.name, onTap);
  c.dataset.id = toy.id;
  c.append(toyPicture(toy));
  if (name) { const t = el('div', 'n'); t.textContent = locked ? '?' : toy.name; c.append(t); }
  c.append(el('div', 's', stars4(toy)));
  if (n > 1) c.append(el('div', 'x', '×' + n));
  if (toy.custom) { const e = el('div', 'e'); e.textContent = toy.emoji || '⭐'; c.append(e); }
  return c;
}
const note = (icon, words) => { const n = el('div', 'note', `${icon}<p></p>`); n.querySelector('p').textContent = words; return n; };
function renderCoins() { $('#coins').innerHTML = `${ICON.coin}<span>${purse.shown()}</span>`; $('#coins').setAttribute('aria-label', `${purse.known() ? purse.label(coins()) : 'Your Ammer Bucks would not open'}. Open the Treasure Chest`); }

// ---------- play ----------
let chosen = null;
function mine() { return L.owned(state); }
function pick(toy, speak = true) {
  chosen = toy.id;
  showToy(toy);
  label(toy);
  if (speak) { audio.press(0, 0.6); audio.say(toy.name); }
  for (const c of tray.querySelectorAll('.card')) c.classList.toggle('on', c.dataset.id === toy.id);
}
function step(by) {
  const list = mine();
  if (list.length < 2) return;
  const i = list.findIndex((t) => t.id === chosen);
  pick(list[(i + by + list.length) % list.length]);
}
function playTab() {
  const list = mine();
  over.innerHTML = '<div id="name"></div><div></div>';
  if (!list.length) {
    clearBody(); current = null;
    show(buildPresent(), {});
    tray.append(note('🎁', 'Open your first surprise!'));
    const go = button('big', `${ICON.gift}<span>Go</span>`, 'Open a pack', () => setTab('packs'));
    const r = el('div', 'row'); r.append(go); tray.append(r);
    return;
  }
  const arrows = el('div', 'arrows');
  arrows.append(button('round', '‹', 'Last one', () => step(-1)), button('round', '›', 'Next one', () => step(1)));
  over.append(arrows);
  const grid = el('div', 'grid');
  for (const toy of list) grid.append(card(toy, { n: L.count(state, toy.id), onTap: () => pick(toy) }));
  const missing = FIDGETS.filter((f) => !L.count(state, f.id));
  for (const toy of missing) grid.append(card(toy, { locked: true, onTap: () => { audio.sfx.nope(); toast('❓ 🎁'); } }));
  tray.append(grid);
  pick(list.find((t) => t.id === chosen) || list[list.length - 1], false);
}

// ---------- packs ----------
let timers = [];
const later = (ms, fn) => timers.push(setTimeout(fn, ms));
let pack = PACKS[0];
function packsTab() {
  over.innerHTML = '<div id="name"></div><div></div>';
  opening = false; current = null;
  show(buildPresent(pack.paper));
  renderPacks();
}
// Choose a pack, open it, and see everything that can be inside, with hers in colour.
function renderPacks() {
  const scroll = tray.scrollTop;
  tray.innerHTML = '';
  const picks = el('div', 'packs');
  for (const p of PACKS) {
    const inside = inPack(p), have = inside.filter((f) => L.count(state, f.id)).length;
    const c = button(`pack${p === pack ? ' on' : ''}`, '', p.name, () => { if (opening || p === pack) return; pack = p; audio.sfx.tap(); audio.say(p.name); packsTab(); tray.scrollTop = 0; });
    c.style.background = `linear-gradient(160deg,${p.paper[1]},${p.paper[0]})`;
    const row = el('div', 'peek');
    for (const f of [inside[0], inside[3], inside[5]]) row.append(ready(f.id));
    const bar = el('div', 'bar', `<i style="width:${Math.round((have / inside.length) * 100)}%"></i><b>${have}/${inside.length}</b>`), n = el('b', 'pn'); n.textContent = p.name;
    c.append(row, n, bar);
    picks.append(c);
  }
  const free = L.freePack(state), b = button(free ? 'big yes' : 'big', free ? `${ICON.gift}<span>Free today!</span>` : `${ICON.gift}<span>${L.PACK_COST}</span>${ICON.coin}`, free ? "Open today's free pack" : `Open a surprise pack for ${purse.label(L.PACK_COST)}`, openPack);
  b.id = 'openPack';
  const row = el('div', 'row');
  row.append(b);
  if (!free && purse.known() && coins() < L.PACK_COST) { const how = el('p', 'how'); how.textContent = 'Swap with friends, pop a whole board or play any game to get Ammer Bucks.'; row.append(how); }
  const grid = el('div', 'grid');
  for (const toy of inPack(pack)) { const n = L.count(state, toy.id); grid.append(card(toy, { n, locked: !n, onTap: () => { if (n) { chosen = toy.id; setTab('play'); } else { audio.sfx.tap(); toast('🎁 ❓'); } } })); }
  tray.append(picks, row, grid);
  tray.scrollTop = scroll;
  packButton();
}
function packButton() { const b = $('#openPack'); if (b) b.disabled = opening || coins() < L.packCost(state); }
function openPack() {
  if (opening) return;
  const cost = L.packCost(state);
  if (coins() < cost) { audio.sfx.nope(); return; }
  const won = L.openPack(state, Math.random, pack);
  opening = true;
  if (!cost) L.useFreePack(state);
  if (persist() && cost) purse.spend(cost, `pack.${pack.id || 'squishy'}`);
  renderCoins(); packButton(); label(null);
  show(buildPresent(pack.paper));
  audio.sfx.shake();
  later(500, () => { audio.sfx.shake(); body.bounce(1.2); });
  body.shaking = true;
  later(1100, () => {
    audio.sfx.pop(3); audio.sfx.fanfare();
    sparks.burst(0, 1.2, 0.5, 120, 4.5, 0.22);
    showToy(won.toy, { fall: true });
    label(won.toy);
    toast(won.guest ? '🎁 Bonus from another pack!' : won.isNew ? '🌟 New toy!' : `💕 ×${L.count(state, won.toy.id)}`, 2200);
    later(500, () => audio.say(won.toy.name));
    chosen = won.toy.id;
    opening = false; renderPacks();
  });
}

// ---------- swap with a friend ----------
let friend = FRIENDS[0], deal = { give: [], want: null }, turn = 0, shaking = 0, nodding = 0;
// asked: she chose the friend's toy herself. Until then the friend chooses, and changes their mind to stay fair.
function resetDeal() { turn++; deal = { give: [], want: null, asked: false, idea: 0 }; friendPuts(); }
function friendPuts() {
  const pick = L.friendPick(state, friend, toys(deal.give), deal.idea) || L.friendPick(state, friend, [], deal.idea);
  deal.want = L.owned(state).length && pick ? pick.id : null;
  deal.asked = false;
}
const toys = (ids) => ids.map((id) => L.findToy(state, id)).filter(Boolean);
function friendBody() { current = null; show(buildFriend(friend, 1), { made: friend.made || 'rubber' }); }
function tradeTab() {
  resetDeal();
  over.innerHTML = '<div id="name"></div><div id="says"></div>';
  friendBody();
  renderTrade();
  speak('hello');
}
// What the friend says, in a bubble and out loud, with a face to match.
const FACE = { hello: '👋', love: '😍', yes: '😊', more: '🤔', keep: '🫶' };
function speak(mood, words = friend[mood]) {
  const b = $('#says');
  if (!b) return;
  b.textContent = `${FACE[mood] || '💬'} ${words}`;
  b.classList.remove('in'); void b.offsetWidth; b.classList.add('in');
  audio.say(words, friend.id);
}
function renderTrade() {
  const scroll = tray.scrollTop;
  tray.innerHTML = '';
  const f = L.friendship(state, friend.id), next = L.nextGift(state, friend), gift = L.giftReady(state, friend);
  $('#name').textContent = friend.name;
  const pals = el('div', 'traders');
  for (const f2 of FRIENDS) {
    const c = button(`card${f2 === friend ? ' on' : ''}`, '', f2.name, () => { if (friend === f2) return speak('hello'); friend = f2; resetDeal(); friendBody(); renderTrade(); speak('hello'); });
    c.append(friendPicture(f2), el('div', 'loves', f2.icons));
    if (L.giftReady(state, f2)) c.append(el('div', 'x', '🎁'));
    pals.append(c);
  }
  const hearts = el('div', 'hearts', `<b>💗 ${f.hearts}</b>${next == null ? '' : `<span class="bar"><i style="width:${Math.min(100, Math.round((f.hearts / next) * 100))}%"></i></span>`}`);
  const present = button(`gift${gift ? ' ready' : ''}`, ICON.gift, gift ? `Open the present from ${friend.name}` : 'A present, when you are good friends', openGift);
  hearts.append(present);
  tray.append(pals, hearts);
  const mineList = L.owned(state);
  const shelf = el('div', 'shelf');
  for (const t of L.shelfOf(state, friend)) shelf.append(card(t, { on: deal.want === t.id, onTap: () => { audio.sfx.tap(); if (deal.asked && deal.want === t.id) friendPuts(); else { deal.want = t.id; deal.asked = true; if (!deal.give.length) audio.say(t.name); } renderTrade(); react(); } }));
  tray.append(shelf);
  if (!mineList.length) { tray.append(note('🎁', 'Open a pack first, then come swap!')); return; }
  const give = toys(deal.give), want = deal.want && L.findToy(state, deal.want), mood = L.judge(friend, give, want);
  const table = el('div', 'table'), yours = el('div', 'side'), theirs = el('div', 'side them');
  for (const t of give) yours.append(card(t, { name: false, onTap: () => toggle(t.id) }));
  if (!give.length) yours.innerHTML = '<span>🫳</span>';
  if (want) theirs.append(card(want, { name: false, onTap: () => audio.say(want.name) })); else theirs.innerHTML = '<span>👆</span>';
  const go = button(`big ${mood === 'love' || mood === 'yes' ? 'yes' : ''}`, `<em>${FACE[mood] || '⇄'}</em>`, 'Swap', accept);
  go.id = 'swap'; go.disabled = mood !== 'love' && mood !== 'yes';
  table.append(yours, go, theirs);
  // Their other ideas: a counteroffer when what she asked for isn't fair yet, or a different toy.
  const counter = L.friendPick(state, friend, give, deal.asked ? 0 : deal.idea + 1);
  const other = button('card other', '', deal.asked ? `See ${friend.name}'s idea` : `Ask ${friend.name} for something else`, () => {
    if (!deal.asked) deal.idea++;
    friendPuts(); audio.sfx.tap(); renderTrade();
    const now = deal.want && L.findToy(state, deal.want);
    if (now) speak('yes', `How about my ${now.name}?`);
  });
  other.innerHTML = `<div class="x">${deal.asked && counter ? '💡' : '🔁'}</div>`;
  theirs.append(other);
  const grid = el('div', 'grid');
  for (const t of mineList) grid.append(card(t, { n: L.count(state, t.id), on: deal.give.includes(t.id), onTap: () => toggle(t.id) }));
  tray.append(table, grid);
  tray.scrollTop = scroll;
}
function toggle(id) {
  const i = deal.give.indexOf(id);
  if (i >= 0) deal.give.splice(i, 1); else if (deal.give.length < 3) deal.give.push(id); else return toast('3 ✋');
  audio.sfx.tap();
  if (!deal.asked) friendPuts();
  renderTrade(); react();
}
// The friend answers straight away, every time something on the table changes.
function react() {
  const mood = L.judge(friend, toys(deal.give), deal.want && L.findToy(state, deal.want));
  if (mood === 'ask' || !body) return;
  speak(mood);
  if (mood === 'love') { body.bounce(1.8); sparks.burst(0, 2, 0.6, 26, 2.2, 0.16); audio.sfx.chime(); }
  else if (mood === 'yes') { body.bounce(1); nodding = 0.9; }
  else if (mood === 'more') { body.leanX.v += 1.6; } else shaking = 0.8;
}
async function accept() {
  const give = toys(deal.give), want = deal.want && L.findToy(state, deal.want), last = give.filter((t) => L.count(state, t.id) === 1), mineTurn = turn;
  if (!want || !give.length) return;
  if (last.length) {
    const pics = last.map((t) => toyPicture(t).outerHTML).join('');
    if (!(await ask(pics, `Give away your only ${last.map((t) => t.name).join(' and ')}?`)) || mineTurn !== turn) return;
  }
  const mood = L.trade(state, friend, give, want);
  if (!mood) return;
  persist();
  if (purse.earn(3, 'a good swap', 'squishies', { key: 'squishies.swap', max: 5 }).granted) renderCoins();
  audio.sfx.fanfare();
  sparks.burst(0, 1.6, 0.8, 100, 4, 0.2);
  body.bounce(1.8);
  chosen = want.id;
  toast(`🤝 ${want.name}!`);
  resetDeal();
  renderTrade();
  if (L.giftReady(state, friend)) speak('love', 'I have a present for you!');
}
function openGift() {
  const toy = L.takeGift(state, friend);
  if (!toy) { const next = L.nextGift(state, friend); audio.sfx.tap(); if (next != null) toast(`💗 ${L.friendship(state, friend.id).hearts} / ${next}`); return; }
  persist();
  audio.sfx.fanfare(); sparks.burst(0, 1.4, 0.8, 130, 4.4, 0.22);
  resetDeal(); chosen = toy.id;
  showToy(toy, { fall: true });
  toast(`🎁 ${toy.name}!`, 2600); audio.say(`${toy.name}! From ${friend.name}.`);
  const mineTurn = turn;
  renderTrade();
  later(3200, () => { if (mineTurn === turn && tab === 'trade') friendBody(); });
}

// ---------- make your own ----------
const SHAPES = ['squishy', 'ball', 'slime', 'cube', 'plush', 'orb', 'spinner', 'popit', 'putty', 'tangle', 'bracelet', 'roller', 'kaleido', 'tube'];
const HUES = [['Red', 0], ['Orange', 28], ['Yellow', 50], ['Green', 130], ['Teal', 175], ['Blue', 210], ['Indigo', 250], ['Purple', 280], ['Magenta', 310], ['Pink', 330]];
const STICKERS = ['🥟', '🌟', '💖', '🦄', '🐱', '🌈', '🍓', '⚡'];
const fresh = () => ({ cat: 'squishy', hue: 330, emoji: '💖', rarity: 'common', name: '' });
let draft = fresh();
const draftToy = () => ({ id: 'custom-preview', custom: true, name: draft.name, rarity: draft.rarity, hue: draft.hue, category: draft.cat, emoji: draft.emoji });
const draftName = () => draft.name.trim() || `${HUES.find((h) => h[1] === draft.hue)[0]} ${draft.cat[0].toUpperCase()}${draft.cat.slice(1)}`;
function previewDraft() { showToy(draftToy()); body.breathe = 1; }
function group(...nodes) { const g = el('div', 'row group'); g.append(...nodes); return g; }
function buildTab() {
  over.innerHTML = '<div id="name"></div><div></div>';
  previewDraft();
  renderBuild();
}
function renderBuild() {
  const scroll = tray.scrollTop;
  tray.innerHTML = '';
  const set = (patch) => { Object.assign(draft, patch); audio.sfx.tap(); previewDraft(); renderBuild(); };
  const swatches = HUES.map(([name, hue]) => {
    const b = button(`swatch${draft.hue === hue ? ' on' : ''}`, '', name, () => set({ hue }));
    b.style.background = `radial-gradient(circle at 35% 30%,hsl(${hue} 100% 85%),hsl(${hue} 90% 60%) 60%,hsl(${hue + 14} 74% 45%))`;
    return b;
  });
  const shapes = SHAPES.map((cat) => {
    const b = button(`choice${draft.cat === cat ? ' on' : ''}`, '', cat, () => set({ cat }));
    b.append(ready('shape-' + cat));
    return b;
  });
  const sticks = STICKERS.map((emoji) => button(`choice${draft.emoji === emoji ? ' on' : ''}`, emoji, emoji, () => set({ emoji })));
  const fancy = L.RARITY_ORDER.map((r, i) => {
    const b = button(`choice${draft.rarity === r ? ' on' : ''}`, `<span style="color:#e09400">${stars(i + 1)}</span><small>${L.BUILD_COST[r] ? L.BUILD_COST[r] + ' 🪙' : 'free'}</small>`, r, () => set({ rarity: r }));
    b.disabled = coins() < L.BUILD_COST[r];
    return b;
  });
  const input = el('input'); input.id = 'buildName'; input.maxLength = 40; input.placeholder = draftName(); input.value = draft.name; input.setAttribute('aria-label', 'Name');
  input.addEventListener('input', () => { draft.name = input.value; label({ ...draftToy(), name: draftName() }); });
  const make = button('big yes', `${ICON.yes}<span>Make it!</span>`, 'Make it', () => {
    const cost = L.BUILD_COST[draft.rarity], toy = coins() >= cost && L.build(state, { ...draft, name: draftName() });
    if (!toy) { audio.sfx.nope(); return; }
    if (persist() && cost) purse.spend(cost, 'my own squishy');
    renderCoins();
    audio.sfx.fanfare(); sparks.burst(0, 1.3, 0.6, 110, 4.2, 0.2); body.bounce(1.8);
    toast('🌟 You made it!');
    chosen = toy.id;
    draft = fresh();
    setTimeout(() => { if (tab === 'build') setTab('play'); }, 1500);
    make.disabled = true;
  });
  make.disabled = coins() < L.BUILD_COST[draft.rarity];
  tray.append(group(...shapes), group(...swatches), group(...sticks), group(...fancy), group(input), group(make));
  tray.scrollTop = scroll;
  label({ ...draftToy(), name: draftName() });
}

// ---------- shop ----------
let selling = null;
function shopTab() {
  over.innerHTML = '<div id="name"></div><div></div>';
  selling = null;
  renderShop();
}
function renderShop() {
  const scroll = tray.scrollTop;
  tray.innerHTML = '';
  const list = mine();
  if (!list.length) { clearBody(); label(null); tray.append(note('🏪', 'Nothing to sell yet. Open a pack!')); return; }
  const toy = list.find((t) => t.id === selling) || list.find((t) => t.id === chosen) || list[0];
  if (selling !== toy.id || current?.id !== toy.id || !body) { selling = toy.id; showToy(toy); }
  label(toy);
  const sellButton = button('big yes', `${ICON.shop}<span>+${L.priceOf(toy)}</span>${ICON.coin}`, `Sell ${toy.name} for ${purse.label(L.priceOf(toy))}`, async () => {
    if (L.count(state, toy.id) === 1 && !(await ask(toyPicture(toy).outerHTML, `Sell your only ${toy.name}?`))) return;
    if (!L.count(state, toy.id) || !purse.sell(L.priceOf(toy), toy.name).ok) { renderShop(); return; }
    L.sell(state, toy.id);
    persist(); renderCoins(); audio.sfx.coin(); sparks.burst(0, 1.2, 0.5, 50, 3, 0.18);
    selling = null;
    if (tab === 'shop') renderShop();
  });
  sellButton.id = 'sell';
  sellButton.disabled = !purse.canSell(L.priceOf(toy));
  const later = el('p', 'how'); later.textContent = sellButton.disabled ? 'The shop has bought enough toys for today. It opens again tomorrow!' : '';
  const grid = el('div', 'grid');
  for (const t of list) grid.append(card(t, { n: L.count(state, t.id), on: t.id === toy.id, onTap: () => { selling = null; chosen = t.id; audio.sfx.tap(); audio.say(t.name); renderShop(); } }));
  tray.append(group(sellButton), ...(later.textContent ? [later] : []), grid);
  tray.scrollTop = scroll;
}

// ---------- drawers ----------
let holding = null;
function drawersTab() {
  over.innerHTML = '<div id="name"></div><div></div>';
  if (L.ensureDrawers(state)) persist();
  holding = null;
  const list = mine();
  if (list.length) showToy(list.find((t) => t.id === chosen) || list[0]); else { current = null; show(buildPresent()); }
  renderDrawers();
}
function renderDrawers() {
  const scroll = tray.scrollTop;
  tray.innerHTML = '';
  if (!mine().length) { tray.append(note('🗄️', 'Get a toy first, then put it away here.')); return; }
  const loose = L.loose(state), row = el('div', 'loose');
  if (holding && !loose.some((t) => t.id === holding)) holding = null;
  for (const t of loose) row.append(card(t, { name: false, on: holding === t.id, onTap: () => { holding = t.id; chosen = t.id; audio.sfx.tap(); audio.say(t.name); showToy(t); label(t); renderDrawers(); } }));
  if (!loose.length) row.append(el('p', 'note', '✨'));
  tray.append(row);
  state.drawers.forEach((d, i) => {
    const box = el('div', 'drawer'), name = el('input'), cells = el('div', 'cells');
    name.value = d?.label || `Drawer ${i + 1}`; name.maxLength = 30; name.setAttribute('aria-label', 'Drawer name');
    name.addEventListener('input', () => { state.drawers[i] = { ...state.drawers[i], label: name.value.trim() || `Drawer ${i + 1}` }; persist(); });
    cells.dataset.drawer = i;
    cells.addEventListener('click', () => {
      if (!holding) return;
      if (!L.place(state, i, holding)) { audio.sfx.nope(); toast('🈵 Full!'); return; }
      persist(); holding = null; audio.sfx.pop(2); renderDrawers();
    });
    for (const t of L.inDrawer(state, i)) {
      const p = state.placement[t.id], shape = L.footprint(t.id);
      const b = button('', '', `Take out ${t.name}`, (e) => {
        if (holding) return;
        e.stopPropagation();
        delete state.placement[t.id]; persist(); audio.sfx.pop(5); showToy(t); label(t); renderDrawers();
      });
      b.style.gridColumn = `${(p.x || 0) + 1} / span ${1 + Math.max(...shape.map((c) => c[0]))}`;
      b.style.gridRow = `${(p.y || 0) + 1} / span ${1 + Math.max(...shape.map((c) => c[1]))}`;
      b.append(toyPicture(t));
      cells.append(b);
    }
    box.append(name, cells);
    tray.append(box);
  });
  tray.append(group(button('big blue', `${ICON.plus}<span>Drawer</span>`, 'New drawer', () => { state.drawers.push({ label: `Drawer ${state.drawers.length + 1}` }); persist(); audio.sfx.tap(); renderDrawers(); })));
  tray.scrollTop = scroll;
}

// ---------- pop it ----------
const BUBBLES = 30, ray = new THREE.Raycaster();
let popped = 0, resetting = 0;
function popTab() {
  clearBody(); current = null;
  over.innerHTML = '<div></div><div></div>';
  tray.innerHTML = `<div class="note" style="padding:0;font-size:34px">🫧 <span id="pops">${state.totalPops}</span></div>`;
  const geo = buildBubble(), pushed = buildBubble(true);
  const colors = ['#ff5f8f', '#ff9d3d', '#ffd93b', '#5fe08a', '#4ab8ff', '#a77bff'];
  const group = new THREE.Group(), looks = colors.map((c) => {
    const probe = new SoftBody(geo.clone(), { shadow: false });
    probe.mesh.geometry.dispose();
    const m = probe.material;
    m.uniforms.uHeight.value = 1;
    return m;
  });
  const dyed = (from, c) => { const g = from.clone(), col = g.attributes.color, tint = new THREE.Color(c); for (let i = 0; i < col.count; i++) col.setXYZ(i, tint.r, tint.g, tint.b); return g; };
  const geos = colors.map((c) => dyed(geo, c)), downs = colors.map((c) => dyed(pushed, c));
  geo.dispose(); pushed.dispose();
  const plateMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const plateShape = new THREE.Shape(); const R = 0.6, W = 2.6, H = 3.1;
  plateShape.moveTo(-W + R, -H); plateShape.lineTo(W - R, -H); plateShape.quadraticCurveTo(W, -H, W, -H + R); plateShape.lineTo(W, H - R); plateShape.quadraticCurveTo(W, H, W - R, H); plateShape.lineTo(-W + R, H); plateShape.quadraticCurveTo(-W, H, -W, H - R); plateShape.lineTo(-W, -H + R); plateShape.quadraticCurveTo(-W, -H, -W + R, -H);
  const plate = new THREE.Mesh(new THREE.ShapeGeometry(plateShape), plateMat);
  plate.rotation.x = -Math.PI / 2; plate.position.y = -0.02;
  group.add(plate);
  const bubbles = Array.from({ length: BUBBLES }, (_, i) => {
    const mesh = new THREE.Mesh(geos[0], looks[0]);
    group.add(mesh);
    return { mesh, down: false, spring: new Spring(1, 260, 12), i };
  });
  board = { group, bubbles, geos, downs, looks, plate, plateMat };
  scene.add(group);
  popped = 0;
  layoutBoard();
}
function layoutBoard() {
  const tall = area.h > area.w, cols = tall ? 5 : 6;
  board.plate.rotation.z = tall ? 0 : Math.PI / 2;
  const rows = BUBBLES / cols;
  board.bubbles.forEach((b, i) => {
    const x = i % cols, y = Math.floor(i / cols);
    b.mesh.position.set((x - (cols - 1) / 2) * 0.98, 0, (y - (rows - 1) / 2) * 0.98);
    b.color = (tall ? y : x) % 6;
    b.mesh.geometry = (b.down ? board.downs : board.geos)[b.color];
    b.mesh.material = board.looks[(tall ? y : x) % 6];
  });
}
function clearBoard() {
  if (!board) return;
  clearTimeout(resetting);
  board.group.removeFromParent();
  board.geos.concat(board.downs).forEach((g) => g.dispose());
  board.looks.forEach((m) => m.dispose());
  board.plate.geometry.dispose(); board.plateMat.dispose();
  board = null;
}
function popAt(ndc) {
  if (!board || popped >= BUBBLES) return;
  ray.setFromCamera(ndc, camera);
  const t = -(ray.ray.origin.y - 0.2) / ray.ray.direction.y;
  const p = ray.ray.at(t, new THREE.Vector3());
  const b = board.bubbles.find((x) => !x.down && Math.hypot(x.mesh.position.x - p.x, x.mesh.position.z - p.z) < 0.5);
  if (!b) return;
  b.down = true; b.mesh.geometry = board.downs[b.color]; b.spring.x = 2.2; b.spring.v = -14;
  popped++;
  state.totalPops++;
  persist();
  $('#pops').textContent = state.totalPops;
  audio.sfx.pop(b.i);
  if (popped === BUBBLES) {
    const pay = purse.earn(2, 'a whole board popped', 'squishies', { key: 'squishies.pop', max: 5 }), got = pay.granted;
    audio.sfx.fanfare(); toast(`🎉 All popped!${got ? ` +${got} 🪙` : ''}${pay.waiting ? ` ${pay.waiting} more tomorrow!` : ''}`);
    if (got) renderCoins();
    sparks.burst(0, 1, 0, 160, 4, 0.22);
    const mineBoard = board;
    resetting = setTimeout(() => {
      if (board !== mineBoard) return;
      popped = 0;
      mineBoard.bubbles.forEach((x, i) => setTimeout(() => { if (board !== mineBoard) return; x.down = false; x.mesh.geometry = mineBoard.geos[x.color]; x.spring.x = 0.2; x.spring.v = 6; if (i % 5 === 0) audio.pop(0.4); }, i * 18));
    }, 1300);
  }
}

// ---------- fingers ----------
const fingers = new Map();
function ndcOf(e) {
  const r = canvas.getBoundingClientRect();
  return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
}
const perPixel = () => (2 * camera.position.distanceTo(new THREE.Vector3(0, 1, 0)) * Math.tan((15 * Math.PI) / 180)) / area.h;
canvas.addEventListener('pointerdown', (e) => {
  audio.unlock();
  const ndc = ndcOf(e), f = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: e.timeStamp, pan: ndc.x * 0.6, hit: false, spinFrom: spin };
  fingers.set(e.pointerId, f);
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* finger already gone */ }
  if (tab === 'pop') return popAt(ndc);
  if (!body) return;
  if (tab === 'packs' && !opening && !current && coins() >= L.packCost(state)) return openPack();
  body.group.updateMatrixWorld();
  const hit = body.hit(ndc, camera);
  if (!hit) return;
  f.hit = true;
  body.press(e.pointerId, hit);
  audio.press(f.pan, 0.6);
  audio.rubStart();
});
canvas.addEventListener('pointermove', (e) => {
  const f = fingers.get(e.pointerId);
  if (!f) return;
  if (tab === 'pop') return popAt(ndcOf(e));
  const speed = Math.hypot(e.clientX - f.lx, e.clientY - f.ly) / Math.max(8, e.timeStamp - f.t);
  f.lx = e.clientX; f.ly = e.clientY; f.t = e.timeStamp;
  if (f.hit && body) {
    const k = perPixel() / body.fit;
    body.drag(e.pointerId, (e.clientX - f.x) * k, -(e.clientY - f.y) * k);
    audio.rubMove(speed, f.pan, Math.min(1, 0.3 + (body.hard || 0)));
  } else spin = f.spinFrom + (e.clientX - f.x) * 0.012;
});
function lift(e) {
  const f = fingers.get(e.pointerId);
  if (!f) return;
  fingers.delete(e.pointerId);
  if (f.hit && body) {
    const hard = body.hard || 0.4;
    body.release(e.pointerId);
    // Foam sighs the whole way back up; a quick tap hardly breathes.
    audio.letGo(f.pan, Math.min(1, hard));
    if (Math.random() < 0.25) sparks.burst(f.pan * 1.5, 1.4, 1, 10, 1.6, 0.12);
  }
  if (![...fingers.values()].some((x) => x.hit)) audio.rubStop();
}
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, lift);
function letGo() { fingers.clear(); audio.rubStop(); if (body) body.release(); }

// ---------- every frame ----------
function tick(dt, now) {
  if (waiting.length) paintOne();
  if (body) {
    if (drop != null) {
      drop += dt * 2.6;
      body.group.position.y = Math.max(0, 4 * (1 - drop * drop));
      if (drop >= 1) { drop = null; body.group.position.y = 0; body.bounce(1.8); audio.press(0, 0.8); }
    }
    if (body.shaking) { body.leanX.v += Math.sin(now * 34) * 0.9; }
    if (shaking > 0) shaking -= dt;
    if (!body.held()) spin += (0 - spin) * Math.min(1, dt * 1.6);
    body.group.rotation.y = spin + Math.sin(now * 0.7) * 0.16 + (shaking > 0 ? Math.sin(now * 20) * 0.35 * shaking : 0);
    if (nodding > 0) { nodding -= dt; body.group.rotation.x = Math.max(0, Math.sin(now * 13)) * 0.14 * Math.max(0, nodding); } else body.group.rotation.x = 0;
    body.step(dt);
  }
  if (board) for (const b of board.bubbles) {
    const y = b.spring.step(dt);
    b.mesh.scale.y = y;
    b.mesh.material.uniforms.uTime.value = now;
  }
  sparks.step(dt);
}

// ---------- tabs ----------
const TABS = [
  ['play', ICON.play, 'Squish', playTab], ['packs', ICON.gift, 'Packs', packsTab], ['trade', ICON.friends, 'Swap', tradeTab],
  ['build', ICON.make, 'Make', buildTab], ['shop', ICON.shop, 'Shop', shopTab], ['drawers', ICON.drawers, 'Drawers', drawersTab],
  ['pop', ICON.pop, 'Pop', popTab], ['slime', ICON.slime, 'Slime', null],
];
function setTab(id) {
  if (id === 'slime') { location.href = '/slime-maker/index.html'; return; }
  timers.forEach(clearTimeout); timers = []; opening = false;
  letGo(); clearBoard(); turn++; waiting.length = 0;
  tab = id; app.dataset.tab = id;
  tray.innerHTML = ''; tray.scrollTop = 0;
  for (const b of $('#dock').children) b.classList.toggle('on', b.dataset.tab === id);
  stage.size();
  TABS.find((t) => t[0] === id)[3]();
}
for (const [id, icon, name] of TABS) {
  const b = button('', `${icon}<span>${name}</span>`, name, () => { audio.sfx.tap(); setTab(id); });
  b.dataset.tab = id;
  $('#dock').append(b);
}
wireTop($('#top'));
renderCoins();
// Her room opens the shelf or the trading table straight away.
setTab(['drawers', 'trade'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'play');
requestAnimationFrame(() => requestAnimationFrame(() => { $('#boot').classList.add('gone'); setTimeout(() => $('#boot').remove(), 400); window.squishReady = true; }));
// Used once on the laptop to paint thumbs/; the tablet never calls it.
window.paintThumb = (name) => {
  const [kind, id, hue] = name.split(':');
  const pal = kind === 'friend' && FRIENDS.find((f) => f.id === id), toy = kind === 'toy' ? FIDGETS.find((f) => f.id === id) : { id: 'custom-shape', custom: true, category: id, hue: Number(hue || 205), rarity: 'common' };
  waiting.length = 0; waiting.push({ key: name, make: () => (pal ? buildFriend(pal, 1) : buildToy(toy, 1)), made: pal ? pal.made : madeOf(toy), glitter: pal ? 0 : glitterFor(toy) }); paintOne();
  return paper.toDataURL('image/webp', 0.9);
};
window.squish = { state: () => state, stage, get body() { return body; }, get board() { return board; }, pending: () => waiting.length };
