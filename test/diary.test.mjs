import test from 'node:test';
import assert from 'node:assert/strict';
import { page } from './page-boot.mjs';

const ENTRIES = 'kid.journal.entries.v1', DRAFT = 'kid.capture.draft.v1';
const old = JSON.stringify([{ id: 'a', text: 'First page', createdAt: '2026-11-01T15:00:00Z' }, { id: 'b', text: 'Second page', createdAt: '2026-11-02T15:00:00Z' }]);

test('old pages open unchanged, newest first, and turn both ways', async () => {
  const { w, $, errors } = await page('journal/index.html', { store: { [ENTRIES]: old } });
  $('#tabPages').click();
  assert.equal($('#entry').textContent, 'Second page');
  $('#older').click();
  assert.equal($('#entry').textContent, 'First page');
  assert.equal($('#older').disabled, true);
  assert.equal(w.localStorage.getItem(ENTRIES), old);
  assert.deepEqual(errors, []);
});

test('an unfinished page is kept as she types, and leaving at once does not lose it', async () => {
  const { w, $ } = await page('journal/index.html', { store: { [DRAFT]: 'half a thought' } });
  assert.equal($('#words').value, 'half a thought');
  $('#words').value = 'half a thought and more';
  $('#words').dispatchEvent(new w.Event('input'));
  w.dispatchEvent(new w.Event('pagehide'));
  assert.equal(w.localStorage.getItem(DRAFT), 'half a thought and more');
});

test('keeping a page adds it once with its sticker, clears the note and pays the usual coins', async () => {
  const { w, $, tick } = await page('journal/index.html', { store: { [ENTRIES]: old } });
  $('#moods button').click();
  $('#words').value = '  A good day  ';
  $('#keep').click(); $('#keep').click();
  await tick();
  const kept = JSON.parse(w.localStorage.getItem(ENTRIES));
  assert.equal(kept.length, 3);
  assert.equal(kept[2].text, 'A good day');
  assert.equal(kept[2].sticker, 'thing-sun');
  assert.equal(w.localStorage.getItem(DRAFT), null);
  assert.ok(JSON.parse(w.localStorage.getItem('kid.coins.v1')).balance > 0);
});

test('a page that cannot be saved stays on the screen', async () => {
  const { w, $ } = await page('journal/index.html');
  $('#words').value = 'Do not lose me';
  const real = w.Storage.prototype.setItem;
  w.Storage.prototype.setItem = function (k, v) { if (k === ENTRIES) throw new Error('full'); return real.call(this, k, v); };
  $('#keep').click();
  assert.equal($('#words').value, 'Do not lose me');
  assert.match($('#note').textContent, /did not save/);
});

test('tearing a page out takes two taps on that same page', async () => {
  const { w, $ } = await page('journal/index.html', { store: { [ENTRIES]: old } });
  $('#tabPages').click();
  $('#tear').click(); $('#older').click(); $('#tear').click();
  assert.equal(JSON.parse(w.localStorage.getItem(ENTRIES)).length, 2);
  $('#tear').click();
  assert.deepEqual(JSON.parse(w.localStorage.getItem(ENTRIES)).map((e) => e.id), ['b']);
});

test('Talk opens the voice helper when there is one, and says so kindly when there is not', async () => {
  const { w, $ } = await page('journal/index.html');
  $('#micButton').click();
  assert.match($('#note').textContent, /Talking isn’t ready here/);
  let opened = 0;
  w.KidCapture = { openNote: () => { opened += 1; } };
  $('#micButton').click();
  assert.equal(opened, 1);
});
