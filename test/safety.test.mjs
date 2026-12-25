import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { boot, parentPage } from './parent-harness.mjs';

const limit = (s) => ({ 'parent.pin': 'h', 'parent.settings': JSON.stringify(s) });
const noon = new Date(2026, 11, 22, 12).getTime();
const HOUR = 3600000;

test('no PIN yet means no play', () => {
  const env = boot({ store: { 'parent.pin': '' } });
  assert.match(env.cover().textContent, /set this up first/);
  env.window.localStorage.setItem('parent.pin', 'h');
  env.pass(1);
  assert.equal(env.cover(), null);
});
test('the cover is up before the page has finished loading', () => {
  assert.ok(boot({ store: limit({ to: 12 }) }).cover());
});
test('settings or used time that will not read keep play shut', () => {
  assert.match(boot({ store: { 'parent.pin': 'h', 'parent.settings': '{"minu' } }).cover().textContent, /save the settings again/);
  const env = boot({ store: { ...limit({ minutes: 30 }), 'parent.used': '{"day' } });
  assert.ok(env.cover());
  env.pass(3);
  assert.ok(env.cover());
});
test('moving the clock back a day gives no time back', () => {
  const env = boot({ store: limit({ minutes: 1 }) });
  env.pass(61);
  env.time -= 24 * HOUR;
  env.pass(2);
  assert.ok(env.cover());
  assert.ok(env.used() > 60);
});
test('moving the clock back to get inside open hours keeps play shut until the clock or a grown-up fixes it', () => {
  const env = boot({ start: noon, store: limit({ from: 8, to: 13 }) });
  env.pass(1);
  env.time += 2 * HOUR; env.pass(1);
  assert.ok(env.cover());
  env.time -= 4 * HOUR; env.pass(1);
  assert.match(env.cover().textContent, /clock changed/);
  env.time += 4 * HOUR; env.pass(1);
  assert.match(env.cover().textContent, /All done/);
});
test('a small clock correction is fine', () => {
  const env = boot({ store: limit({ minutes: 60 }) });
  env.pass(10);
  env.time -= 4 * 60000;
  env.pass(2);
  assert.equal(env.cover(), null);
});
test('tomorrow still starts fresh', () => {
  const env = boot({ store: limit({ minutes: 1 }) });
  env.pass(61);
  env.time += 24 * HOUR;
  env.pass(1);
  assert.equal(env.cover(), null);
  assert.equal(env.used(), 1);
});
test('Save by a grown-up accepts the clock as it is now', async () => {
  const env = parentPage({ 'parent.used': JSON.stringify({ day: '2026-12-25', seconds: 9, at: noon + 72 * HOUR }) });
  await env.create('1234');
  env.$('minutes').value = '30';
  await env.submit('limits');
  assert.equal(JSON.parse(env.get('parent.used')).at, noon);
});
test('the grown-ups page never says saved when it was not', async () => {
  const env = parentPage();
  await env.create('1234');
  env.full = true;
  await env.submit('limits');
  assert.match(env.$('saved').textContent, /^Not saved/);
  const fresh = parentPage();
  fresh.full = true;
  await fresh.create('1234');
  assert.equal(fresh.$('limits').hidden, true);
  assert.match(fresh.$('error').textContent, /Could not save/);
});
test('the Reading PIN opens nothing in Grown-ups', async () => {
  const reading = { 'kid.portal.pin.v1': '2222' };
  const env = boot({ store: reading, session: { 'kid.portal.unlocked.v1': 'yes' }, html: '<body><button id="tabParent">g</button></body>' });
  let asked = 0;
  env.window.parentAsk = () => { asked++; };
  env.doc.getElementById('tabParent').click();
  assert.equal(asked, 1);
  const page = parentPage({ 'parent.pin': 'a'.repeat(64), ...reading });
  await page.enter('2222');
  assert.equal(page.$('limits').hidden, true);
});

// ---------- sound ----------
function audioPage(muted) {
  const made = [];
  class Audio {
    constructor() { this.state = 'running'; made.push(this); }
    suspend() { this.state = 'suspended'; }
    resume() { this.state = 'running'; }
  }
  const env = boot({ store: { 'parent.pin': 'h', ...(muted ? { 'wow.muted': '1' } : {}) }, before: (w) => { w.AudioContext = Audio; } });
  return { env, ctx: new env.window.AudioContext() };
}
test('sound and speech stop when the app is hidden and come back after', () => {
  const { env, ctx } = audioPage(false);
  const spoken = env.spoken;
  env.show(false);
  assert.equal(ctx.state, 'suspended');
  assert.ok(env.spoken > spoken);
  ctx.resume(); // a game timer must not restart it off screen
  assert.equal(ctx.state, 'suspended');
  const late = new env.window.AudioContext();
  assert.equal(late.state, 'suspended');
  env.show(true);
  assert.deepEqual([ctx.state, late.state], ['running', 'running']);
});
test('muted stays quiet on return', () => {
  const { env, ctx } = audioPage(true);
  env.show(false);
  env.show(true);
  assert.equal(ctx.state, 'suspended');
});

// ---------- the app's own settings ----------
const file = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
test('manifest: only the microphone, no backup or transfer, one launcher, rotation keeps the game', () => {
  const manifest = file('android/app/src/main/AndroidManifest.xml');
  assert.deepEqual([...manifest.matchAll(/<uses-permission android:name="([^"]+)"/g)].map((m) => m[1]), ['android.permission.RECORD_AUDIO']);
  assert.doesNotMatch(manifest, /android:debuggable|<service|<receiver|<provider/);
  assert.match(manifest, /android:allowBackup="false"/);
  assert.match(manifest, /dataExtractionRules="@xml\/data_extraction_rules"/);
  assert.equal(manifest.match(/android:exported="true"/g).length, 1);
  assert.match(manifest, /configChanges="orientation\|[^"]*screenSize/);
  const rules = file('android/app/src/main/res/xml/data_extraction_rules.xml');
  for (const part of ['cloud-backup', 'device-transfer']) {
    const body = rules.split('<' + part + '>')[1].split('</' + part + '>')[0];
    for (const domain of ['root', 'file', 'database', 'sharedpref', 'external']) assert.match(body, new RegExp(`exclude domain="${domain}"`));
  }
});
test('the build loads the save guard before anything that reads a save', () => {
  assert.match(file('scripts/build-www.mjs'), /saves\.js"><\/script>\\n<script src="\/shared\/parent-logic\.js/);
});

test('time running out silences a game already making sound, and keeps it silent until play opens', () => {
  class Audio {
    constructor() { this.state = 'running'; }
    suspend() { this.state = 'suspended'; return Promise.resolve(); }
    resume() { this.state = 'running'; return Promise.resolve(); }
  }
  const env = boot({ store: limit({ minutes: 1 }), before: (w) => { w.AudioContext = Audio; } });
  const playing = new env.window.AudioContext();
  env.pass(61);
  assert.ok(env.cover());
  assert.equal(playing.state, 'suspended');
  playing.resume();
  assert.equal(playing.state, 'suspended', 'a game timer must not wake it');
  const late = new env.window.AudioContext();
  assert.equal(late.state, 'suspended');
  env.window.localStorage.setItem('parent.settings', JSON.stringify({ minutes: 0 }));
  env.pass(2);
  assert.equal(env.cover(), null);
  assert.equal(playing.state, 'running');
});
