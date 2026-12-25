import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile, readdir } from 'node:fs/promises';
const logic = createRequire(import.meta.url)('../overlay/shared/parent-logic.js');

test('hours and daily minutes block play', () => {
  const at = (h) => new Date(2026, 11, 22, h);
  assert.equal(logic.blocked({ from: 7, to: 20 }, 0, at(6)), 'hours');
  assert.equal(logic.blocked({ from: 7, to: 20 }, 0, at(20)), 'hours');
  assert.equal(logic.blocked({ from: 7, to: 20 }, 0, at(7)), null);
  assert.equal(logic.blocked({ minutes: 30 }, 1800, at(12)), 'time');
  assert.equal(logic.blocked({ minutes: 0 }, 99999, at(12)), null);
});

test('app asks for no internet and takes no shares', async () => {
  const manifest = await readFile('android/app/src/main/AndroidManifest.xml', 'utf8');
  // The microphone, for "How Do I Spell?", is the one permission.
  assert.deepEqual([...manifest.matchAll(/android\.permission\.(\w+)/g)].map((m) => m[1]), ['RECORD_AUDIO']);
  assert.doesNotMatch(manifest, /INTERNET|ACTION_SEND|action\.SEND/);
});

test('built pages load nothing remote and every home tile exists', async () => {
  for (const file of await readdir('www', { recursive: true })) {
    if (!file.endsWith('.html')) continue;
    assert.doesNotMatch(await readFile('www/' + file, 'utf8'), /<(script|link|img|iframe)[^>]+(src|href)="https?:/, file);
  }
  const home = await readFile('www/index.html', 'utf8');
  for (const [, target] of home.matchAll(/href="\/([^"]+)"/g)) await readFile('www/' + target);
});

// "Ammer Bucks" is what the owner calls the coins on screen; the bare name still may not appear.
test('built text names no one in the family', async () => {
  const names = [['hai', 'ley'], ['ste', 'ven(?![ _-]wright)'], ['\\bam', 'mer\\b(?! bucks?\\b)'], ['britt', 'any'], ['\\bwi', 'fe\'s (ask|request)']];
  const out = process.env.OUT || 'www';
  for (const file of await readdir(out, { recursive: true })) {
    if (!/\.(html|js|json|css|svg)$/.test(file) || file.includes('vendor/')) continue;
    const text = await readFile(out + '/' + file, 'utf8');
    for (const [a, b] of names) assert.ok(!new RegExp(a + b, 'i').test(text), file);
  }
});
