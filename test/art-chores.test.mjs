import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
const require = createRequire(import.meta.url);

test('jobs get the picture their words ask for', async () => {
  const { pictureFor, ART, RULES } = require('../overlay/shared/chore-pics.js');
  for (const [, id] of RULES) assert.ok(ART[id], id);
  for (const svg of Object.values(ART)) assert.doesNotMatch(svg, /<script|<foreignObject|<image|\son[a-z]+=|href=/i);
  assert.equal(pictureFor('Brush your teeth'), ART['brush-teeth-a']);
  assert.equal(pictureFor('Sweep the pantry floor'), ART['sweep-floor']);
  assert.equal(pictureFor('Pull the weeds by the pool'), ART['water-plant']);
  assert.equal(pictureFor('Pick up around the car'), ART['tidy-toys']);
  assert.equal(pictureFor('Call Grandma'), null);
  assert.match(await readFile('www/chores/index.html', 'utf8'), /chore-pics\.js/);
});

test('the built jobs page shows pictures and saves the list as before', async () => {
  const html = await readFile('www/chores/index.html', 'utf8');
  const code = await readFile('overlay/shared/chore-pics.js', 'utf8');
  const dom = new JSDOM(html.replace(/<script[^>]+src=[^>]*><\/script>/g, ''), {
    url: 'https://localhost/chores/index.html', runScripts: 'dangerously',
    beforeParse: (window) => window.eval(code),
  });
  const { window } = dom;
  await new Promise((done) => (window.document.readyState === 'complete' ? done() : window.addEventListener('load', done)));
  const items = () => [...window.document.querySelectorAll('#list li')];
  assert.equal(window.document.querySelectorAll('.chore-pic').length, items().length);
  items()[0].click();
  await new Promise((done) => setTimeout(done, 0));
  assert.equal(window.document.querySelectorAll('.chore-pic').length, items().length);
  const state = JSON.parse(Object.entries(window.localStorage).find(([k]) => k.endsWith('.state.v1'))[1]);
  assert.deepEqual(state.done, [0]);
  assert.doesNotMatch(JSON.stringify(state), /svg/);
});
