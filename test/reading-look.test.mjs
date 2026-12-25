import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { page } from './page-boot.mjs';

const STATE = 'kid.reading.state.v1', REWARDS = 'kid.reading.rewards.v1';
const state = (more) => JSON.stringify({ points: 0, readIds: [], claimed: [], ...more });

test('the library shows every starter book, each with its own painted cover, and hides the old lists', async () => {
  const { all, $, errors } = await page('reading/index.html');
  const names = all('#lib .shelf')[0].querySelectorAll('.tome .name');
  assert.equal(names.length, 6);
  assert.ok(all('#lib .scene-place').length >= 6);
  assert.ok(all('.name, h2, .name').every((n) => !/EFFORT starter/.test(n.textContent)));
  assert.equal($('#lib a.set').getAttribute('href'), '/reading/stories.html');
  assert.deepEqual(errors, []);
});

test('no reward promises time by itself, and a typed reward is shown and saved word for word', async () => {
  const fresh = await page('reading/index.html');
  assert.match(fresh.$('.treasure').textContent, /if a grown-up says yes/);
  const typed = JSON.stringify([{ id: 'r1', name: '30 minutes of extra screen time', cost: 25 }, { id: 'r2', name: 'Zoo trip', cost: 90 }]);
  const { w, $, all } = await page('reading/index.html', { store: { [REWARDS]: typed, [STATE]: state({ points: 3 }) } });
  $('.treasure').click();
  assert.deepEqual(all('.prize b').map((b) => b.textContent), ['30 minutes of extra screen time', 'Zoo trip']);
  for (const small of all('.prize small')) assert.match(small.textContent, /grown-up gives you/);
  assert.equal(w.localStorage.getItem(REWARDS), typed);
});

test('a reward is taken once, costs its points, and its ticket is still there next time', async () => {
  const { w, $, all, press, tick } = await page('reading/index.html', { store: { [STATE]: state({ points: 23 }) } });
  $('.treasure').click();
  press('Use 20 points', '.prize');
  await tick();
  const kept = JSON.parse(w.localStorage.getItem(STATE));
  assert.equal(kept.points, 3);
  assert.match($('.prize.won').textContent, /Show this ticket to a grown-up/);
  const again = await page('reading/index.html', { store: { [STATE]: w.localStorage.getItem(STATE), [REWARDS]: w.localStorage.getItem(REWARDS) } });
  again.$('.treasure').click();
  assert.equal(again.all('.prize.won').length, 1);
  assert.equal(again.all('.prize .gold').length, 0);
});

test('a finished book says so and can be read, practised and renamed', async () => {
  const { all, $ } = await page('reading/index.html', { store: { [STATE]: state({ readIds: ['starter-the-chameleon-dance'], completed: { 'starter-the-chameleon-dance': { completedDate: '2026-12-20', reflection: { feeling: 'funny', note: 'the moth' } } } }) } });
  assert.equal(all('.tome .seal').length, 2);
  all('#lib .tome').find((t) => /finished/.test(t.getAttribute('aria-label') || '')).click();
  assert.deepEqual(all('.sheet .acts button').map((b) => b.textContent), ['Read it again', 'Quiz for fun', 'New name']);
  all('.sheet .acts button')[1].click();
  assert.match($('[aria-label^="Quiz for"]').getAttribute('aria-label'), /The Chameleon Dance Map/);
});

test('coming back from the last page opens that quiz', async () => {
  const { $, tick } = await page('reading/index.html', { query: '?quiz=the-missing-game-piece' });
  await tick(); await new Promise((r) => setTimeout(r, 150));
  assert.match($('[aria-label^="Quiz for"]').getAttribute('aria-label'), /Missing Game Piece/);
});

test('the reader keeps every control it had', () => {
  const html = readFileSync('www/reading/reader.html', 'utf8'), look = readFileSync('overlay/reading/reader-look.js', 'utf8');
  for (const id of ['voiceMode', 'revealMode', 'voiceButton', 'previousSection', 'nextSection', 'backWord', 'paceButton', 'nextWord', 'readAlongLaunch', 'restartBook', 'comprehension-panel', 'readerStatus', 'textQualityWarning']) {
    assert.ok(html.includes(`id="${id}"`), id);
    assert.ok(look.includes(id) || look.includes("'.modes'"), id);
  }
});

test('a tapped word gets a plain meaning, and Mute keeps it silent', async () => {
  const said = [];
  const { w } = await page('reading/reader.html', { before: (w) => { w.eval('0'); } });
  w.KidSpeech = { fallback: (t) => { said.push(t); return true; } };
  const box = w.document.createElement('div');
  w.KidWordHelp.show('lizards', box);
  assert.match(box.textContent, /scales/);
  assert.deepEqual(said, ['lizards']);
  w.localStorage.setItem('wow.muted', '1');
  w.KidWordHelp.show('zzz', box);
  assert.deepEqual(said, ['lizards']);
  assert.match(box.textContent, /grown-up/);
});
