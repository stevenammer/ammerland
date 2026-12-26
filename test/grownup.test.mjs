// Choosing a PIN, and "Make it new".
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, parentPage } from './parent-harness.mjs';

// ---------- a new PIN is typed twice ----------
test('a new PIN is saved only when both typings match', async () => {
  const env = parentPage();
  await env.enter('1234');
  assert.equal(env.get('parent.pin'), null);
  assert.equal(env.$('limits').hidden, true);
  assert.equal(env.$('ask').textContent, 'Type the same PIN again');
  assert.equal(env.$('pin').value, '');
  await env.enter('1235');
  assert.equal(env.get('parent.pin'), null);
  assert.equal(env.$('limits').hidden, true);
  assert.equal(env.$('ask').textContent, 'Choose a 4 digit PIN');
  assert.match(env.$('error').textContent, /did not match/);
  // The retry starts from nothing: the second typing above is not remembered.
  await env.enter('1235');
  assert.equal(env.get('parent.pin'), null);
  assert.equal(env.$('error').textContent, '');
  await env.enter('1235');
  assert.match(env.get('parent.pin'), /^[0-9a-f]{64}$/);
  assert.equal(env.$('limits').hidden, false);
});
test('leaving the app forgets a half-chosen PIN', async () => {
  const env = parentPage();
  await env.enter('1234');
  env.show(false); env.show(true);
  assert.equal(env.$('ask').textContent, 'Choose a 4 digit PIN');
  await env.enter('1234');
  assert.equal(env.get('parent.pin'), null);
});

test('Typing Academy progress is read separately for typed and tapped keys', async () => {
  const env = parentPage({ 'kid.typing.v1': JSON.stringify({
    rounds: 12,
    passed: { 'keys.fj': true, 'touch.dk': true },
    keys: { f: { tries: 10, hits: 4 }, j: { tries: 5, hits: 5 } },
    touch: { d: { tries: 8, hits: 1 }, k: { tries: 4, hits: 4 } },
  }) });
  await env.create('1234');
  assert.equal(env.$('typing-rounds').textContent, '12 rounds typed.');
  assert.equal(env.$('typing-lessons').textContent, '2 lessons passed.');
  assert.match(env.$('typing-keys').textContent, /trickiest: f \(40% right\)/);
  assert.match(env.$('typing-touch').textContent, /trickiest: d \(13% right\)/);
});

// ---------- make it new ----------
function device(files = new Map()) {
  const d = { files, fail: () => false };
  d.store = {
    put: (k, v) => { if (d.fail(k)) return false; files.set(k, v); return true; },
    get: (k) => (files.has(k) ? files.get(k) : null),
    remove: (k) => { if (d.fail(k)) return false; files.delete(k); return true; },
    keys: () => JSON.stringify([...files.keys()]),
  };
  return d;
}
function idb(broken = false) {
  const dropped = [];
  return { dropped, deleteDatabase(name) {
    dropped.push(name);
    const request = {};
    queueMicrotask(() => (broken ? request.onerror : request.onsuccess)());
    return request;
  } };
}
const made = {
  'kid.coins.v1': '{"balance":40}', 'kid.coins.v1.corrupt': 'x', 'kid.unlocks.v1': '{"items":{"a":1}}', 'kid.shop.v1': '{}',
  'kid.reading.state.v1': '{"points":9}', 'kid.journal.entries.v1': '[1]', kids_book_maker_v1: '[1]', fidgetTradeSave_v1: '{}',
  'room.decor.v1': '{"items":[]}', 'hide3d.v1': '{}', 'blocks.v1': '{}', 'blocks.v1.meadow': '{"v":1}', 'coloring.pages.v1': '{}', 'dress.designs': '[1]', 'dress.tutorialSeen': '1',
  'xmas.v1': '{"seen":2026}', 'kid.coloring.freeDay': '2026-12-22', kidReadAlongMicNoticeSeen: '1', 'broken:game': '{"half',
  'a.game.added.later': '1', 'parent.used': '{"day":"2026-12-22","seconds":50}',
};
const kept = {
  'parent.pin': 'a'.repeat(64), 'kid.portal.pin.v1': '2222', 'parent.settings': '{"minutes":30,"from":7,"to":20}',
  'parent.tries': '0', 'parent.locked': '0', 'kid.reading.books.v1': '[2]', 'kid.reading.rewards.v1': '[3]',
  'kid.reading.goals.v1': '{}', 'wow.muted': '1', 'kid.name': 'Sam',
};
const webview = (env) => Object.fromEntries(Object.keys(env.window.localStorage).map((k) => [k, env.get(k)]));
function assertNew(env, files) {
  for (const key of Object.keys(made)) {
    // A game page starts counting today again straight away, from nothing.
    if (key === 'parent.used' && env.get(key)) { assert.equal(env.used(), 0); continue; }
    assert.equal(env.get(key), null, 'WebView ' + key);
    if (files) assert.equal(files.has(key), false, 'file ' + key);
  }
  for (const [key, value] of Object.entries(kept)) {
    assert.equal(env.get(key), value, 'WebView ' + key);
    if (files) assert.equal(files.get(key), value, 'file ' + key);
  }
  assert.equal(env.get('dress.imported'), '1');
}
// The grown-ups page, signed in, on a tablet full of her things.
async function ready({ d = device(), db = idb() } = {}) {
  const env = parentPage({ ...kept, ...made }, { device: d?.store, session: { 'xmas.v1': made['xmas.v1'], 'kid.portal.unlocked.v1': 'yes' }, before: (w) => { w.indexedDB = db; } });
  // Sign-in itself is covered elsewhere; here the stored PIN is replaced by one we know.
  const pin = env.get('parent.pin');
  env.window.localStorage.removeItem('parent.pin');
  await env.create('1234');
  env.window.localStorage.setItem('parent.pin', pin);
  return { env, d, db };
}
const press = async (env) => { env.$('fresh').click(); await env.$('yes').onclick(); };
const reload = ({ d, db, store = {}, session = {} }) => boot({ device: d?.store, store, session, before: (w) => { w.indexedDB = db; } });

test('nothing is removed without the PIN, or before "yes", or after "no"', async () => {
  const d = device(), env = parentPage({ ...kept, ...made }, { device: d.store });
  env.$('fresh').click();
  assert.equal(env.$('sure').hidden, true);
  await env.$('yes').onclick();
  assert.equal(env.get('kid.coins.v1'), made['kid.coins.v1']);
  const { env: open } = await ready();
  await open.$('yes').onclick(); // the question was never asked
  open.$('fresh').click();
  assert.equal(open.$('sure').hidden, false);
  open.$('no').click();
  assert.equal(open.$('sure').hidden, true);
  await open.$('yes').onclick();
  open.$('fresh').click();
  open.show(false); // leaving the app locks and drops the question
  assert.equal(open.$('sure').hidden, true);
  await open.$('yes').onclick();
  assert.equal(open.get('kid.coins.v1'), made['kid.coins.v1']);
});
test('make it new, then a fresh start: her things stay gone, PINs, limits and hours stay', async () => {
  const { env, d, db } = await ready();
  await press(env);
  assert.equal(env.$('wiped').textContent, 'All new.');
  assert.deepEqual(db.dropped, ['kid-coloring', 'kid-reading-library', '/userfs']);
  assert.equal(env.window.sessionStorage.getItem('xmas.v1'), null);
  assert.equal(env.window.sessionStorage.getItem('kid.portal.unlocked.v1'), null);
  assert.match(d.files.get('parent.wiped'), /^done:/);
  assertNew(env, d.files);
  const again = reload({ d, db, store: webview(env) });
  assertNew(again, d.files);
  assert.equal(db.dropped.length, 3, 'a finished wipe is not run again');
});
test('a removal the WebView never wrote to disk does not come back', async () => {
  const { env, d, db } = await ready();
  const before = webview(env); // what is still on disk if the app is killed at once
  await press(env);
  const again = reload({ d, db, store: before });
  assertNew(again, d.files);
  // And only once: what is made afterwards is left alone.
  again.window.localStorage.setItem('kid.coins.v1', '{"balance":1}');
  const later = reload({ d, db, store: webview(again) });
  assert.equal(later.get('kid.coins.v1'), '{"balance":1}');
});
test('a wipe that was cut off is finished at the next start', async () => {
  const { env, d, db } = await ready();
  const before = webview(env);
  d.fail = (k) => k === 'kid.journal.entries.v1';
  await press(env);
  assert.match(env.$('wiped').textContent, /^Not everything/);
  assert.match(d.files.get('parent.wiped'), /^pending:/);
  d.fail = () => false;
  const again = reload({ d, db, store: before });
  await new Promise((r) => setTimeout(r, 0));
  assertNew(again, d.files);
  assert.match(d.files.get('parent.wiped'), /^done:/);
});
test('if the removal cannot even be noted, nothing is touched', async () => {
  const { env, d, db } = await ready();
  d.fail = () => true;
  await press(env);
  assert.match(env.$('wiped').textContent, /^Not everything/);
  assert.equal(env.get('kid.coins.v1'), made['kid.coins.v1']);
  assert.equal(d.files.get('kid.coins.v1'), made['kid.coins.v1']);
  assert.deepEqual(db.dropped, []);
});
test('a database that will not delete is reported, and not retried over newer work', async () => {
  const { env, d, db } = await ready({ db: idb(true) });
  await press(env);
  assert.match(env.$('wiped').textContent, /^Not everything/);
  assert.match(d.files.get('parent.wiped'), /^done:/);
  assert.equal(env.get('dress.imported'), '1');
});
test('it works without the app\'s private files too', async () => {
  const { env, db } = await ready({ d: null });
  await press(env);
  assert.equal(env.$('wiped').textContent, 'All new.');
  assertNew(env);
  assertNew(reload({ d: null, db, store: webview(env) }));
});
