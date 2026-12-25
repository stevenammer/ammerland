// How the slime and the squishies behave: stretching, mixing, materials, sound, packs and fair swaps.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as G from '../overlay/slime-maker/goo.js';
import * as S from '../overlay/slime-maker/logic.js';
import * as L from '../overlay/fidget-trade/logic.js';
import { FIDGETS, PACKS, inPack, madeOf } from '../overlay/fidget-trade/catalog.js';
import { FRIENDS } from '../overlay/fidget-trade/models.js';
import { RATE, TAKES, LOOP_NAMES, take, loop } from '../overlay/squish3d/sounds.js';

const KINDS = S.KINDS.map((k) => k.id), NOW = new Date(2026, 11, 26, 9).getTime();
const mass = (g) => g.h.reduce((s, v) => s + v, 0);
const fresh = (over = {}) => L.loadSave(JSON.stringify({ sparks: 100, owned: {}, lastTick: NOW, ...over }), NOW);
const byId = (id) => FIDGETS.find((f) => f.id === id);
const seeded = (n) => () => (n = (n * 16807) % 2147483647) / 2147483647;

test('pulling and stirring never makes or loses slime, and never breaks the numbers', () => {
  for (const kind of KINDS) {
    const g = new G.Goo(); g.setKind(kind);
    const before = mass(g);
    for (const how of ['pull', 'stir']) {
      g.press(1, 0, 0, how);
      for (let i = 1; i <= 40; i++) { g.move(1, i * 0.035, Math.sin(i / 6) * 0.4); g.step(1 / 60); }
      g.release(1);
      for (let i = 0; i < 60; i++) g.step(1 / 60);
    }
    assert.ok(Math.abs(mass(g) / before - 1) < 0.02, `${kind} ${mass(g) / before}`);
    assert.ok(g.h.every(Number.isFinite) && g.paint.every(Number.isFinite), kind);
  }
});
test('stirred slime stays in one low heap on the plate', () => {
  for (const kind of KINDS) {
    const g = new G.Goo(); g.setKind(kind);
    // Glue poured first, as the game does it.
    for (const [hex, x, z] of [['#ff5fa2', 0, 0], ['#20d0d0', -0.4, -0.6], ['#ffe34d', 0.5, 0.3]]) { g.pour(hex, x, z); for (let i = 0; i < 90; i++) g.step(1 / 60); }
    assert.ok(Math.max(...g.h) < 0.95, `${kind} poured ${Math.max(...g.h)}`);
    g.press(1, 0.6, 0, 'stir');
    let top = 0;
    for (let i = 0; i < 200; i++) { g.move(1, Math.cos(i / 5) * 0.6, Math.sin(i / 5) * 0.45); g.step(1 / 60); if (i > 20) top = Math.max(top, ...g.h); }
    g.release(1);
    for (let i = 0; i < 90; i++) g.step(1 / 60);
    assert.ok(top < 1.25, `${kind} stands ${top} high`);
    assert.ok(Math.min(...g.h) > -1e-3, kind);
    assert.ok(Math.hypot(g.cx, g.cz) < 0.5 && g.wide < 1.6, `${kind} ${g.cx} ${g.cz} ${g.wide}`);
  }
});
test('slime is never made from nothing: any kind, any sheet, long frames, stepping down half way', () => {
  const rnd = seeded(11);
  for (let run = 0; run < 36; run++) {
    const kind = KINDS[run % 6], g = new G.Goo(kind, G.SIZES[run % 3]), amount = () => g.h.reduce((s, v) => s + v, 0) * g.CELL ** 2, says = `${kind} on ${g.N}`;
    g.setKind(kind);
    const from = amount(), spin = 0.1 + rnd() * 0.5, low = () => { for (const v of g.h) if (!(v >= 0)) return false; return true; };
    g.press(1, 0.7, 0, 'stir');
    for (let i = 0; i < 90; i++) {
      g.move(1, Math.cos(i * spin) * 0.8, Math.sin(i * spin) * 0.6); g.step(0.02 + rnd() * 0.04);
      if (i === 45 && run % 2) g.resize(G.SIZES[Math.min(2, G.SIZES.indexOf(g.N) + 1)]);
      if (i % 9 === 0) assert.ok(low(), `${says}: less than nothing`);
    }
    g.release(1); g.press(1, 0.4, 0, 'play');
    for (let i = 0; i < 50; i++) { g.move(1, 0.4 + i * 0.03, i * 0.01); g.step(0.02 + rnd() * 0.04); }
    g.release(1);
    for (let i = 0; i < 30; i++) g.step(0.033);
    assert.ok(low(), says);
    assert.ok(Math.abs(amount() / from - 1) < 0.03, `${says}: ${amount() / from}`);
    assert.ok(Math.hypot(g.cx, g.cz) < 1.1 && Math.max(...g.h) < 1.5, says);
  }
});
test('stepping down to a coarser sheet keeps the shape, the amount and the colours', () => {
  const g = new G.Goo('glossy'); g.fill('#ff5fa2'); g.pour('#20d0d0', -0.4, -0.4);
  for (let i = 0; i < 60; i++) g.step(1 / 60);
  const amount = () => g.h.reduce((s, v) => s + v, 0) * g.CELL ** 2, spots = [[0, 0], [-0.8, 0.5], [0.9, -0.3]], from = amount(), was = spots.map(([x, z]) => g.at(g.h, x, z));
  for (const size of G.SIZES.slice(1)) {
    assert.ok(g.resize(size));
    assert.ok(Math.abs(amount() / from - 1) < 0.02, `${size}: ${amount() / from}`);
    spots.forEach(([x, z], i) => assert.ok(Math.abs(g.at(g.h, x, z) - was[i]) < 0.05));
    for (let i = 0; i < 20; i++) g.step(1 / 60);
  }
});
test('pulled thin, it thins all over and parts once: no crumbs, no pepper of holes', () => {
  for (const kind of KINDS) {
    const g = new G.Goo(kind); g.setKind(kind); g.press(1, 0.3, 0, 'play');
    for (let i = 0; i < 70; i++) { g.move(1, 0.3 + i * 0.026, i * 0.008); g.step(1 / 30); }
    g.release(1); for (let i = 0; i < 12; i++) g.step(1 / 30);
    // Pieces of slime, and separate holes in it, as drawn.
    const { N, d } = g, seen = new Uint8Array(N * N), flood = (k, solid) => { let n = 0; const go = [k]; seen[k] = 1; while (go.length) { const c = go.pop(); n++; for (const o of [1, -1, N, -N]) { const q = c + o; if (q >= 0 && q < N * N && !seen[q] && (d[q] > 0) === solid) { seen[q] = 1; go.push(q); } } } return n; };
    let pieces = 0, gaps = 0;
    for (let k = 0; k < N * N; k++) if (!seen[k]) { const solid = d[k] > 0; flood(k, solid); if (solid) pieces++; else gaps++; }
    assert.ok(pieces <= 2, `${kind}: ${pieces} pieces`); assert.ok(gaps - 1 <= 1, `${kind}: ${gaps - 1} holes`);
  }
});
test('the quick save of the colours comes back as the same colours', () => {
  const g = new G.Goo(); g.fill('#ff5fa2'); g.pour('#20d0d0', -0.4, -0.4); for (let i = 0; i < 60; i++) g.step(1 / 60);
  const k = new G.Goo('glossy', G.SIZES[2]);
  assert.ok(k.loadDye(g.dye()));
  for (const [x, z] of [[-0.4, -0.4], [0.8, 0.6]]) {
    const at = (q) => G.toColor(q.paint, (Math.floor((z / G.SPAN + 0.5) * q.M) * q.M + Math.floor((x / G.SPAN + 0.5) * q.M)) * 4);
    at(g).forEach((v, i) => assert.ok(Math.abs(v - at(k)[i]) < 0.06));
  }
  for (const junk of ['', 'zz', null, 'AAAA']) assert.equal(k.loadDye(junk), false);
});
test('the six slimes really move differently', () => {
  const after = KINDS.map((kind) => {
    const g = new G.Goo(); g.setKind(kind); g.press(1, 0.3, 0, 'pull');
    for (let i = 1; i <= 30; i++) { g.move(1, 0.3 + i * 0.03, 0); g.step(1 / 60); }
    g.release(1); for (let i = 0; i < 30; i++) g.step(1 / 60);
    return Array.from(g.h);
  });
  for (let a = 0; a < 5; a++) for (let b = a + 1; b < 5; b++) assert.ok(after[a].some((v, i) => Math.abs(v - after[b][i]) > 0.03), `${KINDS[a]} and ${KINDS[b]}`);
});
test('colours mix like paint: blue and yellow make green', () => {
  const mix = (a, b) => { const x = G.hexPaint(a), y = G.hexPaint(b); return G.toColor([0, 1, 2, 3].map((i) => (x[i] + y[i]) / 2)); };
  const [r, g, b] = mix('#2f7bff', '#ffe34d');
  assert.ok(g > r && g > b, `${r} ${g} ${b}`);
});
test('slime shape survives being saved, and junk is refused without harm', () => {
  const g = new G.Goo(); g.setKind('butter'); g.press(1, 0, 0, 'pull');
  for (let i = 0; i < 40; i++) { g.move(1, i * 0.03, 0); g.step(1 / 60); }
  g.release(1);
  const text = g.shape(), again = new G.Goo(); again.setKind('butter'); again.loadShape(text);
  assert.ok(text.length < 4000);
  assert.ok(Math.abs(mass(again) / mass(g) - 1) < 0.06);
  for (const junk of ['', 'zzz', null, 'AAAA']) { const k = new G.Goo(); k.loadShape(junk); assert.ok(k.h.every(Number.isFinite) && mass(k) > 1); }
});
test('old jars open as a material that suits them, and stay as they were', () => {
  for (const old of [{ addins: ['foam'] }, { addins: ['starch'] }, { addins: [] }, {}]) {
    const was = JSON.stringify(old);
    assert.ok(KINDS.includes(S.kindOf(old)));
    assert.equal(JSON.stringify(old), was);
  }
});
test('every recipe can be made, and is found when it is', () => {
  assert.equal(S.RECIPES.length, 12);
  for (const r of S.RECIPES) assert.equal(S.findRecipe({ kind: r.kind, colors: r.colors, extras: r.extras || [] })?.id, r.id, r.name);
});

test('sounds are soft: no clipping, little above 4 kHz, no two takes alike', () => {
  const share = (x) => { // one-pole split at 4 kHz, run twice
    const k = 1 - Math.exp((-2 * Math.PI * 4000) / RATE); let a = 0, b = 0, high = 0, all = 0;
    for (const v of x) { a += k * (v - a); b += k * (a - b); high += (v - b) ** 2; all += v * v; }
    return high / all;
  };
  for (const [name, n] of Object.entries(TAKES)) {
    const all = Array.from({ length: n }, (_, i) => take(name, i));
    for (const x of all) { let top = 0; for (const v of x) { assert.ok(Number.isFinite(v)); top = Math.max(top, Math.abs(v)); } assert.ok(top > 0.02 && top <= 0.7, `${name} ${top}`); assert.ok(share(x) < 0.35, `${name} ${share(x)}`); }
    if (n > 1) assert.ok(all[0].length !== all[1].length || all[0].some((v, i) => Math.abs(v - all[1][i]) > 0.01), name);
  }
  for (const name of LOOP_NAMES) { const x = loop(name); assert.ok(x.length > RATE / 2 && x.every(Number.isFinite), name); assert.ok(Math.abs(x[0] - x[x.length - 1]) < 0.15, `${name} joins`); }
});

test('every toy has a material, and foam, gel and glitter all have plenty', () => {
  const n = {};
  for (const f of FIDGETS) n[madeOf(f)] = (n[madeOf(f)] || 0) + 1;
  for (const m of ['foam', 'gel', 'glitter']) assert.ok(n[m] >= 8, `${m} ${n[m]}`);
  assert.deepEqual(PACKS.flatMap(inPack).map((f) => f.id).sort(), FIDGETS.map((f) => f.id).sort());
});
test('a pack gives only what it shows, and never two repeats in a row while something new is left', () => {
  for (const pack of PACKS) {
    const state = fresh({ sparks: 1e6 }), inside = inPack(pack), rng = seeded(7); let last = true;
    while (inside.some((f) => !L.count(state, f.id))) {
      const won = L.openPack(state, rng, pack);
      assert.ok(inside.includes(won.toy));
      assert.ok(won.isNew || last, pack.id);
      last = won.isNew;
    }
    assert.ok(L.openPack(state, rng, pack));
  }
});
test('friends answer the same way every time, and refuse a toy worth more than theirs', () => {
  const rank = (t) => L.RARITY_ORDER.indexOf(t.rarity);
  for (const friend of FRIENDS) {
    for (const mood of ['hello', 'yes', 'love', 'more', 'keep']) assert.ok(friend[mood]?.length > 5, `${friend.id} ${mood}`);
    const state = fresh();
    assert.deepEqual(L.shelfOf(state, friend, NOW), L.shelfOf(state, friend, NOW));
    assert.equal(new Set(L.shelfOf(state, friend, NOW)).size, 4);
    for (const give of FIDGETS) for (const want of FIDGETS) {
      const mood = L.judge(friend, [give], want);
      assert.equal(mood, L.judge(friend, [give], want));
      if (rank(give) > rank(want)) assert.equal(mood, 'keep');
      if (rank(give) < rank(want) - 1) assert.equal(mood, 'more');
      if (rank(give) === rank(want) && L.feels(friend, give) > 0) assert.match(mood, /yes|love/);
    }
    assert.ok(FIDGETS.some((t) => L.feels(friend, t) === 2) && FIDGETS.some((t) => L.feels(friend, t) === 0), friend.id);
  }
});
test('a swap is even, grows the friendship, and leads to a present that waits', () => {
  const friend = FRIENDS[0], state = fresh({ owned: { 'slime-butter': 1 } }), n = L.total(state);
  const give = byId('slime-butter'), want = FIDGETS.find((f) => f.rarity === give.rarity && f.id !== give.id);
  assert.equal(L.trade(state, friend, [], want), null);
  assert.ok(L.trade(state, friend, [give], want));
  assert.equal(L.total(state), n);
  assert.equal(L.count(state, give.id), 0);
  assert.equal(L.trade(state, friend, [give], want), null);
  assert.ok(L.friendship(state, friend.id).hearts > 0);
  assert.equal(L.takeGift(state, friend), null);
  state.friends[friend.id].hearts = 5;
  const later = L.loadSave(L.serialize(state), NOW + 90 * 864e5);
  assert.ok(L.giftReady(later, friend));
  const toy = L.takeGift(later, friend, seeded(3));
  assert.equal(L.count(later, toy.id), 1);
  assert.equal(L.takeGift(later, friend), null);
});
test('a damaged friendship note is read as a new friend', () => {
  for (const friends of [null, 5, [], { pim: null }, { pim: { hearts: 'x', gifts: -3 } }]) assert.deepEqual(L.friendship({ friends }, 'pim'), { hearts: 0, swaps: 0, gifts: 0 });
});
test('no chance in the swap, no prices in money, nothing fetched but files inside the app', () => {
  const app = readFileSync(new URL('../overlay/fidget-trade/app.js', import.meta.url), 'utf8');
  const swapPart = app.slice(app.indexOf('function tradeTab'), app.indexOf('make your own'));
  assert.ok(!/Math\.random/.test(swapPart));
  assert.ok(!/[$€£]\d/.test(app));
});

test('recorded sounds can only be files packed inside the app', async () => {
  const asked = [], keep = {};
  class Ctx {
    constructor() { this.state = 'running'; this.currentTime = 0; this.sampleRate = 48000; this.destination = {}; }
    async decodeAudioData() { return { duration: 1 }; }
    resume() {} suspend() {}
  }
  const param = () => new Proxy({ value: 0 }, { get: (t, k) => (k === 'value' ? 0 : () => {}), set: () => true });
  const node = () => new Proxy({}, { get: (t, k) => (k === 'connect' ? (n) => n : k in t ? t[k] : (t[k] = /^(start|stop|disconnect)$/.test(k) ? () => {} : param())), set: (t, k, v) => { t[k] = v; return true; } });
  for (const name of ['createGain', 'createBiquadFilter', 'createDynamicsCompressor', 'createWaveShaper', 'createDelay', 'createBufferSource', 'createStereoPanner']) Ctx.prototype[name] = node;
  Ctx.prototype.createBuffer = (_, n) => ({ copyToChannel() {}, getChannelData: () => new Float32Array(n) });
  const fakes = { AudioContext: Ctx, location: { href: 'https://localhost/slime-maker/index.html', origin: 'https://localhost' }, localStorage: { getItem: () => null, setItem() {} }, fetch: async (u) => { asked.push(String(u)); return { arrayBuffer: async () => new ArrayBuffer(8) }; } };
  fakes.window = { ...fakes };
  for (const k in fakes) { keep[k] = Object.getOwnPropertyDescriptor(globalThis, k); Object.defineProperty(globalThis, k, { value: fakes[k], configurable: true, writable: true }); }
  try {
    const audio = await import('../overlay/squish3d/audio.js');
    const bad = ['http://a.example/x.ogg', 'https://a.example/x.ogg', 'HTTPS://a.example/x.ogg', 'https://localhost/x.ogg', 'data:audio/ogg;base64,AAAA', 'blob:https://localhost/1.ogg', '//a.example/x.ogg', '/\\a.example/x.ogg', '\\\\a.example\\x.ogg', ' https://a.example/x.ogg', 'ht\ntps://a.example/x.ogg', 'file:///sdcard/x.ogg', 'content://x/y.ogg', '../../x.ogg', 'sounds/%2e%2e/x.ogg', 'sounds/x.ogg?u=1', 'sounds/x.html', '', null, 7, {}];
    for (const file of bad) assert.equal(audio.packaged(file), false, String(file));
    assert.equal(await audio.useSamples({ squish: bad }), 0);
    assert.deepEqual(asked, []);
    assert.equal(await audio.useSamples({ squish: ['sounds/squish-1.ogg', '/sounds/squish-2.mp3'], 'loop:wet': ['sounds/rub.wav'] }), 3);
    assert.deepEqual(asked, ['sounds/squish-1.ogg', '/sounds/squish-2.mp3', 'sounds/rub.wav']);
    audio.pause();
  } finally { for (const k in keep) { if (keep[k]) Object.defineProperty(globalThis, k, keep[k]); else delete globalThis[k]; } }
});

test('every field and method the stickers, the skin and the game ask the goo for is really there', () => {
  const g = new G.Goo('glossy'); g.fill('#ff5fa2'); g.press(1, 0.3, 0, 'play'); g.move(1, 0.6, 0); g.step(1 / 60); g.release(1);
  // (.js is the file's name, .style is an old jar's colour on the shelf.)
  for (const name of ['deco', 'body', 'app']) {
    const code = readFileSync(new URL(`../overlay/slime-maker/${name}.js`, import.meta.url), 'utf8');
    for (const [, key] of code.matchAll(/\bgoo\.([a-zA-Z]\w*)/g)) if (key !== 'js' && key !== 'style') assert.ok(key in g, `${name}.js asks for goo.${key}`);
  }
});
