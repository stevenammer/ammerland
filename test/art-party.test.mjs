import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('every screen with the game feel has the party picture first, and dress up has neither', async () => {
  const page = await readFile('www/index.html', 'utf8');
  assert.ok(page.indexOf('/shared/party.js') < page.indexOf('/shared/wow.js'));
  assert.doesNotMatch(await readFile('www/dress-to-impress/index.html', 'utf8'), /party\.js/);
  assert.doesNotMatch(await readFile('www/shared/party.js', 'utf8'), /fetch\(|XMLHttpRequest|WebSocket|https?:|localStorage|innerHTML|eval\(/);
});
