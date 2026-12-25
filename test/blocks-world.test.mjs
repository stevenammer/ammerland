// The building world: saving, loading, never losing an old world, and picking.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import * as G from '../overlay/blocks/world.js';

const memory = (start = {}) => {
  const files = new Map(Object.entries(start));
  return { files, getItem: (k) => (files.has(k) ? files.get(k) : null), setItem: (k, v) => files.set(k, v) };
};
const same = (a, b) => assert.ok(Buffer.from(a).equals(Buffer.from(b)));

test('every starter scene saves small and comes back exactly', () => {
  assert.ok(G.SCENES.length >= 4);
  for (const scene of G.SCENES) {
    const { cells, time } = G.buildScene(scene.id);
    const text = G.encodeWorld(cells, time);
    assert.ok(text.length < (scene.size === G.BIG ? 9000 : 4000), `${scene.id} is ${text.length}`);
    const back = G.decodeWorld(text);
    same(back.cells, cells);
    assert.equal(back.time, time);
    for (let z = 0; z < G.D; z++) for (let x = 0; x < G.W; x++) assert.notEqual(G.get(cells, x, 0, z), G.AIR, 'the floor has no holes');
  }
});
test('the worst possible world still fits easily', () => {
  G.setSize(G.BIG);
  const cells = G.createCells();
  for (let i = 0; i < G.SIZE; i++) cells[i] = 1 + (i % (G.COUNT - 1));
  const text = G.encodeWorld(cells);
  assert.ok(text.length < 300000);
  same(G.decodeWorld(text).cells, cells);
});
test('random worlds round trip', () => {
  G.setSize(G.SMALL);
  let seed = 5;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 40; n++) {
    const cells = G.createCells();
    for (let i = 0; i < G.SIZE;) {
      const run = 1 + Math.floor(random() * (n % 2 ? 3 : 900));
      cells.fill(Math.floor(random() * G.COUNT), i, i + run);
      i += run;
    }
    same(G.decodeCells(G.encodeCells(cells)), cells);
  }
});
test('damaged, cut off, newer or foreign saves are not read', () => {
  const good = G.encodeWorld(G.buildScene('meadow').cells);
  const data = JSON.parse(good);
  for (const bad of [
    '', 'x', 'null', '{}', '[]', good.slice(0, good.length / 2),
    JSON.stringify({ ...data, v: 9 }), JSON.stringify({ ...data, size: [64, 16, 64] }),
    JSON.stringify({ ...data, cells: data.cells.slice(0, -2) }), JSON.stringify({ ...data, cells: data.cells + 'B' }),
    JSON.stringify({ ...data, cells: 'zzzzzzzzB' }), JSON.stringify({ ...data, cells: G.SIZE.toString(36) + 'Z' }),
    JSON.stringify({ ...data, cells: '0A' + data.cells }), JSON.stringify({ ...data, cells: 5 }),
  ]) assert.equal(G.decodeWorld(bad), null, bad.slice(0, 40));
});
test('a world that cannot be read is never written over', () => {
  const key = G.worldKey('meadow'), newer = '{"v":9,"cells":"precious"}';
  const storage = memory({ [key]: newer });
  const slot = G.openSlot(storage, key, G.decodeWorld);
  assert.deepEqual([slot.key, slot.data, slot.skipped], [key + '.2', null, true]);
  const { cells } = G.buildScene('meadow');
  assert.equal(G.writeSlot(storage, slot.key, G.encodeWorld(cells)), true);
  assert.equal(storage.getItem(key), newer);
  // Next time the newer work is found again beside it.
  const again = G.openSlot(storage, key, G.decodeWorld);
  assert.equal(again.key, key + '.2');
  same(again.data.cells, cells);
});
test('a storage that cannot be read or written does not stop play or lose anything', () => {
  const broken = { getItem() { throw new Error('no'); }, setItem() { throw new Error('full'); } };
  assert.equal(G.openSlot(broken, 'k', G.decodeWorld).key, null);
  assert.equal(G.writeSlot(broken, null, 'x'), false);
  assert.equal(G.writeSlot(broken, 'k', 'x'), false);
  const full = memory(Object.fromEntries(Array.from({ length: 9 }, (_, i) => [i ? `k.${i + 1}` : 'k', 'junk'])));
  assert.equal(G.openSlot(full, 'k', G.decodeWorld).key, null);
});
test('goals and the last place are remembered, and odd values are refused', () => {
  const meta = G.decodeMeta(JSON.stringify({ v: 1, scene: 'snow', goals: ['ten', 4], block: 8 }));
  assert.deepEqual(meta, { v: 1, scene: 'snow', goals: ['ten'], block: 8 });
  for (const bad of ['', '{"v":2,"goals":[]}', '{"v":1}', '{"v":1,"goals":']) assert.equal(G.decodeMeta(bad), null);
});
test('a tap finds the block and the empty space in front of it', () => {
  const cells = G.createCells();
  cells[G.index(5, 2, 5)] = G.STONE;
  const down = G.raycast(cells, { x: 5.5, y: 40, z: 5.5 }, { x: 0, y: -1, z: 0 });
  assert.deepEqual([down.x, down.y, down.z, down.block, down.place], [5, 2, 5, G.STONE, { x: 5, y: 3, z: 5 }]);
  const side = G.raycast(cells, { x: -10, y: 2.5, z: 5.5 }, { x: 1, y: 0, z: 0 });
  assert.deepEqual(side.place, { x: 4, y: 2, z: 5 });
  assert.equal(G.raycast(cells, { x: -10, y: 8, z: 5.5 }, { x: 1, y: 0, z: 0 }), null);
  assert.equal(G.raycast(cells, { x: -10, y: 2.5, z: 5.5 }, { x: -1, y: 0, z: 0 }), null);
});

// ---------- islands made before there were new blocks, and moving on from them ----------
const old = JSON.parse(readFileSync(new URL('./blocks-v1-saves.json', import.meta.url), 'utf8'));
const sha = (cells) => createHash('sha256').update(cells).digest('hex');
test('islands saved by the first version open block for block, and are written back the same way', () => {
  for (const [id, was] of Object.entries(old)) {
    const storage = memory({ [G.worldKey(id)]: was.text }), slot = G.openWorld(storage, id);
    assert.equal(sha(slot.data.cells), was.sha, id);
    G.setSize(slot.data.size);
    const keeper = G.makeKeeper(storage, slot, slot.data.cells);
    assert.equal(keeper.save(slot.data.time), true);
    assert.equal(sha(G.decodeWorld(storage.getItem(G.worldKey(id))).cells), was.sha);
    assert.equal(JSON.parse(storage.getItem(G.worldKey(id))).v, 1, 'still readable by the first version');
    assert.equal(sha(G.buildScene(id).cells), was.fresh, 'and an island never touched looks as it did');
  }
});
test('building something new moves an island on, with the old save set aside untouched', () => {
  const key = G.worldKey('castle'), text = old.castle.text, storage = memory({ [key]: text }), slot = G.openWorld(storage, 'castle'), { cells } = slot.data;
  G.setSize(slot.data.size);
  const keeper = G.makeKeeper(storage, slot, cells);
  cells[G.index(16, 4, 13)] = G.LANTERN; keeper.touch(4);
  assert.equal(keeper.save(0.3), true);
  assert.equal(storage.getItem(key + '.v1'), text);
  assert.equal(storage.getItem(key + '.bak'), text);
  const again = G.openWorld(storage, 'castle');
  assert.deepEqual([again.key, again.data.v, again.data.time], [key, 2, 0.3]);
  same(again.data.cells, cells);
});
test('if the old save cannot be set aside, nothing is written over it', () => {
  const key = G.worldKey('castle'), storage = memory({ [key]: old.castle.text }), slot = G.openWorld(storage, 'castle'), { cells } = slot.data;
  G.setSize(slot.data.size);
  const put = storage.setItem;
  storage.setItem = (k, v) => { if (k.endsWith('.v1')) throw new Error('full'); put(k, v); };
  cells[0] = G.BOUNCE;
  assert.equal(G.makeKeeper(storage, slot, cells).save(0.3), false);
  assert.equal(storage.getItem(key), old.castle.text);
});
test('a damaged island is left where it is and the last good copy opens beside it', () => {
  const key = G.worldKey('snow'), storage = memory({ [key]: old.snow.text });
  G.openWorld(storage, 'snow');
  storage.setItem(key, old.snow.text.slice(0, 200));
  const slot = G.openWorld(storage, 'snow');
  assert.deepEqual([slot.key, slot.rescued, sha(slot.data.cells)], [key + '.2', true, old.snow.sha]);
  assert.equal(storage.getItem(key + '.bak'), old.snow.text, 'the good copy is not replaced');
  G.setSize(slot.data.size);
  G.makeKeeper(storage, slot, slot.data.cells).save(0.2);
  assert.equal(storage.getItem(key), old.snow.text.slice(0, 200));
  assert.equal(sha(G.openWorld(storage, 'snow').data.cells), old.snow.sha);
});
test('saving only what changed is the same as saving everything', () => {
  let seed = 9;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const { cells } = G.buildScene('wander'), storage = memory(), slot = G.openWorld(storage, 'wander'), keeper = G.makeKeeper(storage, slot, cells);
  for (let n = 0; n < 60; n++) {
    const x = Math.floor(random() * G.W), y = Math.floor(random() * G.H), z = Math.floor(random() * G.D);
    cells[G.index(x, y, z)] = Math.floor(random() * G.COUNT); keeper.touch(y);
    assert.equal(keeper.save(0.5), true);
    same(G.decodeWorld(storage.getItem(slot.key)).cells, cells);
  }
});
test('friends, berries and finds are remembered, and odd values are put right', () => {
  const care = G.decodeCare(JSON.stringify({ v: 1, bar: [7, 500, 'x', 48], berries: 1e9, found: -2, pets: { meadow: [['puffalo', 9, 0], 3, ['emberkit', 2, 1]] }, at: { meadow: [1, 2, 3, 0], snow: [1, 'x', 3, 0] } }));
  assert.deepEqual(care, { v: 1, bar: [7, 48], berries: 99, found: 0, pin: '', pets: { meadow: [['puffalo', 5, 0], ['emberkit', 2, 1]] }, at: { meadow: [1, 2, 3, 0] } });
  for (const bad of ['', '{', '{"v":2}', 'null']) assert.equal(G.decodeCare(bad), null);
});
test('a block is in the private files the moment it is placed, even if the app dies then and there', async () => {
  const { boot } = await import('./parent-harness.mjs');
  const files = new Map([[G.worldKey('meadow'), old.meadow.text]]);
  const device = { put: (k, v) => { files.set(k, v); return true; }, get: (k) => files.get(k) ?? null, remove: (k) => files.delete(k) || true, keys: () => JSON.stringify([...files.keys()]) };
  const open = () => boot({ device, page: '/blocks/index.html' }).window.localStorage;
  const storage = open(), slot = G.openWorld(storage, 'meadow'), { cells } = slot.data;
  G.setSize(slot.data.size);
  const keeper = G.makeKeeper(storage, slot, cells);
  for (const block of [G.BRICK, G.DOOR]) {
    cells[G.index(15, 9, 15)] = block; keeper.touch(9); keeper.save(0.2);
    // No waiting at all: a new start sees only the files.
    same(G.openWorld(open(), 'meadow').data.cells, cells);
  }
  // And the game asks for exactly that, with no timer in between.
  const game = readFileSync(new URL('../overlay/blocks/game.js', import.meta.url), 'utf8');
  assert.match(game, /function write\(changes\) \{[^]*?dirtySave = true;\n  saveNow\(\);/);
  assert.doesNotMatch(game, /setTimeout\(saveNow/);
});
