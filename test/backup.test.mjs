// Backup: everything of hers in one file, back again exactly, and nothing else ever at risk.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { boot, parentPage } from './parent-harness.mjs';

const code = readFileSync(new URL('../overlay/shared/backup.js', import.meta.url), 'utf8');
function device(files = new Map()) {
  const d = { files, fail: () => false };
  d.store = {
    put: (k, v) => { if (d.fail(k, v)) return false; files.set(k, v); return true; },
    get: (k) => (files.has(k) ? files.get(k) : null),
    remove: (k) => { if (d.fail(k)) return false; files.delete(k); return true; },
    keys: () => JSON.stringify([...files.keys()]),
  };
  return d;
}
const grown = { 'parent.pin': 'f'.repeat(64), 'parent.settings': '{"minutes":30}', 'kid.portal.pin.v1': '2222', 'kid.reading.family-upload-token.v1': 'sesame' };
const old = { 'kid.unlocks.v1': '{"items":{"sp.bow":1}}', 'kid.taps.v1': 'tp.hearts', 'kid.shop.v1': '{"wish":["gl.pink"]}', 'kid.dress.sparkle.v1': '{"placed":[],"glow":""}', 'kid.name': 'Robin', 'kid.coins.v1': '{"balance":40}', fidgetTradeSave_v1: '{"owned":{"a":2,"b":1}}', 'kid.journal.entries.v1': '[{"text":"héllo 🦊"}]', 'coloring.pages.v1': '{"cat":[[1,2,3]]}' };
const newer = { 'kid.coins.v1': '{"balance":7}', 'blocks.v1.meadow': '{"v":1}' };
function kid(d, store, page) {
  const env = boot({ device: d.store, store, ...(page ? { page } : {}) });
  env.window.eval(code);
  return env;
}
const hers = (env) => Object.fromEntries(env.window.mySaves.all());

test('a backup goes round exactly and holds no PIN, token or limits', async () => {
  const one = kid(device(), { ...grown, ...old });
  const file = await one.window.Backup.pack(await one.window.Backup.collect(), 5);
  assert.doesNotMatch(file, /f{64}|2222|sesame|parent\.|minutes/);
  assert.match(file, /^[\x00-\x7e]*$/);
  const d = device(), two = kid(d, { ...grown, ...newer });
  const found = await two.window.Backup.unpack(file);
  assert.equal(found.ok, true);
  assert.equal(await two.window.Backup.restore(found.body), true);
  assert.deepEqual(hers(two), old);
  for (const [k, v] of Object.entries(old)) assert.equal(d.files.get(k), v);
  assert.equal(d.files.has('blocks.v1.meadow'), false);
  for (const [k, v] of Object.entries(grown)) assert.equal(two.get(k), v, k);
  assert.deepEqual([...d.files.keys()].filter((k) => k.startsWith('restore:')), []);
  // Still so after the app is closed and opened, even if the WebView forgot to write any of it down.
  const again = kid(d, { ...newer });
  assert.deepEqual(hers(again), old);
});
test('damaged, cut short, foreign and newer files are refused', async () => {
  const env = kid(device(), { ...grown, ...old }), B = env.window.Backup;
  const file = await B.pack(await B.collect(), 5);
  const why = async (text) => { const r = await B.unpack(text); return r.ok ? 'ok' : r.reason; };
  assert.equal(await why(file), 'ok');
  assert.equal(await why(file.slice(0, -1)), 'damaged');
  assert.equal(await why(file.replace('40', '41')), 'damaged');
  assert.equal(await why(file.slice(0, 40)), 'other');
  assert.equal(await why(''), 'other');
  assert.equal(await why('{"app":"something"}\n{}'), 'other');
  assert.equal(await why(file.replace('"version":1', '"version":2')), 'newer');
  for (const body of [{ saves: { a: 1 }, databases: [] }, { saves: {} }, { saves: {}, databases: [{ name: 'x' }] }, []]) assert.equal(await why(await B.pack(body, 1)), 'damaged');
});
test('a backup cannot bring in a PIN or limits even if someone wrote them into it', async () => {
  const env = kid(device(), { ...grown });
  await env.window.Backup.restore({ saves: { 'parent.pin': 'x', 'parent.settings': '{}', 'kid.portal.pin.v1': '1', a: '1' }, databases: [] });
  for (const [k, v] of Object.entries(grown)) assert.equal(env.get(k), v);
  assert.equal(env.get('a'), '1');
});
test('no room at any point: nothing changes', async () => {
  for (let at = 0; at < 14; at++) {
    const d = device(), env = kid(d, { ...grown, ...newer });
    let n = 0, hit = false;
    // Full for one write, then usable, as when something else frees space.
    d.fail = () => { if (n++ === at) { hit = true; return true; } return false; };
    const done = await env.window.Backup.restore({ saves: old, databases: [] });
    if (!hit) { assert.equal(done, true); continue; }
    d.fail = () => false;
    const after = hers(kid(d, {}));
    assert.deepEqual(after, done === true ? { ...old } : newer, `write ${at}`);
  }
});
test('the tablet dying at any moment leaves all of one or all of the other', async () => {
  const seen = new Set();
  for (let at = 0; at < 40; at++) {
    const d = device(), env = kid(d, { ...grown, ...newer }), files = d.files;
    let n = 0, dead = null;
    const web = () => Object.fromEntries(Object.keys(env.window.localStorage).map((k) => [k, env.get(k)]));
    d.fail = () => { if (n++ === at) dead = { files: new Map(files), web: web() }; return false; };
    await env.window.Backup.restore({ saves: old, databases: [] });
    if (!dead) break;
    const next = kid(device(dead.files), dead.web);
    await next.window.Backup.finish();
    const got = JSON.stringify(Object.entries(hers(next)).sort()), is = (v) => got === JSON.stringify(Object.entries(v).sort());
    assert.ok(is(old) || is(newer), `stopped at ${at}: ${got}`);
    for (const [k, v] of Object.entries(grown)) assert.equal(next.get(k), v);
    seen.add(is(old));
  }
  assert.equal(seen.size, 2);
});

// ---------- the Grown-ups page ----------
function picker(file = '') {
  const p = { file, sent: null, parts: '' };
  p.bridge = {
    begin: () => { p.parts = ''; return true; }, add: (s) => { p.parts += s; return true; }, save: (name) => { p.sent = name; },
    open: () => { p.asked = true; }, waiting: () => p.file.length, read: (at, n) => p.file.slice(at, at + n), forget: () => { p.file = ''; },
  };
  return p;
}
function grownups(p, store) {
  return parentPage(store, { before: (w) => { w.DeviceBackup = p.bridge; }, scripts: [code] });
}
const until = async (check) => { for (let i = 0; i < 200 && !check(); i++) await new Promise((r) => setTimeout(r, 5)); assert.ok(check()); };
test('save, then open it again: PIN first, preview next, and only then is it put back', async () => {
  const p = picker(), env = grownups(p, { ...old });
  env.$('export').onclick();
  assert.equal(p.sent, null, 'not before the PIN');
  await env.create('1234');
  env.$('export').onclick();
  await until(() => p.sent);
  assert.match(p.sent, /^my-effort-backup-2026-12-22\.json$/);
  assert.doesNotMatch(p.parts, new RegExp(env.get('parent.pin')));
  env.window.localStorage.setItem('kid.coins.v1', '{"balance":1}');
  env.$('import').onclick();
  // The picker covers the app, so the page locks.
  env.show(false); p.file = p.parts; env.show(true); env.window.__backup('picked');
  assert.equal(env.$('limits').hidden, true);
  assert.equal(env.$('preview').hidden, true);
  assert.match(env.$('note').textContent, /Type the PIN/);
  await env.enter('9999');
  assert.equal(env.$('preview').hidden, true);
  await env.enter('1234');
  assert.equal(env.$('preview').hidden, false);
  assert.match(env.$('about').textContent, /Robin/);
  assert.match(env.$('counts').textContent, /Ammer Bucks401/);
  assert.equal(env.get('kid.coins.v1'), '{"balance":1}');
  await env.$('putback').onclick();
  assert.equal(env.get('kid.coins.v1'), old['kid.coins.v1']);
  assert.match(env.$('note').textContent, /is back/);
  assert.equal(p.file, '');
});
test('a bad file says so and changes nothing', async () => {
  const p = picker('hello'), env = grownups(p, { ...old });
  await env.create('1234');
  assert.match(env.$('note').textContent, /not a My EFFORT backup/);
  assert.equal(env.$('preview').hidden, true);
  assert.equal(env.get('kid.coins.v1'), old['kid.coins.v1']);
});

const jdk = [process.env.JAVA_HOME, path.join(os.homedir(), '.local/jdk17')].find((d) => d && existsSync(path.join(d, 'bin/javac')));
test('the file on its way in and out, with the real Java', { skip: !jdk && 'set JAVA_HOME' }, () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'backup-')), root = fileURLToPath(new URL('../', import.meta.url));
  try {
    execFileSync(path.join(jdk, 'bin/javac'), ['-d', tmp, path.join(root, 'android/app/src/main/java/org/effort/home/BackupFile.java'), path.join(root, 'test/java/BackupFileCheck.java')]);
    assert.equal(execFileSync(path.join(jdk, 'bin/java'), ['-cp', tmp, 'org.effort.home.BackupFileCheck', tmp]).toString(), 'ok');
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});
