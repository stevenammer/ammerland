import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { PLACES, START, HALF, step, turn, back } from '../overlay/room3d/walk.js';
const DOORS = createRequire(import.meta.url)('../overlay/ammerland/doors.js');

test('every door in the painted room can be walked to', () => {
  const ids = PLACES.map((p) => p[0]);
  for (const d of DOORS) if (d.thing) assert.ok(ids.includes(d.thing), d.thing);
  assert.equal(new Set(ids).size, ids.length);
  const models = readFileSync('scripts/room-art/models.js', 'utf8');
  for (const [, model] of PLACES) assert.match(models, new RegExp(`(const|function) ${model}\\b`), model);
});

test('she walks the way she is looking and stays in the room', () => {
  let you = { ...START };
  assert.ok(step(you, 1, 0, 0.05).z < you.z);
  assert.ok(step(you, 0, 1, 0.05).x > you.x);
  for (let i = 0; i < 500; i++) you = step(you, 1, 1, 0.05);
  assert.ok(Math.abs(you.x) < HALF && Math.abs(you.z) < HALF);
});

test('furniture is walked round, not through', () => {
  const solid = [{ x: 0, z: 0, r: 1 }];
  let you = { x: 0, z: 3, yaw: 0, pitch: 0 };
  for (let i = 0; i < 100; i++) { you = step(you, 1, 0, 0.05, solid); assert.ok(Math.hypot(you.x, you.z) >= 1.4); }
});

test('looking up and down stops before it flips, and a bad saved place starts over', () => {
  assert.equal(turn(START, 0, 9999).pitch, 0.85);
  assert.equal(turn(START, 0, -9999).pitch, -0.6);
  for (const bad of [null, 'x', '{}', '{"x":99,"z":0,"yaw":0,"pitch":0}']) assert.deepEqual(back(bad), START);
});

test('the built app carries everything the walking room loads', () => {
  for (const f of ['room3d/room3d.js', 'room3d/walk.js', 'room3d/art/kit.js', 'room3d/art/models.js', 'room3d/art/layout.js', 'hide3d/vendor/three.module.js']) assert.ok(existsSync('www/' + f), f);
  assert.doesNotMatch(readFileSync('www/room3d/art/kit.js', 'utf8'), /\/overlay\//);
});
