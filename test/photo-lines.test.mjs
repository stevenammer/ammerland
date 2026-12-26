import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { lines } from '../overlay/coloring/photo-lines.js';

const pixel = (r, g, b) => [r, g, b, 255];

test('photo lines are opaque black or white, with blank flat areas', () => {
  const rgba = new Uint8ClampedArray([...pixel(30, 40, 50), ...pixel(30, 40, 50), ...pixel(30, 40, 50), ...pixel(30, 40, 50)]);
  const out = lines(rgba, 2, 2);
  assert.notEqual(out, rgba); assert.equal(out.length, rgba.length);
  for (let i = 0; i < out.length; i += 4) assert.deepEqual([...out.slice(i, i + 4)], [255, 255, 255, 255]);
});
test('photo lines put black ink on a sharp color boundary', () => {
  const rgba = new Uint8ClampedArray([...pixel(10, 10, 10), ...pixel(10, 10, 10), ...pixel(245, 245, 245), ...pixel(245, 245, 245)]);
  const out = lines(rgba, 4, 1);
  assert.deepEqual([...out.slice(0, 4)], [255, 255, 255, 255]); assert.deepEqual([...out.slice(12, 16)], [255, 255, 255, 255]);
  assert.equal(out[4], 0); assert.equal(out[8], 0);
});
test('the photo control is local, accepts images, and limits source size', async () => {
  const app = await readFile('overlay/coloring/app.js', 'utf8'), html = await readFile('overlay/coloring/index.html', 'utf8');
  assert.match(app, /Color my photo/); assert.match(app, /1600 \/ longest/); assert.match(app, /makePhoto\(/); assert.match(html, /type="file" accept="image\/\*"/);
});
