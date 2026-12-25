import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { page } from './page-boot.mjs';

test('every pretend scene has its own picture, made only of art that ships', async () => {
  const { w, all, errors } = await page('talk-practice/more.html');
  const looks = new Set();
  for (const s of w.MORE_SCENES) {
    const scene = w.FriendScenes.SCENES[s.title];
    assert.ok(scene, s.title);
    looks.add(JSON.stringify(scene));
    for (const id of [scene[0], ...scene[1].map((c) => c[0])]) assert.ok(existsSync(`www/reading/art/${id}.webp`), id);
  }
  assert.equal(looks.size, w.MORE_SCENES.length);
  assert.equal(all('.wall .scene-place').length, 20);
  assert.deepEqual(errors, []);
});

test('the words she picks appear in her own speech bubble', async () => {
  const { all, $ } = await page('talk-practice/more.html');
  all('.wall .row')[0].click();
  assert.match($('.bubble').textContent, /Counter helper/);
  const pick = all('.side .row')[1], say = pick.textContent;
  pick.click();
  assert.equal($('.bubble.mine p').textContent, say);
  assert.equal(all('.bubble').length, 1);
});

test('the three practice talks still use the safety rules, and keep nothing', () => {
  const code = readFileSync('www/talk-practice/practice.js', 'utf8');
  assert.match(code, /from '\.\/purelogic\.js'/);
  assert.match(code, /safety\(\)/);
  assert.doesNotMatch(code, /localStorage|fetch\(|sessionStorage/);
});
