import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { chmodSync, existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { boot } from './parent-harness.mjs';

// ---------- the page side ----------
// The private files, as the app hands them to the page.
function device(files = new Map()) {
  const d = { files, full: false };
  d.store = {
    put: (k, v) => { if (d.full) return false; files.set(k, v); return true; },
    get: (k) => (files.has(k) ? files.get(k) : null),
    remove: (k) => { if (d.full) return false; files.delete(k); return true; },
    keys: () => JSON.stringify([...files.keys()]),
  };
  return d;
}
const open = (d, store = {}, session = {}) => boot({ device: d.store, store, session });

test('a save is in the private files before setItem returns', () => {
  const d = device(), env = open(d);
  env.window.localStorage.setItem('game', '{"coins":5}');
  assert.equal(d.files.get('game'), '{"coins":5}');
  env.window.localStorage.removeItem('game');
  assert.equal(d.files.has('game'), false);
});
test('saves made before this version are kept and still load', () => {
  const d = device(), env = open(d, { game: '[1,2]', 'kid.name': 'Sam' });
  assert.equal(env.get('game'), '[1,2]');
  assert.equal(d.files.get('game'), '[1,2]');
  assert.equal(d.files.get('kid.name'), 'Sam');
});
test('a lost, stale or cut-off save comes back before a game reads it', () => {
  const files = new Map([['lost', '[1]'], ['stale', '[1,2]'], ['cut', '{"a":1}']]);
  const env = open(device(files), { stale: '[1]', cut: '{"a":' });
  assert.deepEqual([env.get('lost'), env.get('stale'), env.get('cut')], ['[1]', '[1,2]', '{"a":1}']);
});
test('later pages repair what is broken and leave the rest alone', () => {
  const env = open(device(new Map([['cut', '[1]'], ['newer', '[1]']])), { cut: '[', newer: '[1,2]' }, { 'saves.restored': '1' });
  assert.equal(env.get('cut'), '[1]');
  assert.equal(env.get('newer'), '[1,2]');
});
test('a broken save with no good copy is set aside, not lost', () => {
  const d = device();
  open(d, { game: '{"half' });
  assert.equal(d.files.get('broken:game'), '{"half');
  assert.equal(d.files.has('game'), false);
});
test('when the write cannot be confirmed, setItem throws, both copies keep the last good save and the player is told', () => {
  const d = device(), env = open(d);
  env.window.localStorage.setItem('game', 'A');
  d.full = true;
  assert.throws(() => env.window.localStorage.setItem('game', 'B'), { name: 'QuotaExceededError' });
  assert.throws(() => env.window.localStorage.setItem('new', 'B'));
  env.window.localStorage.removeItem('game');
  assert.equal(env.get('game'), 'A');
  assert.equal(env.get('new'), null);
  assert.equal(d.files.get('game'), 'A');
  assert.match(env.doc.getElementById('save-warning').textContent, /did not save/);
});
test('a full WebView store does not leave the two copies apart', () => {
  const d = device(), env = open(d);
  env.window.localStorage.setItem('game', 'A');
  env.full = true;
  assert.throws(() => env.window.localStorage.setItem('game', 'B'));
  assert.equal(d.files.get('game'), 'A');
});
test('a first save that one of the two copies refuses is in neither, so it cannot turn up later', () => {
  for (const which of ['tablet', 'files']) {
    const d = device(), env = open(d);
    if (which === 'tablet') env.full = true; else d.full = true;
    assert.throws(() => env.window.localStorage.setItem('kid.mylists.v1', '{}'));
    env.full = d.full = false;
    assert.equal(env.get('kid.mylists.v1'), null); assert.equal(d.files.has('kid.mylists.v1'), false);
    assert.equal(open(d).get('kid.mylists.v1'), null);
  }
});
test('sessionStorage is not copied', () => {
  const d = device(), env = open(d);
  env.window.sessionStorage.setItem('parent.ok', '1');
  assert.equal(d.files.has('parent.ok'), false);
});
test('the PIN, limits and used time survive the WebView losing everything', () => {
  const d = device(), first = open(d, { 'parent.pin': 'h', 'parent.settings': '{"minutes":1}' });
  first.ready();
  first.pass(61);
  const again = open(d);
  assert.equal(again.get('parent.pin'), 'h');
  again.ready();
  assert.ok(again.cover());
});

// ---------- the private files themselves, with the real Java ----------
const jdk = [process.env.JAVA_HOME, path.join(os.homedir(), '.local/jdk17')].find((d) => d && existsSync(path.join(d, 'bin/javac')));
const root = fileURLToPath(new URL('../', import.meta.url));

test('the files keep the last whole save through a kill and a full disk', { skip: !jdk && 'set JAVA_HOME' }, async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'saves-'));
  const dir = path.join(tmp, 'saves'), classes = path.join(tmp, 'classes');
  const java = path.join(jdk, 'bin/java'), cls = 'org.effort.home.SaveStoreCheck';
  const run = (...args) => execFileSync(java, ['-cp', classes, cls, dir, ...args], { maxBuffer: 16e6 }).toString();
  try {
    execFileSync(path.join(jdk, 'bin/javac'), ['-d', classes, path.join(root, 'android/app/src/main/java/org/effort/home/SaveStore.java'), path.join(root, 'test/java/SaveStoreCheck.java')]);
    const long = 'quiz.' + 'x'.repeat(400);
    assert.equal(run('put', long, '{"a":1}'), 'true');
    assert.equal(run('get', long), '{"a":1}');
    assert.equal(run('keys'), long);
    assert.equal(run('remove', long), 'true');
    assert.equal(run('get', long), 'null');

    for (let i = 0; i < 6; i++) {
      const writer = spawn(java, ['-cp', classes, cls, dir, 'forever', 'game']);
      await new Promise((r) => writer.stdout.once('data', r));
      await new Promise((r) => setTimeout(r, 15 + i * 17));
      writer.kill('SIGKILL');
      await new Promise((r) => writer.once('exit', r));
      const got = run('get', 'game');
      assert.ok(got === 'A'.repeat(2_000_000) || got === 'B'.repeat(3_000_000), 'torn save of ' + got.length);
      assert.equal(run('keys'), 'game');
    }

    for (const f of readdirSync(dir)) if (f.endsWith('.tmp')) rmSync(path.join(dir, f));
    assert.equal(run('put', 'game', 'A'), 'true');
    writeFileSync(path.join(dir, 'left-over.tmp'), 'half');
    assert.equal(run('keys'), 'game');
    if (process.getuid() !== 0) {
      chmodSync(dir, 0o500); // nothing new can be written, as with a full tablet
      assert.equal(run('put', 'game', 'B'), 'false');
      chmodSync(dir, 0o700);
      assert.equal(run('get', 'game'), 'A');
      // There, but it will not open: not the same as having no save, and moved aside whole.
      const [file] = readdirSync(dir).filter((f) => !f.endsWith('.tmp'));
      assert.equal(run('unreadable', 'game') + run('unreadable', 'never'), 'falsefalse');
      chmodSync(path.join(dir, file), 0o000);
      assert.equal(run('unreadable', 'game') + run('get', 'game'), 'truenull');
      assert.equal(run('aside', 'game'), 'true');
      assert.equal(run('unreadable', 'game') + run('keys'), 'false');
      assert.equal(readdirSync(dir).filter((f) => f.endsWith('.bad')).length, 1);
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('a damaged private file never replaces a good copy, and is repaired from it', () => {
  const d = device(new Map([['looks', '[{"id":"a"},{"id']]));
  const env = open(d, { looks: '[{"id":"a"},{"id":"b"}]' });
  assert.equal(env.get('looks'), '[{"id":"a"},{"id":"b"}]');
  assert.equal(d.files.get('looks'), '[{"id":"a"},{"id":"b"}]');
});
test('a save that cannot be read anywhere is kept aside and the player is told, start after start', () => {
  const d = device(new Map([['looks', '[{"id']]));
  for (const store of [{}, {}]) {
    const env = open(d, store);
    assert.equal(d.files.get('broken:looks'), '[{"id');
    assert.match(env.doc.getElementById('save-warning').textContent, /could not be opened/);
  }
  assert.deepEqual([...d.files.keys()].filter((k) => !k.startsWith('parent.')).sort(), ['broken:looks', 'looks']);
});

test('a removed save stays removed when the WebView never wrote the removal to disk', () => {
  const d = device(), first = open(d);
  first.window.localStorage.setItem('draft', '{"seconds":600}');
  first.window.localStorage.removeItem('draft');
  const again = open(d, { 'draft': '{"seconds":600}' });
  assert.equal(again.get('draft'), null);
  assert.equal(d.files.has('draft'), false);
  // Saving it again brings it back for good.
  again.window.localStorage.setItem('game', 'A');
  again.window.localStorage.removeItem('game');
  again.window.localStorage.setItem('game', 'B');
  assert.equal(open(d).get('game'), 'B');
});
