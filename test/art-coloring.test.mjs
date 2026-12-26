import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Store, goodOp, fromFree, key, GALLERY, POSTER, LIVE, OLD_FREE, OLD_PAGES, MOST } from '../overlay/coloring/store.js';
import { mirrors, SIZE, COLORS, BRUSHES } from '../overlay/coloring/brushes.js';

const store = (first = {}) => { const m = new Map(Object.entries(first)); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const line = (n) => ({ b: 'crayon', c: '#ff3b4e', w: 20, m: 1, s: n, p: [1, 2, 3 + n, 4] });

test('ready-made coloring pages are plain drawings with their own ids', async () => {
  const window = {};
  new Function('window', await readFile('overlay/coloring/page-art.js', 'utf8'))(window);
  const pages = window.COLOR_PAGES;
  assert.ok(pages.length >= 12);
  assert.equal(new Set(pages.map((p) => p.id)).size, pages.length);
  for (const { id, title, svg } of pages) {
    assert.ok(title, id);
    assert.doesNotMatch(svg, /<script|<foreignObject|<image|\son[a-z]+=|href=/i, id);
  }
});
test('the coloring screen leads to the pictures, and fill code is there', async () => {
  assert.match(await readFile('www/coloring/index.html', 'utf8'), /href="\/coloring\/pages\.html"/);
  assert.match(await readFile('www/coloring/fill.js', 'utf8'), /root\.KidFill =/);
  assert.match(await readFile('www/coloring/index.html', 'utf8'), /shared\/rewards\.js/);
});
test('drawings and pictures from the old pad come into the gallery once, and the old saves stay untouched', () => {
  const free = JSON.stringify([{ shape: 'line', lw: 4, sym: 6, pts: [{ x: 72, y: 144 }, { x: 360, y: 360 }] }, { shape: 'heart', lw: 3, sym: 1, x: 100, y: 100, r: 40 }, { shape: 'line' }, null]), pages = JSON.stringify({ 'm128-01': [[10, 20, 0], [300, 300, 15]], junk: 'x' });
  const s = store({ [OLD_FREE]: free, [OLD_PAGES]: pages }), a = new Store(s);
  assert.deepEqual(a.list().map((i) => i.id), ['old-free', 'old-m128-01']); assert.equal(s.getItem(OLD_FREE), free); assert.equal(s.getItem(OLD_PAGES), pages);
  const w = a.load('old-free'); assert.equal(w.ops.length, 2); assert.deepEqual(w.ops[0].p, [90, 180, 450, 450]); assert.equal(w.ops[0].m, 6);
  const p = a.load('old-m128-01'); assert.equal(p.page, 'm128-01'); assert.deepEqual(p.ops[1], { b: 'fill', c: '#ffffff', p: [450, 450] });
  a.remove('old-free'); assert.deepEqual(new Store(s).list().map((i) => i.id), ['old-m128-01']);
});
test('broken saves open as an empty studio', () => { for (const t of ['{', '[]', '7', '{"items":5}', '{"items":[null,{"id":3}]}']) { const a = new Store(store({ [GALLERY]: t, [OLD_FREE]: t, [OLD_PAGES]: t })); assert.deepEqual(a.list(), []); assert.deepEqual(a.load('x').ops, []); } });
test('a line under her finger is still there if the app closes in the middle of it', () => {
  const s = store(), a = new Store(s), id = a.make(); a.work(id, null, 0, [line(1)]); a.live(id, 1, line(2));
  const b = new Store(s); assert.deepEqual(b.load(id).ops, [line(1), line(2)]);
  // Opened again, it isn't drawn twice, and undoing doesn't bring it back.
  assert.equal(new Store(s).load(id).ops.length, 2); b.live(id, -1, null); b.work(id, null, 0, [line(1)]); assert.equal(new Store(s).load(id).ops.length, 1);
});
test('a line held for another drawing never lands in this one', () => { const s = store(), a = new Store(s), id = a.make(); a.live('other', 0, line(1)); assert.equal(a.load(id).ops.length, 0); });
test('pressing old lines flat loses nothing if it closes between the two saves', () => {
  const s = store(), a = new Store(s), id = a.make(), ops = [1, 2, 3, 4, 5].map(line); a.work(id, null, 0, ops); a.base(id, 3, 'data:image/webp;base64,AA');
  const w = new Store(s).load(id); assert.equal(w.from, 3); assert.deepEqual(w.ops, ops.slice(3)); a.work(id, null, 3, ops.slice(3)); assert.deepEqual(a.load(id).ops, ops.slice(3));
});
test('her wall shows the newest finished look, unless she hung one herself', () => {
  const s = store(), a = new Store(s); a.picture('a', 'data:image/jpeg;base64,A'); a.picture('b', 'data:image/jpeg;base64,B'); const p = JSON.parse(s.getItem(POSTER)); assert.equal(p.img, 'data:image/jpeg;base64,B'); assert.equal(p.w, 400);
  a.hang('a', a.pic('a')); a.picture('b', 'data:image/jpeg;base64,C'); assert.equal(a.poster().id, 'a'); a.picture('a', 'data:image/jpeg;base64,D'); assert.equal(a.poster().img, 'data:image/jpeg;base64,D'); assert.ok(a.poster().pinned);
});
test('a generated photo outline stays local and a full save leaves the gallery alone', () => {
  const art = 'data:image/png;base64,PHOTO', s = store(), a = new Store(s), id = a.makePhoto(art);
  assert.ok(id); assert.equal(a.load(id).lineArt, art); a.work(id, null, 0, [line(1)]); assert.equal(a.load(id).lineArt, art);
  const before = s.getItem(GALLERY), full = store({ [GALLERY]: before }); full.setItem = (k, v) => { if (k === GALLERY) throw new Error('full'); full.m.set(k, String(v)); }; const b = new Store(full); assert.equal(b.makePhoto(art), null); assert.equal(full.getItem(GALLERY), before);
});
test('odd marks are left out', () => { for (const o of [null, {}, { b: 'crayon' }, { ...line(1), p: [1] }, { ...line(1), c: 'red' }, { ...line(1), b: 'laser' }, { ...line(1), m: 999 }, { b: 'stamp', k: 'tank', c: '#ffffff', w: 9, p: [1, 1] }]) assert.equal(!!goodOp(o), false); assert.ok(goodOp(line(1)) && goodOp({ b: 'clear' })); assert.deepEqual(fromFree('x'), []); });
test('mirrors keep the middle still, and just drawing draws once', () => { assert.equal(mirrors(1).length, 1); for (const m of [4, 6, 8, 12]) { const all = mirrors(m); assert.equal(all.length, m * 2); for (const [a, b, c, d, e, f] of all) { const h = SIZE / 2; assert.ok(Math.abs(a * h + c * h + e - h) < 1e-6 && Math.abs(b * h + d * h + f - h) < 1e-6); } } });
test('colors and tools have their own names', () => { assert.equal(new Set(COLORS.map((c) => c[1])).size, COLORS.length); assert.equal(new Set(BRUSHES.map((b) => b.id)).size, BRUSHES.length); assert.ok(MOST >= 20 && LIVE && key('work', 'a') === 'coloring.work.a.v1'); });
test('no name is written into the studio', async () => { assert.match(await readFile('www/coloring/index.html', 'utf8'), /Illustrated by Me/); });
