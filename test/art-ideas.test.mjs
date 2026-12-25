import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
const require = createRequire(import.meta.url);

test('ideas are make-believe lists, without the shadow at the window', () => {
  const ideas = require('../overlay/shared/ideas.js');
  assert.equal(ideas.journal.length, 30);
  assert.equal(ideas['book-maker'].length, 53);
  assert.doesNotMatch(JSON.stringify(ideas), /shadow knocked/);
});

test('journal and story maker have the idea button', async () => {
  for (const app of ['journal', 'book-maker']) assert.match(await readFile(`www/${app}/index.html`, 'utf8'), /shared\/ideas\.js/);
});
