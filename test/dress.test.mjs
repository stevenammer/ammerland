import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
const require = createRequire(import.meta.url);
const L = require('../overlay/dress-to-impress/logic.js');
const S = require('../overlay/dress-to-impress/saves.js');
const sounds = require('../overlay/dress-to-impress/sounds.js');
const DIR = 'overlay/dress-to-impress';

const memory = (data = {}, full = false) => ({
  data,
  getItem: (k) => (k in data ? data[k] : null),
  setItem: (k, v) => { if (full) throw new Error('quota'); data[k] = String(v); },
});

const K = require('../overlay/dress-to-impress/looks3d.js');
// Every id the flat 2D wardrobe ever offered, so saved looks keep meaning something.
const OLD = require('./dress-2d-ids.json');

test('every wardrobe piece has a 3D model and a picture tile', () => {
  for (const body of ['girl', 'boy']) for (const c of L.CATEGORIES) {
    assert.ok(L.ITEMS[body][c].length >= 6);
    for (const id of L.ITEMS[body][c]) {
      assert.ok(K.SPEC[id] && /^#[0-9a-f]{6}$/i.test(K.SPEC[id].c), id);
      assert.ok(existsSync(`${DIR}/thumbs/${c}/${id}.png`), id);
    }
  }
});

test('every 3D model kind has code that builds it', async () => {
  const code = await readFile(`${DIR}/doll.js`, 'utf8') + await readFile(`${DIR}/hair.js`, 'utf8') + "case 'tights' case 'kneesocks' case 'frillsocks'";
  for (const [id, spec] of Object.entries(K.SPEC)) assert.match(code, new RegExp(`case '${spec.kind}'`), id);
  for (const spec of Object.values(K.SPEC)) if (spec.print) assert.match(code, new RegExp(`\\n  ${spec.print}: \\(c`), spec.print);
});

test('every old piece still loads from a lookbook entry, a design and the old body', () => {
  for (const [body, groups] of Object.entries(OLD)) for (const [c, ids] of Object.entries(groups)) for (const id of ids) {
    assert.ok(L.ITEMS[body][c].includes(id), `${body} ${id}`);
    const look = L.lookFrom({ id: 'look_1', body_type: body, items: { [c]: id }, theme: 'Beach Day', colors: { [c]: '#4dabf7' }, patterns: { [c]: { type: 2, color: '#ffffff' } }, stars: 2 });
    assert.equal(look.body, body);
    assert.equal(look.items[c], id);
    assert.deepEqual(look.styles[c], { color: '#4dabf7', type: 2, pattern: '#ffffff' });
    const worn = L.wearDesign(L.emptyLook(body), { id: 'design_1', category: c, base_item_id: id, color: '#e63946', pattern_type: 4, pattern_color: '#ffffff' });
    assert.equal(worn.items[c], id);
    assert.ok(K.SPEC[id], id);
  }
});

test('a bad save never blanks or breaks the doll', () => {
  const look = L.paint(L.wear(L.emptyLook(), 'top', 'top_pink_jacket'), 'top', '#7c5cff');
  for (const bad of [null, undefined, {}, { category: 'top' }, { category: 'nope', base_item_id: 'top_pink_jacket' }, { category: 'top', base_item_id: 'gone' }]) assert.deepEqual(L.wearDesign(look, bad), look);
  assert.deepEqual(L.wearDesign(L.emptyLook(), { category: 'top', base_item_id: 'top_pink_jacket', color: 'oops' }).styles, {});
  for (const bad of [null, 7, 'x', {}, { items: null }, { body_type: 'dragon', items: { top: 'gone' } }]) assert.deepEqual(L.lookFrom(bad).items, {});
  assert.deepEqual(L.lookFrom({ items: { top: 'top_pink_jacket' }, colors: { top: 'url(x)' } }).styles, {});
});

test('a list that will not read is set aside, not written over', () => {
  const store = memory({ [S.KEYS.looks]: '[{"id":"cut off' });
  assert.equal(S.write(store, S.KEYS.looks, [{ id: 'new' }]), true);
  assert.equal(store.data[S.KEYS.looks + '.broken'], '[{"id":"cut off');
  assert.equal(S.write(memory({}, true), S.KEYS.looks, []), false, 'never says saved when storage is full');
});

test('skin and eyes are kept with a saved look, and old looks without them still load', () => {
  const look = { ...L.wear(L.emptyLook(), 'hair', 'hair_red_bob'), me: { skin: 4, eyes: 2 } };
  assert.deepEqual(L.lookFrom(JSON.parse(JSON.stringify(L.savedLook(look, 'Beach Day')))), look);
  assert.equal('me' in L.savedLook(L.emptyLook(), 'Beach Day'), false);
});

test('a dress counts for both halves', () => {
  let look = L.wear(L.wear(L.emptyLook(), 'top', 'top_sparkle_gown'), 'hair', 'hair_red_bob');
  look = L.wear(L.wear(look, 'shoes', 'shoes_ruby_slippers'), 'accessory', 'accessory_gold_crown');
  assert.equal(L.score(look, 'Princess Party'), 5);
  assert.doesNotMatch(L.feedback(look, 'Beach Day').body, /bottom half/);
});

test('every theme bonus names a real piece', () => {
  const all = new Set(['girl', 'boy'].flatMap((b) => Object.values(L.ITEMS[b]).flat()));
  assert.equal(Object.keys(L.THEMES).length, 7);
  for (const [name, t] of Object.entries(L.THEMES)) for (const id of t.matches) assert.ok(all.has(id), `${name} ${id}`);
});

test('wearing, colouring and changing body', () => {
  let look = L.wear(L.emptyLook(), 'top', 'top_pink_jacket');
  look = L.paint(look, 'top', '#ffffff', 2);
  assert.deepEqual(look.styles.top, { color: '#ffffff', type: 2, pattern: '#48275f' });
  assert.equal(L.wear(look, 'top', 'top_purple_tshirt').styles.top, undefined);
  assert.equal(L.wear(look, 'top', '').items.top, undefined);
  assert.equal(L.paint(look, 'top', null).styles.top, undefined);
  assert.deepEqual(L.paint(L.emptyLook(), 'top', '#ff6fae').styles, {});
  const boy = L.changeBody(look, 'boy');
  assert.deepEqual([boy.items, boy.styles], [{}, {}]);
  assert.equal(L.wear(boy, 'bottom', 'bottom_purple_skirt').items.bottom, undefined);
  assert.equal(look.items.top, 'top_pink_jacket', 'earlier looks are not changed');
  assert.equal(L.displayName('hair_brown_bob_PLACEHOLDER'), 'Brown Bob');
});

test('surprise dresses every category', () => {
  for (const body of ['girl', 'boy']) for (let i = 0; i < 50; i++) {
    const look = L.surprise(body);
    for (const c of L.CATEGORIES) assert.ok(L.ITEMS[body][c].includes(look.items[c]));
    assert.equal(look.styles.hair, undefined);
  }
});

test('stars run from one to five and feedback stays kind', () => {
  const empty = L.emptyLook();
  assert.equal(L.score(empty, 'Superhero'), 1);
  let look = L.wear(L.wear(empty, 'top', 'top_teal_superhero'), 'accessory', 'accessory_superhero_mask');
  assert.equal(L.score(look, 'Superhero'), 3);
  assert.equal(L.score(look, 'Beach Day'), 2);
  assert.equal(L.score(L.surprise('girl'), 'Beach Day') >= 5, true);
  const said = L.feedback(look, 'Superhero');
  assert.match(said.body, /Your teal superhero is perfect for Superhero!/);
  assert.match(said.body, /try adding a fun hairstyle/);
  assert.match(L.feedback(empty, 'Superhero').body, /made it your own/);
});

test('a design and a saved look come back the same', () => {
  let look = L.paint(L.wear(L.emptyLook(), 'top', 'top_pink_jacket'), 'top', '#7c5cff', 4);
  const design = L.designOf(look, 'top', '#000000');
  assert.equal(design.name, 'My Pink Jacket');
  assert.deepEqual(L.wearDesign(L.emptyLook(), design).styles.top, look.styles.top);
  const saved = L.savedLook(look, 'Beach Day');
  assert.deepEqual(L.lookFrom(JSON.parse(JSON.stringify(saved))), look);
  assert.deepEqual(L.lookFrom({ items: { top: 'gone' } }).items, {});
});

test('buying spends once and gives the money back if the unlock fails', () => {
  let money = 20;
  const owned = new Set();
  const coins = { spend: (c) => (c > money ? { ok: false, reason: 'not_enough', need: c - money } : (money -= c, { ok: true, spendId: c })), undoSpend: (c) => { money += c; } };
  const unlocks = { has: (i) => owned.has(i), grant: (i) => owned.add(i) };
  assert.equal(L.buy(coins, unlocks, 'a', 15).ok, true);
  assert.equal(L.buy(coins, unlocks, 'a', 15).reason, 'owned');
  assert.deepEqual(L.buy(coins, unlocks, 'b', 15), { ok: false, reason: 'not_enough', need: 10 });
  assert.equal(L.buy(coins, { has: () => false, grant() {} }, 'c', 5).reason, 'error');
  assert.equal(money, 5);
});

// Exactly what the old game wrote in a browser run.
const DESIGN = { base_item_id: 'top_red_tshirt_PLACEHOLDER', category: 'top', color: '#7c5cff', id: 'design_35949500', name: 'My Red Tshirt', pattern_color: '#ffffff', pattern_type: 3 };
const at = (name, value) => ({ path: `/userfs/godot/app_userdata/My Dress to Impress/${name}`, text: typeof value === 'string' ? value : JSON.stringify(value) });

test('old saves are copied in once, keeping anything newer', () => {
  const store = memory({ [S.KEYS.designs]: JSON.stringify([{ id: 'design_new' }]) });
  const files = [at('custom_designs.json', [DESIGN]), at('lookbook.json', [{ id: 'look_1' }]), at('tutorial_seen.txt', '1')];
  assert.equal(S.merge(store, files), true);
  assert.equal(S.merge(store, files), true);
  assert.deepEqual(S.list(store, S.KEYS.designs), [DESIGN, { id: 'design_new' }]);
  assert.equal(S.list(store, S.KEYS.looks).length, 1);
  assert.equal(store.getItem(S.KEYS.seen), '1');
  assert.equal(L.wearDesign(L.emptyLook(), DESIGN).styles.top.type, 3);
});

test('broken old files and full storage do not lose anything', async () => {
  const store = memory();
  assert.equal(S.merge(store, [at('custom_designs.json', '{oops'), at('lookbook.json', '{}')]), true);
  assert.deepEqual(store.data, {});
  assert.equal(S.merge(memory({}, true), [at('custom_designs.json', [DESIGN])]), false);
  const failing = memory();
  await S.importOld({ open: () => { throw new Error('blocked'); } }, failing);
  assert.equal(failing.getItem(S.KEYS.imported), null, 'tries again next time');
});

test('the lookbook keeps the newest thirty', () => {
  const many = Array.from({ length: 30 }, (_, i) => ({ id: `old${i}` }));
  const store = memory({ [S.KEYS.looks]: JSON.stringify([{ id: 'newest' }]) });
  S.merge(store, [at('lookbook.json', many)]);
  const kept = S.list(store, S.KEYS.looks);
  assert.equal(kept.length, 30);
  assert.equal(kept.at(-1).id, 'newest');
});

test('sounds are short, audible and never clip', () => {
  for (const [name, build] of Object.entries(sounds.BUILD)) {
    const samples = build();
    assert.ok(samples.length > 1000 && samples.length < 22050 * 3, name);
    assert.ok(samples.some((v) => Math.abs(v) > 0.05), name);
    assert.ok(samples.every((v) => Number.isFinite(v) && Math.abs(v) <= 1), name);
  }
});

test('mute and the time cover silence the game', () => {
  let made = 0;
  class Ctx { constructor() { made++; throw new Error('no audio here'); } }
  let muted = '1', cover = null;
  const player = sounds({ AudioContext: Ctx, localStorage: { getItem: () => muted }, document: { getElementById: () => cover } });
  player.play('cheer');
  muted = null; cover = {};
  player.play('cheer');
  assert.equal(made, 0);
  cover = null;
  player.play('cheer');
  assert.equal(made, 1);
});

test('the built app ships the light dress-up screen and not the engine', { skip: process.env.LITE === '1' }, async () => {
  const out = `${process.env.OUT || 'www'}/dress-to-impress`;
  const files = await readdir(out, { recursive: true });
  assert.ok(!files.some((f) => /\.(pck|wasm)$/.test(f)), 'no engine files');
  assert.ok(existsSync(`${out}/../hide3d/vendor/three.module.js`), 'the 3D library ships inside the app');
  const page = await readFile(`${out}/index.html`, 'utf8');
  assert.ok(page.indexOf('/shared/parent.js') < page.indexOf('game.js'), 'time limits load first');
  for (const [, src] of page.matchAll(/(?:src|href)="([^"#]+)"/g)) assert.ok(existsSync(src.startsWith('/') ? `${out}/..${src}` : `${out}/${src}`), src);
  for (const f of files.filter((f) => /\.(js|css|html)$/.test(f))) assert.doesNotMatch(await readFile(`${out}/${f}`, 'utf8'), /https?:\/\//, f);
});

test('Dress Up has its own way home', async () => {
  const page = await readFile(`${DIR}/index.html`, 'utf8');
  const code = await readFile(`${DIR}/game.js`, 'utf8');
  assert.match(page, /<button id="home" type="button" aria-label="Home">/);
  assert.match(code, /\$\('home'\)\.onclick = \(\) => location\.assign\('\/index\.html'\);/);
});

test('closing the Back question does not fail while the next page is still loading', async () => {
  const activity = await readFile('android/app/src/main/java/org/effort/home/MainActivity.java', 'utf8');
  const script = activity.match(/"([^"]*removeAttribute\('data-paused'\))"/)[1];
  assert.doesNotThrow(() => new Function('document', script)({ documentElement: null }));
});
