import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const L = require('../overlay/dress-to-impress/logic.js');
const K = require('../overlay/dress-to-impress/looks3d.js');
const W = require('../overlay/dress-to-impress/show.js');
const seeded = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const themes = Object.keys(L.THEMES);
const wear = (...ids) => ids.reduce((look, [c, id]) => L.choose(look, c, id).look, L.emptyLook());
const card = (look, theme, id) => W.judge(look, theme).cards.find((c) => c.id === id);

test('judges talk about what she really chose', () => {
  const look = wear(['top', 'top_sunflower_dress'], ['shoes', 'shoes_yellow_sandals'], ['accessory', 'accessory_flower_crown']);
  assert.match(card(look, 'Beach Day', 'juno').line, /sunflower dress AND the yellow sandals/);
  assert.match(card(look, 'Beach Day', 'plume').line, /^Yellow/);
  assert.match(card(L.choose(look, 'top', 'top_denim_jacket').look, 'Beach Day', 'button').line, /denim jacket over the sunflower dress/);
  assert.match(card(L.paint(look, 'top', '#4dabf7', 4), 'Beach Day', 'button').line, /hearts on the sunflower dress/);
  assert.match(card(L.paint(look, 'top', '#4dabf7', 4), 'Beach Day', 'plume').line, /Blue/);
});

test('a thoughtful outfit beats a plain one, and theme and details each count', () => {
  const plain = wear(['top', 'top_purple_tshirt'], ['bottom', 'bottom_black_jeans']);
  let dressed = wear(['top', 'top_sunflower_dress'], ['top', 'top_denim_jacket'], ['shoes', 'shoes_yellow_sandals'], ['accessory', 'accessory_flower_crown'], ['accessory', 'accessory_blue_bag'], ['accessory', 'accessory_teal_glasses']);
  dressed = L.paintPart(L.paint(dressed, 'top', '#ffd93d', 1), 'top', 'trim', '#ffffff');
  assert.ok(W.judge(dressed, 'Beach Day').total >= W.judge(plain, 'Beach Day').total + 6);
  assert.equal(W.judge(dressed, 'Beach Day').stars, 5);
  assert.ok(card(dressed, 'Beach Day', 'juno').points > card(dressed, 'Space Explorer', 'juno').points);
});

test('nothing said is ever unkind, broken, or about her body', () => {
  const random = seeded(5), bad = /undefined|NaN|\b(ugly|bad|worst|wrong|fat|thin|skinny|body|shape|skin|hair colou?r|weight|tall|short|boring|terrible|awful|lose|loser|fail|that \w+s)\b/i;
  for (let i = 0; i < 1500; i++) {
    const theme = L.pick(themes, random), rival = L.pick(W.RIVALS, random);
    let look = i % 9 === 0 ? L.emptyLook() : L.surprise(L.pick(['girl', 'boy'], random), random);
    if (i % 3 === 0) { look.paint = { art: i % 8, lips: i % 6 }; look = L.choose(look, 'top', 'top_cozy_cardigan').look; }
    if (i % 9 === 4) look = W.rivalLook(rival, theme, 0.7, random);
    const { cards, total, stars } = W.judge(look, theme);
    for (const c of cards) { assert.ok(c.points >= 5 && c.points <= 10); for (const line of [c.line, ...(c.more || [])]) { assert.doesNotMatch(line, bad); assert.ok(line.length < 110, line); } }
    assert.ok(total >= 15 && total <= 30 && stars >= 2 && stars <= 5);
    const said = W.rivalSays(rival, look, 1, random);
    assert.doesNotMatch(said, bad);
  }
});

test('her looks, skin, eyes, hair and doll choice never change a score', () => {
  const look = wear(['top', 'top_pink_jacket'], ['bottom', 'bottom_blue_jeans'], ['shoes', 'shoes_star_boots'], ['shoes', 'legs_striped_socks']);
  const base = W.judge(look, 'Winter Wonderland');
  for (let skin = 0; skin < K.SKIN.length; skin++) for (let eyes = 0; eyes < K.EYES.length; eyes++) assert.deepEqual(W.judge({ ...look, me: { skin, eyes } }, 'Winter Wonderland'), base);
  for (const hair of ['hair_black_buzz_cut', 'hair_red_bob']) assert.equal(W.judge(L.wear(look, 'hair', hair), 'Winter Wonderland').total, base.total);
  assert.deepEqual(W.judge({ ...look, body: 'boy' }, 'Winter Wonderland'), base);
});

test('rivals wear real pieces, have their own taste, and are easier at first', () => {
  const random = seeded(9), mean = (care) => { let n = 0; for (let i = 0; i < 400; i++) n += W.judge(W.rivalLook(W.RIVALS[i % 6], themes[i % 7], care, random), themes[i % 7]).total; return n / 400; };
  assert.ok(mean(0.25) + 1 < mean(0.75));
  for (const r of W.RIVALS) {
    for (const id of r.like) assert.ok(K.SPEC[id], id);
    assert.ok(L.ITEMS[r.body].hair.includes(r.hair), r.hair);
    for (const theme of themes) { const look = W.rivalLook(r, theme, 0.6, random); assert.ok(look.items.top && look.items.shoes); for (const [s, id] of Object.entries(look.items)) assert.ok(L.allowed(r.body, s, id), `${s} ${id}`); }
  }
  const first = W.lineup('Beach Day', W.career(), random), second = W.lineup('Beach Day', { shows: 1, last: first.map((r) => r.id) }, random);
  assert.equal(new Set([...first, ...second].map((r) => r.id)).size, 4);
});

test('she is always on the podium and a tie is hers', () => {
  const rivals = [{ id: 'a', total: 20 }, { id: 'b', total: 25 }];
  assert.deepEqual([26, 25, 21, 20, 15].map((t) => W.places(t, rivals).place), [1, 1, 2, 2, 3]);
});

test('shows bring fans, ribbons and gifts, and survive a damaged save', () => {
  let c = W.career('junk'); const gifts = [], now = new Date(2026, 11, 25, 12);
  assert.deepEqual(c, { shows: 0, fans: 0, firsts: 0, ribbons: {}, last: [] });
  assert.deepEqual(W.career({ shows: 'x', fans: -4, ribbons: { nope: 1 }, last: 3 }), c);
  for (let i = 0; i < 20; i++) { const look = L.surprise('girl', seeded(i + 1)), theme = themes[i % 7], done = W.finish(c, W.judge(look, theme), theme, 1 + (i % 3), W.RIVALS.slice(0, 2), now); assert.ok(done.fans > 0); c = JSON.parse(JSON.stringify(done.career)); if (done.gift) gifts.push(done.gift); }
  assert.deepEqual(gifts, W.GIFTS.map(([, id]) => id));
  assert.equal(W.nextGift(c), null);
  assert.equal(c.shows, 20);
  assert.deepEqual(W.career(c), c);
});

test('only new pieces are gifts: nothing she already had is ever locked', () => {
  const was = new Set(Object.values(require('./dress-wardrobe-dec23.json')).flatMap((g) => Object.values(g).flat()));
  for (const [, id] of W.GIFTS) { assert.ok(!was.has(id), id); assert.ok(K.SPEC[id], id); }
  for (const id of was) assert.ok(W.canWear(W.career(), id));
});

test('tonight\'s theme changes daily and is always a real one', () => {
  const seen = new Set();
  for (let d = 1; d <= 14; d++) { const a = W.tonight(new Date(2026, 11, d, 0, 5)); assert.equal(a, W.tonight(new Date(2026, 11, d, 23, 50))); assert.ok(L.THEMES[a]); seen.add(a); }
  assert.equal(seen.size, 7);
});

test('no page here can reach other people, the network or money', () => {
  for (const f of ['show.js', 'voice.js', 'game.js', 'stage.js', 'doll.js', 'hair.js', 'face.js', 'poses.js', 'scenery.js']) assert.doesNotMatch(readFileSync(new URL(`../overlay/dress-to-impress/${f}`, import.meta.url), 'utf8'), /fetch\(|XMLHttpRequest|WebSocket|sendBeacon|https?:\/\//, f);
});
