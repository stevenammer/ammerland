import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../overlay/fidget-trade/logic.js';
import { FIDGETS, PACKS, inPack } from '../overlay/fidget-trade/catalog.js';

test('a finished pack never gives two repeats running while any toy is still missing', () => {
  let seed = 7;
  const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const pack of PACKS) {
    const inside = inPack(pack), state = L.loadSave(JSON.stringify({ sparks: 360, owned: Object.fromEntries(inside.map((f) => [f.id, 1])) }), 0);
    let last = true, turns = 0;
    while (FIDGETS.some((f) => !L.count(state, f.id))) {
      assert.ok(++turns < 1000);
      state.sparks = L.PACK_COST;
      const won = L.openPack(state, rng, pack);
      assert.ok(won.isNew || last, `two repeats running from ${pack.id}`);
      assert.equal(won.guest, !inside.includes(won.toy));
      last = won.isNew;
    }
    state.sparks = L.PACK_COST;
    assert.ok(L.openPack(state, rng, pack).toy);
  }
});
