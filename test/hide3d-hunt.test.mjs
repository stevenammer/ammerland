import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../overlay/hide3d/vendor/three.module.js';
import * as H from '../overlay/hide3d/hunt.js';
import { crawl, heading, letGo, stance } from '../overlay/hide3d/crawl.js';
import { makeFloor } from '../overlay/hide3d/walk.js';

const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ({ addColorStop() {} })) });
globalThis.document ||= { createElement: () => ({ getContext: () => ctx }) };
const { ROOMS } = await import('../overlay/hide3d/rooms.js');
const { makeBuilder } = await import('../overlay/hide3d/kit.js');

// ---------- what is in the little picture ----------
const S = H.SIDE, pic = (paint) => { const a = new Uint8Array(S * S * 4); for (let i = 0; i < S * S; i++) a.set(paint(i % S, (i / S) | 0), i * 4); return a; };
const wall = (x, y) => [...((x >> 2) % 2 ? [226, 60, 70] : [250, 240, 230]), 255];
const body = (r, colour) => (x, y) => (Math.hypot(x - S / 2, y - S / 2) < r * S / 48 ? [...colour(x, y), 128] : wall(x, y));
const back = pic(wall), look = (r, colour, spread = 0.3) => H.compare(pic(body(r, colour)), back, spread);
const same = (x, y) => wall(x, y).slice(0, 3), white = () => [255, 255, 255], shifted = (x, y) => wall(x + 4, y).slice(0, 3), flat = () => [238, 150, 150];

test('paint that carries the wall on shows nothing; white, wrong and shifted paint show', () => {
  const s = (c, far = 2) => H.standsOut({ ...look(14, c), far });
  assert.equal(s(same), 0);
  assert.ok(s(white) > 0.5, `${s(white)}`);
  assert.ok(s(() => [40, 90, 220]) > 0.9);
  assert.ok(s(shifted) > 0.3 && s(shifted) <= s(() => [40, 90, 220]));
  // The right average color is a fair disguise from across the room, and a poor one nose to nose.
  assert.ok(s(flat, 5) <= s(flat, 1.2));
  assert.equal(H.standsOut({ ...H.compare(back, back, 0.3), far: 2 }), 0);
});
test('a bigger or closer hider stands out more, and being behind something helps', () => {
  const at = (r, far) => H.standsOut({ ...look(r, white, 0.9 / far), far });
  assert.ok(at(16, 2) >= at(6, 2) && at(16, 2) > at(16, 6));
  assert.ok(at(3, 4) < at(16, 4) * 0.6);
});

// ---------- making up his mind ----------
const stare = (out, seconds, o) => { const d = H.freshDoubt(); let t = 0; while (t < seconds && d.sure < 1) { H.doubt(d, out, 0.25, o); t += 0.25; } return { ...d, t }; };
test('doubt grows with what is seen, never by chance, and moving makes it worse', () => {
  assert.equal(stare(0, 60).sure, 0);
  assert.equal(stare(0.05, 60).sure, 0);
  assert.equal(stare(1, 9).sure, 1);
  assert.ok(stare(1, 9).t <= 1.5);
  assert.deepEqual(stare(0.4, 2), stare(0.4, 2));
  assert.ok(stare(0.4, 9, { moving: 1 }).t < stare(0.4, 9).t);
  assert.ok(stare(0.04, 3, { moving: 1 }).sure > stare(0.04, 3).sure);
  assert.ok(stare(0.4, 2, { angle: 1 }).sure < stare(0.4, 2).sure);
  assert.equal(stare(1, 9, { angle: 1.2 }).sure, 0);
});
test('a wall he has just stared at stays a wall for a while', () => {
  const d = { ...H.freshDoubt(), tired: 5 };
  H.doubt(d, 0.5, 1);
  assert.ok(d.sure < stare(0.5, 1).sure);
  H.forget(d, 6);
  assert.equal(d.tired, 0);
});

// ---------- on foot ----------
function room(r) {
  const group = new THREE.Group(), box = new THREE.Box3(), b = makeBuilder(group), ray = new THREE.Raycaster();
  r.build(b);
  group.updateMatrixWorld(true);
  const floor = makeFloor(b.surfaces.filter((m) => m.position.y > -2 && Math.abs(m.position.x) < 12).map((m) => { box.setFromObject(m); return { x0: box.min.x, x1: box.max.x, y0: box.min.y, y1: box.max.y, z0: box.min.z, z1: box.max.z }; }));
  const still = b.surfaces.filter((m) => !m.userData.moves);
  const cast = (from, dir, reach) => { ray.set(from, dir); ray.far = reach; const h = ray.intersectObjects(still, false)[0]; return h ? { point: h.point, normal: h.face.normal.clone().transformDirection(h.object.matrixWorld) } : null; };
  return { floor, cast };
}
const seeded = (n) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
function play(r, hiders, { out, moving = () => 0, seconds = 90, seed = 7, keen = 1 }) {
  const log = [], world = { plan: r.floor, cells: r.floor.cells, hiders: () => hiders.filter((h) => !h.caught), at: (h) => h, tell: (what, d) => { log.push([what, d.hider?.id]); if (what === 'tag') d.hider.caught = true; } };
  const h = H.makeHunter(world, { x: r.floor.start.x, z: r.floor.start.z, yaw: Math.PI, rand: seeded(seed), keen });
  const seen = new Map();
  for (let t = 0; t < seconds; t += 0.05) {
    h.update(0.05);
    assert.ok(r.floor.free(h.x, h.z) || h.t < 0.2, 'walks on free floor');
    for (const x of world.hiders()) if (h.sees(x)) { seen.set(x.id, (seen.get(x.id) || 0) + 0.05); h.saw(x, out(x, h), 0.05, moving(x)); }
  }
  return { log, seen, hunter: h };
}
const spots = () => [{ id: 'a', x: -4.4, y: 1.5, z: -2 }, { id: 'b', x: 4.4, y: 3.2, z: 1 }, { id: 'c', x: 0, y: 0.4, z: -1 }, { id: 'd', x: -4.4, y: 0.5, z: 2.5 }];
test('he looks into every corner of every room within one hunt', () => {
  for (const r of ROOMS) { const { seen } = play(room(r), spots(), { out: () => 0 }); for (const s of spots()) assert.ok(seen.get(s.id) > 1, `${r.id} ${s.id} ${seen.get(s.id)}`); }
});
test('the plain one is caught and the well painted one is not, whatever way he walks', () => {
  const r = room(ROOMS[0]);
  for (let seed = 1; seed < 13; seed++) {
    const hiders = spots();
    play(r, hiders, { out: (h) => (h.id === 'a' || h.id === 'c' ? 0.9 : 0.04), seed });
    assert.deepEqual(hiders.map((h) => !!h.caught), [true, false, true, false], `seed ${seed}`);
  }
});
test('nearly good paint gets a stare, and only then a yes or a no', () => {
  const r = room(ROOMS[0]), hiders = [spots()[2]];
  const { log } = play(r, hiders, { out: (h, by) => (Math.hypot(h.x - by.x, h.z - by.z) < 2.6 ? 0.02 : 0.4) });
  const what = log.map((l) => l[0]);
  assert.ok(what.includes('curious') && what.includes('stare') && what.includes('fooled') && !what.includes('tag'), what.join());
});
test('a whistle brings him, loud feet turn his head, tiptoes pass unheard from afar', () => {
  const r = room(ROOMS[0]), make = () => { const h = H.makeHunter({ plan: r.floor, cells: r.floor.cells, hiders: () => [], at: (x) => x, tell() {} }, { x: r.floor.start.x, z: r.floor.start.z, rand: seeded(3) }); h.update(1.3); return h; };
  const p = { x: 0, y: 0.5, z: -1 }, h = make(), before = Math.hypot(h.x - p.x, h.z - p.z);
  assert.equal(h.hear(p, 'creep'), false);
  assert.equal(h.hear(p, 'whistle'), true);
  for (let i = 0; i < 40; i++) h.update(0.05);
  assert.ok(Math.hypot(h.x - p.x, h.z - p.z) < before - 1);
});

// ---------- a chameleon's walk ----------
test('she walks up a wall, never through one, and lets go again', () => {
  for (const r of ROOMS) {
    const { cast, floor } = room(r), p = new THREE.Vector3(floor.start.x, 0.05, 2), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(-1, 0, 0);
    let high = 0;
    for (let i = 0; i < 400; i++) {
      const was = up.clone(), what = crawl(cast, p, up, dir, 0.06);
      if (what === 'climb') dir.copy(was); else if (what === 'over') dir.copy(was).negate();
      dir.addScaledVector(up, -dir.dot(up)); if (dir.lengthSq() < 1e-6) dir.set(0, 0, -1).addScaledVector(up, up.z); dir.normalize();
      high = Math.max(high, p.y);
      assert.ok(Math.abs(p.x) <= 5.03 && p.y > -0.31 && p.y < 4.36 && p.z > -3.61 && p.z < 3.06, `${r.id} ${p.toArray()}`);
    }
    assert.ok(high > 1.2, `${r.id} only climbed to ${high}`);
    p.y = Math.max(p.y, 1); letGo(cast, p, up);
    assert.ok(up.y > 0.5, r.id);
  }
});
test('a push up the stick means away on the floor and up on a wall', () => {
  const cam = new THREE.PerspectiveCamera(60, 1); cam.position.set(0, 2, 3); cam.lookAt(0, 0.5, 0);
  const out = new THREE.Vector3();
  heading(out, cam, new THREE.Vector3(0, 1, 0), 0, -1); assert.ok(out.z < -0.9 && Math.abs(out.y) < 1e-6);
  heading(out, cam, new THREE.Vector3(0, 0, 1), 0, -1); assert.ok(out.y > 0.9);
  heading(out, cam, new THREE.Vector3(0, 0, 1), 1, 0); assert.ok(out.x > 0.9);
  const q = stance(new THREE.Quaternion(), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0));
  const nose = new THREE.Vector3(-1, 0, 0).applyQuaternion(q), top = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
  assert.ok(nose.y > 0.99 && top.z > 0.99);
});
test('stars: lasting to the bell is two, and being cheeky earns the third', () => {
  assert.equal(H.hidingStars({ caught: false, lasted: 1, fooled: 0, whistles: 0 }), 2);
  assert.equal(H.hidingStars({ caught: false, lasted: 1, fooled: 1, whistles: 0 }), 3);
  assert.equal(H.hidingStars({ caught: true, lasted: 0.6, fooled: 3, whistles: 3 }), 1);
  assert.equal(H.hidingStars({ caught: true, lasted: 0.2, fooled: 0, whistles: 0 }), 0);
});
