// First person walking: what is aimed at, a level view, and not starting nose to a wall.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../overlay/blocks/world.js';
import * as E from '../overlay/blocks/eyes.js';

const floor = () => {
  const cells = G.createCells();
  for (let z = 0; z < G.D; z++) for (let x = 0; x < G.W; x++) cells[G.index(x, 0, z)] = G.STONE;
  return cells;
};
const eye = { x: 16.5, y: 1 + E.EYE, z: 16.5 };

test('looking down a little finds the ground just ahead', () => {
  const hit = E.aim(floor(), eye, 0, 0.4);
  assert.deepEqual([hit.x, hit.y, hit.block], [16, 0, G.STONE]);
  assert.ok(hit.z < 16 && hit.z > 11);
  assert.deepEqual(hit.place, { x: 16, y: 1, z: hit.z });
});
test('the sky and far away things are out of reach', () => {
  assert.equal(E.aim(floor(), eye, 0, -0.5), null);
  const cells = floor();
  cells[G.index(16, 2, 4)] = G.BRICK;
  assert.equal(E.aim(cells, eye, 0, 0), null);
  cells[G.index(16, 2, 13)] = G.BRICK;
  assert.equal(E.aim(cells, eye, 0, 0).z, 13);
});
test('the eyes stay level on land and while floating', () => {
  const cells = floor();
  assert.equal(E.eyeHeight(cells, { x: 16.5, y: 1, z: 16.5 }), 1 + E.EYE);
  cells[G.index(16, 1, 16)] = G.WATER;
  cells[G.index(16, 2, 16)] = G.WATER;
  const heights = [1.9, 2.4, 2.7, 3.0, 3.2].map((y) => E.eyeHeight(cells, { x: 16.5, y, z: 16.5 }));
  assert.equal(new Set(heights).size, 1, String(heights));
  assert.equal(E.eyeHeight(cells, { x: 16.5, y: 3, z: 16.5 }, true), 3 + E.EYE, 'standing on a bank does not dip');
});
test('gliding never leaves the eyes in the ground or far behind', () => {
  const cells = floor(), p = { x: 16.5, y: 5, z: 16.5 };
  assert.ok(E.follow(cells, p, 1, 1 / 60) >= p.y + 0.6);
  let y = 7;
  for (let i = 0; i < 60; i++) y = E.follow(cells, p, y, 1 / 60);
  assert.ok(Math.abs(y - (p.y + E.EYE)) < 0.01);
});
test('walking starts facing open space', () => {
  const cells = floor(), p = { x: 16.5, y: 1, z: 16.5 };
  assert.equal(E.openYaw(cells, p, 0), 0);
  for (let x = 14; x <= 18; x++) for (let y = 1; y <= 3; y++) cells[G.index(x, y, 15)] = G.STONE;
  const yaw = E.openYaw(cells, p, 0);
  assert.notEqual(yaw, 0);
  assert.ok(!E.aim(cells, eye, yaw, 0) || E.aim(cells, eye, yaw, 0).t >= 5);
});
test('the view from behind tilts over a wall instead of closing in', () => {
  const cells = floor(), at = { x: 16.5, y: 2.1, z: 16.5 };
  assert.deepEqual(E.behindView(cells, at, 0, 0.45, 9), { pitch: 0.45, dist: 9 });
  for (let x = 10; x <= 22; x++) for (let y = 1; y <= 4; y++) cells[G.index(x, y, 19)] = G.STONE;
  const view = E.behindView(cells, at, 0, 0.45, 9);
  assert.ok(view.pitch > 0.45 && view.dist >= 6, JSON.stringify(view));
});
test('the view from behind shows all of the friend, not just the hat', () => {
  // A low wall right behind: the line to the head clears it, the legs do not.
  const cells = floor(), at = { x: 16.5, y: 2.1, z: 16.5 };
  for (let x = 8; x <= 24; x++) cells[G.index(x, 1, 18)] = G.PLANKS;
  assert.equal(E.seen(cells, at, 0, 0.3, 9), false);
  const view = E.behindView(cells, at, 0, 0.3, 9);
  assert.ok(view.dist >= 4.5 && E.seen(cells, at, 0, view.pitch, view.dist), JSON.stringify(view));
});
test('wherever she stands in the starter places, the view from behind sees her', () => {
  let spots = 0, hidden = 0;
  for (const scene of G.SCENES) {
    const { cells } = G.buildScene(scene.id);
    for (let z = 2; z < G.D - 2; z += 2) for (let x = 2; x < G.W - 2; x += 2) {
      const y = G.topSolid(cells, x, z) + 1;
      if (y < G.SEA || y > G.SEA + 2) continue; // on the ground, not on roofs
      const at = { x: x + 0.5, y: y + 1.1, z: z + 0.5 };
      for (let i = 0; i < 8; i++) {
        const view = E.behindView(cells, at, i * Math.PI / 4, 0.45, 9);
        spots++;
        if (!E.seen(cells, at, i * Math.PI / 4, view.pitch, view.dist)) hidden++;
      }
    }
  }
  assert.ok(spots > 1000 && hidden / spots < 0.01, `${hidden} of ${spots}`);
});
