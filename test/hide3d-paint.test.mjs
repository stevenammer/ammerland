import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../overlay/hide3d/vendor/three.module.js';
import { SIZES, makeBrush, texel } from '../overlay/hide3d/brush.js';
import * as R from '../overlay/hide3d/rules.js';

const EYE = new THREE.Vector3(0, 0, 10);
function body() {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 72, 50).scale(0.45, 0.55, 0.3), new THREE.MeshBasicMaterial());
  mesh.updateMatrixWorld(true);
  return { mesh, brush: makeBrush([mesh]) };
}
// What a finger touching this spot on screen finds, looking straight on.
function hit(mesh, x, y, from = 1) {
  const ray = new THREE.Raycaster(new THREE.Vector3(x, y, 10 * from), new THREE.Vector3(0, 0, -from));
  return ray.intersectObject(mesh, false)[0];
}

test('paint lands under the finger and nowhere else', () => {
  const { mesh, brush } = body();
  assert.equal(brush.sample(hit(mesh, 0, 0)), null);
  brush.begin();
  assert.ok(brush.stamp(hit(mesh, 0, 0).point, SIZES.medium, '#2255ee', EYE) > 0);
  assert.deepEqual(brush.sample(hit(mesh, 0, 0)), { a: 1, c: '#2255ee' });
  assert.equal(brush.sample(hit(mesh, 0, 0.35)), null);
  assert.equal(brush.sample(hit(mesh, 0.35, 0)), null);
});

test('painting the front never paints the back', () => {
  const { mesh, brush } = body();
  brush.stamp(hit(mesh, 0, 0).point, 2, '#ff0000', EYE);
  assert.ok(brush.sample(hit(mesh, 0, 0)));
  assert.equal(brush.sample(hit(mesh, 0, 0, -1)), null);
});

test('even the smallest brush leaves no holes anywhere on the body, side seam included', () => {
  const { mesh, brush } = body();
  for (let a = 0; a < Math.PI * 2; a += 0.37) for (let y = -0.4; y < 0.5; y += 0.09) {
    const dir = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
    const at = new THREE.Raycaster(dir.clone().multiplyScalar(5).setY(y), dir.clone().negate()).intersectObject(mesh, false)[0];
    brush.stamp(at.point, SIZES.small, '#00ff00', dir.clone().multiplyScalar(10));
    assert.ok(brush.sample(at)?.a > 0.9, `hole at angle ${a.toFixed(2)} height ${y.toFixed(2)}`);
  }
});

test('fill covers all of her, undo steps back, clear empties and can be undone', () => {
  const { mesh, brush } = body();
  assert.equal(brush.empty(), true);
  assert.equal(brush.canUndo(), false);
  assert.equal(brush.clear(), false);
  brush.begin();
  brush.stamp(hit(mesh, 0, 0).point, SIZES.big, '#ff0000', EYE);
  brush.fill('#112233');
  for (const [x, y, side] of [[0, 0, 1], [0.2, -0.3, 1], [0, 0.3, -1]]) assert.deepEqual(brush.sample(hit(mesh, x, y, side)), { a: 1, c: '#112233' });
  assert.equal(brush.undo(), true);
  assert.equal(brush.sample(hit(mesh, 0, 0)).c, '#ff0000');
  assert.equal(brush.clear(), true);
  assert.equal(brush.empty(), true);
  assert.equal(brush.undo(), true);
  assert.equal(brush.sample(hit(mesh, 0, 0)).c, '#ff0000');
  assert.equal(brush.undo(), true);
  assert.equal(brush.empty(), true);
  assert.equal(brush.undo(), false);
});

test('the dropper reads the very spot tapped, repeating like the wall does', () => {
  // 2 by 2 picture, top row red then green, bottom row blue then white
  const data = [255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 255, 255, 255, 255];
  assert.equal(texel(data, 2, 2, 0.1, 0.9), '#ff0000');
  assert.equal(texel(data, 2, 2, 0.9, 0.9), '#00ff00');
  assert.equal(texel(data, 2, 2, 0.1, 0.1), '#0000ff');
  assert.equal(texel(data, 2, 2, -1.1, 3.1), '#ffffff');
});

const WALL = { c1: '#d81e5b', c2: '#ffe14d', pat: 'stripes' };
const BARE = { c1: '#2060ff', c2: '#2060ff', pat: 'plain' };
const seen = (painted) => ({ looks: [{ n: 10, look: WALL }], covered: 0, total: 10, painted });
const dots = (a, colour, behind, n = 10) => Array.from({ length: n }, () => ({ a, c: colour, t: behind, look: WALL }));

test('the seeker scores what she actually painted', () => {
  const bare = R.blendScore(BARE, seen([]), true);
  const copied = R.blendScore(BARE, seen([...dots(1, WALL.c1, WALL.c1, 6), ...dots(1, WALL.c2, WALL.c2, 4)]), true);
  const oneColour = R.blendScore(BARE, seen(dots(1, WALL.c1, WALL.c1, 6).concat(dots(1, WALL.c1, WALL.c2, 4))), true);
  const wrong = R.blendScore(BARE, seen(dots(1, '#2060ff', WALL.c1)), true);
  assert.equal(copied, 100);
  assert.ok(copied > oneColour && oneColour > wrong, `${copied} ${oneColour} ${wrong}`);
  assert.ok(oneColour > bare);
  const half = R.blendScore(BARE, seen([...dots(1, WALL.c1, WALL.c1, 3), ...dots(1, WALL.c2, WALL.c2, 2)]), true);
  assert.ok(half > bare && half < copied);
});

test('painting over a good base coat with the wrong colour lowers the score, and no paint changes nothing', () => {
  const match = { ...WALL };
  assert.equal(R.blendScore(match, seen([]), true), R.blendScore(match, { looks: [{ n: 10, look: WALL }], covered: 0, total: 10 }, true));
  assert.ok(R.blendScore(match, seen(dots(1, '#2060ff', WALL.c1)), true) < 45);
  assert.equal(R.blendScore(match, seen(dots(0, '#2060ff', WALL.c1)), true), 100);
  assert.equal(R.blendHint(match, seen(dots(1, '#2060ff', WALL.c1)), true), 'color');
});

// Her whole chameleon, built the way the game builds it, with a stand-in canvas for the paint pots.
const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => {}) });
globalThis.document ||= { createElement: () => ({ getContext: () => ctx }) };
const { makeDab, POSES, START_LOOK } = await import('../overlay/hide3d/critter.js');

test('every piece of the chameleon takes paint, in every pose', () => {
  const dab = makeDab(START_LOOK, { brush: true });
  assert.ok(dab.skin.length >= 20, 'head, body, crest, tail, eyes, legs and toes');
  dab.brush.fill('#2255ee');
  for (const pose of Object.keys(POSES)) {
    dab.pose = pose;
    dab.snap();
    dab.root.updateMatrixWorld(true);
    for (const mesh of dab.skin) {
      assert.equal(mesh.geometry.attributes.aPaint.count, mesh.geometry.attributes.position.count);
      assert.equal(mesh.geometry.attributes.aPaint.getW(0), 1);
    }
    const box = new THREE.Box3().setFromObject(dab.body);
    const feet = box.min.y / POSES[pose].s[1];
    assert.ok(feet > -0.72 && feet < -0.45, `${pose} feet at ${feet}`);
  }
});

test('the chameleon is wider than tall, with a curled tail behind and a head in front', () => {
  const dab = makeDab(START_LOOK);
  dab.root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(dab.body);
  assert.ok(box.max.x > 0.65 && box.min.x < -0.65, `${box.min.x} ${box.max.x}`);
  assert.ok(box.max.x - box.min.x > box.max.y - box.min.y);
  dab.outline(true);
  dab.outline(false);
  dab.dispose();
});

test('paint shader asks for full precision, and painting adds nothing to her saves', () => {
  const read = (f) => readFileSync(new URL(`../overlay/hide3d/${f}`, import.meta.url), 'utf8');
  assert.match(read('critter.js'), /varying highp vec4 vPaint/);
  assert.doesNotMatch(read('critter.js'), /mediump|lowp/);
  assert.doesNotMatch(read('brush.js'), /localStorage|indexedDB/);
});
