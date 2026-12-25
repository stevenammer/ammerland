import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../overlay/hide3d/vendor/three.module.js';
import { SIZES, makeBrush } from '../overlay/hide3d/brush.js';
import { COPY, PRINTS, PRINT_GLSL, inPrint, printName, printNo } from '../overlay/hide3d/prints.js';
import { BACK, FRONT, HALF_X, makeFloor } from '../overlay/hide3d/walk.js';
import * as R from '../overlay/hide3d/rules.js';

const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ({ addColorStop() {} })) });
globalThis.document ||= { createElement: () => ({ getContext: () => ctx }) };
const store = new Map();
globalThis.localStorage ||= { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
const { makeDab, POSES, START_LOOK } = await import('../overlay/hide3d/critter.js');
const { ROOMS } = await import('../overlay/hide3d/rooms.js');
const { SEEKERS } = await import('../overlay/hide3d/seekers.js');
const gear = await import('../overlay/hide3d/gear.js');
const keep = await import('../overlay/hide3d/keep.js');
const acting = await import('../overlay/hide3d/acting.js');

const EYE = new THREE.Vector3(0, 0, 10);
function body() {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 72, 50).scale(0.45, 0.55, 0.3), new THREE.MeshBasicMaterial());
  mesh.updateMatrixWorld(true);
  return { mesh, brush: makeBrush([mesh]) };
}
const hit = (mesh, x, y) => new THREE.Raycaster(new THREE.Vector3(x, y, 10), new THREE.Vector3(0, 0, -1)).intersectObject(mesh, false)[0];

test('every pattern has a shape, some gaps, and repeats like the wallpaper', () => {
  for (const pat of PRINTS) {
    const n = printNo(pat);
    assert.equal(printName(n), pat);
    assert.equal(printName(n + COPY), pat);
    let on = 0;
    for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) {
      const u = (i + 0.37) / 40, v = (j + 0.37) / 40, d = inPrint(n, u, v);
      if (d > 0) on++;
      assert.equal(d > 0, inPrint(n + COPY, u - 3, v + 2) > 0, `${pat} repeats`);
    }
    assert.ok(on > 100 && on < 1100, `${pat} covers ${on} of 1600`);
    assert.match(PRINT_GLSL, new RegExp(`n == ${n}\\)`));
  }
  assert.equal(printNo('plain'), 0);
  assert.equal(inPrint(0, 0.1, 0.1), -1);
  // the wallpaper picture: a stripe at the left of each quarter, a big star at (1,1), a dot at the corner
  assert.ok(inPrint(1, 0.02, 0.5) > 0 && inPrint(1, 0.2, 0.5) < 0);
  assert.ok(inPrint(4, 0.25, 0.75) > 0 && inPrint(4, 0.5, 0.5) < 0);
  assert.ok(inPrint(2, 0, 0.999) > 0 && inPrint(3, 0.3, 0.9) > 0 && inPrint(3, 0.1, 0.9) < 0);
});

test('a pattern goes over paint, plain paint covers it, and undo brings it back', () => {
  const { mesh, brush } = body(), at = hit(mesh, 0, 0).point;
  brush.fill('#ffffff');
  brush.begin();
  assert.ok(brush.print(at, SIZES.big, '#ff0000', 'checks', EYE) > 0);
  const seen = new Set();
  for (let x = -0.12; x <= 0.12; x += 0.02) for (let y = -0.12; y <= 0.12; y += 0.02) { const s = brush.sample(hit(mesh, x, y)); seen.add(s.c); assert.deepEqual(s.print, { pat: 'checks', c1: '#ffffff', c2: '#ff0000' }); }
  assert.deepEqual([...seen].sort(), ['#ff0000', '#ffffff']);
  assert.equal(brush.sample(hit(mesh, 0, 0.45)).print, undefined);
  brush.begin();
  brush.stamp(at, SIZES.big, '#0000ff', EYE);
  assert.deepEqual(brush.sample(hit(mesh, 0, 0)), { a: 1, c: '#0000ff' });
  assert.equal(brush.undo(), true);
  assert.equal(brush.sample(hit(mesh, 0, 0)).print.pat, 'checks');
});

test('the sponge copies the wall, lined up with the wall, and scores like the wall', () => {
  const { mesh, brush } = body(), wall = { c1: '#d81e5b', c2: '#ffe14d', pat: 'stripes' };
  for (let y = -0.5; y <= 0.5; y += 0.12) for (let x = -0.4; x <= 0.4; x += 0.12) { const h = hit(mesh, x, y); if (h) brush.copy(h.point, SIZES.big, wall, EYE); }
  const h = hit(mesh, 0, 0);
  assert.equal(brush.sample(h, [0.02, 0.5]).c, wall.c2);
  assert.equal(brush.sample(h, [0.2, 0.5]).c, wall.c1);
  // Stripes on a round jar never line up exactly, so the pattern itself is what counts.
  const painted = Array.from({ length: 10 }, (_, i) => ({ ...brush.sample(h, [i * 0.031, 0.5]), t: i % 2 ? wall.c1 : wall.c2, look: wall }));
  const info = { looks: [{ n: 10, look: wall }], covered: 0, total: 10, painted };
  assert.equal(R.blendScore({ c1: '#2060ff', c2: '#2060ff', pat: 'plain' }, info, true), 100);
  brush.copy(h.point, SIZES.big, { c1: '#112233', c2: '#112233', pat: 'plain' }, EYE);
  assert.deepEqual(brush.sample(h, [0.02, 0.5]), { a: 1, c: '#112233' });
});

test('the wrong pattern in the right colours still helps less than the right one', () => {
  const wall = { c1: '#d81e5b', c2: '#ffe14d', pat: 'stripes' }, base = { c1: '#2060ff', c2: '#2060ff', pat: 'plain' };
  const wearing = (pat) => ({ looks: [{ n: 10, look: wall }], covered: 0, total: 10, painted: Array.from({ length: 10 }, (_, i) => ({ a: 1, c: i % 2 ? wall.c1 : wall.c2, t: i % 3 ? wall.c1 : wall.c2, look: wall, print: { pat, c1: wall.c1, c2: wall.c2 } })) });
  assert.ok(R.blendScore(base, wearing('stripes'), true) > R.blendScore(base, wearing('dots'), true));
  assert.ok(R.blendScore(base, wearing('dots'), true) > R.blendScore(base, { ...wearing('dots'), painted: [] }, true));
});

test('swirling mixes two colours and never invents paint on bare skin', () => {
  const { mesh, brush } = body(), at = hit(mesh, 0, 0).point;
  assert.ok(brush.smudge(at, SIZES.big, EYE) > 0);
  assert.equal(brush.empty(), true);
  brush.stamp(hit(mesh, -0.1, 0).point, SIZES.medium, '#ff0000', EYE);
  brush.stamp(hit(mesh, 0.12, 0).point, SIZES.medium, '#0000ff', EYE);
  for (let i = 0; i < 12; i++) brush.smudge(at, SIZES.big, EYE);
  const c = new THREE.Color(brush.sample(hit(mesh, 0, 0)).c);
  assert.ok(c.r > 0.1 && c.b > 0.1, 'purple in the middle');
});

test('her paint comes back after a save, and damaged saves change nothing', () => {
  const dab = makeDab(START_LOOK, { brush: true }), other = makeDab(START_LOOK, { brush: true });
  dab.brush.fill('#e8484f');
  dab.root.updateMatrixWorld(true);
  const at = new THREE.Vector3(0.04, 0, 0.24);
  dab.brush.print(at, 0.2, '#fdf6ec', 'dots', EYE);
  const text = dab.brush.save();
  assert.ok(text.length < 60000, `${text.length} characters`);
  assert.equal(other.brush.load(text), true);
  assert.equal(other.brush.save(), text);
  for (const bad of ['', 'x', null, undefined, '1:5:AAAA', '2' + text.slice(1), text.slice(0, -40), text.replace(/:[^:]*$/, ':!!!')]) assert.equal(other.brush.load(bad), false, String(bad).slice(0, 12));
  assert.equal(other.brush.save(), text);
  other.brush.wipe();
  assert.equal(other.brush.empty(), true);
});

test('painting a long stroke stays quick', () => {
  const dab = makeDab(START_LOOK, { brush: true });
  dab.root.updateMatrixWorld(true);
  dab.brush.stamp(new THREE.Vector3(0, 0, 0.2), SIZES.medium, '#fff', EYE);
  const t = performance.now();
  for (let i = 0; i < 300; i++) dab.brush.stamp(new THREE.Vector3(-0.5 + i / 300, 0, 0.2), SIZES.medium, '#ff0000', EYE);
  assert.ok((performance.now() - t) / 300 < 3, `${((performance.now() - t) / 300).toFixed(2)} ms a dab`);
});

test('new poses hug the spots they are made for, and the old ones still do', () => {
  for (const [kind, poses] of Object.entries(R.BEST_POSE)) for (const p of poses) assert.ok(R.fits(kind, p));
  assert.ok(R.fits('wall', 'climb') && R.fits('wall', 'hang') && R.fits('floor', 'long') && R.fits('top', 'long'));
  assert.ok(!R.fits('floor', 'climb') && !R.fits('wall', 'long') && !R.fits('floor', 'stand'));
  for (const kind of ['wall', 'floor', 'top']) assert.ok(Object.keys(POSES).filter((p) => R.fits(kind, p)).length >= 3);
});

test('warmer steps as she gets near', () => { assert.deepEqual([9, 4, 2.5, 1].map(R.warmth), [0, 1, 2, 3]); });

// ---------- every room ----------
function plan(room) {
  const group = new THREE.Group(), box = new THREE.Box3();
  return import('../overlay/hide3d/kit.js').then(({ makeBuilder }) => {
    const b = makeBuilder(group);
    room.build(b);
    group.updateMatrixWorld(true);
    const boxes = b.surfaces.filter((m) => m.position.y > -2 && Math.abs(m.position.x) < 12).map((m) => { box.setFromObject(m); return { x0: box.min.x, x1: box.max.x, y0: box.min.y, y1: box.max.y, z0: box.min.z, z1: box.max.z }; });
    return { floor: makeFloor(boxes) };
  });
}
test('in every room she can walk about, never through the furniture, and get everywhere that is free', async () => {
  for (const room of ROOMS) {
    const { floor } = await plan(room);
    assert.ok(floor.cells.length > 180, `${room.id}: ${floor.cells.length} squares of floor`);
    assert.ok(floor.free(floor.start.x, floor.start.z), room.id);
    for (const to of [{ x: -4, z: -2.5 }, { x: 4, z: -2.5 }, { x: 0, z: 0 }, { x: 4, z: 2.5 }]) {
      const path = floor.path(floor.start, to);
      for (const p of path) assert.ok(floor.free(p.x, p.z), room.id);
      let last = path[0] || floor.start;
      for (const p of path) { assert.ok(Math.hypot(p.x - last.x, p.z - last.z) < 0.36); last = p; }
      const p = { ...floor.start };
      for (let i = 0; i < 200; i++) { floor.move(p, (to.x - p.x) * 0.1, (to.z - p.z) * 0.1); assert.ok(floor.free(p.x, p.z), `${room.id} ${p.x} ${p.z}`); }
    }
    const p = { ...floor.start };
    floor.move(p, 50, 50);
    assert.ok(Math.abs(p.x) < HALF_X && p.z < FRONT && p.z > BACK);
  }
});

test('every room has its own seeker with habits, things to accuse and kind words', () => {
  const spoken = [...acting.ACCUSE.map((f) => f('jar')), ...acting.NEAR, ...acting.PATTER, ...acting.COLD_TRAIL];
  for (const { id } of ROOMS) {
    const h = acting.HABITS[id];
    assert.ok(SEEKERS[id] && h, id);
    assert.ok(h.gags.length >= 3 && h.fooled.length >= 3 && acting.PROPS[id].length >= 5, id);
    for (const [name] of h.gags) assert.ok(acting.ACTS[name], name);
    for (const [name, x, y, z] of acting.PROPS[id]) assert.ok(name && Math.abs(x) < 5 && y > 0 && y < 4 && Math.abs(z) < 3.4, `${id} ${name}`);
    spoken.push(h.hello, ...h.gags.map((g) => g[1]), ...h.fooled);
  }
  for (const line of spoken) { assert.ok(line.length < 62, line); assert.doesNotMatch(line, /\b(eat you|kill|hate|stupid|dumb|die|scar(y|ed)|monster|blood)\b/i, line); }
});

test('an act always leaves the seeker upright and where he was', () => {
  for (const [name, a] of Object.entries(acting.ACTS)) {
    const seeker = { root: new THREE.Group() }, inner = new THREE.Group();
    seeker.root.add(inner);
    acting.start(seeker, name);
    let cues = 0;
    for (let t = 0; t < a.dur + 0.5; t += 0.03) { inner.rotation.z = 0; inner.position.y = 0; if (acting.perform(seeker, 0.03)) cues++; assert.ok(Number.isFinite(inner.position.y + inner.rotation.x + inner.scale.y) && inner.scale.y > 0.3, name); }
    assert.equal(cues, 1, name);
    assert.equal(seeker.acting, null);
    assert.deepEqual([inner.rotation.x, inner.rotation.y, inner.position.x, inner.scale.y], [0, 0, 0, 1], name);
  }
});

// ---------- her own Dab, camouflage and photos ----------
test('gear: one thing in each place, earned with stars, and tapping again takes it off', () => {
  assert.deepEqual(gear.toggleGear(['bow', 'jet'], 'crown'), ['jet', 'crown']);
  assert.deepEqual(gear.toggleGear(['crown'], 'crown'), []);
  assert.deepEqual(gear.cleanGear(['bow', 'crown', 'jet', 'nope', 7]), ['bow', 'jet']);
  assert.deepEqual(gear.cleanGear('x'), []);
  assert.equal(gear.starsOf({ hide: { a: 3, b: 2 }, two: { a: 1 }, seek: {} }), 6);
  assert.equal(gear.GEAR[0].stars, 0, 'something to wear on the first day');
  assert.ok(gear.GEAR.every((g) => g.stars <= ROOMS.length * 9));
  const dab = makeDab(START_LOOK);
  for (const g of gear.GEAR) { dab.wear([g.id]); assert.ok(dab.gear.children.length > 0, g.id); dab.update(0.1, 1); }
  dab.setHidden(true);
  assert.equal(dab.gear.visible, false, 'gear never gives her away');
  dab.setHidden(false);
  assert.equal(dab.gear.visible, true);
  dab.wear([]);
  assert.equal(dab.gear, null);
});

test('what she keeps survives, and nonsense becomes nothing', () => {
  const look = { c1: '#ff6fae', c2: '#ffffff', pat: 'dots' };
  const camo = { room: 'pantry', look, second: '#ffffff', pose: 'climb', at: [1, 2, 3], n: [0, 0, 1], paint: 'p' };
  assert.equal(keep.camo(), null);
  keep.keepCamo(camo);
  assert.deepEqual(keep.camo(), camo);
  keep.dropCamo();
  assert.equal(keep.camo(), null);
  for (const bad of [null, 7, [], {}, { ...camo, pose: 'constructor' }, { ...camo, at: [1, 'x', 2] }, { ...camo, n: [0, 0, 0] }, { ...camo, look: { c1: 'red' } }]) assert.equal(keep.cleanCamo(bad), null);
  assert.deepEqual(keep.mine(), { look: null, gear: [], paint: '' });
  keep.keepMine({ look, gear: ['jet'], paint: 'q' });
  assert.deepEqual(keep.mine(), { look, gear: ['jet'], paint: 'q' });
  const img = 'data:image/jpeg;base64,AAAA';
  for (let i = 0; i < 12; i++) keep.addPhoto({ img, room: 'lab', blend: i });
  assert.equal(keep.album().length, keep.PHOTOS);
  assert.equal(keep.album()[0].blend, 11, 'newest first');
  assert.deepEqual(keep.cleanAlbum([{ img: 'http://x/y.jpg' }, { img: 'data:image/jpeg;base64,"><b>' }, null]), []);
});
