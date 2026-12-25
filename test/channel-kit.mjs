// A throwaway channel server and the app's real native code, joined on this computer only. All names and pictures are made up.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { createInterface } from 'node:readline';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createChannel } from '../channel/server/server.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
export const jdk = [process.env.JAVA_HOME, path.join(os.homedir(), '.local/jdk17')].find((d) => d && existsSync(path.join(d, 'bin/javac')));
export const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
export const id = (n = 1) => String(n).padStart(32, '0');
export const post = (extra = {}) => ({ v: 2, kind: 'drawing', title: 'A cat', at: 1, pages: [{ text: '', image: PNG }], ...extra });

// A made-up recording, laid out the way a browser writes one: lengths left open, a tag block, frames of plain letters.
// Each frame says when it was made, so a test can see exactly what survived a cut; heavy makes a picture that many letters bigger. secret goes everywhere it could hide.
export function film({ seconds = 5, voice = false, secret = '', step = 100, heavy = 0, unfinished = false } = {}) {
  const u = (v) => { const o = []; do { o.unshift(v % 256); v = Math.floor(v / 256); } while (v); return o; };
  const el = (id, ...body) => { const b = Buffer.concat(body.map((x) => Buffer.from(x))); const n = Buffer.alloc(8); n.writeUIntBE(b.length, 2, 6); n[0] = 1; return Buffer.concat([Buffer.from(u(id)), n, b]); };
  const live = (id) => Buffer.from([...u(id), 1, 255, 255, 255, 255, 255, 255, 255]);
  const text = (s) => Buffer.from(s), head = Buffer.concat([text('OpusHead'), Buffer.from([1, 1, 0, 0, 0x80, 0xbb, 0, 0, 0, 0, 0]), text(secret)]);
  const f = Buffer.alloc(8); f.writeDoubleBE(48000);
  const out = [el(0x1a45dfa3, el(0x4282, text('webm'))), live(0x18538067), el(0x1549a966, el(0x2ad7b1, u(1000000)), el(0x4d80, text('Phone ' + secret)), el(0x7ba9, text(secret))),
    el(0x1654ae6b, el(0xae, el(0xd7, [1]), el(0x83, [2]), el(0x536e, text(secret)), el(0x86, text('A_OPUS')), el(0x63a2, head), el(0xe1, el(0xb5, f), el(0x9f, [1]))),
      ...(voice ? [] : [el(0xae, el(0xd7, [2]), el(0x83, [1]), el(0x86, text('V_VP8')), el(0xe0, el(0xb0, u(320)), el(0xba, u(240))))])),
    el(0x1254c367, el(0x7373, el(0x67c8, el(0x45a3, text('LOCATION')), el(0x4487, text(secret)))))];
  for (let s = 0; s < seconds; s++) {
    out.push(live(0x1f43b675), el(0xe7, u(s * 1000)));
    for (let t = 0; t < 1000; t += step) {
      const at = s * 1000 + t, block = (track, key, words) => el(0xa3, [0x80 | track, t >> 8, t & 255, key ? 0x80 : 0], text(words));
      if (!voice) out.push(block(2, t === 0, `[picture ${at}]` + 'x'.repeat(heavy)));
      out.push(block(1, true, `[sound ${at}]`));
    }
  }
  if (secret) out.push(el(0x1254c367, el(0x7373, text(secret))));
  const all = Buffer.concat(out);
  return unfinished ? all.subarray(0, all.length - 7) : all;
}

export async function channel(options = {}) {
  const probe = createServer().listen(0, '127.0.0.1');
  await new Promise((r) => probe.once('listening', r));
  const { port } = probe.address();
  await new Promise((r) => probe.close(r));
  const dir = mkdtempSync(path.join(os.tmpdir(), 'channel-')), origin = `http://127.0.0.1:${port}`;
  const kit = { dir, origin, time: 1.8e12 };
  Object.assign(kit, createChannel({ dir, origin, now: () => kit.time, ...options }));
  await new Promise((r) => kit.server.listen(port, '127.0.0.1', r));
  kit.call = async (method, url, value, headers = {}) => {
    const res = await fetch(origin + url, { method, redirect: 'manual', headers: { ...(value ? { 'Content-Type': 'application/json' } : {}), ...(method === 'POST' ? { Origin: origin } : {}), ...headers }, body: value && (typeof value === 'string' ? value : JSON.stringify(value)) });
    const text = await res.text();
    let out = text; try { out = JSON.parse(text); } catch (e) { /* a page or a picture */ }
    return { status: res.status, out, headers: res.headers };
  };
  kit.invite = async (name) => {
    const r = await kit.call('POST', '/api/join', { code: kit.store.addCode('invite', name).code });
    const Cookie = r.headers.get('set-cookie').split(';')[0];
    return { Cookie, get: (url) => kit.call('GET', url, null, { Cookie }), post: (url, value) => kit.call('POST', url, value, { Cookie }) };
  };
  kit.tablet = async () => {
    const r = await kit.call('POST', '/api/tablet/pair', { code: kit.store.addCode('tablet').code });
    const hers = 'Bearer ' + r.out.key, theirs = 'Bearer ' + r.out.grown, ask = (Authorization) => ({ get: (url) => kit.call('GET', url, null, { Authorization }), post: (url, value) => kit.call('POST', url, value, { Authorization }) });
    const t = { Authorization: hers, ...ask(hers), grown: { Authorization: theirs, ...ask(theirs) } };
    t.share = (n, value = post()) => t.post('/api/tablet/share?id=' + id(n), value);
    t.upload = async (n, at, bytes) => (await fetch(`${origin}/api/tablet/upload?id=${id(n)}&at=${at}`, { method: 'POST', headers: { Authorization: hers, 'Content-Type': 'application/octet-stream' }, body: bytes })).json();
    t.episode = async (n, bytes, extra = {}) => { await t.upload(n, 0, bytes); return t.post(`/api/tablet/share?id=${id(n)}&size=${bytes.length}&sum=${createHash('sha256').update(bytes).digest('hex')}`, post({ kind: 'video', title: 'My show', ...extra })); };
    return t;
  };
  kit.stop = async () => { kit.server.closeAllConnections(); await new Promise((r) => kit.server.close(r)); rmSync(dir, { recursive: true, force: true }); };
  return kit;
}

// The app's native code in its own process, called the way the pages call it. A folder given is kept, as when the app opens again.
export function app(server, kept) {
  const dir = kept || mkdtempSync(path.join(os.tmpdir(), 'channel-app-')), classes = path.join(dir, 'classes');
  const main = path.join(root, 'android/app/src/main/java/org/effort/home/SaveStore.java'), link = path.join(root, 'android/app/src/channel/java/org/effort/home/ChannelLink.java');
  execFileSync(path.join(jdk, 'bin/javac'), ['--release', '8', '-Xlint:-options', '-d', classes, main, link, path.join(root, 'test/java/ChannelLinkCheck.java')], { stdio: ['ignore', 'pipe', 'inherit'] });
  const run = spawn(path.join(jdk, 'bin/java'), ['-cp', classes, 'org.effort.home.ChannelLinkCheck', dir, server], { stdio: ['pipe', 'pipe', 'inherit'] });
  const answers = [];
  createInterface({ input: run.stdout }).on('line', (line) => answers.shift()(Buffer.from(line, 'base64').toString('utf8')));
  const call = (name, ...words) => new Promise((resolve) => { answers.push(resolve); run.stdin.write([name, ...words.map((w) => Buffer.from(String(w)).toString('base64'))].join(' ') + '\n'); });
  return { dir, call, state: async () => JSON.parse(await call('state')), kill: () => new Promise((r) => { run.on('exit', r); run.kill('SIGKILL'); }), stop: () => { run.kill(); rmSync(dir, { recursive: true, force: true }); } };
}
