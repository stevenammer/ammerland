import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const dir = new URL('../overlay/dress-to-impress/', import.meta.url);
const read = (f) => readFileSync(new URL(f, dir), 'utf8');

test('the doll does not start bald', () => {
  const box = { module: { exports: {} } };
  box.window = box;
  vm.runInNewContext(read('logic.js'), box);
  const L = box.module.exports.wear ? box.module.exports : box.DressLogic;
  const hair = read('game.js').match(/const HAIR = \{ girl: '([^']+)', boy: '([^']+)' \}/);
  for (const [body, id] of [['girl', hair[1]], ['boy', hair[2]]]) {
    const next = { ...L.emptyLook(), body };
    assert.equal(L.wear(next, 'hair', id).items.hair, id);
  }
});
