// The film server: what a tablet, a guesser and a mistaken grown-up can and can't get out of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, mkdirSync, readFileSync, renameSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { box, films, mp4, YES } from './films-kit.mjs';
import { createFilms } from '../films/server/server.mjs';
import { troubleWith } from '../films/server/film-file.mjs';

const on = (name, options, work) => test(name, async () => { const k = await films(options); try { await work(k, await k.tablet()); } finally { await k.stop(); } });
const titles = (r) => r.out.films.map((f) => f.title);

on('nothing shows until a grown-up says yes, title by title', { yes: [] }, async (k, t) => {
  assert.deepEqual([(await t.get('/films/list')).out.films, (await t.get('/films/list')).out.actors], [[], []]);
  await k.yes('robot-picnic');
  const r = await t.get('/films/list');
  assert.deepEqual(titles(r), ['Robot Picnic']);
  assert.deepEqual(r.out.actors.map((a) => a.name).sort(), ['Mimi Starfoxglove', 'Theo Quillwhistle']);
  // Nor does the reply hint at anything else: no file names, no other titles or people.
  for (const word of ['.mp4', 'Moon', 'Not Looked', 'Juno', 'Grown-Ups', 'Locked', k.folder]) assert.ok(!r.bytes.toString().includes(word), word);
  k.no('robot-picnic');
  assert.deepEqual((await t.get('/films/list')).out.films, []);
});
on('unapproved, unknown and adult titles all give the same answer', {}, async (k, t) => {
  const ids = ['not-yet', 'locked-lagoon', 'grown-ups-only'].map((n) => k.named(n).id).concat('0'.repeat(32));
  for (const id of ids) for (const what of ['film', 'picture']) { const r = await t.get(`/films/${what}/${id}`); assert.deepEqual([r.status, r.out], [404, { error: 'no' }], what); }
  const all = (await t.get('/films/all')).out.films.map((f) => f.title);
  assert.ok(all.includes('Not Looked At Yet') && all.includes('Locked Lagoon') && !all.includes('Grown-Ups Only'));
  const adult = k.named('grown-ups-only');
  assert.equal((await t.post('/films/approve', { id: adult.id, print: adult.print, yes: true })).status, 409);
});
on('a copy-locked film is refused with plain words and can never be approved', {}, async (k, t) => {
  const f = (await t.get('/films/all')).out.films.find((x) => x.title === 'Locked Lagoon');
  assert.equal(f.state, 'no'); assert.match(f.why, /copy-locked by its maker/);
  assert.equal((await t.post('/films/approve', { id: f.id, print: f.print, yes: true })).status, 409);
});
test('locks of every common kind are seen, and only plain H.264 and AAC gets by', async () => {
  const k = await films({ yes: [] }), file = path.join(k.dir, 'x.mp4');
  const try_ = (b) => { writeFileSync(file, b); return troubleWith(file); };
  try {
    assert.equal(try_(mp4()), null);
    for (const n of YES) assert.equal(troubleWith(path.join(k.folder, n + '.mp4')), null, n);
    for (const e of ['encv', 'drmi', 'drms', 'enca']) assert.equal(try_(mp4(e)), 'locked', e);
    assert.equal(try_(mp4('avc1', Buffer.concat([Buffer.alloc(78), box('sinf', box('schm', 'itun'))]))), 'locked');
    assert.equal(try_(mp4('avc1', undefined, box('pssh', Buffer.alloc(20)))), 'locked');
    assert.equal(try_(Buffer.concat([mp4(), box('pssh', Buffer.alloc(20))])), 'locked');
    for (const bad of [mp4('hvc1'), Buffer.from('<html>'), Buffer.alloc(0), mp4().subarray(0, 120), Buffer.alloc(5000, 1), box('ftyp', 'isom')]) assert.equal(try_(bad), 'kind');
    assert.equal(troubleWith(file + 'no'), 'missing');
  } finally { await k.stop(); }
});
test('paths, links and hidden names in the catalogue lead nowhere outside the one folder', async () => {
  const names = ['../secret.mp4', '/etc/passwd', 'sub/film.mp4', '..', '.hidden.mp4', 'a\\b.mp4', 'link.mp4', 'linkdir', 'nul\0.mp4', '', 7, null, '%2e%2e%2fsecret.mp4'];
  const k = await films({ yes: [], edit: (x) => {
    writeFileSync(path.join(x.dir, 'secret.mp4'), mp4()); mkdirSync(path.join(x.folder, 'sub')); writeFileSync(path.join(x.folder, 'sub/film.mp4'), mp4()); writeFileSync(path.join(x.folder, '.hidden.mp4'), mp4());
    symlinkSync('../secret.mp4', path.join(x.folder, 'link.mp4')); symlinkSync('..', path.join(x.folder, 'linkdir'));
    x.book.films = names.map((file, i) => ({ file, title: 'T' + i, rating: 'G', poster: '../catalogue.json' }));
  } });
  try {
    for (const f of k.library.survey()) { assert.ok(f.why, f.file); assert.equal(f.poster, null); assert.equal(k.library.approve(f.id, f.print, true), false, f.file); }
    const t = await k.tablet();
    // Sent raw, so nothing tidies the dots away first.
    for (const url of ['/films/film/../../etc/passwd', '/films/film/..%2f..%2fsecret.mp4', '/films/picture/%2e%2e', '//etc/passwd', '/', '/films/film/', '/catalogue.json', '/films/list?x', '/films/list/..']) {
      const status = await new Promise((r) => http.get({ host: '127.0.0.1', port: new URL(k.origin).port, path: url, headers: { Authorization: t.Authorization } }, (res) => { res.resume(); r(res.statusCode); }));
      assert.equal(status, 404, url);
    }
  } finally { await k.stop(); }
});
test('the whole disk or home folder is refused as a library, and so is keeping its state inside', async () => {
  const k = await films({ yes: [] });
  try {
    const o = { catalogue: k.catalogue, state: path.join(k.dir, 's2'), origin: k.origin };
    assert.throws(() => createFilms({ ...o, folder: '/' }), /folder of its own/);
    assert.throws(() => createFilms({ ...o, folder: process.env.HOME }), /folder of its own/);
    assert.throws(() => createFilms({ ...o, folder: k.folder, state: path.join(k.folder, 's') }), /inside/);
    assert.throws(() => createFilms({ ...o, folder: k.folder, origin: 'http://films.example' }), /https/);
    assert.throws(() => createFilms({ ...o, folder: k.folder, most: 'R' }), /G or PG/);
  } finally { await k.stop(); }
});
on('no key, a wrong key, a web page or a public link gets nothing; guessing shuts the door', {}, async (k, t) => {
  assert.equal((await k.call('GET', '/films/list')).status, 401);
  for (const h of [{ Origin: 'https://evil.example' }, { 'Tailscale-Funnel-Request': '?1' }]) assert.equal((await t.get('/films/list', h)).status, 403);
  const other = await new Promise((r) => http.get({ host: '127.0.0.1', port: new URL(k.origin).port, path: '/films/list', headers: { Host: 'evil.example', Authorization: t.Authorization } }, (res) => { res.resume(); r(res.statusCode); }));
  assert.equal(other, 421);
  const code = k.store.addCode();
  for (let i = 0; i < 19; i++) assert.equal((await k.call('POST', '/films/join', { code: 'AAAAAAAAAA' })).status, 401);
  assert.equal((await k.call('POST', '/films/join', { code })).status, 429);
  assert.equal((await t.get('/films/list')).status, 200, 'the joined tablet is not shut out by a guesser');
  k.time += 11 * 60000;
  assert.equal((await k.call('POST', '/films/join', { code })).status, 200);
  assert.equal((await k.call('POST', '/films/join', { code })).status, 401, 'one use');
  assert.equal((await t.get('/films/list')).status, 401, 'the old tablet is out');
});
on('a changed film, poster, face or description is asked about again; notes on facts are not', {}, async (k, t) => {
  const has = async (title) => titles(await t.get('/films/list')).includes(title);
  k.book.films[0].facts[0].text = 'New words.'; k.save();
  assert.ok(await has('The Moon Bakery'));
  k.book.films[0].about = 'Something else entirely.'; k.save();
  assert.ok(!(await has('The Moon Bakery')));
  writeFileSync(path.join(k.folder, 'poster-robot-picnic.webp'), readFileSync(path.join(k.folder, 'poster-not-yet.webp')));
  assert.ok(!(await has('Robot Picnic')));
  const f = k.named('captain-puddle');
  appendFileSync(path.join(k.folder, 'captain-puddle.mp4'), box('free', 'x'));
  assert.ok(!(await has('Captain Puddle')));
  assert.equal((await t.get(`/films/film/${f.id}`)).status, 404);
  assert.equal(k.library.approve(f.id, f.print, true), false, 'a yes to the old copy is not a yes to the new one');
});
on('a film or whole folder that is away for a while keeps its yes', {}, async (k, t) => {
  const file = path.join(k.folder, 'tall-tree.mp4'), was = (await t.get('/films/list')).out.films.find((f) => f.title === 'Up the Very Tall Tree');
  renameSync(file, file + '.away');
  const now = (await t.get('/films/list')).out.films.find((f) => f.id === was.id);
  assert.deepEqual([was.here, now.here], [true, false]);
  assert.equal((await t.get(`/films/film/${was.id}`)).status, 404);
  renameSync(file + '.away', file);
  renameSync(k.folder, k.folder + '2');
  assert.equal((await t.get('/films/list')).status, 503);
  renameSync(k.folder + '2', k.folder);
  assert.equal(titles(await t.get('/films/list')).length, 6);
});
on('facts and credits need a source and a check; the rest never leave', {}, async (k, t) => {
  const text = (await t.get('/films/list')).bytes.toString();
  for (const never of ['secret sequel', 'secretly a duck', 'The Comet']) assert.ok(!text.includes(never), never);
  assert.ok(text.includes('painted sponge') && text.includes('Pretend Film Yearbook, page 11'));
  k.book.films[0].facts = [{ text: 'Checked but no source', checked: true }, { text: 'Blank source', source: '  ', checked: true }, { text: 'Nearly checked', source: 'A book', checked: 'true' }, { text: 'Good one', source: 'A book', checked: true }];
  k.book.films[0].cast[0].source = ''; k.save();
  const moon = (await t.get('/films/list')).out.films.find((f) => f.title === 'The Moon Bakery');
  assert.deepEqual(moon.facts, [{ text: 'Good one', source: 'A book' }]);
  assert.deepEqual(moon.cast.map((c) => c.as), ['Grandpa Crumb']);
  assert.equal(moon.unsure.length, 2);
});
on('a catalogue caught half saved changes nothing for her, and a no still counts', {}, async (k, t) => {
  writeFileSync(k.catalogue, '{"v":1,"films":[{"fi');
  assert.equal(titles(await t.get('/films/list')).length, 6);
  k.no('snow-dragon');
  assert.equal(titles(await t.get('/films/list')).length, 5);
});
on('films come in pieces, with the right bytes, and stop when taken back', {}, async (k, t) => {
  const id = k.named('moon-bakery').id, all = k.bytes('moon-bakery'), url = `/films/film/${id}`;
  assert.ok((await t.get(url)).bytes.equals(all));
  const part = await t.get(url, { Range: 'bytes=1000-1999' });
  assert.deepEqual([part.status, part.headers.get('content-range')], [206, `bytes 1000-1999/${all.length}`]);
  assert.ok(part.bytes.equals(all.subarray(1000, 2000)));
  assert.ok((await t.get(url, { Range: `bytes=${all.length - 5}-` })).bytes.equals(all.subarray(-5)));
  for (const bad of [`bytes=${all.length}-`, 'bytes=-5', 'bytes=5-2', 'bytes=0-1,3-4', 'junk']) assert.equal((await t.get(url, { Range: bad })).status, 416, bad);
});
on('a held question is answered the moment a grown-up changes their mind', {}, async (k, t) => {
  const { rev } = (await t.get('/films/list')).out, asked = t.get(`/films/wait/${rev}`), began = Date.now();
  setTimeout(() => k.no('robot-picnic'), 150);
  const r = await asked;
  assert.ok(!titles(r).includes('Robot Picnic')); assert.ok(Date.now() - began < 2000);
});
on('touching a file without changing it is still noticed', {}, async (k) => {
  utimesSync(path.join(k.folder, 'moon-bakery.mp4'), 5, 5);
  assert.equal(k.named('moon-bakery').approved, false);
});
on('names are secret to this library: another library names the same file differently', {}, async (k) => {
  const other = await films(); try { assert.notEqual(k.named('moon-bakery').id, other.named('moon-bakery').id); } finally { await other.stop(); }
});
test('damaged storage stops the server instead of starting over', async () => {
  const k = await films(); const state = path.join(k.dir, 'state');
  try {
    writeFileSync(path.join(state, 'state.json'), '{"v":1');
    assert.throws(() => createFilms({ folder: k.folder, catalogue: k.catalogue, state, origin: k.origin }));
    rmSync(k.catalogue);
  } finally { await k.stop(); }
});
