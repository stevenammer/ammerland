import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { boot } from './parent-harness.mjs';
const require = createRequire(import.meta.url);
const V = require('../overlay/shared/voice-player.js');
const settle = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); await new Promise((r) => setImmediate(r)); };

const LIST = { packs: ['t-0.bin'], lines: {
  'Up went the kite.': { reader: [0, 0, 4, 1200, [0, 200, 400, 600]] }, 'Whee!': { reader: [0, 4, 4, 500] }, blue: { reader: [0, 8, 4, 400] },
  'Got you!': { owl: [0, 12, 4, 400], cat: [0, 16, 4, 400] }, 'Woof!': { dog: [0, 20, 4, 300] },
} };
// The real parent script, the tablet's own voice, and a sound system that records what is audible.
async function world({ store = {}, list = LIST, started = true } = {}) {
  const w = { playing: new Set(), played: [], device: [], stops: 0, clock: 0 };
  const env = boot({ page: '/reading/stories.html', store: { 'parent.settings': '{"minutes":0}', ...store }, before(win) {
    Object.defineProperty(win, 'speechSynthesis', { configurable: true, get: () => undefined, set() {} });
    win.DeviceSpeech = { speak: (id, text) => { w.device.push(text); w.id = id; w.talking = true; return true; }, stop: () => { w.stops++; w.talking = false; }, offline: () => true };
    win.AudioContext = class {
      constructor() { this.state = started ? 'running' : 'suspended'; this.destination = {}; w.ctx = this; }
      get currentTime() { return w.clock; }
      async resume() { if (started) this.state = 'running'; } suspend() { this.state = 'suspended'; }
      async decodeAudioData(b) { return { bytes: b.byteLength, from: new Uint8Array(b)[0] }; }
      createBufferSource() { const s = { connect() {}, disconnect() {}, start() { w.playing.add(s); w.played.push(s.buffer.from); }, stop() { w.playing.delete(s); }, finish() { w.playing.delete(s); if (s.onended) s.onended(); } }; return s; }
    };
    win.fetch = async (url) => (url.endsWith('.json') ? { ok: true, json: async () => list } : { ok: true, arrayBuffer: async () => Uint8Array.from({ length: 24 }, (_, i) => i).buffer });
  } });
  env.window.eval(readFileSync(new URL('../overlay/shared/voice-player.js', import.meta.url), 'utf8'));
  await env.window.KidVoice.load();
  w.env = env; w.win = env.window;
  w.say = async (text, who) => { const u = new w.win.SpeechSynthesisUtterance(text); w.heard = u.heard = []; u.who = who; for (const k of ['start', 'end', 'boundary']) u['on' + k] = (e) => u.heard.push(k === 'boundary' ? text.slice(e.charIndex, e.charIndex + e.charLength) : k); w.win.speechSynthesis.speak(u); await settle(); return u; };
  return w;
}

test('a recorded line plays the recording; any other line goes to the tablet voice', async () => {
  const w = await world();
  await w.say(' Up went  the kite. 🪁');
  assert.deepEqual([w.played, w.device], [[0], []]);
  [...w.playing][0].finish(); await settle();
  assert.deepEqual(w.heard, ['start', 'end']);
  await w.say('Something she made up.');
  assert.deepEqual(w.device, ['Something she made up.']);
  w.win.__spoken(w.id);
  assert.deepEqual(w.heard, ['start', 'end']);
});

test('words light up when they are said, counted in the text as it was given', async () => {
  const w = await world(), u = await w.say('Up  went the 🪁 kite.');
  for (const at of [0.01, 0.21, 0.41, 0.61]) { w.clock = at; w.env.pass(0.04); }
  assert.deepEqual(u.heard, ['start', 'Up', 'went', 'the', 'kite.']);
});

test('several recorded sentences in one go follow each other; one missing sentence sends the whole line to the tablet', async () => {
  const w = await world();
  await w.say('Up went the kite. Whee!');
  [...w.playing][0].finish(); await settle();
  assert.deepEqual(w.played, [0, 4]);
  await w.say('hold'); w.win.speechSynthesis.cancel();
  await w.say('Up went the kite. Nope!');
  assert.deepEqual(w.device, ['Up went the kite. Nope!']);
});

test('characters: the asked-for voice, or the only one there is, never a wrong one', async () => {
  const w = await world();
  await w.say('Got you!', 'cat'); w.win.speechSynthesis.cancel();
  await w.say('Woof!'); w.win.speechSynthesis.cancel();
  assert.deepEqual(w.played, [16, 20]);
  await w.say('Got you!');
  assert.deepEqual(w.device, ['Got you!']);
  await w.say('Blue!');
});

test('never two voices: lines wait their turn, and a new line after cancel replaces the old one', async () => {
  const w = await world();
  await w.say('Whee!'); await w.say('Not recorded.');
  assert.equal(w.playing.size, 1); assert.equal(w.device.length, 0);
  [...w.playing][0].finish(); await settle();
  assert.equal(w.playing.size, 0); assert.equal(w.talking, true);
  const next = w.say('Whee!'); await next;
  assert.equal(w.playing.size, 0);
  w.win.speechSynthesis.cancel(); assert.equal(w.talking, false);
  // Cancelled while the recording was still being read from storage.
  w.win.speechSynthesis.speak(Object.assign(new w.win.SpeechSynthesisUtterance('Whee!')));
  w.win.speechSynthesis.cancel(); await settle();
  assert.equal(w.playing.size, 0);
});

test('Home, screen off, the Back question, the time limit and leaving stop a recording at once, and nothing follows it', async () => {
  const ways = {
    home: (w) => w.env.show(false),
    back: (w) => w.env.doc.documentElement.setAttribute('data-paused', ''),
    limit: (w) => { const c = w.env.doc.createElement('div'); c.id = 'parent-cover'; w.env.doc.documentElement.append(c); },
    leave: (w) => w.win.dispatchEvent(new w.win.Event('pagehide')),
  };
  for (const [name, go] of Object.entries(ways)) for (const line of ['Whee!', 'Not recorded.']) {
    const w = await world();
    // As the book page does: the next line starts when this one ends.
    const u = await w.say(line);
    u.onend = () => { if (name !== 'leave') w.win.speechSynthesis.speak(new w.win.SpeechSynthesisUtterance('Whee!')); };
    go(w); await settle();
    assert.equal(w.playing.size, 0, `${name} ${line}`);
    assert.ok(!w.talking, `${name} ${line}`);
  }
});

test('mute stops a recording within a moment, and the words still light up in silence', async () => {
  const w = await world();
  await w.say('Whee!');
  w.win.localStorage.setItem('wow.muted', '1'); w.env.pass(0.05);
  assert.equal(w.playing.size, 0);
  await w.say('Whee!'); await w.say('Not recorded.');
  assert.equal(w.playing.size, 0); assert.equal(w.device.length, 0);
  assert.ok(w.win.speechSynthesis.speaking);
});

test('if sound will not start or a recording is broken, the tablet voice reads the line', async () => {
  const w = await world({ started: false });
  await w.say('Whee!'); await new Promise((r) => setTimeout(r, 700)); await settle();
  assert.deepEqual(w.device, ['Whee!']);
  const x = await world();
  await x.say('Whee!'); x.win.speechSynthesis.cancel();
  x.ctx.decodeAudioData = async () => { throw new Error('bad'); };
  await x.say('Whee!');
  assert.deepEqual(x.device, ['Whee!']);
});

test('the packed recordings are whole, fit the limit, and cover every word of the short stories', { skip: !existsSync(new URL('../overlay/voices/stories.json', import.meta.url)) }, () => {
  const dir = new URL('../overlay/voices/', import.meta.url), names = new Set(Object.values(V.GROUPS).flat());
  let total = 0;
  for (const g of names) {
    if (!existsSync(new URL(g + '.json', dir))) continue;
    const m = JSON.parse(readFileSync(new URL(g + '.json', dir), 'utf8')), packs = m.packs.map((p) => readFileSync(new URL(p, dir)));
    total += packs.reduce((n, p) => n + p.length, 0);
    for (const [text, voices] of Object.entries(m.lines)) for (const [p, from, bytes, ms, words] of Object.values(voices)) {
      assert.equal(packs[p].toString('latin1', from, from + 4), 'OggS', text);
      assert.ok(from + bytes <= packs[p].length && ms > 80 && ms < 25000, text);
      if (words) { assert.equal(words.length, text.split(' ').length, text); assert.ok(words.every((t, i) => t <= ms && (!i || t >= words[i - 1])), text); }
    }
  }
  assert.ok(total < 60e6);
  const lines = new Map(Object.entries(JSON.parse(readFileSync(new URL('stories.json', dir), 'utf8')).lines));
  const w = {}; w.window = w;
  for (const f of ['storybook.js', 'story-data.js']) new Function('window', readFileSync(new URL('../overlay/reading/' + f, import.meta.url), 'utf8')).call(w, w);
  // Written after the recordings were made: the tablet's own voice reads these until they are recorded too.
  const later = ['The Hat That Barked', 'Soup for a Snail', 'Pancake Cloud', 'The Library Duck', 'Mr. Buttons Gets a Haircut', 'The Quiet Kazoo Band', 'The Map to Nowhere'];
  const missing = w.SHORT_STORIES.filter((s) => !later.includes(s.title)).flatMap((s) => w.BookReader.sentences(s.text)).filter((s) => !lines.has(V.key(s)));
  assert.deepEqual(missing, []);
});

test('the player splits a line exactly as the recorder did, so whole speeches find their recordings', () => {
  const w = {}; w.window = w;
  new Function('window', readFileSync(new URL('../overlay/reading/storybook.js', import.meta.url), 'utf8')).call(w, w);
  for (const line of ['Mr. Chen climbed up. "Thanks," he said.', 'Aha! …Nobody. Sneaky!', 'I am wide awake. I am… zzz… AWAKE!', 'She said, "You can do it." Then she swam.', 'Dad, Can You...', 'Ah… ah… CHOO! "Whee!"']) {
    assert.deepEqual(V.sentences(V.key(line)), w.BookReader.sentences(line).map(V.key).filter(Boolean), line);
  }
});

test('with the list that ships: a recorded story line plays, and a line with no recording goes to the tablet voice', async () => {
  const list = JSON.parse(readFileSync(new URL('../overlay/voices/stories.json', import.meta.url), 'utf8'));
  const w = await world({ list });
  await w.say('Pip the mouse found a red button by the door. ');
  assert.deepEqual([w.played.length, w.device], [1, []]);
  w.win.speechSynthesis.cancel();
  await w.say('A page she wrote herself.');
  assert.deepEqual([w.played.length, w.device], [1, ['A page she wrote herself.']]);
  // A screen whose list was never recorded.
  const x = await world({ list: { packs: [], lines: {} } });
  await x.say('dinosaur');
  assert.deepEqual([x.played, x.device], [[], ['dinosaur']]);
});
