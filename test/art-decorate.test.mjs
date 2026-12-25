// Her room: old rooms and old job records open as they were, nothing is lost, and furniture doesn't stand inside furniture.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Record, readDecor, settle, foot, spot, unspot, within, RECORD, PLAY, JOBS, SECONDS, START, ROOM } from '../overlay/room/record.js';
import { PIECES, MESS, HOUSE, build, house } from '../overlay/room/furniture.js';

const known = new Set(PIECES.map((p) => p.id)), at = (d, h = 12) => new Date(2026, 11, d, h);
const store = (first = {}) => { const m = new Map(Object.entries(first)); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; };

test('every piece an older room could hold is still here', () => {
  const old = 'bed chair table sofa lamp bookshelf rug desk dresser plant clock mirror beanbag wardrobe nightstand stool picture-frame toy-box teddy ball blocks kite train rocket drum xylophone dollhouse pillow curtain'.split(' ');
  assert.deepEqual([...known].sort(), [...old].sort());
  const v = readDecor(JSON.stringify({ items: old.slice(0, 24).map((id, i) => [id, 10 + i * 3, 50]) }), known);
  assert.equal(v.items.length, 24); assert.deepEqual(v.items[3], ['sofa', 19, 50]);
});
test('a broken or odd room save opens as an empty or clean room, and a first visit has a furnished one', () => {
  assert.equal(readDecor('{"items":[', known).items.length, 0);
  assert.equal(readDecor('{"items":[["nothing",1,1],["bed","x",2],["bed",50,50]]}', known).items.length, 1);
  assert.equal(readDecor('{"items":[]}', known).items.length, 0);
  assert.equal(readDecor(null, known).items.length, START.length);
});
test('job days, stickers and streak from the old page carry on', () => {
  const old = { days: { '2026-12-23': { steps: JOBS.map((j) => j.id), done: true, seconds: 200 } }, stickers: [{ icon: '⭐', day: '2026-12-23' }], streak: 3, lastDone: '2026-12-23' };
  const s = store({ [RECORD]: JSON.stringify(old) }), r = new Record(s, () => at(24)); assert.deepEqual(r.s, old);
  let got; for (const j of JOBS) got = r.tick(j.id);
  assert.ok(got.all && got.sticker); const now = JSON.parse(s.getItem(RECORD)); assert.equal(now.streak, 4); assert.equal(now.stickers.length, 2); assert.equal(r.total(), 2);
  r.tick('bed'); assert.equal(r.tick('bed').sticker, null); assert.equal(r.s.stickers.length, 2);
});
test('the five minutes are kept, and every second practised is counted', () => {
  const s = store(), r = new Record(s, () => at(24)); for (let i = 0; i < 10; i++) assert.equal(r.second(), false);
  assert.equal(new Record(s, () => at(24)).play.left, SECONDS - 10); assert.equal(r.today().seconds, 10);
  for (let i = 0; i < SECONDS - 11; i++) r.second(); assert.equal(r.second(), true); assert.equal(r.play.left, SECONDS);
});
test('a new day brings a fresh pile and keeps the record', () => {
  let day = 24; const r = new Record(store(), () => at(day)); r.tick('trash'); r.play.away.push('sock1'); day = 25; assert.ok(r.roll()); assert.deepEqual(r.play.away, []); assert.deepEqual(r.s.days['2026-12-24'].steps, ['trash']); assert.deepEqual(r.today().steps, []);
});
test('broken job saves open clean', () => { for (const t of ['{', '[]', '{"days":4,"stickers":{},"streak":"x"}']) { const r = new Record(store({ [RECORD]: t, [PLAY]: t }), () => at(24)); assert.equal(r.total(), 0); r.tick('bed'); assert.deepEqual(r.today().steps, ['bed']); } });
test('a thing put down on another one slides clear and stays in the room', () => {
  const [w, d] = foot(1.4, 2.1, 0), bed = { x: -1.6, z: -0.9, w, d }, chair = settle({ x: -1.6, z: -0.8, w: 0.5, d: 0.45 }, [bed]);
  assert.ok(Math.abs(chair.x - bed.x) >= chair.w + bed.w - 0.07 || Math.abs(chair.z - bed.z) >= chair.d + bed.d - 0.07);
  const far = within({ x: 99, z: -99, w: 0.5, d: 0.5 }); assert.ok(far.x <= ROOM.w / 2 && far.z >= -ROOM.d / 2);
});
test('where a thing stands survives being saved', () => { for (const kind of ['floor', 'wall']) { const p = spot(['x', 40, 30], kind); assert.deepEqual(unspot(p.x, kind === 'wall' ? p.y : p.z, kind), [40, 30]); } });
test('every shape is whole and light enough for the tablet', () => {
  for (const m of [...PIECES.map((p) => build(p)), ...MESS.map((p) => build(p)), ...Object.keys(HOUSE).map(house)]) { const a = m.geometry.attributes.position; assert.ok(a.count > 0 && a.count < 36000); assert.ok(a.array.every(Number.isFinite)); }
  for (const j of JOBS) if (j.id !== 'bed') assert.ok(MESS.some((m) => m.job === j.id), j.id);
});
test('the tidy-up screen leads to decorating', () => { assert.match(readFileSync('www/room/index.html', 'utf8'), /href="\/decorate\/index\.html"/); assert.match(readFileSync('www/room/index.html', 'utf8'), /shared\/rewards\.js/); });
