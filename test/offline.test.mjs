import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const built = (file) => readFileSync(new URL(`../www/${file}`, import.meta.url), 'utf8');

test('tapping a word in a book asks nobody outside the tablet', async () => {
  const code = built('reading/reader.js');
  const start = code.indexOf('function fetchDefinitions');
  const source = code.slice(start, code.indexOf('function showDefinitions'));
  const calls = [];
  const look = new Function('requestJson', 'Logic', `${source}; return fetchDefinitions;`)((url) => { calls.push(url); return Promise.resolve(null); }, {});
  assert.deepEqual(await look('special'), { definitions: [], failed: true });
  assert.deepEqual(calls, []);
});

test('Spell it has the word list before it would look anywhere else', () => {
  assert.match(built('reading/index.html'), /<script src="\/spell\/spell\.js"><\/script>[\s\S]*<\/head>/);
  assert.ok(built('spell/words.js').startsWith('window.KID_SPELL_WORDS='));
  assert.ok(built('spell/spell.js').includes('window.KidSpell = api'));
});

test('Coloring does not offer the photo page that can only refuse here', () => {
  assert.doesNotMatch(built('coloring/index.html'), /href="\/coloring\/photo\.html"/);
  assert.match(built('coloring/index.html'), /href="\/coloring\/pages\.html"/);
});
