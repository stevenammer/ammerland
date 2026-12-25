// The 3D squishy and slime games: old saves carry over, and the rules hold.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import * as L from '../overlay/fidget-trade/logic.js';
import * as S from '../overlay/slime-maker/logic.js';
import { FIDGETS } from '../overlay/fidget-trade/catalog.js';
import { buildToy, buildFriend, buildPresent, buildBubble, FRIENDS } from '../overlay/fidget-trade/models.js';

const NOW = new Date(2026, 11, 25, 9).getTime();
// A save exactly as the older flat game wrote it.
const OLD = {
  sparks: 412, owned: { 'dumpling-squish': 3, 'plush-dragon': 1, 'custom-1700-abcde': 1, 'cube': 1 }, lastTick: NOW - 10 * 60000,
  drawers: [{ label: '🌀 Mine' }, { label: 'Two' }], placement: { cube: 1, 'plush-dragon': { drawer: 0, x: 2, y: 1 } },
  custom: [{ id: 'custom-1700-abcde', name: 'Zed', rarity: 'epic', emoji: '🌈', hue: 210, category: 'spinner', custom: true }],
  totalPops: 99, slimes: [{ color: '#31b9ff', mixins: ['pearls', 'glitter'], id: 'slime-x', savedAt: 5 }],
};

test('the save keys are the ones already on the tablet', () => {
  assert.equal(L.SAVE_KEY, 'fidgetTradeSave_v1');
  assert.equal(S.TRADE_KEY, L.SAVE_KEY);
  assert.equal(S.STORE_KEY, 'kids_slime_maker_v1');
});
test('an old squishy save loads whole, and loads the same again', () => {
  const state = L.loadSave(JSON.stringify(OLD), NOW);
  for (const key of Object.keys(OLD)) assert.deepEqual(state[key], OLD[key], key);
  assert.deepEqual(L.loadSave(L.serialize(state), NOW), state);
  assert.equal(L.total(state), 6);
});
test('fields the game does not know are kept', () => {
  assert.equal(L.loadSave('{"sparks":5,"later":{"a":1}}', NOW).later.a, 1);
});
test('a missing or broken save starts with 30 sparks and does not throw', () => {
  for (const raw of [null, '', '{', '[]', '7', '{"sparks":"x","owned":[],"custom":[null]}']) {
    const state = L.loadSave(raw, NOW);
    assert.equal(state.sparks, 30, String(raw));
    assert.deepEqual(state.owned, {});
    assert.deepEqual(state.custom, []);
  }
});
test('very old drawer numbers move into real squares', () => {
  const state = L.loadSave(JSON.stringify(OLD), NOW);
  assert.ok(L.ensureDrawers(state));
  assert.equal(state.placement.cube.drawer, 1);
  assert.equal(typeof state.placement.cube.x, 'number');
});
test('drawers never overlap and say no when full', () => {
  const state = L.loadSave(null, NOW);
  L.ensureDrawers(state);
  const taken = new Set();
  let refused = 0;
  for (const toy of FIDGETS) {
    state.owned[toy.id] = 1;
    if (!L.place(state, 0, toy.id)) { refused++; continue; }
    const p = state.placement[toy.id];
    for (const [dx, dy] of L.footprint(toy.id)) {
      const cell = `${p.x + dx},${p.y + dy}`;
      assert.ok(!taken.has(cell) && p.x + dx < L.COLS && p.y + dy < L.ROWS);
      taken.add(cell);
    }
  }
  assert.ok(refused > 0);
});
test('one pack a day is free, the rest cost coins, and a toy comes out', () => {
  const state = L.loadSave(null, NOW), day = 24 * 3600000;
  assert.equal(L.packCost(state, NOW), 0);
  L.useFreePack(state, NOW);
  assert.equal(L.packCost(state, NOW), L.PACK_COST);
  assert.equal(L.packCost(state, NOW + day), 0);
  assert.ok(L.openPack(state, () => 0).toy);
});
test('selling pays, forgets the drawer spot, and removes a homemade toy', () => {
  const state = L.loadSave(JSON.stringify(OLD), NOW);
  assert.equal(L.sell(state, 'custom-1700-abcde'), L.SELL_VALUE.epic);
  assert.equal(state.custom.length, 0);
  assert.equal(L.sell(state, 'custom-1700-abcde'), 0);
  assert.equal(L.sell(state, 'dumpling-squish'), 4);
  assert.equal(L.count(state, 'dumpling-squish'), 2);
});
test('making a toy costs what its stars say', () => {
  const state = L.loadSave(null, NOW);
  assert.equal(L.build(state, { rarity: 'shiny', cat: 'cube', hue: 1, name: 'No' }), null);
  const toy = L.build(state, { rarity: 'epic', cat: 'cube', hue: 1, emoji: '🌈', name: 'Yes' }, NOW);
  assert.equal(state.owned[toy.id], 1);
  assert.equal(toy.category, 'cube');
});
test('friends only swap fairly: one toy of hers never goes for less, or for much more', () => {
  for (const friend of FRIENDS) for (const give of FIDGETS) for (const want of FIDGETS) {
    if (!/yes|love/.test(L.judge(friend, [give], want))) continue;
    const step = L.RARITY_ORDER.indexOf(want.rarity) - L.RARITY_ORDER.indexOf(give.rarity);
    assert.ok(step === 0 || step === 1);
  }
});
test('a friend shows toys she has not got, while there are any', () => {
  const state = L.loadSave(JSON.stringify(OLD), NOW);
  for (const friend of FRIENDS) for (const toy of L.shelfOf(state, friend, NOW)) assert.ok(!state.owned[toy.id]);
});
test('a swap moves toys both ways, and only toys you really have', () => {
  const state = L.loadSave(JSON.stringify(OLD), NOW);
  const get = FIDGETS.find((f) => f.id === 'duck-squish');
  assert.ok(L.swap(state, [L.findToy(state, 'cube')], [get]));
  assert.equal(L.count(state, 'cube'), 0);
  assert.equal(L.count(state, 'duck-squish'), 1);
  assert.equal(L.swap(state, [FIDGETS.find((f) => f.id === 'cube')], [get]), false);
});

test('old slime jars still open', () => {
  const [old] = S.readShelf(JSON.stringify([{ id: 'slime_1', color: 'custom:#aa33cc', hex: '#aa33cc', dark: '#661f7a', addins: ['foam'], label: 'Your Color crunchy slime', made_at: '2026-12-01' }]));
  const r = S.restore(old);
  assert.deepEqual([r.color, r.addins, r.deco, r.tex], ['custom:#aa33cc', ['foam'], [], '']);
  assert.equal(S.restore({ color: 'nonsense', hex: '#123456' }).color, 'custom:#123456');
  assert.equal(S.restore({}).color, 'pink');
});
test('a new jar keeps the old fields and adds its look', () => {
  const entry = S.makeEntry({ color: 'teal', addins: ['starch'], deco: [['hearts', 4, 1]], tex: 'data:image/jpeg;base64,xx' }, NOW);
  for (const key of ['id', 'color', 'hex', 'dark', 'addins', 'label', 'made_at']) assert.ok(entry[key], key);
  assert.equal(entry.label, 'Teal fluffy slime');
  const [back] = S.readShelf(S.addToShelf('[]', entry));
  assert.deepEqual(S.restore(back).deco, [['hearts', 4, 1]]);
});
test('the jar shelf survives junk, stays a sensible size, and throws away only one', () => {
  assert.deepEqual(S.readShelf('{'), []);
  assert.deepEqual(S.readShelf('[null,4]'), []);
  let raw = '[]';
  for (let i = 0; i < S.SHELF_LIMIT + 5; i++) raw = S.addToShelf(raw, { id: 'a' + i });
  assert.equal(S.readShelf(raw).length, S.SHELF_LIMIT);
  assert.equal(S.readShelf(S.removeFromShelf(raw, 'a10')).length, S.SHELF_LIMIT - 1);
});
test('slimes from the squishy game show up, and removing one leaves the rest of that save alone', () => {
  const [one] = S.fromTrade(JSON.stringify(OLD));
  assert.deepEqual(one.addins, ['beads', 'glitter']);
  assert.equal(one.hex, '#31b9ff');
  const next = JSON.parse(S.removeFromTrade(JSON.stringify(OLD), 'slime-x'));
  assert.equal(next.slimes.length, 0);
  assert.equal(next.sparks, 412);
  assert.deepEqual(next.owned, OLD.owned);
});

test('every toy, friend and shape builds a sound model, small enough for the tablet', () => {
  const shapes = ['squishy', 'ball', 'slime', 'cube', 'plush', 'orb', 'spinner', 'popit', 'putty', 'tangle', 'bracelet', 'roller', 'kaleido', 'tube', 'gone'];
  const made = [...FIDGETS.map((f) => buildToy(f)), ...shapes.map((category) => buildToy({ id: 'custom-x', custom: true, category, hue: 40 })), ...FRIENDS.map((f) => buildFriend(f)), buildPresent(), buildBubble()];
  for (const g of made) {
    assert.ok(g.userData.height > 0.2 && g.userData.height < 5);
    assert.ok(g.attributes.position.count < 30000);
    assert.ok(g.attributes.position.array.every(Number.isFinite));
    assert.ok(g.attributes.normal.array.every(Number.isFinite));
    g.dispose();
  }
});
test('the built games stay local, keep the save keys, and skip the flat-page effects', { skip: !existsSync('www/fidget-trade/app.js') }, () => {
  for (const app of ['fidget-trade', 'slime-maker']) {
    const page = readFileSync(`www/${app}/index.html`, 'utf8');
    assert.match(page, /shared\/parent\.js/);
    assert.doesNotMatch(page, /shared\/(wow|art|party)\.js|https?:/);
    assert.doesNotMatch(readFileSync(`www/${app}/app.js`, 'utf8'), /https?:\/\//);
  }
  assert.match(readFileSync('www/fidget-trade/logic.js', 'utf8'), /'fidgetTradeSave_v1'/);
  assert.match(readFileSync('www/slime-maker/logic.js', 'utf8'), /'kids_slime_maker_v1'/);
});
