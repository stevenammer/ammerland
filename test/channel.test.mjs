// The family channel: the server, the app's native side, and the two joined together. All names are made up.
// The rules here changed on Dec 24: nobody approves a post, heart or comment any more. A grown-up decides who is
// in the family, can pause everything and can take anything down. FAMILY_SPACE.md lists which tests that replaced.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer, request } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PNG, app, channel, film, id, jdk, post } from './channel-kit.mjs';
import { createChannel } from '../channel/server/server.mjs';

const run = (name, work, options) => test(name, async () => { const c = await channel(options); try { await work(c); } finally { await c.stop(); } });
const PIN = createHash('sha256').update('parent:4826').digest('hex');
const say = (n, text, extra = {}) => ({ id: id(n), post: null, text, ...extra });
const files = (c) => readdirSync(path.join(c.dir, 'media'));

// ---------- who gets in ----------
run('without an invite there is only an empty page', async (c) => {
  const t = await c.tablet();
  await t.share(1, post({ title: 'Secret cat' })); await t.episode(2, film());
  for (const url of ['/api/feed', ...files(c).map((f) => '/api/media/' + f), '/api/tablet/feed', '/api/grown/review']) assert.equal((await c.call('GET', url)).status, 401, url);
  for (const url of ['heart', 'comment', 'uncomment', 'tablet/share?id=' + id(3), 'tablet/upload?id=' + id(3) + '&at=0', 'tablet/remove', 'tablet/comment', 'tablet/uncomment', 'tablet/heart', 'tablet/title', 'grown/invite', 'grown/uninvite', 'grown/revoke', 'grown/pause', 'grown/remove']) assert.equal((await c.call('POST', '/api/' + url, post())).status, 401, url);
  for (const url of ['/', '/app.js', '/style.css']) assert.doesNotMatch(JSON.stringify((await c.call('GET', url)).out), /Secret cat/);
  for (const url of ['/state.json', '/../state.json', '/api/media/../state.json', '/api/media/%2e%2e%2fstate.json', '/__proto__', '/server.mjs', '/incoming/' + id(2)]) assert.ok([401, 404].includes((await c.call('GET', url)).status), url);
  assert.equal(c.store.read().posts.length, 2);
});
run('a visitor from the open internet gets nothing, even with a good session', async (c) => {
  const gran = await c.invite('Gran');
  for (const url of ['/', '/api/feed']) assert.equal((await c.call('GET', url, null, { Cookie: gran.Cookie, 'Tailscale-Funnel-Request': '?1' })).status, 404);
});
run('only the grown-up key invites, removes people, pauses or takes down; her key and a member never can', async (c) => {
  const t = await c.tablet(), gran = await c.invite('Gran'), who = c.store.read().members[0].id;
  await t.share(1); await gran.post('/api/comment', say(2, 'hi', { post: id(1) }));
  const tries = [['invite', { name: 'Stranger' }], ['uninvite', { id: 'x' }], ['revoke', { id: who }], ['pause', { on: true }], ['remove', { post: id(1) }]];
  for (const [url, value] of tries) {
    assert.equal((await t.post('/api/grown/' + url, value)).status, 401, 'her key: ' + url);
    assert.equal((await gran.post('/api/grown/' + url, value)).status, 401, 'a member: ' + url);
    assert.equal((await c.call('POST', '/api/grown/' + url, value, { Authorization: 'Bearer ' + gran.Cookie.split('=')[1] })).status, 401);
  }
  assert.equal((await t.get('/api/grown/review')).status, 401);
  assert.equal((await t.grown.post('/api/tablet/share?id=' + id(9), post())).status, 401, 'nor does the grown-up key post as her');
  // She can take back her own words, not the family's.
  assert.equal((await t.post('/api/tablet/uncomment', { id: id(2) })).status, 403);
  assert.equal((await t.grown.post('/api/grown/invite', { name: 'Pop' })).status, 200);
  const s = c.store.read();
  assert.deepEqual([s.members.length, s.codes.length, s.paused, s.posts.length, s.comments.length], [1, 1, false, 1, 1]);
});
run('an invite works once, runs out, can be cancelled, and guessing is shut down', async (c) => {
  const t = await c.tablet(), invite = async (name) => (await t.grown.post('/api/grown/invite', { name })).out, join = (code) => c.call('POST', '/api/join', { code });
  const gran = await invite('Gran');
  assert.match(gran.code, /^[A-Z2-9]{12}$/);
  const both = await Promise.all([join(gran.code), join(gran.code.replace(/(.{4})(?=.)/g, '$1-').toLowerCase())]);
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 401], 'two at once: one gets in');
  const pop = await invite('Pop'); c.time += 3 * 86400000 + 1; assert.equal((await join(pop.code)).status, 401, 'too old');
  const nan = await invite('Nan'); await t.grown.post('/api/grown/uninvite', { id: nan.id }); assert.equal((await join(nan.code)).status, 401, 'cancelled');
  assert.equal((await t.grown.post('/api/grown/invite', { name: ' gran ' })).status, 409, 'nobody can take her name');
  const aunt = await invite('Aunt');
  for (let i = 0; i < 25; i++) await join('x' + i);
  assert.equal((await join(aunt.code)).status, 429);
  c.time += 601000; assert.equal((await join(aunt.code)).status, 200);
});
run('codes and keys are stored only as hashes, and one kind never works as another', async (c) => {
  const invite = c.store.addCode('invite', 'Gran').code, tablet = c.store.addCode('tablet').code;
  assert.equal((await c.call('POST', '/api/tablet/pair', { code: invite })).status, 401);
  assert.equal((await c.call('POST', '/api/join', { code: tablet })).status, 401);
  const gran = await c.invite('Nan'), t = await c.tablet(), kept = readFileSync(path.join(c.dir, 'state.json'), 'utf8');
  for (const word of [invite, tablet, gran.Cookie.split('=')[1], t.Authorization.slice(7), t.grown.Authorization.slice(7)]) assert.ok(!kept.includes(word));
  assert.equal((await c.call('GET', '/api/feed', null, { Cookie: 'channel=' + t.Authorization.slice(7) })).status, 401);
});
run('each device has its own session: signing out ends one, quiet ones end by themselves', async (c) => {
  const t = await c.tablet(), one = await c.invite('Gran'), who = c.store.read().members[0].id;
  const code = (await t.grown.post('/api/grown/invite', { member: who })).out.code, r = await c.call('POST', '/api/join', { code });
  const two = r.headers.get('set-cookie').split(';')[0];
  assert.notEqual(two, one.Cookie); assert.equal(c.store.read().members.length, 1);
  await one.post('/api/leave', {});
  assert.equal((await one.get('/api/feed')).status, 401, 'the old cookie is dead, not just forgotten');
  assert.equal((await c.call('GET', '/api/feed', null, { Cookie: two })).status, 200);
  c.time += 181 * 86400000;
  assert.equal((await c.call('GET', '/api/feed', null, { Cookie: two })).status, 401);
});
run('another website cannot press buttons for a signed-in visitor', async (c) => {
  const gran = await c.invite('Gran');
  for (const Origin of ['https://evil.example', 'null']) assert.equal((await c.call('POST', '/api/comment', say(1, 'hi'), { Cookie: gran.Cookie, Origin })).status, 403);
  assert.equal((await c.call('POST', '/api/comment', JSON.stringify(say(1, 'hi')), { Cookie: gran.Cookie, 'Content-Type': 'text/plain' })).status, 415);
  const { headers } = await gran.get('/');
  assert.match(headers.get('content-security-policy'), /default-src 'none'.*frame-ancestors 'none'/);
  assert.equal(headers.get('cache-control'), 'no-store');
});
test('the server only starts with an https name, listens on this computer only, and locks its cookie', async () => {
  const c = await channel();
  try {
    for (const origin of ['http://family.example', 'https://a.example/path', 'http://0.0.0.0:80']) assert.throws(() => createChannel({ dir: c.dir, origin }));
    const { server, store } = createChannel({ dir: c.dir, origin: 'https://family.example' });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const set = await new Promise((resolve) => {
      const req = request({ port: server.address().port, host: '127.0.0.1', path: '/api/join', method: 'POST', headers: { Host: 'family.example', Origin: 'https://family.example', 'Content-Type': 'application/json' } }, (res) => { res.resume(); resolve(res.headers['set-cookie'][0]); });
      req.end(JSON.stringify({ code: store.addCode('invite', 'Gran').code }));
    });
    assert.match(set, /^__Host-channel=.*HttpOnly; SameSite=Strict;.*Secure$/);
    assert.equal((await fetch(`http://127.0.0.1:${server.address().port}/`)).status, 404, 'wrong name');
    server.closeAllConnections(); server.close();
  } finally { await c.stop(); }
  assert.match(readFileSync(new URL('../channel/server/server.mjs', import.meta.url), 'utf8'), /listen\(Number\(port\), '127\.0\.0\.1'/);
});

// ---------- posting and talking ----------
run('a post, hearts, comments and answers both ways all arrive with nobody approving them', async (c) => {
  const t = await c.tablet(), gran = await c.invite('Gran'), pop = await c.invite('Pop');
  await t.post('/api/tablet/title', { title: 'Sparkle TV' });
  assert.equal((await t.share(1)).status, 200);
  let feed = (await gran.get('/api/feed')).out;
  assert.deepEqual([feed.title, feed.posts.length], ['Sparkle TV', 1]);
  await gran.post('/api/heart', { post: id(1), on: true }); await gran.post('/api/heart', { post: id(1), on: true });
  await gran.post('/api/comment', say(2, 'Lovely cat', { post: id(1) }));
  await t.post('/api/tablet/comment', say(3, 'Thank you!', { parent: id(2) }));
  await t.post('/api/tablet/heart', { comment: id(2), on: true });
  await pop.post('/api/comment', say(4, 'Me too', { parent: id(3) }));
  await pop.post('/api/heart', { comment: id(3), on: true });
  const hers = (await t.get('/api/tablet/feed')).out;
  assert.deepEqual(hers.people, ['Gran', 'Pop']); assert.deepEqual(hers.posts[0].hearts, ['Gran']);
  assert.deepEqual(hers.comments.map((x) => [x.from, x.text, x.parent, x.star]), [['Gran', 'Lovely cat', null, false], ['Sparkle TV', 'Thank you!', id(2), true], ['Pop', 'Me too', id(2), false]]);
  feed = (await gran.get('/api/feed')).out;
  assert.deepEqual(feed.comments[0].hearts, ['Sparkle TV']); assert.deepEqual(feed.comments[1].hearts, ['Pop']);
  // Names, never totals.
  assert.doesNotMatch(JSON.stringify([hers, feed]), /"(count|total|likes|views|rank|followers|plays|score)"/i);
  await gran.post('/api/uncomment', { id: id(2) });
  assert.equal((await t.get('/api/tablet/feed')).out.comments.length, 0, 'taking a comment back takes its answers');
  assert.equal((await pop.post('/api/uncomment', { id: id(2) })).status, 200);
});
run('nobody can edit or take down what somebody else said', async (c) => {
  const gran = await c.invite('Gran'), pop = await c.invite('Pop');
  await gran.post('/api/comment', say(1, 'mine'));
  assert.equal((await pop.post('/api/uncomment', { id: id(1) })).status, 403);
  assert.equal((await pop.post('/api/comment', say(1, 'swapped'))).status, 400);
  assert.deepEqual(c.store.read().comments.map((x) => x.text), ['mine']);
});
run('sent twice, even at once, it is still one', async (c) => {
  const t = await c.tablet(), gran = await c.invite('Gran');
  await Promise.all([1, 2, 3].map(() => t.share(1))); await Promise.all([1, 2, 3].map(() => gran.post('/api/comment', say(2, 'yay', { post: id(1) }))));
  assert.deepEqual([c.store.read().posts.length, c.store.read().comments.length, files(c).length], [1, 1, 1]);
  await t.post('/api/tablet/remove', { id: id(1) });
  assert.equal((await t.share(1)).status, 410, 'and a late copy of a deleted post stays deleted');
  assert.equal((await gran.post('/api/comment', say(2, 'yay'))).status, 200, 'its comment went with the post, so it is free again');
});
run('links, long words, hidden characters and floods are refused everywhere', async (c) => {
  const t = await c.tablet(), gran = await c.invite('Gran'); let n = 0;
  for (const text of ['see https://x.example', 'www.thing', 'go to cats.com', 'me@home.example', 'CATS.CO/x', '', '   ', 'x'.repeat(201), '\u202e\u200b', 7]) for (const [who, url] of [[gran, '/api/comment'], [t, '/api/tablet/comment']]) assert.equal((await who.post(url, say(++n, text))).status, 400, String(text));
  for (const bad of [{ title: 'cats.com' }, { pages: [{ text: 'see www.x', image: PNG }] }, { pages: [{ text: 'a', choices: [{ label: 'http://x', page: 1 }] }] }]) assert.equal((await t.share(1, post(bad))).out.error, 'link');
  assert.equal((await t.post('/api/tablet/title', { title: 'cats.com' })).status, 400);
  assert.equal((await gran.post('/api/comment', say(++n, 'I love it.You did great! 💖 3.5 stars'))).status, 200);
  let last; for (let i = 0; i < 65; i++) last = await gran.post('/api/comment', say(100 + i, 'n' + i));
  assert.equal(last.status, 429);
});
run('only real pictures and known kinds are stored', async (c) => {
  const t = await c.tablet(); let n = 0;
  const svg = 'data:image/png;base64,' + Buffer.from('<svg onload="alert(1)"></svg>').toString('base64');
  for (const x of [{ kind: 'link' }, { kind: '__proto__' }, { pages: [] }, { pages: [{ text: '', image: svg }] }, { pages: [{ image: 'https://x.example/a.png' }] }, { pages: [{ text: '' }] }, { v: 1 }, { title: 5 }, { pages: [{ text: 'a', choices: [{ label: 'x', page: 9 }] }] }, { pages: Array(62).fill({ text: 'a' }) }]) assert.equal((await t.share(++n, post(x))).status, 400, JSON.stringify(x).slice(0, 60));
  assert.equal((await t.share(++n, post({ title: 'x'.repeat(6_100_000) }))).status, 413);
  assert.deepEqual([c.store.read().posts.length, files(c).length], [0, 0]);
});

// ---------- episodes ----------
run('an episode comes in pieces, carries on where it stopped, and is stored without anything hidden in it', async (c) => {
  const t = await c.tablet(), raw = film({ seconds: 8, secret: '28.5384N 81.3789W' }), half = raw.length >> 1;
  assert.deepEqual(await t.upload(1, 0, raw.subarray(0, half)), { have: half });
  assert.deepEqual(await t.upload(1, 0, raw.subarray(0, half)), { have: half }, 'the same piece again changes nothing');
  const early = await t.post(`/api/tablet/share?id=${id(1)}&size=${raw.length}&sum=x`, post({ kind: 'video' }));
  assert.deepEqual([early.status, early.out.have], [409, half]); assert.equal(c.store.read().posts.length, 0);
  assert.deepEqual(await t.upload(1, half, raw.subarray(half)), { have: raw.length });
  const sum = createHash('sha256').update(raw).digest('hex');
  assert.equal((await t.post(`/api/tablet/share?id=${id(1)}&size=${raw.length}&sum=${sum}`, post({ kind: 'video' }))).status, 200);
  assert.deepEqual(await t.upload(1, 0, raw.subarray(0, 9)), { have: -1 }, 'already posted');
  const s = c.store.read(), kept = readFileSync(path.join(c.dir, 'media', s.posts[0].media.file));
  assert.ok(!kept.includes('28.5384N')); assert.ok(kept.includes('[picture 7000]')); assert.equal(s.posts[0].media.seconds, 8);
  assert.deepEqual(readdirSync(path.join(c.dir, 'incoming')), []);
});
run('a damaged, wrong, too long or too big episode is turned away and leaves nothing', async (c) => {
  const t = await c.tablet(), good = film();
  await t.upload(1, 0, Buffer.from('MZ not a film')); 
  const sum = (b) => createHash('sha256').update(b).digest('hex');
  assert.equal((await t.post(`/api/tablet/share?id=${id(1)}&size=13&sum=${sum(good)}`, post({ kind: 'video' }))).out.have, 0, 'pieces that do not add up are dropped');
  assert.equal((await t.episode(2, Buffer.from('MZ not a film'))).out.error, 'episode');
  assert.equal((await t.episode(3, film({ voice: true }))).out.error, 'episode', 'no picture in a video');
  assert.equal((await t.episode(4, good, { kind: 'voice' })).out.error, 'episode', 'a picture in a voice episode');
  assert.equal((await t.episode(5, film({ seconds: 200, step: 500 }))).out.error, 'long');
  assert.equal((await t.share(6, post({ kind: 'video' }))).status, 413, 'an episode with no recording');
  assert.equal((await t.upload(7, 0, Buffer.alloc(1_048_577))).error, 'big');
  assert.deepEqual([c.store.read().posts.length, files(c).length], [0, 0]);
  assert.equal((await t.episode(8, film({ voice: true }), { kind: 'voice' })).status, 200);
});
run('full storage says so and keeps what is there', async (c) => {
  const t = await c.tablet();
  assert.equal((await t.share(1)).status, 200);
  assert.equal((await t.upload(2, 0, film())).error, 'full');
  assert.equal(c.store.read().posts.length, 1);
}, { limits: { total: 200 } });
run('watching works a piece at a time, with the right to see it checked on each', async (c) => {
  const t = await c.tablet(), gran = await c.invite('Gran');
  await t.episode(1, film({ seconds: 9 }));
  const { media } = (await gran.get('/api/feed')).out.posts[0], url = c.origin + '/api/media/' + media, whole = readFileSync(path.join(c.dir, 'media', media)), get = (Range, Cookie = gran.Cookie) => fetch(url, { headers: { Cookie, ...(Range ? { Range } : {}) } });
  for (const [range, from, to] of [['bytes=0-', 0, whole.length], ['bytes=0-1', 0, 2], ['bytes=100-199', 100, 200], ['bytes=-50', whole.length - 50, whole.length], [`bytes=10-${whole.length * 2}`, 10, whole.length]]) {
    const r = await get(range);
    assert.deepEqual([r.status, r.headers.get('content-range')], [206, `bytes ${from}-${to - 1}/${whole.length}`], range);
    assert.deepEqual(Buffer.from(await r.arrayBuffer()), whole.subarray(from, to));
    assert.equal(r.headers.get('cache-control'), 'no-store'); assert.equal(r.headers.get('content-type'), 'video/webm');
    assert.equal((await get(range, '')).status, 401); assert.equal((await get(range, 'channel=nope')).status, 401);
  }
  for (const range of [`bytes=${whole.length}-`, 'bytes=9-3', 'bytes=-0']) assert.equal((await get(range)).status, 416, range);
  for (const range of ['', 'bytes=0-1,5-6', 'lines=1-2']) { const r = await get(range); assert.equal(r.status, 200); assert.equal((await r.arrayBuffer()).byteLength, whole.length); }
});
run('a film already playing stops when the person is removed, the post is deleted, or sharing is paused', async (c) => {
  const t = await c.tablet(), big = film({ seconds: 100, heavy: 20000 });
  for (const [n, end] of [[1, () => c.store.removeMember(c.store.read().members.at(-1).id)], [2, () => t.post('/api/tablet/remove', { id: id(2) })], [3, () => t.grown.post('/api/grown/pause', { on: true })]]) {
    const who = await c.invite('Fan ' + n);
    for (let at = 0; at < big.length; at += 1e6) await t.upload(n, at, big.subarray(at, at + 1e6));
    assert.equal((await t.post(`/api/tablet/share?id=${id(n)}&size=${big.length}&sum=${createHash('sha256').update(big).digest('hex')}`, post({ kind: 'video' }))).status, 200);
    const { media } = (await who.get('/api/feed')).out.posts[0], size = readFileSync(path.join(c.dir, 'media', media)).length;
    // Reads a little, holds the line open, then goes on after access has ended.
    const got = await new Promise((resolve, reject) => {
      let n2 = 0;
      const req = request({ host: '127.0.0.1', port: c.server.address().port, path: '/api/media/' + media, headers: { Host: new URL(c.origin).host, Cookie: who.Cookie, Range: 'bytes=0-' } }, (res) => {
        res.once('data', async (d) => { n2 += d.length; res.pause(); await new Promise((r) => setTimeout(r, 200)); await end(); res.on('data', (x) => { n2 += x.length; }); res.resume(); });
        res.on('close', () => resolve(n2)); res.on('error', () => {});
      });
      req.on('error', reject); req.end();
    });
    assert.ok(size > 1.5e7 && got < size, `case ${n}: got ${got} of ${size}`);
  }
});

// ---------- what a grown-up can do ----------
run('removing a person ends every device at once and takes their words and hearts', async (c) => {
  const t = await c.tablet(), gran = await c.invite('Gran'), pop = await c.invite('Pop'), who = c.store.read().members[0].id;
  await t.episode(1, film());
  const { media } = (await gran.get('/api/feed')).out.posts[0];
  await gran.post('/api/heart', { post: id(1), on: true }); await gran.post('/api/comment', say(2, 'hi', { post: id(1) })); await pop.post('/api/comment', say(3, 'yes', { parent: id(2) }));
  const spare = (await t.grown.post('/api/grown/invite', { member: who })).out.code;
  await t.grown.post('/api/grown/revoke', { id: who });
  for (const url of ['/api/feed', '/api/media/' + media]) { const r = await gran.get(url); assert.equal(r.status, 401); assert.match(r.headers.get('clear-site-data'), /cache/); }
  for (const url of ['/api/comment', '/api/heart']) assert.equal((await gran.post(url, say(4, 'still here'))).status, 401);
  assert.equal((await c.call('POST', '/api/join', { code: spare })).status, 401, 'their unused invite is dead too');
  const s = c.store.read();
  assert.deepEqual([s.members.map((m) => m.name), s.comments, s.posts[0].hearts], [['Pop'], [], []]);
  assert.equal((await pop.get('/api/media/' + media)).status, 200);
});
run('pause closes everything for everyone but the grown-up, and nothing is lost', async (c) => {
  const t = await c.tablet(), gran = await c.invite('Gran');
  await t.share(1); await t.share(2, post({ at: 2 })); const image = files(c)[0];
  assert.equal((await t.grown.post('/api/grown/pause', { on: true })).status, 200);
  for (const url of ['/api/feed', '/api/media/' + image]) assert.equal((await gran.get(url)).status, 423);
  assert.equal((await gran.post('/api/comment', say(3, 'hi'))).status, 423);
  assert.equal((await t.get('/api/tablet/feed')).status, 423); assert.equal((await t.share(4)).status, 423); assert.equal((await t.upload(5, 0, film())).error, 'paused');
  assert.equal((await t.post('/api/tablet/remove', { id: id(2) })).status, 200, 'taking back still works');
  assert.equal((await t.grown.get('/api/grown/review')).out.paused, true);
  await t.grown.post('/api/grown/pause', { on: false });
  assert.equal((await gran.get('/api/feed')).out.posts.length, 1);
});
run('taking down really deletes: the words, the picture and the film are gone from the disk', async (c) => {
  const t = await c.tablet(), gran = await c.invite('Gran');
  await t.episode(1, film(), { title: 'Oops show' }); await gran.post('/api/comment', say(2, 'unkind words', { post: id(1) })); await t.share(3, post({ title: 'Stays' })); await gran.post('/api/comment', say(4, 'more unkind', { post: id(3) }));
  await t.upload(5, 0, film());
  await t.grown.post('/api/grown/remove', { post: id(1) }); await t.grown.post('/api/grown/remove', { comment: id(4) }); await t.post('/api/tablet/remove', { id: id(5) });
  assert.equal(files(c).length, 1); assert.deepEqual(readdirSync(path.join(c.dir, 'incoming')), []);
  const kept = readFileSync(path.join(c.dir, 'state.json'), 'utf8'); assert.doesNotMatch(kept, /Oops|unkind/); assert.match(kept, /Stays/);
  assert.equal((await t.get('/api/tablet/feed')).out.gone.includes(id(1)), true);
});
run('the admin command does the same jobs on the machine itself', async (c) => {
  const gran = await c.invite('Gran'), admin = (...args) => execFileSync(process.execPath, [fileURLToPath(new URL('../channel/server/admin.mjs', import.meta.url)), ...args], { env: { CHANNEL_DIR: c.dir, CHANNEL_ORIGIN: c.origin } }).toString();
  admin('pause'); assert.equal((await gran.get('/api/feed')).status, 423); admin('resume'); assert.equal((await gran.get('/api/feed')).status, 200);
  admin('remove', admin('list').split(' ')[0]); assert.equal((await gran.get('/api/feed')).status, 401);
  assert.match(admin('invite', 'Gran'), /^http:\/\/127\.0\.0\.1:\d+\/#join=[A-Z2-9]{12}\n$/);
});
run('pairing again shuts out the old tablet; damaged storage refuses and is left alone', async (c) => {
  const old = await c.tablet(), t = await c.tablet();
  assert.equal((await old.get('/api/tablet/feed')).status, 401); assert.equal((await old.grown.get('/api/grown/review')).status, 401);
  writeFileSync(path.join(c.dir, 'state.json'), '{"v":2,"mem');
  const quiet = console.error; console.error = () => {};
  assert.equal((await t.get('/api/tablet/feed')).status, 500);
  console.error = quiet;
  assert.throws(() => c.store.addCode('invite', 'Gran'));
  assert.equal(readFileSync(path.join(c.dir, 'state.json'), 'utf8'), '{"v":2,"mem');
  assert.ok(!existsSync(path.join(c.dir, 'lock')));
});
run('storage from the approval days opens, and nothing that was waiting gets shown', async (c) => {
  const gran = await c.invite('Gran'), pop = await c.invite('Pop'), s = c.store.read(), old = 'a'.repeat(64);
  const note = (n, state) => ({ id: String(n).repeat(16), post: null, member: s.members[0].id, text: 'note ' + state, at: 1, state });
  writeFileSync(path.join(c.dir, 'state.json'), JSON.stringify({ v: 1, tablet: { hash: 'x'.repeat(64), since: 1 }, auto: false, members: s.members.map((m) => ({ id: m.id, name: m.name, hash: m.sessions[0].hash, since: m.since })), codes: [], posts: [{ id: old, kind: 'note', title: 'Old', at: 1, pages: [{ text: 'hello' }], hearts: [s.members[1].id] }], notes: [note(1, 'shown'), note(2, 'waiting'), note(3, 'hidden')] }));
  const his = (await pop.get('/api/feed')).out, hers = (await gran.get('/api/feed')).out;
  assert.deepEqual(his.posts.map((p) => [p.title, p.hearts]), [['Old', ['Pop']]]); assert.deepEqual(his.comments.map((x) => x.text), ['note shown']);
  assert.deepEqual(hers.comments.map((x) => [x.text, !!x.held]), [['note shown', false], ['note waiting', true]], 'only its writer still sees it');
  const t = await c.tablet();
  assert.deepEqual((await t.get('/api/tablet/feed')).out.comments.map((x) => x.text), ['note shown']);
  assert.equal((await pop.post('/api/heart', { comment: '2'.repeat(16), on: true })).status, 404);
  assert.equal((await t.post('/api/tablet/remove', { id: old })).status, 200);
});
run('many hearts and comments at once are all kept', async (c) => {
  const t = await c.tablet(); await t.share(1);
  const family = await Promise.all(Array.from({ length: 8 }, (_, i) => c.invite('F' + i)));
  await Promise.all(family.flatMap((f, i) => [f.post('/api/heart', { post: id(1), on: true }), f.post('/api/comment', say(10 + i, 'yay', { post: id(1) }))]));
  const s = c.store.read();
  assert.deepEqual([s.posts[0].hearts.length, s.comments.length], [8, 8]);
});

// ---------- the app's own side ----------
const native = (name, work) => test(name, { skip: !jdk && 'no JDK here' }, async () => {
  const c = await channel(), a = app(c.origin);
  try {
    await a.call('save', 'parent.pin', PIN);
    a.join = async () => { assert.equal(await a.call('unlock', '4826'), 'true'); assert.equal(await a.call('pair', c.store.addCode('tablet').code), '200 {}'); await a.call('lock'); };
    a.film = async (bytes, part = 'cut') => { const n = await a.call('draft', JSON.stringify(post({ kind: 'video' }))); for (let at = 0; at < bytes.length; at += 300000) await a.call('append', n, part, bytes.subarray(at, at + 300000).toString('base64')); return n; };
    a.down = async () => { a.port = c.server.address().port; c.server.closeAllConnections(); await new Promise((r) => c.server.close(r)); };
    a.up = () => new Promise((r) => c.server.listen(a.port, '127.0.0.1', r));
    await work(a, c);
  } finally { a.stop(); if (c.server.listening) await c.stop(); else rmSync(c.dir, { recursive: true, force: true }); }
});
const value = JSON.stringify(post());
native('she posts with no PIN; a draft goes nowhere until she says so', async (a, c) => {
  await a.join();
  const n = await a.call('draft', value); assert.match(n, /^[a-f0-9]{32}$/);
  await a.call('send'); assert.equal(c.store.read().posts.length, 0);
  assert.equal(await a.call('publish', n, value), 'true');
  assert.match(await a.call('send'), /^200/);
  assert.equal(c.store.read().posts[0].id, n);
  const s = await a.state(); assert.deepEqual([s.drafts, s.outbox, s.sent], [[], [], [n]]);
  assert.equal(await a.call('item', n), value);
});
native('without the PIN no page can invite, remove, pause, look at the people, connect or clear', async (a, c) => {
  await a.join(); await c.invite('Gran'); const who = c.store.read().members[0].id;
  for (const [what, ...rest] of [['review'], ['invite', 'Stranger'], ['again', who], ['uninvite', 'x'], ['revoke', who], ['pause', '', 'true'], ['pause', '', 'false'], ['removePost', id(1)], ['removeComment', id(1)], ['pair', c.store.addCode('tablet').code]]) assert.equal(await a.call(what, ...rest), '-1 ', what);
  assert.equal(await a.call('clear'), 'false'); assert.equal(await a.call('unpair'), 'false');
  assert.deepEqual([c.store.read().members.length, c.store.read().paused], [1, false]);
  assert.match(await a.call('feed'), /^200/);
  await a.call('unlock', '4826'); assert.match(await a.call('invite', 'Aunt "Jo" \\ 💖'), /^200 .*"code":"[A-Z2-9]{12}"/); assert.equal(c.store.read().codes.at(-1).name, 'Aunt "Jo" \\ 💖');
  await a.call('pass', 10 * 60000); assert.equal(await a.call('review'), '-1 ');
});
native('five wrong PINs shut the gate for five minutes, and restarting does not help', async (a) => {
  for (let i = 0; i < 5; i++) assert.equal(await a.call('unlock', '000' + i), 'false');
  assert.equal(await a.call('unlock', '4826'), 'false');
  await a.call('restart'); assert.equal(await a.call('unlock', '4826'), 'false');
  await a.call('pass', 299000); assert.equal(await a.call('unlock', '4826'), 'false');
  await a.call('pass', 2000); assert.equal(await a.call('unlock', '4826'), 'true');
});
native('no PIN set means no way in', async (a) => {
  await a.call('save', 'parent.pin', '');
  for (const pin of ['', '0000', '4826']) assert.equal(await a.call('unlock', pin), 'false');
});
native('no wifi: posts, episodes and answers are kept in order, then go out once each', async (a, c) => {
  await a.join(); const gran = await c.invite('Gran'); await gran.post('/api/comment', say(7, 'hi')); await a.down();
  const one = await a.film(film()); await a.call('publish', one, JSON.stringify(post({ kind: 'video', title: 'one' })));
  const two = await a.call('draft', value); await a.call('publish', two, value);
  const words = await a.call('say', JSON.stringify({ id: id(8), parent: id(7), text: 'Hi Gran!' })); assert.equal(words, id(8));
  assert.equal(await a.call('send'), '0 '); assert.equal(await a.call('waiting'), 'true');
  let s = await a.state(); assert.deepEqual([s.outbox, s.replies, s.sent], [[two, one], [id(8)], []]);
  await a.up(); assert.match(await a.call('send'), /^200/); assert.match(await a.call('send'), /^200/);
  const kept = c.store.read(); assert.deepEqual(kept.posts.map((p) => p.id), [one, two]); assert.deepEqual(kept.comments.map((x) => x.text), ['hi', 'Hi Gran!']);
  s = await a.state(); assert.deepEqual([s.outbox, s.replies, s.sent.length], [[], [], 2]); assert.equal(await a.call('waiting'), 'false');
});
native('the app killed at any point loses nothing and doubles nothing', async (a, c) => {
  await a.join();
  // Killed while recording: every piece that was answered for is there.
  const raw = film({ seconds: 6 }), n = await a.film(raw.subarray(0, raw.length - 40), 'raw'); await a.kill();
  let b = app(c.origin, a.dir);
  try {
    assert.deepEqual((await b.state()).drafts, [n]);
    let got = Buffer.alloc(0); for (;;) { const x = Buffer.from(await b.call('bytes', n, got.length), 'base64'); if (!x.length) break; got = Buffer.concat([got, x]); }
    assert.deepEqual(got, raw.subarray(0, raw.length - 40));
    assert.equal(await b.call('publish', n, JSON.stringify(post({ kind: 'video' }))), 'false', 'nothing goes out before it is wrapped up');
    await b.call('append', n, 'cut', raw.toString('base64')); assert.equal(await b.call('publish', n, JSON.stringify(post({ kind: 'video' }))), 'true');
    assert.ok(!existsSync(path.join(a.dir, 'channel/outbox', n, 'raw')), 'the uncut recording is gone once it is posted');
    await b.kill(); b = app(c.origin, a.dir);
    assert.deepEqual((await b.state()).outbox, [n]); assert.match(await b.call('send'), /^200/);
    // Killed after the server stored it but before the tablet wrote that down.
    execFileSync('mv', [path.join(a.dir, 'channel/sent', n), path.join(a.dir, 'channel/outbox', n)]);
    await b.kill(); b = app(c.origin, a.dir);
    assert.match(await b.call('send'), /^200/); assert.equal(c.store.read().posts.length, 1); assert.deepEqual((await b.state()).sent, [n]);
  } finally { await b.kill(); }
});
native('an upload cut off half way carries on from there', async (a, c) => {
  await a.join();
  const big = film({ seconds: 150, heavy: 3000 }), n = await a.film(big); await a.call('publish', n, JSON.stringify(post({ kind: 'video' })));
  const seen = []; let stop = 2;
  c.server.prependListener('request', (q, r) => { if (q.url.includes('/upload') && !q.url.endsWith('at=0')) { seen.push(q.url.match(/at=(\d+)/)[1]); if (--stop === 0) q.socket.destroy(); } });
  assert.ok(big.length > 3 * 1048576);
  assert.equal(await a.call('send'), '0 '); assert.deepEqual((await a.state()).outbox, [n]);
  const before = seen.length; stop = -1; assert.match(await a.call('send'), /^200/);
  assert.ok(Number(seen[before]) >= 1048576, 'did not start again from nothing'); assert.equal(c.store.read().posts[0].media.seconds, 150);
});
native('a tablet that was shut out keeps her posts, loses what the family said, and sends once connected again', async (a, c) => {
  await a.join(); await c.invite('Gran'); await a.call('feed'); assert.match(await a.call('seen'), /Gran/);
  c.store.change((s) => { s.tablet = null; });
  const n = await a.call('draft', value); await a.call('publish', n, value);
  assert.match(await a.call('send'), /^401/); assert.match(await a.call('feed'), /^401/);
  assert.equal(await a.call('seen'), ''); assert.deepEqual((await a.state()).outbox, [n]);
  await a.join(); assert.match(await a.call('send'), /^200/); assert.equal(c.store.read().posts.length, 1);
});
native('pause holds the tablet at once, even with no wifi, and the server hears of it later', async (a, c) => {
  await a.join(); await a.call('feed'); const n = await a.call('draft', value);
  await a.down(); await a.call('unlock', '4826'); assert.equal(await a.call('pause', '', 'true'), '0 '); await a.call('lock');
  assert.equal(await a.call('publish', n, value), 'true'); await a.up();
  assert.match(await a.call('send'), /^423/); assert.equal(c.store.read().paused, true); assert.equal(c.store.read().posts.length, 0); assert.equal(await a.call('seen'), '');
  await a.call('restart'); await a.call('send'); assert.equal(c.store.read().posts.length, 0);
  await a.call('unlock', '4826'); assert.match(await a.call('pause', '', 'false'), /^200/);
  assert.match(await a.call('send'), /^200/); assert.equal(c.store.read().posts.length, 1);
});
native('taking a post back works on its way, already sent, or with no wifi, and it never comes back', async (a, c) => {
  await a.join();
  const make = async () => { const n = await a.call('draft', value); await a.call('publish', n, value); return n; };
  const sent = await make(); await a.call('send'); const going = await make(); await a.down();
  assert.equal(await a.call('takeBack', 'post', sent), 'true'); assert.equal(await a.call('takeBack', 'post', going), 'true');
  assert.deepEqual([(await a.state()).sent, (await a.state()).outbox], [[], []]); assert.equal(await a.call('send'), '0 ');
  await a.up(); await a.call('restart'); assert.match(await a.call('send'), /^200/);
  const s = c.store.read(); assert.equal(s.posts.length, 0); assert.ok(s.gone.includes(sent) && s.gone.includes(going)); assert.equal(await a.call('waiting'), 'false');
});
native('a post the server will not take goes back to her drafts and lets the next one through', async (a, c) => {
  await a.join();
  const bad = await a.call('draft', value); await a.call('publish', bad, JSON.stringify(post({ title: 'cats.com' })));
  const good = await a.call('draft', value); await a.call('publish', good, value);
  assert.match(await a.call('send'), /^400/); const s = await a.state();
  assert.deepEqual([s.drafts, s.sent, s.why], [[bad], [good], { [bad]: 'link' }]); assert.equal(c.store.read().posts.length, 1);
});
native('what waited in the approval days becomes a draft, never a post', async (a, c) => {
  await a.join(); await a.kill();
  const dir = path.join(a.dir, 'channel'), old = (folder, title) => { const text = JSON.stringify({ v: 1, kind: 'drawing', title, at: 1, pages: [{ text: '', image: PNG }] }), n = createHash('sha256').update(text).digest('hex'); mkdirSync(path.join(dir, folder), { recursive: true }); writeFileSync(path.join(dir, folder, n), text); return [n, text]; };
  const [w, waiting] = old('waiting', 'waiting'), [y] = old('approved', 'yes, not sent'), [s, sent] = old('sent', 'sent');
  const b = app(c.origin, a.dir);
  try {
    const now = await b.state();
    assert.deepEqual([now.drafts.sort(), now.outbox, now.sent], [[w.slice(0, 32), y.slice(0, 32)].sort(), [], [s]]);
    await b.call('send'); assert.equal(c.store.read().posts.length, 0);
    assert.equal(await b.call('item', w.slice(0, 32)), waiting); assert.equal(await b.call('item', s), sent);
    assert.ok(!existsSync(path.join(dir, 'waiting')) && !existsSync(path.join(dir, 'approved')));
    await b.call('restart'); assert.equal((await b.state()).drafts.length, 2);
    await b.call('publish', w.slice(0, 32), value); await b.call('send'); assert.equal(c.store.read().posts.length, 1, 'she can post it herself');
  } finally { await b.kill(); }
});
test('a redirect or a sign-in page never gets followed or believed', { skip: !jdk && 'no JDK here' }, async () => {
  const seen = [];
  const other = createServer((q, r) => { seen.push(q.url); r.end('{}'); }); await new Promise((r) => other.listen(0, '127.0.0.1', r));
  let how = 0;
  const fake = createServer((q, r) => { q.resume(); if (how) { r.writeHead(200, { 'Content-Type': 'text/html' }); r.end('<h1>Hotel wifi</h1>'); } else { r.writeHead(307, { Location: `http://127.0.0.1:${other.address().port}/stolen`, 'Content-Type': 'application/json' }); r.end('{}'); } });
  await new Promise((r) => fake.listen(0, '127.0.0.1', r));
  const a = app(`http://127.0.0.1:${fake.address().port}`);
  try {
    await a.call('save', 'parent.pin', PIN); await a.call('unlock', '4826');
    assert.equal(await a.call('pair', 'ABCDEFGHJK'), '0 ');
    how = 1; assert.equal(await a.call('pair', 'ABCDEFGHJK'), '0 ');
    assert.deepEqual(seen, []); assert.equal((await a.state()).paired, false);
  } finally { a.stop(); fake.closeAllConnections(); fake.close(); other.close(); }
});
native('only one plain https name is accepted as the server', async (a) => {
  for (const good of ['https://family.example', 'https://box.tail.example:8443']) assert.equal(await a.call('allowed', good), 'true');
  for (const bad of ['http://family.example', 'https://a@b.example', 'https://a.example/x', 'https://a.example?x', 'file:///x', '', 'https://a.example\n']) assert.equal(await a.call('allowed', bad), 'false', bad);
});
native('Make it new clears the tablet, takes back what was on its way, and keeps the connection', async (a, c) => {
  await a.join();
  await a.call('draft', value); const n = await a.call('draft', value); await a.call('publish', n, value);
  await a.call('unlock', '4826'); assert.equal(await a.call('clear'), 'true');
  const s = await a.state(); assert.deepEqual([s.drafts, s.outbox, s.sent, s.paired], [[], [], [], true]);
  await a.call('send'); assert.equal(c.store.read().posts.length, 0);
});
native('odd names and places in a request reach no file', async (a) => {
  await a.join(); const n = await a.call('draft', value);
  for (const bad of ['../key', '..', '', 'x', n + '/../..']) { assert.equal(await a.call('drop', bad), 'false', bad); assert.equal(await a.call('takeBack', 'post', bad), 'false'); assert.equal(await a.call('item', bad), 'null'); assert.equal(await a.call('append', bad, 'raw', 'AAAA'), '-1'); }
  assert.equal(await a.call('append', n, 'post.json', 'AAAA'), '-1'); assert.equal((await a.state()).paired, true);
});
native('an unconnected tablet still keeps drafts, and says no to posting', async (a) => {
  const n = await a.call('draft', value); assert.equal(await a.call('publish', n, value), 'false');
  assert.deepEqual([(await a.state()).drafts, await a.call('send')], [[n], '401 ']);
});

// ---------- the build ----------
test('the ordinary build has no trace of the channel; the channel build fences every page', () => {
  const root = fileURLToPath(new URL('..', import.meta.url)), out = mkdtempSync(path.join(os.tmpdir(), 'channel-www-'));
  const build = (env) => { rmSync(out, { recursive: true, force: true }); execFileSync(process.execPath, ['scripts/build-www.mjs'], { cwd: root, env: { ...process.env, OUT: out, ...env }, stdio: 'pipe' }); return readdirSync(out, { recursive: true }).filter((f) => /\.(html|js)$/.test(f) && !f.includes('vendor/')); };
  const words = (f) => readFileSync(path.join(out, f), 'utf8');
  try {
    for (const f of build({ CHANNEL: '' })) assert.doesNotMatch(words(f), /DeviceChannel|window\.Channel|\/channel\//, f);
    const all = build({ CHANNEL: '1' });
    for (const f of all) {
      if (f.endsWith('.html')) assert.match(words(f), /<head[^>]*>\n<meta http-equiv="Content-Security-Policy" content="default-src 'self'[^>]*>\n<script src="\/channel\/guard\.js">/, f);
      assert.doesNotMatch(words(f), new RegExp(['hai', 'ley'].join(''), 'i'), f);
      // Asked for in one place: after she taps Record. capture.js is an old leftover that no page loads.
      if (/getUserMedia/.test(words(f))) assert.ok(['channel/record.js', 'shared/capture.js'].includes(f), f);
      assert.doesNotMatch(words(f), /<script[^>]+shared\/capture\.js/, f);
    }
    for (const f of all.filter((x) => x.startsWith('channel/'))) assert.doesNotMatch(words(f), /innerHTML|insertAdjacentHTML|fetch\(|XMLHttpRequest|WebSocket|https?:\/\/(?!www\.w3\.org)/, f);
    assert.match(words('ammerland/doors.js'), /'\/channel\/index\.html'/);
  } finally { rmSync(out, { recursive: true, force: true }); }
});
test('the ordinary app asks for nothing new; the channel app adds only the network, camera and sound settings', () => {
  const read = (f) => readFileSync(new URL('../android/app/src/' + f, import.meta.url), 'utf8'), asks = (f) => [...read(f).matchAll(/<uses-permission android:name="android\.permission\.(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(asks('main/AndroidManifest.xml'), ['RECORD_AUDIO']);
  assert.deepEqual(asks('channel/AndroidManifest.xml'), ['INTERNET', 'CAMERA', 'MODIFY_AUDIO_SETTINGS']);
  assert.doesNotMatch(read('plain/java/org/effort/home/ChannelDoor.java'), /import|URL|Http/);
  assert.match(read('channel/java/org/effort/home/ChannelDoor.java'), /if \(recording\) super\.onPermissionRequest\(request\); else request\.deny\(\);/);
});
