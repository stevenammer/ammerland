import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { boot } from './parent-harness.mjs';

const require = createRequire(import.meta.url);
const { phase, due, clean, KEY, SLOTS } = require('../overlay/xmas/xmas.js');
const src = (p) => readFileSync(new URL('../overlay/' + p, import.meta.url), 'utf8');
const at = (...a) => new Date(...a);
const none = clean(null);

test('hidden until Dec 25, live through Dec 31', () => {
  assert.equal(phase(at(2026, 11, 24, 23, 59, 59, 999), none), 'hidden');
  assert.equal(phase(at(2026, 11, 25, 0, 0, 0), none), 'live');
  assert.equal(phase(at(2026, 11, 31, 23, 59, 59), none), 'live');
  assert.equal(phase(at(2027, 0, 1), none), 'hidden');
  assert.equal(phase(at(2027, 6, 4), none), 'hidden');
});
test('a tablet clock that is wrong shows nothing', () => {
  for (const now of [at(1970, 0, 1), at(1970, 11, 25), at(2025, 11, 25), at(NaN)]) assert.equal(phase(now, none), 'hidden', String(now));
});
test('it opens by itself once, and again only the next Christmas', () => {
  const now = at(2026, 11, 25, 7);
  assert.equal(due(now, none), true);
  const seen = { ...none, seen: 2026 };
  assert.equal(due(now, seen), false);
  assert.equal(due(at(2026, 11, 31), seen), false);
  assert.equal(due(at(2027, 11, 24), seen), false);
  assert.equal(due(at(2027, 11, 25), seen), true);
});
test('the tree stays afterwards, but a clock moved back before Christmas hides it', () => {
  const seen = { ...none, seen: 2026 };
  assert.equal(phase(at(2027, 0, 1), seen), 'after');
  assert.equal(phase(at(2027, 11, 1), seen), 'after');
  assert.equal(phase(at(2026, 11, 24), seen), 'hidden');
  assert.equal(phase(at(2026, 0, 1), seen), 'hidden');
});
test('a damaged or hostile save reads as a fresh start', () => {
  for (const raw of [null, '', '{', 'null', '7', '"x"', '[]', '{"tree":"full","seen":"soon"}']) {
    const s = clean(raw);
    assert.equal(s.seen, 0, raw);
    assert.equal(s.tree.length, SLOTS);
    assert.ok(s.tree.every((t) => t === null));
  }
  const kept = clean('{"seen":2026,"opened":2026,"star":true,"snow":true,"tree":["red",5,null,"bell"]}');
  assert.deepEqual([kept.seen, kept.star, kept.snow, kept.tree.slice(0, 4)], [2026, true, true, ['red', null, null, 'bell']]);
});

// ---------- the real scripts in a fake browser, with a clock only the test can set ----------
const HOME = '<body><header><button id="buddy"></button><div class="who"></div><button id="mute">x</button></header><a class="t" href="/reading/index.html">r</a></body>';
const DEC = (d, h = 9) => at(2026, 11, d, h).getTime();
function home({ start = DEC(25), store = {}, session = {}, visible = true } = {}) {
  const env = boot({ page: '/index.html', html: HOME, store, session, start, visible });
  const w = env.window;
  w.HTMLCanvasElement.prototype.getContext = () => null;
  w.matchMedia = () => ({ matches: false });
  env.audio = [];
  w.AudioContext = class {
    constructor() { this.state = 'running'; this.currentTime = 0; this.destination = {}; env.audio.push(this); }
    resume() { this.state = 'running'; return Promise.resolve(); }
    suspend() { this.state = 'suspended'; return Promise.resolve(); }
    close() { this.state = 'closed'; return Promise.resolve(); }
    createOscillator() { return { frequency: {}, connect: (g) => g, start() {}, stop() {} }; }
    createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: (d) => d }; }
  };
  w.ART_CHAMELEON = '<svg></svg>';
  w.WOW = { bits() {}, sound: { win() {} }, setMuted: (v) => w.localStorage.setItem('wow.muted', v ? '1' : '0') };
  env.doc.getElementById('mute').onclick = () => w.WOW.setMuted(w.localStorage.getItem('wow.muted') !== '1');
  // jsdom loads no files, so each one the page asks for is run by hand, in order.
  const loaded = new Set();
  env.load = () => {
    for (const el of env.doc.querySelectorAll('link[href^="/xmas/"],script[src^="/xmas/"]')) {
      const url = el.getAttribute('href') || el.getAttribute('src');
      if (loaded.has(url)) continue;
      loaded.add(url);
      if (url.endsWith('.js')) w.eval(src(url.slice(1)));
      el.onload();
    }
    for (const el of env.doc.querySelectorAll('script[src^="/xmas/"]')) if (!loaded.has(el.getAttribute('src'))) env.load();
    return [...loaded];
  };
  w.eval(src('xmas/xmas.js'));
  env.load();
  env.show_ = () => env.doc.getElementById('xmas-show');
  env.click = (sel) => env.doc.querySelector(sel).dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  env.state = () => JSON.parse(env.get(KEY));
  env.clockNow = () => w.performance.now();
  env.unwrap = () => { for (let i = 0; i < 5; i++) { env.pass(1); env.click('.xm-present'); } };
  env.mutations = () => new Promise((r) => setTimeout(r, 0));
  return env;
}

test('Dec 24: nothing on the home screen, nothing loaded, nothing saved', () => {
  const env = home({ start: DEC(24, 23) });
  const before = env.doc.body.innerHTML;
  env.pass(30);
  assert.deepEqual(env.load(), []);
  assert.equal(env.doc.body.innerHTML, before);
  assert.equal(env.get(KEY), null);
});
test('midnight passing with home on screen brings it out', () => {
  const env = home({ start: DEC(25, 0) - 5000 });
  assert.equal(env.show_(), null);
  env.pass(8); env.load(); env.pass(2);
  assert.ok(env.show_());
});
test('Dec 25: opens once, and the next visit to home stays quiet', () => {
  const env = home();
  assert.ok(env.show_());
  env.click('.xm-skip');
  env.pass(10);
  assert.equal(env.show_(), null);
  const again = home({ store: { [KEY]: env.get(KEY) }, start: DEC(26) });
  assert.equal(again.show_(), null);
  assert.ok(again.doc.querySelector('.xm-waiting'), 'the unopened present waits on home');
  again.click('.xm-waiting');
  assert.ok(again.show_());
});
test('if the save could not be written, the session still remembers it was shown', () => {
  assert.equal(home({ session: { [KEY]: JSON.stringify({ seen: 2026 }) } }).show_(), null);
});
test('five taps unwrap it, the tree keeps her ornaments, and only one key is written', () => {
  const env = home();
  const keys = () => Object.keys(env.window.localStorage).sort();
  const before = keys().filter((k) => k !== KEY);
  env.unwrap();
  assert.equal(env.state().opened, 2026);
  env.window.XMAS.open('tree');
  env.click('.xm-skip');
  env.click('.xm-home-tree');
  env.click('.xm-pick');
  env.click('.xm-wanted');
  assert.equal(env.state().tree.filter(Boolean).length, 1);
  assert.equal(env.state().star, true);
  env.click('.xm-hung');
  assert.equal(env.state().tree.filter(Boolean).length, 0);
  for (let i = 0; i < SLOTS + 3; i++) env.click('.xm-pick');
  assert.equal(env.state().tree.filter(Boolean).length, SLOTS);
  env.click('.xm-done');
  env.click('.xm-done');
  assert.equal(env.show_(), null);
  assert.deepEqual(keys().filter((k) => k !== KEY), before);
  assert.ok(env.doc.querySelector('.xm-homehat'));
  env.click('.xm-globe');
  assert.equal(env.state().snow, true);
  env.click('.xm-bauble');
  assert.ok(env.doc.querySelector('.xm-present'), 'replay starts from the present again');
});
test('a flurry of taps counts once', () => {
  const env = home();
  env.pass(1);
  for (let i = 0; i < 20; i++) env.click('.xm-present');
  assert.equal(env.doc.querySelectorAll('.xm-dots .lit').length, 1);
});
test('muted stays silent, and the mute button works from inside', () => {
  const env = home({ store: { 'wow.muted': '1' } });
  assert.equal(env.audio.length, 0);
  env.click('.xm-mute');
  assert.equal(env.audio.at(-1).state, 'running');
  env.click('.xm-mute');
  assert.equal(env.audio.at(-1).state, 'closed');
});
test('a hidden page, the Back question and leaving all stop the music', async () => {
  const env = home();
  const ctx = env.audio.at(-1);
  env.show(false);
  assert.equal(ctx.state, 'suspended');
  env.show(true);
  assert.equal(ctx.state, 'running');
  env.doc.documentElement.setAttribute('data-paused', '');
  await env.mutations();
  assert.equal(ctx.state, 'suspended');
  env.doc.documentElement.removeAttribute('data-paused');
  await env.mutations();
  assert.equal(ctx.state, 'running');
  env.click('.xm-skip');
  assert.equal(ctx.state, 'closed');
});
test('the grown-ups cover wins: it does not open under it, and goes quiet if it arrives', async () => {
  const locked = home({ store: { 'parent.pin': 'h', 'parent.settings': '{"from":10}' } });
  assert.equal(locked.show_(), null);
  assert.equal(locked.get(KEY), null, 'not used up while locked');
  locked.pass(2 * 3600);
  assert.ok(locked.show_());

  const env = home({ store: { 'parent.pin': 'h', 'parent.settings': '{"minutes":1}' } });
  const ctx = env.audio.at(-1);
  env.pass(65);
  await env.mutations();
  assert.ok(env.cover());
  assert.equal(env.doc.body.inert, true);
  assert.equal(ctx.state, 'suspended');
});
test('children have no switch for the date: the app reads only the tablet clock', () => {
  for (const file of ['xmas/xmas.js', 'xmas/show.js', 'xmas/art.js', 'xmas/music.js']) {
    assert.doesNotMatch(src(file), /location\.(search|hash)|URLSearchParams|testDate|__xmas/i, file);
  }
});
test('the home page loads only the small gate, and no other page loads any of it', () => {
  assert.match(src('index.html'), /<script src="\/xmas\/xmas\.js"><\/script>/);
  for (const file of ['shared/home.js', 'shared/parent.js']) assert.doesNotMatch(src(file), /xmas/i);
});
test('every carol fills its bars exactly and no file is fetched for sound', () => {
  const env = home();
  const M = env.window.XMAS.music;
  for (const [name, t] of Object.entries(M.tunes)) {
    const beats = t.lead.reduce((n, [, len]) => n + Number(len), 0);
    assert.equal(beats, t.bass.length * t.bar + (name === 'wish' ? 1 : 0), name);
    for (const note of [...t.lead.map((n) => n[0]), ...t.bass]) assert.ok(M.hz(note) > 100 && M.hz(note) < 1000, note);
  }
  assert.doesNotMatch(src('xmas/music.js'), /fetch\(|new Audio\(|\.(mp3|ogg|wav)/);
  assert.ok(!existsSync(new URL('../overlay/xmas/audio', import.meta.url)));
});
