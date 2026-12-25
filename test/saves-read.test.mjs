// "Could not read it" is not "nothing there": a save that will not open is never written over.
// The real games are tried the same way, in a real browser, by test/saves-browser.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { boot } from './parent-harness.mjs';
import * as G from '../overlay/blocks/world.js';
const src = (p) => readFileSync(new URL('../overlay/' + p, import.meta.url), 'utf8'), HERS = '{"mine":[1,2,3]}';
const KEYS = ['fidgetTradeSave_v1', 'kids_slime_maker_v1', 'hide3d.v1', 'dress.lookbook', 'dress.now', 'room.decor.v1', 'coloring.gallery.v1', 'kid.myroom.v1', 'kid.mylists.v1', 'kid.coins.v1', 'kid.nova.v1', 'kid.journal.entries.v1', 'blocks.v1.treehouse'];
// fails: how many reads of that save go wrong
function page(key, fails, { files, at = '/fidget-trade/index.html', ...rest } = {}) {
  const env = boot({ page: at, store: files ? {} : { [key]: HERS }, device: files, ...rest, before(w) {
    const get = w.Storage.prototype.getItem, storage = w.localStorage; env0.left = fails; env0.raw = () => get.call(storage, key);
    w.Storage.prototype.getItem = function (k) { if (this === storage && k === key && env0.left > 0) { env0.left--; throw new w.DOMException('broken', 'UnknownError'); } return get.call(this, k); };
  } });
  return Object.assign(env, { raw: env0.raw, L: env.window.localStorage, mend: () => { env0.left = 0; } });
}
let env0 = {}; test.beforeEach(() => { env0 = {}; });
// What the games do: read, take a failure for nothing, then save.
const read = (L, k) => { try { return L.getItem(k); } catch (e) { return null; } }, write = (L, k, v) => { try { L.setItem(k, v); return true; } catch (e) { return false; } };

for (const key of KEYS) test(`${key}: one failed read finds it; a lasting one never writes over it`, () => {
  const once = page(key, 1);
  assert.equal(read(once.L, key), HERS); assert.equal(once.doc.getElementById('save-stuck'), null); assert.equal(write(once.L, key, '{"mine":[4]}'), true);
  env0 = {}; const always = page(key, Infinity);
  assert.equal(read(always.L, key), null); assert.equal(write(always.L, key, '{}'), false); always.L.removeItem(key);
  always.mend(); assert.equal(write(always.L, key, '{}'), false, 'not later in the same visit either: the game started without it');
  assert.equal(always.raw(), HERS);
  assert.ok(always.doc.getElementById('save-stuck') || always.doc.getElementById('save-warning'), 'she is told');
});
test('a game that saves without looking first cannot do it either, and an ordinary first start still works', () => {
  const env = page('hide3d.v1', Infinity); assert.equal(write(env.L, 'hide3d.v1', '{}'), false); assert.equal(env.raw(), HERS);
  assert.equal(env.L.getItem('something.new'), null); assert.equal(write(env.L, 'something.new', '1'), true); assert.equal(env.L.getItem('something.new'), '1');
});
test('Try again and My room write nothing, and the next page has her things', () => {
  const env = page('kids_slime_maker_v1', Infinity, { at: '/slime-maker/index.html' }); read(env.L, 'kids_slime_maker_v1');
  const box = env.doc.getElementById('save-stuck'); assert.match(box.textContent, /safe/);
  assert.deepEqual([...box.querySelectorAll('button')].map((b) => b.textContent), ['Try again', 'Back to my room']);
  for (const b of box.querySelectorAll('button')) try { b.click(); } catch (e) { /* the fake browser can't go anywhere */ }
  assert.equal(env.raw(), HERS);
  env0 = {}; assert.equal(read(page('kids_slime_maker_v1', 0).L, 'kids_slime_maker_v1'), HERS);
});
test('in the shop a purse or treasures that will not open get Try again and the way back; in a game only a word', () => {
  for (const key of ['kid.coins.v1', 'kid.unlocks.v1']) {
    env0 = {}; const shop = page(key, Infinity, { at: '/shop/index.html' }); read(shop.L, key);
    assert.deepEqual([...shop.doc.querySelectorAll('#save-stuck button')].map((b) => b.textContent), ['Try again', 'Back to my room']);
    env0 = {}; const game = page(key, Infinity); read(game.L, key);
    assert.equal(game.doc.getElementById('save-stuck'), null); assert.match(game.doc.getElementById('save-warning').textContent, /safe/);
  }
});
test('at home she can carry on without it', () => {
  const env = page('kid.mylists.v1', Infinity, { at: '/index.html' }); read(env.L, 'kid.mylists.v1');
  env.doc.querySelector('#save-stuck button:last-child').click();
  assert.equal(env.doc.getElementById('save-stuck'), null); assert.equal(write(env.L, 'kid.mylists.v1', '{}'), false);
});
function files(have, shut = []) {
  const map = new Map(Object.entries(have)), moved = [];
  return { map, moved, put: (k, v) => { map.set(k, v); return true; }, get: (k) => (shut.includes(k) ? null : map.get(k) ?? null), remove: (k) => { map.delete(k); return true; }, keys: () => JSON.stringify([...map.keys()].filter((k) => !shut.includes(k))), unreadable: (k) => shut.includes(k) && map.has(k), aside: (k) => { moved.push(map.get(k)); map.delete(k); shut.length = 0; return true; } };
}
test('in the app, the private copy is used when the browser’s will not open', () => {
  const f = files({ 'hide3d.v1': HERS }), env = page('hide3d.v1', Infinity, { files: f });
  assert.equal(env.L.getItem('hide3d.v1'), HERS); assert.equal(env.doc.getElementById('save-stuck'), null);
});
test('in the app, a private file that is there but will not open is not taken for a first start', () => {
  const f = files({ 'hide3d.v1': HERS }, ['hide3d.v1']), env = page('hide3d.v1', 0, { files: f });
  assert.equal(read(env.L, 'hide3d.v1'), null); assert.equal(write(env.L, 'hide3d.v1', '{}'), false); assert.equal(f.map.get('hide3d.v1'), HERS);
});
test('in the app, a file that will not open is kept aside when the browser still has a copy', () => {
  const f = files({ 'hide3d.v1': 'damaged' }, ['hide3d.v1']), env = page('hide3d.v1', 0, { files: f, store: { 'hide3d.v1': HERS } });
  assert.equal(env.L.getItem('hide3d.v1'), HERS); assert.deepEqual(f.moved, ['damaged']); assert.equal(f.map.get('hide3d.v1'), HERS);
});

// ---------- islands, first format included ----------
const island = (v) => { const [w, d, h] = [48, 48, 32], cells = new Uint8Array(w * d * h); cells[5] = 3; return { cells, text: JSON.stringify({ v, size: G.SMALL || [w, d, h], cells: G.encodeCells(cells), time: 0.3 }) }; };
const box = (all, broken = []) => ({ all, getItem(k) { if (broken.includes(k)) throw new Error('broken'); return k in all ? all[k] : null; }, setItem(k, v) { all[k] = v; } });
test('an island whose save cannot be read is not started over, whichever of its copies is the trouble', () => {
  const base = G.worldKey('treehouse');
  assert.equal(G.openWorld(box({ [base]: 'x' }, [base]), 'treehouse').key, null);
  // Damaged save, and the copy to rescue it from can't be read just now: a new island must not be saved beside it.
  const s = box({ [base]: '{"v":1,"cut', [base + '.bak']: 'hers' }, [base + '.bak']), slot = G.openWorld(s, 'treehouse');
  assert.equal(slot.key, null); assert.equal(G.writeSlot(s, slot.key, 'new'), false); assert.equal(s.all[base + '.bak'], 'hers'); assert.equal(Object.keys(s.all).length, 2);
});
