// My Channel in the ordinary app: shows made from her own things, kept on the tablet and nowhere else.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { boot } from './parent-harness.mjs';

const src = (f) => readFileSync(new URL('../overlay/my-channel/' + f, import.meta.url), 'utf8');
const pic = 'data:image/jpeg;base64,' + 'A'.repeat(100);
function app(store = {}) { const env = boot({ page: '/my-channel/index.html', store }); env.window.eval(src('shows.js')); return { env, S: env.window.Shows, keep: () => Object.fromEntries(Array.from({ length: env.window.localStorage.length }, (_, i) => env.window.localStorage.key(i)).map((k) => [k, env.window.localStorage.getItem(k)])) }; }
const plain = (v) => JSON.parse(JSON.stringify(v));

test('a show, its words and its front picture are there after the app is closed', () => {
  const a = app(), p = a.S.addPic('drawing', pic), s = { id: a.S.newId(), title: 'Snail night', front: 'pic:' + p, scenes: [{ pic: p, say: 'Look!' }, { book: 'b1', name: 'Snail', say: '' }], at: 5 };
  assert.equal(a.S.save(s), true);
  const b = app(a.keep());
  assert.deepEqual(plain(b.S.shows()), [s]); assert.equal(b.S.pic(p), pic);
});
test('a full tablet says no and leaves the last good copy', () => {
  const a = app(), s = { id: 'x1', title: 'One', front: '', scenes: [], at: 1 }; a.S.save(s); a.env.full = true;
  assert.equal(a.S.save({ ...s, title: 'Two' }), false); assert.equal(a.S.show('x1').title, 'One'); assert.equal(a.S.addPic('look', pic), '');
});
test('show pictures stop before they can crowd out other games', () => {
  const a = app(); let n = 0; while (a.S.addPic('look', 'data:image/png;base64,' + 'A'.repeat(99000))) n++;
  assert.ok(n >= 14 && n <= 15, String(n));
});
test('a picture in a show cannot be thrown away; damaged saves are skipped, not deleted', () => {
  const a = app({ 'my-channel.show.bad': '{"scen', 'my-channel.show.odd': '{"scenes":7}', 'my-channel.pic.bad': '{"image":"https://x"}' }), p = a.S.addPic('drawing', pic);
  a.S.save({ id: 'x', title: '', front: '', scenes: [{ pic: p, say: '' }], at: 1 });
  assert.equal(a.S.dropPic(p), false); assert.equal(a.S.shows().length, 1); assert.equal(a.S.pics().length, 1); assert.ok(a.env.get('my-channel.show.bad'));
  a.S.drop('x'); assert.equal(a.S.dropPic(p), true); assert.equal(a.S.pics().length, 0);
});
test('"Make it new" takes shows and pictures too', async () => {
  const a = app(); a.S.addPic('drawing', pic); a.S.save({ id: 'x', title: 'a', front: '', scenes: [], at: 1 });
  await a.env.window.parentWipe(); assert.equal(Object.keys(a.keep()).filter((k) => k.startsWith('my-channel')).length, 0);
});
test('it is honest, asks for no camera or network, and is the only thing the ordinary build gained', () => {
  const root = fileURLToPath(new URL('..', import.meta.url)), out = mkdtempSync(path.join(os.tmpdir(), 'my-channel-'));
  try {
    execFileSync(process.execPath, ['scripts/build-www.mjs'], { cwd: root, env: { ...process.env, OUT: out, CHANNEL: '' }, stdio: 'pipe' });
    const read = (f) => readFileSync(path.join(out, f), 'utf8');
    for (const f of readdirSync(path.join(out, 'my-channel')).filter((x) => /\.(js|html)$/.test(x))) assert.doesNotMatch(read('my-channel/' + f), /getUserMedia|fetch\(|XMLHttpRequest|WebSocket|sendBeacon|innerHTML|\b(fans?|views?|likes?|followers?|watched by|seen by)\b/i, f);
    assert.match(read('my-channel/show.js'), /Saved on this tablet\. It has not been sent to anyone\./);
    for (const f of ['coloring/index.html', 'coloring/pages.html', 'dress-to-impress/index.html']) assert.match(read(f), /my-channel\/clip\.js/);
    // The build rewrites folder links; the button must still know both drawing pages.
    assert.match(read('my-channel/clip.js'), /\^\\\/coloring\\\/\/\.test/);
    assert.ok(!readdirSync(out).includes('channel'));
  } finally { rmSync(out, { recursive: true, force: true }); }
});
