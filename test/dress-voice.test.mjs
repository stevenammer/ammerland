import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { boot } from './parent-harness.mjs';
const require = createRequire(import.meta.url);
const makeVoice = require('../overlay/dress-to-impress/voice.js');
const W = require('../overlay/dress-to-impress/show.js');
const L = require('../overlay/dress-to-impress/logic.js');

// A page with a voice whose lines end only when the test says so.
function world({ offline = () => true } = {}) {
  const w = { said: [], stops: 0, muted: null, cover: null, paused: false, away: false, timers: [] };
  w.root = {
    localStorage: { getItem: () => w.muted },
    document: { get visibilityState() { return w.away ? 'hidden' : 'visible'; }, documentElement: { hasAttribute: () => w.paused }, getElementById: () => w.cover },
    SpeechSynthesisUtterance: function (text) { this.text = text; },
    speechSynthesis: { speak: (u) => { w.said.push(u); }, cancel: () => { w.stops++; const u = w.said.at(-1); if (u && u.onend) u.onend(); } },
    DeviceSpeech: { offline },
    setTimeout: (fn, ms) => w.timers.push({ fn, ms }), clearTimeout() {},
  };
  w.voice = makeVoice(w.root);
  return w;
}

test('a line is spoken without its pictures, and each character sounds different', () => {
  const w = world();
  assert.equal(w.voice.say('juno', '🥇 The gold crown AND the wings! 👏'), true);
  assert.equal(w.said[0].text, 'The gold crown and the wings!');
  w.voice.say('button', 'Hello');
  assert.notEqual(w.said[0].pitch, w.said[1].pitch);
  assert.equal(new Set([...W.JUDGES, ...W.RIVALS].map((c) => { w.voice.say(c.id, 'Hi'); return w.said.at(-1).pitch; })).size, 9);
});

test('nothing is spoken when muted, covered, away, asked to go back, or without an offline voice', () => {
  for (const change of [{ muted: '1' }, { cover: {} }, { away: true }, { paused: true }]) {
    const w = Object.assign(world(), {}); Object.assign(w, change);
    assert.equal(w.voice.say('juno', 'Hello'), false, JSON.stringify(change));
    assert.equal(w.said.length, 0);
  }
  assert.equal(world({ offline: () => false }).voice.say('juno', 'Hello'), false);
});

test('muting, the time cover, Home or the Back question cut a line off, and the next one never starts', () => {
  for (const change of [{ muted: '1' }, { cover: {} }, { away: true }, { paused: true }]) {
    const w = world();
    w.voice.sayAll([['juno', 'One'], ['plume', 'Two']]);
    w.voice.check();
    assert.equal(w.voice.talking, true);
    Object.assign(w, change); w.voice.check();
    assert.equal(w.voice.talking, false);
    assert.equal(w.stops, 1);
    assert.deepEqual(w.said.map((u) => u.text), ['One']);
  }
});

test('lines follow each other, stop() ends them all, and a voice that never finishes is not waited on forever', () => {
  const w = world();
  w.voice.sayAll([['juno', 'One'], ['plume', 'Two'], ['button', 'Three']]);
  w.said[0].onend();
  assert.equal(w.said.at(-1).text, 'Two');
  w.timers.at(-1).fn();
  assert.equal(w.said.at(-1).text, 'Three');
  w.voice.stop();
  w.said.at(-1).onend();
  assert.equal(w.said.length, 3);
  assert.equal(w.voice.talking, false);
});

test("through the app's own read-aloud, Home silences it", () => {
  const calls = [], device = { speak: (id, text) => { calls.push(text); return true; }, stop: () => calls.push('stop'), offline: () => true };
  const env = boot({ page: '/dress-to-impress/index.html', store: { 'parent.settings': '{"minutes":0}' }, before: (w) => { Object.defineProperty(w, 'speechSynthesis', { configurable: true, get: () => undefined, set() {} }); w.DeviceSpeech = device; } });
  const voice = makeVoice(env.window);
  assert.equal(voice.say('wren', 'I made the pockets extra deep.'), true);
  assert.deepEqual(calls, ['I made the pockets extra deep.']);
  env.show(false);
  assert.equal(calls.at(-1), 'stop');
  assert.equal(voice.say('wren', 'Again'), false);
});

test('every line the judges can say is short enough to listen to', () => {
  let seed = 3; const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const { voice } = world();
  for (let i = 0; i < 300; i++) for (const c of W.judge(L.surprise('girl', random), 'Beach Day').cards) { const said = voice.words(c.line); assert.ok(said.length > 5 && said.length < 110 && !/[^\x20-\x7e]/.test(said), said); }
});
