// Nova: what she remembers is only ever added to, old saves open as they were, and her lessons are all still there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { Record, readPlay, readRecord, questFor, streak, dayKey, RECORD, FULL } from '../overlay/nova/record.js';
import { TRICKS, thinking, worth } from '../overlay/nova/tricks.js';
import { COATS, EARS, COLLARS, HATS, paint } from '../overlay/nova/coat.js';
import { MESH } from '../overlay/nova/pup-mesh.js';
import { NAMES } from '../overlay/nova/bones.js';
import { POSES } from '../overlay/nova/pup.js';
import { SOUNDS, takesOf } from '../overlay/nova/voice.js';

const D = (() => { const w = {}; new Function('window', readFileSync('www/nova/lessons.js', 'utf8'))(w); return w.NOVA; })();
const store = (first = {}) => { const m = new Map(Object.entries(first)); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; };
const NOON = new Date(2026, 11, 25, 12);
const kinds = { coats: COATS.map((c) => c.id), ears: EARS.map((c) => c.id), collars: COLLARS, hats: HATS.map((h) => h.id), tricks: TRICKS.map((t) => t.id) };

test('a save from the old page opens with everything in it, and nothing is dropped', () => {
  const old = { wins: { sit: 4 }, stickers: ['⭐', '🐾', '🦴'], week: { key: '2026-12-21', done: { sit: [1, 0, 0, 0, 0, 0, 0] } }, points: 17, credited: { 'x|sit|0': 1 }, days: ['2026-12-23', '2026-12-24'], badges: [2], race: { runs: 2, best: 7.5 }, prefs: { fx: 0, sound: 1 }, certName: 'Me', quest: { date: '2026-12-25', ids: ['yes', 'focus', 'sit'], done: ['yes'], bonus: 0 } };
  const s = store({ [RECORD]: JSON.stringify(old) }), r = new Record(D, s, () => NOON);
  for (const k of Object.keys(old)) assert.deepEqual(r.s[k], old[k], k);
  assert.equal(D.RANKS[r.rankIndex()].name, 'Trick Coach');
  r.win('sit');
  const now = JSON.parse(s.getItem(RECORD));
  assert.equal(now.points, 18); assert.equal(now.wins.sit, 5); assert.equal(now.stickers.length, 4); assert.deepEqual(now.badges, [2, 3]);
});
test('a broken save opens as a fresh one', () => {
  for (const text of [null, '', '{"points":', '[]', '7', '{"days":5,"stickers":"x","week":[],"race":null}']) { const r = readRecord(text); assert.equal(r.points, 0); assert.deepEqual(r.days, []); assert.equal(r.race.runs, 0); }
  const p = readPlay('{"coat":"plaid","tricks":{"sit":99,"fly":3},"hearts":-4}', kinds);
  assert.equal(p.coat, 'patch'); assert.equal(p.tricks.sit, FULL); assert.equal(p.tricks.fly, undefined); assert.equal(p.hearts, 0);
});
test('points, stickers and ranks only go up, whatever is tapped', () => {
  const r = new Record(D, store(), () => NOON); let points = 0, stickers = 0, rank = 0;
  const does = [() => r.win('any'), () => r.practice(), () => r.race(9), () => r.quest(r.s.quest.ids[0]), () => r.check('sit', 4), () => r.check('sit', 4), () => r.learned(), () => r.quest(r.s.quest.ids[1]), () => r.quest(r.s.quest.ids[2])];
  for (let i = 0; i < 60; i++) { does[i % does.length](); assert.ok(r.s.points >= points && r.s.stickers.length >= stickers && r.rankIndex() >= rank); points = r.s.points; stickers = r.s.stickers.length; rank = r.rankIndex(); }
  assert.equal(r.s.quest.bonus, 1);
});
test('ticking a day on and off pays once', () => {
  const r = new Record(D, store(), () => NOON); r.check('sit', 2); r.check('sit', 2); r.check('sit', 2); assert.equal(r.s.points, 1);
});
test('a new rank is announced once', () => {
  const said = [], r = new Record(D, store(), () => NOON); r.told = (what, x) => said.push([what, x.name]);
  for (let i = 0; i < 6; i++) r.win('any'); assert.deepEqual(said, [['rank', 'Treat Helper']]);
});
test('the quest is three different things, and past midnight there is a new one', () => {
  for (let d = 1; d < 29; d++) assert.equal(new Set(questFor(new Date(2027, 1, d), D.QUEST_POOL).ids).size, 3);
  let now = NOON; const r = new Record(D, store(), () => now); r.quest(r.s.quest.ids[0]); now = new Date(2026, 11, 26, 8); r.roll(); assert.equal(r.s.quest.date, '2026-12-26'); assert.deepEqual(r.s.quest.done, []);
});
test('days in a row count up to today or yesterday, and a gap says nothing', () => {
  assert.equal(streak(['2026-12-23', '2026-12-24'], NOON), 2); assert.equal(streak(['2026-12-20'], NOON), 0); assert.equal(dayKey(NOON), '2026-12-25');
});
test('a trick is learned by saying Yes, sooner is better, and nothing costs hearts', () => {
  assert.equal(worth(0.4), 2); assert.equal(worth(3), 1); assert.ok(thinking(FULL, 0) < thinking(0, 0));
  for (const t of TRICKS) { assert.ok(POSES[t.pose], t.id); if (t.lesson) assert.ok(D.LESSONS.some((l) => l.id === t.lesson), t.id); }
  assert.equal(new Set(TRICKS.map((t) => t.id)).size, TRICKS.length);
});
test('no guilt: nothing in her yard says she was sick, sad, lost, hungry or missed anyone', () => {
  const words = ['app', 'book', 'tricks', 'record', 'coat', 'props'].map((f) => readFileSync(`overlay/nova/${f}.js`, 'utf8')).join('\n');
  assert.doesNotMatch(words, /\b(missed you|where were you|is hungry|is sad|is lonely|ran away|is sick|come back soon|lost her)\b/i);
  assert.doesNotMatch(words, /(points|hearts|stickers|fetches|meals)\s*(-=|--)/);
});
test('her book still has every feeling, lesson, quest, win, badge and the certificate', () => {
  const book = readFileSync('overlay/nova/book.js', 'utf8');
  for (const part of ['FEELINGS', 'FEELING_EXTRAS', 'WARNINGS', 'BOUNDARIES', 'LESSONS', 'HOMEWORK', 'WEEKLY', 'WINS', 'CLASS3', 'RANKS', 'BADGES', 'QUEST_POOL', 'GROWNUP', 'ifStuck', 'safety', 'window.print']) assert.ok(book.includes(part), part);
});
test('her skin is whole: every corner hangs on real bones and faces use real corners', () => {
  const bytes = (s) => { const b = Buffer.from(s, 'base64'); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
  const who = new Uint8Array(bytes(MESH.who)), much = new Uint8Array(bytes(MESH.much)), index = new Uint16Array(bytes(MESH.index)), pos = new Int16Array(bytes(MESH.pos));
  assert.equal(pos.length, MESH.count * 3); assert.ok(MESH.count < 12000);
  for (let i = 0; i < MESH.count; i++) { let sum = 0; for (let k = 0; k < 4; k++) { sum += much[i * 4 + k]; assert.ok(who[i * 4 + k] < NAMES.length); } assert.equal(sum, 255); }
  for (const i of index) assert.ok(i < MESH.count);
});
test('every coat paints a real colour everywhere', () => {
  const out = new Float32Array(3), fur = new Float32Array(1);
  for (const c of COATS) for (let part = 0; part < 5; part++) for (const [x, y, z] of [[0, 0, 0], [0.2, 1.4, 0.6], [0, 0.6, -0.3], [0, 1.2, -0.7]]) { paint(c, part, x, y, z, 0.3, out, fur, 0); for (const v of out) assert.ok(v >= 0 && v <= 1, c.id); assert.ok(fur[0] >= 0 && fur[0] < 2.5); }
});
test('her voice is real numbers and never too loud', () => {
  for (const name of SOUNDS) for (const o of takesOf(name).slice(0, 1)) assert.ok(o.length > 1000 && o.every((v) => Number.isFinite(v) && Math.abs(v) <= 0.51), name);
});
test('the page asks for nothing outside the app', () => {
  const page = readFileSync('www/nova/index.html', 'utf8'); assert.doesNotMatch(page, /https?:/); assert.ok(page.includes('/shared/rewards.js'));
  for (const f of ['pup', 'yard', 'props', 'book', 'voice', 'icons']) assert.ok(existsSync(`www/nova/${f}.js`));
});
