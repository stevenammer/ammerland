// Small buttons are made big enough to touch, without measuring the page on every frame of a game.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot } from './parent-harness.mjs';

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
async function page(html) {
  const env = boot({ page: '/hide3d/index.html', html }), { window, doc } = env;
  let measured = 0;
  // A size as the browser would give it: data-w by data-w, nothing while hidden.
  window.Element.prototype.getBoundingClientRect = function () {
    measured++;
    const size = this.closest('[hidden]') || this.closest('[style*="display: none"]') ? 0 : Math.max(Number(this.dataset.w || 60), parseInt(this.style.minHeight || 0, 10));
    return { width: size, height: size };
  };
  Object.defineProperty(env, 'mono', { get: () => performance.now() }); // this page runs in real time
  await new Promise((done) => window.addEventListener('load', done)); // the fake browser fires it once by itself
  return { env, window, doc, count: () => measured, reset: () => { measured = 0; }, big: (el) => el.style.minHeight === '48px' && el.style.minWidth === '48px' };
}
const buttons = '<button></button>'.repeat(40);

test('a running round measures nothing: the clock ticks, tags move, the same values are set again', async () => {
  const p = await page(`<body class="play">${buttons}<div id="sure" hidden></div><span id="clock">90s</span><div id="tag"></div></body>`);
  assert.equal(p.count(), 40);
  p.reset();
  const sure = p.doc.querySelector('#sure'), clock = p.doc.querySelector('#clock'), tag = p.doc.querySelector('#tag');
  for (let frame = 0; frame < 120; frame++) {
    clock.textContent = `${90 - Math.floor(frame / 30)}s`;
    tag.style.transform = `translate(${frame}px,0px)`;
    sure.hidden = true;
    p.doc.body.className = 'play';
    await wait(4);
  }
  await wait(320);
  assert.equal(p.count(), 0);
});

test('even when something changes on every frame, only that is measured, at most four times a second', async () => {
  const p = await page(`<body>${buttons}<div id="box"><button data-w="50"></button></div></body>`);
  p.reset();
  const box = p.doc.querySelector('#box'), from = performance.now();
  for (let frame = 0; frame < 120; frame++) { box.className = frame % 2 ? 'a' : 'b'; await wait(4); }
  await wait(320);
  const seconds = (performance.now() - from) / 1000;
  assert.ok(p.count() >= 1 && p.count() <= Math.ceil(seconds * 4) + 1, `${p.count()} in ${seconds.toFixed(1)} s`);
});

test('small buttons still grow: there from the start, added, or shown later in any of the usual ways', async () => {
  const p = await page(`<body><button id="first" data-w="20"></button><div id="a" hidden><button data-w="20"></button></div>
    <div id="b" style="display: none"><button data-w="20"></button></div><div id="c"></div><button id="long" data-w="90">Go on then</button><button class="word" data-w="20"></button></body>`);
  const $ = (s) => p.doc.querySelector(s);
  assert.ok(p.big($('#first')));
  assert.ok(!p.big($('#a button')) && !p.big($('#b button')));
  $('#a').hidden = false;
  $('#b').style.display = 'block';
  $('#c').innerHTML = '<p><button data-w="30"></button></p>';
  await wait(600);
  for (const s of ['#a button', '#b button', '#c button']) assert.ok(p.big($(s)), s);
  assert.ok(!p.big($('.word')));
  $('#long').dataset.w = '30';
  $('#long').textContent = 'Go';
  await wait(600);
  assert.ok(p.big($('#long')), 'a button whose words got shorter');
});

test('a tap looks the whole page over once, for things that open without saying so', async () => {
  const p = await page('<body><button id="open"></button><button id="late" data-w="60"></button></body>');
  p.doc.querySelector('#late').setAttribute('data-w', '20');
  await wait(320);
  assert.ok(!p.big(p.doc.querySelector('#late')));
  p.doc.querySelector('#open').click();
  await wait(600);
  assert.ok(p.big(p.doc.querySelector('#late')));
});
