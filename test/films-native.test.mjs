// The app's real native film code against the real server: check-out, drops, damage, limits, and the PIN.
import test from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { connect, createServer as listen } from 'node:net';
import { createServer } from 'node:http';
import path from 'node:path';
import { app, films, jdk } from './films-kit.mjs';

const PIN = createHash('sha256').update('parent:4826').digest('hex'), skip = !jdk && 'no JDK here';
const native = (name, work, { through, ...options } = {}) => test(name, { skip }, async () => {
  const k = await films(options), p = through ? await through(k) : null, a = app(p ? p.origin : k.origin);
  a.join = async () => { assert.equal(await a.call('unlock', '4826'), 'true'); assert.equal(await a.call('join', k.store.addCode()), '200 {}'); assert.match(await a.call('refresh'), /^200/); };
  await a.call('save', 'parent.pin', PIN);
  try { await work(a, k, p); } finally { a.stop(); if (p) p.stop(); await k.stop(); }
});
const list = async (a) => JSON.parse(await a.call('list'));
const id = (k, n) => k.named(n).id;

native('a film is checked out, matches byte for byte, plays with no server, and is returned', async (a, k) => {
  await a.join();
  const moon = id(k, 'moon-bakery'), all = k.bytes('moon-bakery');
  assert.equal(await a.call('rent', moon), '');
  assert.deepEqual((await a.state()).shelf[moon], { have: 0, size: all.length, stage: 'waiting' });
  await a.call('carry');
  assert.deepEqual((await a.state()).shelf[moon], { have: all.length, size: all.length, stage: 'here' });
  await k.down();
  assert.ok((await a.play(moon)).equals(all));
  assert.ok((await a.play(moon, 5000, 6000)).equals(all.subarray(5000, 6000)));
  await a.call('restart');
  assert.ok((await a.play(moon)).equals(all), 'still there after the app starts again with no wifi');
  assert.equal((await list(a)).films.length, 6);
  assert.equal(await a.play(id(k, 'robot-picnic')), 'cut', 'a film that is only at home does not play');
  assert.equal(await a.call('giveBack', moon), 'true');
  assert.deepEqual([(await a.state()).used, readdirSync(a.shelf)], [0, []]);
});
native('at home a film plays straight from the server, from any place in it', async (a, k) => {
  await a.join();
  const all = k.bytes('sock-mystery'), sock = id(k, 'sock-mystery');
  assert.ok((await a.play(sock)).equals(all));
  assert.ok((await a.play(sock, all.length - 100)).equals(all.subarray(-100)));
  assert.deepEqual(readdirSync(a.shelf), []);
});

// Sits between the app and the server and cuts the line after so many bytes, like bad wifi.
async function flaky(k) {
  const p = { cut: Infinity, sent: [] };
  const door = listen((c) => {
    const s = connect(Number(new URL(k.origin).port), '127.0.0.1'); let n = 0;
    c.on('data', (d) => { const r = /range: bytes=(\d+)-/i.exec(d.toString('latin1')); if (r) p.sent.push(Number(r[1])); s.write(d.toString('latin1').replaceAll(`127.0.0.1:${door.address().port}`, new URL(k.origin).host), 'latin1'); });
    s.on('data', (d) => { const left = p.cut - n; n += d.length; if (d.length >= left) { c.write(d.subarray(0, Math.max(0, left)), () => c.destroy()); s.destroy(); } else c.write(d); });
    for (const x of [c, s]) { x.on('error', () => {}); x.on('close', () => { c.destroy(); s.destroy(); }); }
  });
  await new Promise((r) => door.listen(0, '127.0.0.1', r));
  p.origin = `http://127.0.0.1:${door.address().port}`; p.stop = () => door.close();
  return p;
}
native('a dropped connection carries on from the same place, even after the app was closed', async (a, k, p) => {
  await a.join();
  const moon = id(k, 'moon-bakery'), all = k.bytes('moon-bakery');
  await a.call('rent', moon); p.cut = 30000; p.sent.length = 0;
  let last = 0;
  for (let i = 0; i < 2; i++) { await a.call('carry'); const s = (await a.state()).shelf[moon]; assert.equal(s.stage, 'waiting'); assert.ok(s.have > last && s.have < all.length); last = s.have; }
  await a.call('restart');
  assert.equal((await a.state()).shelf[moon].have, last);
  p.cut = Infinity; await a.call('carry');
  assert.equal((await a.state()).shelf[moon].stage, 'here');
  assert.ok((await a.play(moon)).equals(all));
  assert.equal(p.sent[0], 0); assert.equal(p.sent[2], last, 'nothing was fetched twice');
}, { through: flaky });
native('a damaged copy never plays: it is thrown away, tried once more, then given up on', async (a, k) => {
  await a.join();
  const moon = id(k, 'moon-bakery'), size = k.bytes('moon-bakery').length, sum = k.named('moon-bakery').sum, part = path.join(a.shelf, `${moon}-${sum}.part`);
  for (const after of ['waiting', 'broken']) {
    if (after === 'waiting') await a.call('rent', moon);
    writeFileSync(part, Buffer.alloc(size, 1));
    await a.call('carry');
    assert.equal((await a.state()).shelf[moon].stage, after);
    assert.ok(!readdirSync(a.shelf).some((f) => /\.(film|part)$/.test(f)));
  }
  assert.equal(await a.call('rent', moon), ''); // asked for again by hand
  await a.call('carry');
  assert.equal((await a.state()).shelf[moon].stage, 'here');
});
native('the storage limit counts whole films before they come, and only a grown-up moves it', async (a, k) => {
  await a.join();
  const moon = id(k, 'moon-bakery'), robot = id(k, 'robot-picnic'), size = k.bytes('moon-bakery').length;
  assert.equal(await a.call('cap', size + 10), 'true');
  assert.equal(await a.call('rent', moon), '');
  assert.equal(await a.call('rent', robot), 'full');
  await a.call('carry'); await a.call('giveBack', moon);
  assert.equal(await a.call('rent', robot), robot && k.bytes('robot-picnic').length <= size + 10 ? '' : 'full');
  await a.call('lock');
  assert.equal(await a.call('cap', 9e9), 'false');
  await a.call('unlock', '4826');
  for (const bad of ['-1', '99999999999', 'lots', '']) assert.equal(await a.call('cap', bad), 'false', bad);
  assert.equal(await a.call('cap', 4e9), 'true');
  await a.call('free', 1_000_000_050);
  assert.equal(await a.call('rent', moon), 'full', 'the tablet keeps a gigabyte for itself');
});
native('taking a film back removes the copy on the tablet as soon as it hears', async (a, k) => {
  await a.join();
  const moon = id(k, 'moon-bakery');
  await a.call('rent', moon); await a.call('carry');
  const heard = a.call('watch'); await new Promise((r) => setTimeout(r, 150)); k.no('moon-bakery');
  assert.match(await heard, /changed/);
  assert.deepEqual(readdirSync(a.shelf), []);
  assert.equal(await a.play(moon), 'none');
  assert.equal(await a.call('rent', moon), 'gone');
  await a.call('restart'); assert.equal(await a.play(moon), 'none');
});
native('guessing names plays nothing and reaches no other file', async (a, k) => {
  await a.join();
  for (const n of [id(k, 'not-yet'), id(k, 'locked-lagoon'), id(k, 'grown-ups-only'), '0'.repeat(32), '../key', '', 'key']) { assert.equal(await a.play(n), 'none', n); assert.equal(await a.call('rent', n), 'gone', n); assert.equal(await a.call('picture', n, 'false'), 'none', n); assert.equal(await a.call('giveBack', n), String(/^[a-f0-9]{32}$/.test(n))); }
});
native('without the PIN no page can see the full list, approve, join or move the limit', async (a, k) => {
  await a.join(); await a.call('lock');
  const f = k.named('not-yet');
  assert.equal(await a.call('all'), '-1 '); assert.equal(await a.call('approve', f.id, f.print, 'true'), '-1 '); assert.equal(await a.call('join', k.store.addCode()), '-1 ');
  for (const w of ['clear', 'unpair']) assert.equal(await a.call(w), 'false');
  assert.equal(await a.call('picture', f.id, 'true'), 'none');
  await a.call('unlock', '4826');
  assert.match(await a.call('picture', f.id, 'true'), /^image\/webp /);
  assert.match(await a.call('approve', f.id, f.print, 'true'), /^200/); await k.library.ready(); await a.call('refresh');
  assert.equal((await list(a)).films.length, 7);
  assert.match(await a.call('approve', f.id, '', 'false'), /^200/); await a.call('refresh');
  assert.equal((await list(a)).films.length, 6);
  await a.call('pass', 10 * 60000); assert.equal(await a.call('all'), '-1 ');
});
native('five wrong PINs shut it for five minutes, and restarting does not help', async (a) => {
  for (let i = 0; i < 5; i++) assert.equal(await a.call('unlock', '000' + i), 'false');
  await a.call('restart'); assert.equal(await a.call('unlock', '4826'), 'false');
  await a.call('pass', 299000); assert.equal(await a.call('unlock', '4826'), 'false');
  await a.call('pass', 2000); assert.equal(await a.call('unlock', '4826'), 'true');
});
native('posters are kept for offline and a swapped one is not believed', async (a, k) => {
  await a.join();
  const moon = id(k, 'moon-bakery'), want = 'image/webp ' + readFileSync(path.join(k.folder, 'poster-moon-bakery.webp')).toString('base64');
  assert.equal(await a.call('picture', moon, 'false'), want);
  const face = (await list(a)).actors[0].id; assert.match(await a.call('picture', face, 'false'), /^image\/webp /);
  await k.down(); assert.equal(await a.call('picture', moon, 'false'), want);
  const kept = path.join(a.dir, 'films/pictures', k.named('moon-bakery').poster.sum); appendFileSync(kept, 'x');
  assert.equal(await a.call('picture', moon, 'false'), 'none');
});
native('shut out by a grown-up, or cleared, the shelf is empty', async (a, k) => {
  await a.join(); await a.call('rent', id(k, 'moon-bakery')); await a.call('carry');
  assert.equal(await a.call('clear'), 'true'); assert.deepEqual(readdirSync(a.shelf), []);
  await a.call('rent', id(k, 'moon-bakery')); await a.call('carry');
  k.store.change((s) => { s.tablet = null; });
  assert.match(await a.call('refresh'), /^401/); assert.deepEqual([readdirSync(a.shelf), await a.call('list')], [[], '']);
});
test('a redirect or a hotel sign-in page is never followed or believed', { skip }, async () => {
  const seen = [], other = createServer((q, r) => { seen.push(q.url); r.end('{}'); }); await new Promise((r) => other.listen(0, '127.0.0.1', r));
  let how = 0;
  const fake = createServer((q, r) => { q.resume(); if (how) { r.writeHead(200, { 'Content-Type': 'text/html' }); r.end('<h1>Hotel</h1>'); } else { r.writeHead(307, { Location: `http://127.0.0.1:${other.address().port}/x`, 'Content-Type': 'application/json' }); r.end('{}'); } });
  await new Promise((r) => fake.listen(0, '127.0.0.1', r));
  const a = app(`http://127.0.0.1:${fake.address().port}`);
  try {
    await a.call('save', 'parent.pin', PIN); await a.call('unlock', '4826');
    for (how of [0, 1]) assert.equal(await a.call('join', 'ABCDEFGHJK'), '0 ');
    assert.deepEqual(seen, []); assert.equal((await a.state()).paired, false);
    for (const good of ['https://films.example', 'https://box.tail.example:8443']) assert.equal(await a.call('allowed', good), 'true');
    for (const bad of ['http://films.example', 'https://a@b.example', 'https://a.example/x', 'file:///x', '']) assert.equal(await a.call('allowed', bad), 'false', bad);
  } finally { a.stop(); fake.closeAllConnections(); fake.close(); other.closeAllConnections(); other.close(); }
});
