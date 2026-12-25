// Moving about, doors, beds, stairs, digging what follows, animals and the little quests.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../overlay/blocks/world.js';
import * as P from '../overlay/blocks/physics.js';
import * as Q from '../overlay/blocks/quests.js';
import { buildChunk, findLamps, findRoofs, CHUNK } from '../overlay/blocks/mesher.js';

const floor = () => {
  G.setSize(G.SMALL);
  const cells = G.createCells();
  for (let z = 0; z < G.D; z++) for (let x = 0; x < G.W; x++) cells[G.index(x, 0, z)] = G.STONE;
  return cells;
};
const put = (cells, ...list) => { for (const [x, y, z, b] of list) cells[G.index(x, y, z)] = b; };
const stand = (x, y, z) => { const b = P.makeBody(); Object.assign(b.pos, { x, y, z }); return b; };
const go = (cells, body, wish, seconds, hold = false) => { let did = { bounced: false, step: 0, jumped: 0 }; for (let t = 0; t < seconds; t += 1 / 50) { const d = P.moveBody(cells, body, wish, 1 / 50, hold); did.bounced ||= d.bounced; did.step += d.step; did.jumped += d.jumped; } return did; };
// Walks toward each place in turn, the way a child would push the stick.
function visit(cells, body, places, most = 6) {
  for (const [x, z] of places) {
    let t = 0;
    while (Math.hypot(x - body.pos.x, z - body.pos.z) > 0.2) {
      const d = Math.hypot(x - body.pos.x, z - body.pos.z);
      P.moveBody(cells, body, { x: (x - body.pos.x) / d * 0.6, z: (z - body.pos.z) / d * 0.6 }, 1 / 50);
      if ((t += 1 / 50) > most) return `stuck at ${body.pos.x.toFixed(2)},${body.pos.y.toFixed(2)},${body.pos.z.toFixed(2)} going to ${x},${z}`;
    }
  }
  return 'there';
}

test('walking starts and stops at once, and is the same speed on a slow tablet', () => {
  const cells = floor(), a = stand(5, 1, 16), b = stand(5, 1, 16);
  for (let i = 0; i < 60; i++) P.moveBody(cells, a, { x: 1, z: 0 }, 1 / 60);
  for (let i = 0; i < 20; i++) P.moveBody(cells, b, { x: 1, z: 0 }, 1 / 20);
  assert.ok(a.pos.x > 9 && Math.abs(a.pos.x - b.pos.x) < 0.15, `${a.pos.x} ${b.pos.x}`);
  const x = a.pos.x; go(cells, a, { x: 0, z: 0 }, 0.5);
  assert.ok(a.pos.x - x < 0.4 && a.vx === 0);
});
test('one block is hopped by itself, two are a wall, and she never ends up inside anything', () => {
  const cells = floor();
  for (let z = 0; z < 32; z++) put(cells, [10, 1, z, G.STONE], [14, 1, z, G.STONE], [14, 2, z, G.STONE], [14, 3, z, G.STONE]);
  const b = stand(8, 1, 16); go(cells, b, { x: 1, z: 0 }, 4);
  assert.ok(b.pos.x > 13 && b.pos.x < 14, String(b.pos.x));
  assert.equal(P.touching(cells, b.pos.x, b.pos.y, b.pos.z), null);
});
test('a fence stops her, an open door lets her by and a shut one does not', () => {
  const cells = floor();
  for (let z = 0; z < 32; z++) put(cells, [10, 1, z, G.FENCE]);
  const b = stand(8, 1, 16.5); go(cells, b, { x: 1, z: 0 }, 2);
  assert.ok(b.pos.x < 10.5);
  for (const open of [0, 4]) {
    const wall = floor();
    for (let z = 0; z < 32; z++) for (let y = 1; y < 4; y++) put(wall, [10, y, z, G.BRICK]);
    put(wall, [10, 1, 16, G.DOOR + 1 + open], [10, 2, 16, G.DOOR + 9 + open]);
    const c = stand(8, 1, 16.6); go(wall, c, { x: 1, z: 0 }, 2);
    assert.equal(c.pos.x > 10.9, !!open, `open ${open}: ${c.pos.x}`);
  }
});
test('stairs are walked up and down without a jump', () => {
  const cells = floor();
  for (let i = 0; i < 5; i++) put(cells, [10 + i, 1 + i, 16, G.STAIR + 3]);
  for (let x = 15; x < 20; x++) put(cells, [x, 5, 16, G.PLANKS]);
  const b = stand(8, 1, 16.5), did = go(cells, b, { x: 0.7, z: 0 }, 3);
  assert.equal(did.jumped, 0); assert.ok(b.pos.y > 5.9, String(b.pos.y));
  let air = 0;
  for (let i = 0; i < 150; i++) { P.moveBody(cells, b, { x: -0.7, z: 0 }, 1 / 50); if (!b.ground) air++; }
  assert.ok(b.pos.y < 1.01 && air < 12, `${b.pos.y} in the air ${air}`);
});
test('jumping forgives a moment early or late, and a bouncy block throws her high', () => {
  const cells = floor(), b = stand(16, 1.25, 16); b.ground = false; b.vy = -4; b.air = 1; b.wants = 0.16;
  assert.equal(go(cells, b, { x: 0, z: 0 }, 0.12).jumped, 1);
  put(cells, [16, 0, 16, G.BOUNCE]);
  const c = stand(16.5, 4, 16.5); c.ground = false;
  let top = 0, bounced = false;
  for (let i = 0; i < 100; i++) { const d = P.moveBody(cells, c, { x: 0, z: 0 }, 1 / 50); bounced ||= d.bounced; if (bounced) top = Math.max(top, c.pos.y); }
  assert.ok(bounced && top > 3, String(top));
});
test('she floats in water and can climb out', () => {
  const { cells } = G.buildScene('meadow'), b = stand(20.5, 3.2, 20.5);
  go(cells, b, { x: 0, z: 0 }, 3);
  assert.ok(b.pos.y > G.SEA && b.pos.y < G.SEA + 1, String(b.pos.y));
  go(cells, b, { x: 0, z: 1 }, 5);
  assert.ok(b.pos.y >= G.SEA + 1 || b.pos.z > 25, JSON.stringify(b.pos));
});

test('a door and a bed go in whole, face her way, and come out whole', () => {
  const cells = floor();
  for (let face = 0; face < 4; face++) {
    const door = G.fits(cells, 16, 1, 16, G.DOOR, face).list, bed = G.fits(cells, 16, 1, 16, G.BED, face).list;
    for (const list of [door, bed]) {
      const now = cells.slice();
      for (const [i, b] of G.ripple(now, list)) now[i] = b;
      assert.equal(now.filter((b) => G.isDoor(b) || G.isBed(b)).length, 2);
      for (const [x, y, z] of list) {
        const gone = now.slice();
        for (const [i, b] of G.ripple(gone, [[x, y, z, G.AIR]])) gone[i] = b;
        assert.deepEqual(gone, cells, 'either half takes both');
      }
      // Taking the floor away takes it too.
      const under = now.slice();
      for (const [i, b] of G.ripple(under, [[16, 0, 16, G.WATER]])) under[i] = b;
      assert.equal(under.filter((b) => G.isDoor(b) || G.isBed(b)).length, 0);
    }
  }
  assert.ok(G.fits(cells, 16, 5, 16, G.DOOR, 0).why && G.fits(cells, 16, 1, 0, G.BED, 0).why && G.fits(cells, 16, G.H, 16, G.BRICK, 0).why);
  put(cells, [16, 1, 15, G.STONE]);
  assert.ok(G.fits(cells, 16, 1, 16, G.BED, 0).why);
});
test('a door is never built over, and the ground under it means the door', () => {
  const cells = floor();
  put(cells, [16, 1, 16, G.DOOR], [16, 2, 16, G.DOOR + 8]);
  assert.ok(G.fits(cells, 16, 1, 16, G.BRICK, 0).why);
  const down = G.whole(cells, G.raycast(cells, { x: 16.5, y: 5, z: 18.5 }, { x: 0, y: -0.85, z: -0.35 }));
  assert.deepEqual([down.block, down.y], [G.DOOR, 1]);
});
test('opening a door changes both halves and nothing else', () => {
  const cells = floor();
  put(cells, [16, 1, 16, G.DOOR + 2], [16, 2, 16, G.DOOR + 10], [16, 3, 16, G.BRICK]);
  assert.equal(G.ripple(cells, [[16, 1, 16, G.DOOR + 6], [16, 2, 16, G.DOOR + 14]]).length, 2);
});
test('a finger goes past the gaps in thin things', () => {
  const cells = floor(); put(cells, [16, 1, 16, G.FENCE], [16, 1, 14, G.BRICK]);
  const from = (x, y) => G.raycast(cells, { x, y, z: 20 }, { x: 0, y: 0, z: -1 });
  assert.equal(from(16.5, 1.5).block, G.FENCE);
  assert.equal(from(16.05, 1.95).block, G.BRICK);
  put(cells, [16, 1, 16, G.FLOWER]);
  const hit = from(16.5, 1.3);
  assert.deepEqual([hit.block, hit.place], [G.FLOWER, { x: 16, y: 1, z: 17 }]);
  assert.equal(from(16.5, 1.9).block, G.BRICK);
});

test('everything promised on Wander Isle can be reached on foot', () => {
  const { cells } = G.buildScene('wander');
  assert.equal(cells.filter((b) => b === G.CHEST).length, G.TREASURES.length);
  const [sx, sz] = G.sceneById('wander').spawn, me = () => stand(sx + 0.5, G.SEA + 1, sz + 0.5);
  assert.equal(P.touching(cells, sx + 0.5, G.SEA + 1, sz + 0.5), null);
  const open = (list) => { for (const [x, y, z] of list) for (const dy of [0, 1]) cells[G.index(x, y + dy, z)] += 4; };
  const doors = []; for (let y = 0; y < G.H; y++) for (let z = 0; z < G.D; z++) for (let x = 0; x < G.W; x++) { const b = G.get(cells, x, y, z); if (G.isDoor(b) && b < G.DOOR + 8) doors.push([x, y, z]); }
  assert.equal(doors.length, 2);
  open(doors);
  // Into the cottage.
  assert.equal(visit(cells, me(), [[31.5, 38], [31.6, 34.5]]), 'there');
  // Through the cave, past the chest room and out of the other side.
  const cave = me(); assert.equal(visit(cells, cave, [[35.9, 41], [35.9, 34], [43.5, 34], [43.5, 28], [43.5, 24], [43.5, 19.5], [38, 19.5], [33, 19.5], [28.5, 19.5]]), 'there');
  assert.ok(cave.pos.y < G.SEA + 4);
  // Up the tower to its chest.
  const up = me(); assert.equal(visit(cells, up, [[40, 45], [47.5, 49], [47.6, 45], [45.5, 45.4], [45.5, 41.5], [49.5, 41.5], [49.5, 43.5], [48.6, 44.5]]), 'there');
  assert.ok(up.pos.y > G.SEA + 8, String(up.pos.y));
});

test('quests notice what she builds, not what an island came with', () => {
  for (const scene of G.SCENES) {
    const { cells } = G.buildScene(scene.id);
    assert.deepEqual(Q.finished(cells, Q.countUp(cells), []), [], scene.id);
  }
  const cells = floor(), start = Q.countUp(cells);
  put(cells, [10, 1, 10, G.BED], [10, 1, 9, G.BED + 4], [12, 1, 12, G.DOOR], [12, 2, 12, G.DOOR + 8], [11, 1, 10, G.LANTERN]);
  assert.deepEqual(Q.finished(cells, start, []), []);
  put(cells, [10, 4, 10, G.PLANKS]);
  assert.deepEqual(Q.finished(cells, start, []), ['house']);
  assert.deepEqual(Q.finished(cells, start, ['house']), []);
  put(cells, [20, 1, 20, G.TABLE], [21, 1, 20, G.CHAIR], [19, 1, 20, G.CHAIR + 2]);
  assert.deepEqual(Q.finished(cells, start, ['house']), ['picnic']);
});
test('a pen counts only when it is closed', () => {
  const cells = floor();
  for (let i = 0; i < 6; i++) put(cells, [10 + i, 1, 10, G.FENCE], [10 + i, 1, 15, G.FENCE], [10, 1, 10 + i, G.FENCE], [15, 1, 10 + i, G.FENCE]);
  const at = { x: 12.5, y: 1, z: 12.5 };
  assert.equal(Q.penned(cells, at), true);
  assert.equal(Q.penned(cells, { x: 20.5, y: 1, z: 20.5 }), false);
  put(cells, [10, 1, 12, G.AIR]);
  assert.equal(Q.penned(cells, at), false);
  put(cells, [10, 1, 12, G.DOOR + 1], [10, 2, 12, G.DOOR + 9]);
  assert.equal(Q.penned(cells, at), true);
});
test('every kind of block can be drawn, with whole numbers of triangles in range', () => {
  const cells = floor();
  for (let b = 1; b < G.COUNT; b++) put(cells, [1 + (b * 2) % 30, 1 + Math.floor(b / 15) * 2, 4 + (b % 7) * 3, b]);
  const lamps = findLamps(cells), roof = findRoofs(cells);
  assert.ok(lamps.length >= 4);
  for (let z = 0; z < G.D / CHUNK; z++) for (let x = 0; x < G.W / CHUNK; x++) for (const part of Object.values(buildChunk(cells, x, z, lamps, roof))) {
    assert.equal(part.position.length, part.count * 12); assert.equal(part.index.length, part.count * 6);
    assert.ok(part.position.every(Number.isFinite) && part.index.every((i) => i < part.count * 4));
  }
});
test('every block in the bag has a name, a shelf, and somewhere to be found', () => {
  assert.equal(new Set(G.PICKABLE).size, G.PICKABLE.length);
  for (const b of G.PICKABLE) assert.ok(G.nameOf(b) && G.colorOf(b) && G.digTime(b) > 0 && G.digTime(b) < 0.7);
  for (const b of G.FIRST_BAR) assert.ok(G.PICKABLE.includes(b));
});
