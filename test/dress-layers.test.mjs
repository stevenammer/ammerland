import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const L = require('../overlay/dress-to-impress/logic.js');
const K = require('../overlay/dress-to-impress/looks3d.js');
const WAS = require('./dress-wardrobe-dec23.json'); // the wardrobe before layers

const wear = (...ids) => ids.reduce((look, [c, id]) => L.choose(look, c, id).look, L.emptyLook());

test('every piece from before layers is still in the wardrobe, in the same place', () => {
  let pieces = 0;
  for (const [body, groups] of Object.entries(WAS)) for (const [c, ids] of Object.entries(groups)) for (const id of ids) {
    pieces++;
    assert.ok(L.ITEMS[body][c].includes(id), `${body} ${id}`);
    assert.ok(K.SPEC[id], id);
  }
  assert.ok(pieces >= 120, `${pieces}`);
});

test('a look or design saved before layers loads with exactly the same fields', () => {
  for (const [body, groups] of Object.entries(WAS)) for (let i = 0; i < 25; i++) {
    const items = {}, colors = {}, patterns = {}, styles = {};
    for (const [c, ids] of Object.entries(groups)) { items[c] = ids[i % ids.length]; colors[c] = '#4dabf7'; patterns[c] = { type: i % 8, color: '#48275f' }; styles[c] = { color: '#4dabf7', type: i % 8, pattern: '#48275f' }; }
    const saved = { id: 'look_1', body_type: body, me: { skin: 3, eyes: 2 }, items, theme: 'Beach Day', saved_at: 1, colors, patterns, stars: 4 };
    assert.deepEqual(L.lookFrom(saved), { body, items, styles, me: { skin: 3, eyes: 2 } });
    const { id, saved_at, ...again } = L.savedLook(L.lookFrom(saved), 'Beach Day', 4), { id: _, saved_at: __, ...first } = saved;
    assert.deepEqual(again, first, 'and is written back the same');
  }
});

test('a jacket goes over a top or dress, and a top slides under a jacket', () => {
  let look = wear(['top', 'top_sunflower_dress'], ['top', 'top_denim_jacket']);
  assert.deepEqual(look.items, { top: 'top_sunflower_dress', over: 'top_denim_jacket' });
  look = L.paint(wear(['top', 'top_pink_jacket']), 'top', '#7c5cff', 3);
  const { look: both, slot } = L.choose(look, 'top', 'top_red_tshirt_PLACEHOLDER');
  assert.deepEqual(both.items, { over: 'top_pink_jacket', top: 'top_red_tshirt_PLACEHOLDER' });
  assert.equal(both.styles.over.color, '#7c5cff', 'the jacket keeps her colour');
  assert.equal(slot, 'top');
  assert.deepEqual(L.choose(both, 'top', 'top_red_tshirt_PLACEHOLDER').look.items, { top: 'top_pink_jacket' }, 'taking the top off leaves the jacket on');
});

test('extras go on together, one for each place', () => {
  const look = wear(...['accessory_gold_crown', 'accessory_pink_glasses', 'accessory_pearl_necklace', 'accessory_fairy_wings', 'accessory_star_wand', 'accessory_long_gloves'].map((id) => ['accessory', id]));
  assert.equal(Object.keys(look.items).length, 6);
  const swapped = L.choose(look, 'accessory', 'accessory_flower_crown').look;
  assert.equal(Object.values(swapped.items).length, 6);
  assert.ok(!Object.values(swapped.items).includes('accessory_gold_crown'));
  assert.equal(L.choose(look, 'accessory', 'accessory_star_wand').look.items.hand, undefined, 'tapping again takes it off');
});

test('every extra has a place, and only fits there', () => {
  for (const body of ['girl', 'boy']) for (const id of L.ITEMS[body].accessory) {
    assert.ok(L.SPOTS.includes(L.spotOf(id)), id);
    for (const s of L.SPOTS) assert.equal(L.allowed(body, s, id), s === L.spotOf(id));
  }
  assert.equal(L.allowed('girl', 'over', 'top_red_tshirt_PLACEHOLDER'), false);
  assert.equal(L.allowed('girl', 'legs', 'shoes_star_boots'), false);
});

test('a layered, two-colour, made-up look comes back from the lookbook the same', () => {
  let look = wear(['top', 'top_sparkle_gown'], ['top', 'top_cozy_cardigan'], ['shoes', 'legs_starry_tights'], ['shoes', 'shoes_ruby_slippers'], ['accessory', 'accessory_gold_crown'], ['accessory', 'accessory_fairy_wings']);
  look = L.paint(look, 'top', '#4dabf7', 2);
  look = L.paintPart(look, 'top', 'trim', '#ffffff');
  look = L.paintPart(look, 'top', 'skirt', '#ff6fae', 4);
  look = L.paintPart(look, 'top', 'ink', '#ffd93d');
  look = L.paintPart(look, 'over', 'trim', '#222831', 0, '#f0a58f');
  look.paint = { lips: 2, art: 5 }; look.me = { skin: 4, eyes: 1 };
  assert.deepEqual(L.lookFrom(JSON.parse(JSON.stringify(L.savedLook(look, 'Princess Party')))), look);
  assert.equal(look.styles.top.pattern, '#ffd93d');
  assert.equal(L.paint(look, 'top', '#e63946', 1).styles.top.trim, '#ffffff', 'a new main colour keeps the trim');
  const design = JSON.parse(JSON.stringify(L.designOf(look, 'top', '#000000')));
  assert.deepEqual(L.wearDesign(L.emptyLook(), design).styles.top, look.styles.top);
});

test('damaged new fields are dropped, never the look', () => {
  const look = L.lookFrom({ items: { top: 'top_pink_jacket', over: 'gone', legs: 'top_pink_jacket', head: 7 }, colors: { top: '#ffffff' }, parts: { top: { trim: 'url(x)', skirt: { color: 5 } } }, paint: 'x' });
  assert.deepEqual(look.items, { top: 'top_pink_jacket' });
  assert.deepEqual(look.styles.top, { color: '#ffffff', type: 0, pattern: '#ffffff' });
});
