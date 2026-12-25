// A throwaway film server with the pretend library, and the app's real native code, joined on this computer only.
import { execFileSync, spawn } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { createInterface } from 'node:readline';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createFilms } from '../films/server/server.mjs';
import { catalogue } from '../films/sample/catalogue.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
export const jdk = [process.env.JAVA_HOME, path.join(os.homedir(), '.local/jdk17')].find((d) => d && existsSync(path.join(d, 'bin/javac')));
export const YES = ['moon-bakery', 'robot-picnic', 'captain-puddle', 'sock-mystery', 'snow-dragon', 'tall-tree'];
export const box = (type, ...parts) => { const body = Buffer.concat(parts.map((p) => (typeof p === 'string' ? Buffer.from(p, 'latin1') : p))), h = Buffer.alloc(8); h.writeUInt32BE(body.length + 8); h.write(type, 4, 'latin1'); return Buffer.concat([h, body]); };
// The smallest file with the right headers; entry is the kind of picture inside.
export const mp4 = (entry = 'avc1', inner = Buffer.alloc(78), extra = Buffer.alloc(0)) => Buffer.concat([box('ftyp', 'isom0000'), box('moov', box('trak', box('mdia', box('hdlr', Buffer.concat([Buffer.alloc(8), Buffer.from('vide')]), Buffer.alloc(12)), box('minf', box('stbl', box('stsd', Buffer.alloc(8), box(entry, inner)))))), extra), box('mdat', Buffer.alloc(64, 7))]);

export async function films({ yes = YES, edit, ...options } = {}) {
  const probe = createServer().listen(0, '127.0.0.1');
  await new Promise((r) => probe.once('listening', r));
  const { port } = probe.address();
  await new Promise((r) => probe.close(r));
  const dir = mkdtempSync(path.join(os.tmpdir(), 'films-')), origin = `http://127.0.0.1:${port}`, folder = path.join(dir, 'library');
  cpSync(path.join(root, 'films/sample/library'), folder, { recursive: true });
  rmSync(path.join(folder, 'catalogue.json'));
  writeFileSync(path.join(folder, 'locked-lagoon.mp4'), mp4('encv', box('sinf', box('schm', 'cenc'))));
  writeFileSync(path.join(folder, 'grown-ups-only.mp4'), mp4());
  const kit = { dir, folder, origin, time: 1.8e12, catalogue: path.join(dir, 'catalogue.json'), book: structuredClone(catalogue) };
  kit.save = () => writeFileSync(kit.catalogue, JSON.stringify(kit.book));
  if (edit) edit(kit);
  kit.save();
  Object.assign(kit, createFilms({ folder, catalogue: kit.catalogue, state: path.join(dir, 'state'), origin, now: () => kit.time, step: 60, ...options }));
  kit.named = (file) => kit.library.survey().find((f) => f.file === file + '.mp4');
  kit.yes = async (...names) => { for (const n of names) { const f = kit.named(n); if (!kit.library.approve(f.id, f.print, true)) throw new Error(n + ' was not approved'); } await kit.library.ready(); };
  kit.no = (name) => kit.library.approve(kit.named(name).id, '', false);
  await kit.library.ready(); await kit.yes(...yes);
  await new Promise((r) => kit.server.listen(port, '127.0.0.1', r));
  kit.call = async (method, url, value, headers = {}) => {
    const res = await fetch(origin + url, { method, redirect: 'manual', headers: { 'sec-fetch-mode': 'no-cors', ...(value ? { 'Content-Type': 'application/json' } : {}), ...headers }, body: value && JSON.stringify(value) });
    const bytes = Buffer.from(await res.arrayBuffer());
    let out = null; try { out = JSON.parse(bytes.toString()); } catch (e) { /* a film or a picture */ }
    return { status: res.status, out, bytes, headers: res.headers };
  };
  kit.tablet = async () => {
    const r = await kit.call('POST', '/films/join', { code: kit.store.addCode() }), Authorization = 'Bearer ' + r.out.key;
    return { Authorization, get: (url, headers) => kit.call('GET', url, null, { Authorization, ...headers }), post: (url, value) => kit.call('POST', url, value, { Authorization }) };
  };
  kit.down = async () => { kit.server.closeAllConnections(); await new Promise((r) => kit.server.close(r)); };
  kit.up = () => new Promise((r) => kit.server.listen(port, '127.0.0.1', r));
  kit.stop = async () => { if (kit.server.listening) await kit.down(); rmSync(dir, { recursive: true, force: true }); };
  kit.bytes = (name) => readFileSync(path.join(folder, name + '.mp4'));
  return kit;
}

let classes = null;
function compiled() {
  if (classes) return classes;
  classes = mkdtempSync(path.join(os.tmpdir(), 'films-java-'));
  process.on('exit', () => rmSync(classes, { recursive: true, force: true }));
  execFileSync(path.join(jdk, 'bin/javac'), ['--release', '8', '-Xlint:-options', '-d', classes, path.join(root, 'android/app/src/main/java/org/effort/home/SaveStore.java'), path.join(root, 'android/app/src/films/java/org/effort/home/FilmLink.java'), path.join(root, 'test/java/FilmLinkCheck.java')], { stdio: ['ignore', 'pipe', 'inherit'] });
  return classes;
}
// The app's native code in its own process, called the way the pages call it. With carry, films arrive by themselves as on the tablet.
export function app(server, carry = false) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'films-app-'));
  const run = spawn(path.join(jdk, 'bin/java'), ['-Xmx256m', '-cp', compiled(), 'org.effort.home.FilmLinkCheck', dir, server, ...(carry ? ['carry'] : [])], { stdio: ['pipe', 'pipe', 'inherit'] });
  const waiting = { answer: [], watch: [] };
  createInterface({ input: run.stdout }).on('line', (line) => { const [to, text] = line.split(' '); waiting[to].shift()(Buffer.from(text || '', 'base64').toString('utf8')); });
  const call = (name, ...words) => new Promise((resolve) => { waiting[name === 'watch' ? 'watch' : 'answer'].push(resolve); run.stdin.write([name, ...words.map((w) => Buffer.from(String(w)).toString('base64'))].join(' ') + '\n'); });
  return {
    dir, shelf: path.join(dir, 'films/shelf'), call, state: async () => JSON.parse(await call('state')),
    play: async (id, from = 0, to = 2e9) => { const r = await call('play', id, from, to); return /^\d+ /.test(r) ? Buffer.from(r.split(' ')[1], 'base64') : r; },
    stop: () => { run.kill(); rmSync(dir, { recursive: true, force: true }); },
  };
}
