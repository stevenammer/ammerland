import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';

async function boot() {
  const { window } = new JSDOM(await readFile('overlay/reading/stories.html', 'utf8'), { url: 'https://localhost/reading/stories.html', runScripts: 'outside-only' });
  for (const file of ['pictures.js', 'storybook.js', 'story-data.js', 'stories.js']) window.eval(await readFile(`overlay/reading/${file}`, 'utf8'));
  return window;
}
const tick = () => new Promise((r) => setTimeout(r, 0));
const tomes = (w) => [...w.document.querySelectorAll('.tome.row')];

test('all 22 stories read through page by page, whole, with answers hidden until asked, saving nothing', async () => {
  const w = await boot();
  assert.equal(w.SHORT_STORIES.length, 22);
  assert.equal(tomes(w).length, 22);
  const $ = (s) => w.document.querySelector(s);
  for (const story of w.SHORT_STORIES) {
    tomes(w).find((b) => b.querySelector('.name').textContent === story.title).click();
    assert.equal($('.reader h1').textContent, story.title);
    let text = '';
    const asked = [];
    for (let i = 0; i < 40; i++) {
      if ($('.peek')) {
        assert.ok($('.answer p').hidden, story.title);
        asked.push([$('.words span').textContent.trim(), $('.answer p').textContent]);
        $('.peek').click();
        assert.equal($('.answer p').hidden, false);
      } else text += $('.words p').textContent + ' ';
      if (!$('.the-end').hidden) break;
      $('.next').click();
      await tick();
    }
    assert.equal(text.replace(/\s+/g, ''), story.text.replace(/\s+/g, ''), story.title);
    assert.equal(asked.length, story.questions.length);
    $('.close').click();
    assert.equal($('.reader'), null);
  }
  assert.equal(w.localStorage.length, 0);
});

test('every story picture is in the library', async () => {
  const w = await boot();
  for (const story of w.SHORT_STORIES) {
    const spec = w.storySpec(story);
    for (const page of Object.values(spec.pages)) {
      const frame = w.document.createElement('div');
      page.paint(frame);
      assert.ok(frame.querySelector('img'), story.title);
    }
  }
});

test('the reading screen leads to the stories', async () => {
  assert.match(await readFile('www/reading/index.html', 'utf8'), /href="\/reading\/stories\.html"/);
});
