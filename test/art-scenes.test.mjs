import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';

async function boot(dir, html, data, code) {
  const { window } = new JSDOM(await readFile(`overlay/${dir}/${html}`, 'utf8'), { url: `https://localhost/${dir}/${html}`, runScripts: 'outside-only' });
  window.scrollTo = () => {};
  window.HTMLElement.prototype.scrollIntoView = () => {};
  window.eval(await readFile(`overlay/${dir}/${data}`, 'utf8'));
  window.eval(await readFile(`overlay/${dir}/${code}`, 'utf8'));
  return window;
}
const rows = (w) => [...w.document.querySelectorAll('.row')];

test('all 20 scenes show feedback for each choice', async () => {
  const w = await boot('talk-practice', 'more.html', 'scene-data.js', 'more.js');
  assert.equal(rows(w).length, 20);
  for (const scene of w.MORE_SCENES) {
    rows(w).find((b) => b.textContent === scene.title).click();
    for (const [say, feedback] of scene.choices) {
      rows(w).find((b) => b.textContent === say).click();
      assert.equal(w.document.querySelector('p.card[role=status]').textContent, feedback);
    }
    w.document.getElementById('back').click();
  }
});

test('the friend screen leads to the scenes', async () => {
  assert.match(await readFile('www/talk-practice/index.html', 'utf8'), /href="\/talk-practice\/more\.html"/);
});
