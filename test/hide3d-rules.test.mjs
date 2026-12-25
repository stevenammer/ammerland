import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import * as R from '../overlay/hide3d/rules.js';

const hex = fc.integer({ min: 0, max: 0xffffff }).map((n) => '#' + n.toString(16).padStart(6, '0'));
const pat = fc.constantFrom('plain', 'stripes', 'dots', 'checks', 'stars', 'waves');
const look = fc.record({ c1: hex, c2: hex, pat });
const info = fc.record({ n: fc.integer({ min: 1, max: 60 }), covered: fc.integer({ min: 0, max: 30 }), look })
  .map(({ n, covered, look }) => ({ looks: [{ n, look }], covered, total: n + covered }));
const level = fc.integer({ min: 0, max: 5 });
const score = fc.integer({ min: 0, max: 100 });
const prop = (arb, fn) => fc.assert(fc.property(...arb, fn), { numRuns: 400 });
const one = (l) => ({ looks: [{ n: 10, look: l }], covered: 0, total: 10 });

test('lab and alike match known values', () => {
  const near = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 0.05, `${a} vs ${b}`));
  near(R.lab('#ffffff'), [100, 0, 0]);
  near(R.lab('#000000'), [0, 0, 0]);
  near(R.lab('#ff0000'), [53.24, 80.09, 67.2]);
  near(R.lab('#00ff00'), [87.73, -86.18, 83.18]);
  near(R.lab('#0000ff'), [32.3, 79.19, -107.86]);
  near(R.lab('#808080'), [53.59, 0, 0]);
  near(R.lab('#0a0a0a'), [2.74, 0, 0]); // the straight-line part of both curves
  // partial likeness follows the documented ramp: full at distance 7, gone at 55
  const d = Math.abs(R.lab('#808080')[0] - R.lab('#a0a0a0')[0]);
  assert.ok(Math.abs(R.alike('#808080', '#a0a0a0') - (1 - (d - 7) / 48)) < 1e-3);
});
test('alike is symmetric, bounded and full for the same color', () => {
  prop([hex, hex], (a, b) => {
    const v = R.alike(a, b);
    assert.ok(v >= 0 && v <= 1);
    assert.equal(v, R.alike(b, a));
    assert.equal(R.alike(a, a), 1);
  });
  assert.equal(R.alike('#000000', '#ffffff'), 0);
});

test('what Dab sits on', () => {
  assert.equal(R.kindOf(0, 2), 'wall');
  assert.equal(R.kindOf(0.59, 0), 'wall');
  assert.equal(R.kindOf(0.6, 0.149), 'floor');
  assert.equal(R.kindOf(1, 0.15), 'top');
  assert.deepEqual(R.BEST_POSE, { wall: ['stretch', 'star'], floor: ['squish', 'star'], top: ['ball', 'squish'] });
});

test('score stays a whole number from 0 to 100', () => {
  prop([look, info, fc.boolean()], (me, i, posed) => {
    const s = R.blendScore(me, i, posed);
    assert.ok(Number.isInteger(s) && s >= 0 && s <= 100);
  });
  assert.equal(R.blendScore({ c1: '#000000', c2: '#000000', pat: 'plain' }, { looks: [], covered: 0, total: 0 }, true), 0);
});
test('an exact copy with the right pose scores 100, the wrong pose 93', () => {
  prop([look], (l) => {
    // two colors swapped onto themselves still count as the straight match
    assert.equal(R.blendScore(l, one(l), true), 100);
    assert.equal(R.blendScore(l, one(l), false), 93);
  });
});
test('right pose never scores lower; matching pattern never scores lower', () => {
  prop([look, info], (me, i) => {
    assert.ok(R.blendScore(me, i, true) >= R.blendScore(me, i, false));
    const same = { ...me, pat: i.looks[0].look.pat };
    assert.ok(R.blendScore(same, i, true) >= R.blendScore(me, i, true));
  });
});
test('exact numbers for part matches', () => {
  const wall = { c1: '#000000', c2: '#ffffff', pat: 'stripes' };
  // color 1, pattern wrong
  assert.equal(R.blendScore({ ...wall, pat: 'dots' }, one(wall), true), 78);
  assert.equal(R.blendScore({ ...wall, pat: 'plain' }, one(wall), true), 82);
  assert.equal(R.blendScore({ ...wall, pat: 'dots' }, one({ ...wall, pat: 'plain' }), true), 82);
  // swapped colors count 85% of half each
  assert.equal(R.blendScore({ c1: '#ffffff', c2: '#000000', pat: 'stripes' }, one(wall), true), 90);
  // main color right, second wrong: 0.7
  assert.equal(R.blendScore({ c1: '#000000', c2: '#ff0000', pat: 'stripes' }, one(wall), true), 80);
  // second color right, main wrong
  assert.equal(R.blendScore({ c1: '#ff0000', c2: '#ffffff', pat: 'stripes' }, one(wall), true), 35);
  // swapped with only one of the pair right
  assert.equal(R.blendScore({ c1: '#ffffff', c2: '#ff0000', pat: 'stripes' }, one(wall), true), 50);
  assert.equal(R.blendScore({ c1: '#ff0000', c2: '#000000', pat: 'stripes' }, one(wall), true), 50);
  // no color match: pattern and pose are worth nothing
  assert.equal(R.blendScore({ c1: '#ff0000', c2: '#ff0000', pat: 'stripes' }, one(wall), true), 0);
});
test('covered samples count as hidden and two looks are weighted', () => {
  const me = { c1: '#000000', c2: '#000000', pat: 'plain' }, white = { c1: '#ffffff', c2: '#ffffff', pat: 'plain' };
  assert.equal(R.blendScore(me, { looks: [], covered: 10, total: 10 }, true), 100);
  assert.equal(R.blendScore(me, { looks: [{ n: 5, look: white }], covered: 5, total: 10 }, true), 59);
  assert.equal(R.blendScore(me, { looks: [{ n: 5, look: me }, { n: 5, look: white }], covered: 0, total: 10 }, true), 59);
});

test('seek stars', () => {
  assert.equal(R.seekStars(4, 4, 38, 75), 3);
  assert.equal(R.seekStars(4, 4, 37.5, 75), 2);
  assert.equal(R.seekStars(2, 4, 0, 75), 1);
  assert.equal(R.seekStars(1, 4, 0, 75), 0);
  assert.equal(R.seekStars(1, 3, 0, 75), 0);
  assert.equal(R.seekStars(2, 3, 0, 75), 1);
});
test('seek gets harder by level and replay', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((l) => R.seekCount(l, 0)), [3, 3, 4, 4, 5, 5]);
  assert.equal(R.seekCount(0, 1), 4);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((l) => R.seekOffset(l, 0)), [0.095, 0.085, 0.075, 0.065, 0.055, 0.045]);
  assert.equal(R.seekOffset(0, 1), 0.095 * 0.85);
});

const round = (o) => R.hideStickers({ found: false, score: 50, stars: 1, pat: 'plain', pose: 'stand', kind: 'wall', room: 'studio', moves: 0, ...o });
test('stickers are earned only for what happened', () => {
  assert.deepEqual(round({}), ['first', 'vanish']);
  assert.deepEqual(round({ found: true }), ['first']);
  assert.deepEqual(round({ found: true, pat: 'dots', pose: 'ball', kind: 'floor', room: 'theater', moves: 5 }), ['first']);
  assert.ok(round({ stars: 3 }).includes('three'));
  assert.ok(!round({ stars: 2, pat: 'stripes' }).includes('stripe'));
  assert.ok(round({ stars: 3, pat: 'stripes' }).includes('stripe'));
  assert.ok(round({ stars: 3, pat: 'dots' }).includes('dot'));
  assert.ok(!round({ stars: 2, pat: 'dots' }).includes('dot'));
  assert.ok(!round({ stars: 3, pat: 'checks' }).some((k) => k === 'stripe' || k === 'dot'));
  assert.ok(round({ score: 95 }).includes('color') && !round({ score: 94 }).includes('color'));
  assert.ok(round({ score: 90 }).includes('cape') && !round({ score: 89 }).includes('cape'));
  assert.ok(round({ kind: 'floor' }).includes('nose'));
  assert.ok(round({ room: 'theater' }).includes('moon'));
  assert.ok(round({ pat: 'waves' }).includes('ghost'));
  assert.ok(round({ pose: 'ball' }).includes('pocket') && round({ pose: 'squish' }).includes('pocket'));
  assert.ok(round({ moves: 2 }).includes('trail') && !round({ moves: 1 }).includes('trail'));
});
test('seek and medal stickers', () => {
  assert.deepEqual(R.seekStickers(2, 4, 1), ['first']);
  assert.deepEqual(R.seekStickers(4, 4, 2), ['first', 'eagle']);
  assert.deepEqual(R.seekStickers(4, 4, 3), ['first', 'eagle', 'quick']);
  assert.deepEqual(R.medalStickers([1, 1, 1]), ['legend']);
  assert.deepEqual(R.medalStickers([3, 3, 3]), ['legend', 'hall']);
  assert.deepEqual(R.medalStickers([3, 0, 3]), []);
  assert.deepEqual(R.medalStickers([3, 2, 3]), ['legend']);
});
test('one quest a day, all four in turn, steady through the day', () => {
  assert.deepEqual(R.QUESTS.map((q) => [q.key, q.name, q.goal]), [
    ['cape', 'Chameleon Cape', 'Hardly be seen at all'], ['ghost', 'Polka Dot Ghost', 'Win wearing a pattern'],
    ['pocket', 'Pocket Portal', 'Win as Flat or Ball'], ['trail', 'Trickster Trail', 'Creep twice in the hunt, then win']]);
  const days = [0, 1, 2, 3].map((d) => R.questFor(new Date(2027, 0, 1 + d, 12)).key);
  assert.equal(new Set(days).size, 4);
  for (let d = 1; d < 9; d++) assert.equal(R.questFor(new Date(2027, 0, d, 0, 1)), R.questFor(new Date(2027, 0, d, 23, 59)));
});

test('damaged saves become a clean save', () => {
  const empty = { hide: {}, two: {}, won: {}, seek: {}, seekPlays: {}, taught: false, stickers: [] };
  for (const raw of [null, '', 'x', 'null', '7', '[]', '"a"', '{"stickers":null,"hide":null,"seek":[],"seekPlays":"y"}', '{"stickers":{}}', '{"hide":[1]}']) {
    assert.deepEqual(R.cleanSave(raw), empty, String(raw));
  }
  assert.deepEqual(R.cleanSave('{"hide":{"a":4,"b":-1,"c":2.5,"d":"3","e":0},"seek":{"a":3},"seekPlays":{"a":5000},"stickers":["x","x",4,null,"y"],"junk":1}'),
    { hide: { a: 3, e: 0 }, two: {}, won: {}, seek: { a: 3 }, seekPlays: { a: 999 }, taught: false, stickers: ['x', 'y'] });
  fc.assert(fc.property(fc.json(), (raw) => {
    const s = R.cleanSave(raw);
    assert.ok(Array.isArray(s.stickers));
    for (const part of [s.hide, s.seek]) assert.ok(Object.values(part).every((n) => n >= 0 && n <= 3));
  }));
});
test('three quick misses earn a short rest', () => {
  assert.deepEqual(R.missRest([], 5), { recent: [5], rest: 0 });
  assert.deepEqual(R.missRest([4], 5), { recent: [4, 5], rest: 0 });
  assert.deepEqual(R.missRest([4, 4.5], 5), { recent: [], rest: 1.5 });
  assert.deepEqual(R.missRest([3, 4.5], 5), { recent: [4.5, 5], rest: 0 });
  assert.deepEqual(R.missRest([1, 2], 5), { recent: [5], rest: 0 });
});

test('the lesson flag survives only as a real true', () => {
  assert.equal(R.cleanSave('{"taught":true}').taught, true);
  assert.equal(R.cleanSave('{"taught":"yes"}').taught, false);
});
test('the hint names the one thing most worth changing', () => {
  const behind = { c1: '#e8484f', c2: '#fdf6ec', pat: 'dots' };
  assert.equal(R.blendHint({ c1: '#3f86e8', c2: '#fdf6ec', pat: 'dots' }, one(behind), true), 'color');
  assert.equal(R.blendHint({ ...behind, pat: 'checks' }, one(behind), true), 'pattern');
  assert.equal(R.blendHint(behind, one(behind), false), 'pose');
  assert.equal(R.blendHint(behind, one(behind), true), null);
  prop([look, look], (a, b) => { if (R.blendScore(a, one(b), true) < 45) assert.notEqual(R.blendHint(a, one(b), true), null); });
});

test('twelve rounds, each with its own prize and win line', () => {
  assert.equal(R.ROUNDS.length, 12);
  assert.equal(new Set(R.ROUNDS.map((r) => r.prize)).size, 12);
  assert.ok(R.ROUNDS.every((r) => r.win.length > 10));
  assert.deepEqual([R.roundNo(0, 0), R.roundNo(5, 0), R.roundNo(0, 1), R.roundNo(5, 1)], [1, 6, 7, 12]);
  assert.deepEqual(R.cleanSave('{"two":{"a":9}}').two, { a: 3 });
});
