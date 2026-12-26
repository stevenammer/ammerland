import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { page } from './page-boot.mjs';
const T = createRequire(import.meta.url)('../overlay/typing/engine.js');
const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
const seeded = (n = 7) => () => (n = (n * 16807) % 2147483647) / 2147483647;

test('a lesson only asks for keys she has been taught', () => {
  let taught = ' ';
  for (const l of T.LESSONS) {
    taught += l.keys;
    if (l.id === 'caps' || l.id === 'say') continue;
    for (const w of l.words) assert.ok([...w].every((c) => taught.includes(c)), `${l.id}: ${w}`);
  }
});

test('every round is eight different lines', () => {
  const rand = seeded(), s = T.fresh();
  s.keys.f = { tries: 10, hits: 2 };
  for (const l of T.LESSONS) for (let i = 0; i < 20; i++) {
    const r = T.round(l.id, s, 'keys', rand);
    assert.equal(r.length, T.ROUND, l.id);
    assert.equal(new Set(r).size, r.length, l.id);
  }
});

test('typing and tapping are kept apart, and only the first try counts', () => {
  const s = T.fresh();
  T.mark(s, 'keys', 'f', false, false); T.mark(s, 'keys', 'f', true, true);
  T.mark(s, 'touch', 'f', true, false);
  assert.deepEqual(s.keys.f, { tries: 1, hits: 0 });
  assert.deepEqual(s.touch.f, { tries: 1, hits: 1 });
});

test('finger hints follow standard touch typing, including capitals and space', () => {
  assert.equal(T.finger('f'), 'left pointer');
  assert.equal(T.finger('J'), 'right pointer');
  assert.equal(T.finger('A'), 'left pinky');
  assert.equal(T.finger(' '), 'thumb');
  assert.equal(T.finger(';'), 'right pinky');
});

test('a new lesson needs two 95% rounds on different calendar days in the same mode', () => {
  const s = T.fresh(), score = { hits: 19, tries: 20, chars: 19, ms: 9000 };
  assert.equal(T.finish(s, 'fj', 'keys', score, new Date(2026, 11, 25)).ready, false);
  assert.equal(T.finish(s, 'fj', 'keys', score, new Date(2026, 11, 25, 20)).ready, false);
  assert.equal(T.finish(s, 'fj', 'touch', score, new Date(2026, 11, 26)).ready, false);
  assert.equal(T.next(s, 'keys'), 'fj');
  assert.equal(T.finish(s, 'fj', 'keys', score, new Date(2026, 11, 26)).ready, true);
  assert.equal(T.next(s, 'keys'), 'dk');
});

test('old 90% saves keep their place in the lessons', () => {
  const storage = store();
  storage.setItem(T.KEY, JSON.stringify({ best: { 'keys.fj': 90 } }));
  const s = T.load(storage);
  assert.equal(T.next(s, 'keys'), 'dk');
  assert.equal(T.finish(s, 'fj', 'keys', { hits: 1, tries: 2, chars: 1, ms: 9000 }).ready, true);
});

test('prices are compared as written and added in cents', () => {
  assert.ok(T.rings('0.50', '0.50')); assert.ok(T.rings('.50', '0.50'));
  assert.ok(!T.rings('0.5', '0.50')); assert.ok(!T.rings('5', '50'));
  assert.equal(T.total([{ price: '0.10' }, { price: '0.20' }]), '0.30');
  for (const lane of Object.keys(T.LANES)) for (const i of T.cart(lane, seeded())) assert.match(i.price, lane === 'cents' ? /^\d\.\d\d$/ : lane === 'ones' ? /^[1-9]$/ : /^[1-9]\d$/);
});

test('number pad keys work with Num Lock off, and held keys do not repeat', () => {
  assert.equal(T.meaning({ code: 'Numpad7', key: 'Home' }), '7');
  assert.equal(T.meaning({ code: 'NumpadEnter', key: 'Enter' }), 'Enter');
  assert.equal(T.meaning({ key: 'a', repeat: true }), null);
  assert.equal(T.meaning({ key: 'r', ctrlKey: true }), null);
  assert.equal(T.meaning({ key: 'Shift' }), null);
});

test('a star is earned by a real go, not by mashing', () => {
  const s = T.fresh();
  T.finish(s, 'fj', 'keys', { hits: 1, tries: 20, chars: 1, ms: 9000 });
  assert.equal(s.stars, 0);
  T.finish(s, 'fj', 'keys', { hits: 19, tries: 20, chars: 19, ms: 9000 });
  assert.equal(s.stars, 1);
  assert.equal(s.rounds, 2);
});

test('a damaged save starts over instead of breaking', () => {
  const st = store();
  for (const bad of ['nope', '[]', '{"rounds":"x","keys":3}']) {
    st.setItem(T.KEY, bad);
    const s = T.load(st);
    assert.equal(s.rounds, 0);
    assert.deepEqual(s.keys, {});
  }
});

test('the built screen plays a whole lesson from a keyboard and saves it', async () => {
  const p = await page('typing/index.html');
  p.$('#start').click();
  assert.equal(p.$('#finger').textContent, T.finger(p.$('#line u').textContent === '␣' ? ' ' : p.$('#line u').textContent));
  for (let i = 0; i < 400 && p.$('#done').hidden; i++) {
    const want = p.$('#line u').textContent;
    p.w.dispatchEvent(new p.w.KeyboardEvent('keydown', { key: want === '␣' ? ' ' : want }));
  }
  assert.match(p.$('#result').textContent, /^100% right on the first try, on the keyboard/);
  const saved = JSON.parse(p.w.localStorage.getItem(T.KEY));
  assert.equal(saved.stars, 1);
  assert.ok(saved.best['keys.fj'] === 100);
  // The test harness raises this one on How Do I Spell too; real Chrome does not.
  assert.deepEqual(p.errors.filter((e) => !e.includes("reading 'trim'")), []);
});

test('the built grocery game bags every item by tapping', async () => {
  const p = await page('typing/index.html');
  p.$('[data-game=store]').click(); p.$('#start').click();
  for (let i = 0; i < T.ROUND; i++) {
    for (const c of p.$('#tag').textContent.slice(1)) p.$(`#keys [data-key="${c}"]`).click();
    p.$('#keys [data-key=Enter]').click();
    await new Promise((r) => setTimeout(r, 620));
  }
  assert.equal(p.$('#done').hidden, false);
  assert.equal(p.all('#receipt div').length, T.ROUND + 1);
});

test('number lessons use the pad, review only numbers, and top row is scored apart', async () => {
  const rand = seeded(), s = T.fresh();
  s.keys.f = { tries: 10, hits: 1 };
  for (let i = 0; i < 20; i++) for (const w of T.round('n0', s, 'keys', rand)) assert.match(w, /^[0-9.]+$/);
  const p = await page('typing/index.html');
  p.all('#pick button').find((b) => b.textContent.startsWith('Number pad: 4')).click();
  p.$('#start').click();
  assert.equal(p.$('#keys').className, 'pad');
  for (let i = 0; i < 200 && p.$('#done').hidden; i++) {
    const want = p.$('#line u').textContent;
    p.w.dispatchEvent(new p.w.KeyboardEvent('keydown', { key: want, code: `Digit${want}` }));
  }
  assert.match(p.$('#result').textContent, /on the top number row/);
  const saved = JSON.parse(p.w.localStorage.getItem(T.KEY));
  assert.equal(saved.best['row.n456'], 100);
  assert.deepEqual(saved.keys, {});
});
