// Fixes from the first run on the real tablet, and the Story Maker's stickers and colour.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
import { buildPresent, buildToy } from '../overlay/fidget-trade/models.js';

const PAINTING = 'data:image/webp;base64,AAAA';
async function maker(saved) {
  const { window: w } = new JSDOM(await readFile('overlay/book-maker/index.html', 'utf8'), { url: 'https://localhost/book-maker/index.html', runScripts: 'outside-only' });
  w.HTMLCanvasElement.prototype.getContext = () => null;
  w.matchMedia = () => ({ matches: true });
  for (const [k, v] of Object.entries(saved || {})) w.localStorage.setItem(k, v);
  for (const file of ['reading/pictures.js', 'reading/legacy-art.js', 'reading/storybook.js', 'book-maker/store.js', 'book-maker/words.js', 'book-maker/paint.js', 'book-maker/stickers.js', 'book-maker/maker.js']) w.eval(await readFile('overlay/' + file, 'utf8'));
  const $ = (s) => w.document.querySelector(s);
  const page = () => w.BookStore.list(w.localStorage).books[0].pages[0];
  const finger = (node, type, x, y, id = 1) => node.dispatchEvent(Object.assign(new w.Event(type, { bubbles: true, cancelable: true }), { pointerId: id, clientX: x, clientY: y }));
  return { w, $, page, finger };
}

test('a sticker is added, dragged, resized, flipped and taken off, each time saved', async () => {
  const { w, $, page, finger } = await maker();
  $('#newBookBtn').click();
  $('.veil .story').click();
  $('.stick-it').click();
  $('.tray [data-art="fox"]').click();
  const before = page().stickers[0];
  assert.equal(before.art, 'fox');
  $('.sticker-board .plate .picture').getBoundingClientRect = () => ({ width: 400, height: 300 });
  const node = $('.sticker-board .sticker');
  finger(node, 'pointerdown', 100, 100);
  finger(node, 'pointermove', 140, 70);
  finger(node, 'pointerup', 140, 70);
  assert.equal(Math.round(page().stickers[0].x), Math.round(before.x + 10));
  assert.equal(Math.round(page().stickers[0].y), Math.round(before.y - 10));
  $('[data-do="bigger"]').click();
  $('[data-do="flip"]').click();
  assert.ok(page().stickers[0].scale > 1.1 && page().stickers[0].flipX);
  const again = $('.sticker-board .sticker');
  finger(again, 'pointerdown', 100, 100, 1);
  finger(again, 'pointerdown', 120, 100, 2);
  finger(again, 'pointermove', 140, 100, 2);
  finger(again, 'pointerup', 140, 100, 2);
  finger(again, 'pointerup', 100, 100, 1);
  assert.ok(page().stickers[0].scale > 2);
  $('[data-do="off"]').click();
  assert.equal(page().stickers.length, 0);
  assert.equal(w.document.querySelectorAll('.sticker-board .sticker').length, 0);
});

test('the colour shows behind the page, and a new picture keeps the stickers on it', async () => {
  const { w, $, page } = await maker();
  $('#newBookBtn').click();
  $('.veil .story').click();
  $('.stick-it').click();
  $('[data-colour="#c7ecf5"]').click();
  $('.tray [data-art="cat"]').click();
  assert.equal(page().backdrop, '#c7ecf5');
  $('.sticker-board .done').click();
  assert.equal($('.editor .plate .picture').style.background, 'rgb(199, 236, 245)');
  $('.pick-it').click();
  $('.veil .thumb').click();
  assert.equal(page().stickers.length, 1);
  assert.ok($('.editor .plate .picture img') && $('.editor .plate .picture .sticker'));
  $('.clear-it').click();
  [...w.document.querySelectorAll('.veil .btn')].find((b) => b.textContent === 'Take it off').click();
  assert.deepEqual([page().pic, page().stickers, page().backdrop], [null, undefined, undefined]);
});

test('painting a page with stickers leaves them loose', async () => {
  const old = JSON.stringify([{ id: 'book_1', title: 'Fox', status: 'draft', backdrop: '#d7f2c7', pages: [{ text: '', stickers: [{ art: 'walkingFox', x: 30, y: 60 }] }] }]);
  const { w, $, page } = await maker({ kids_book_maker_v1: old });
  let seen;
  w.BookPaint.open = (o) => { seen = o.start; o.keep(PAINTING); o.close(); };
  $('.tome').click();
  $('.veil .change').click();
  $('.paint-it').click();
  assert.equal(seen.backdrop, '#d7f2c7');
  assert.equal(seen.over.length, 1);
  assert.ok(page().pic.draw);
  assert.equal(page().stickers[0].art, 'walkingFox');
});

test('pattern paint is cut along its edges: no triangle blends two colours', () => {
  for (const g of [buildPresent(), buildToy({ id: 'spinner-rainbow' })]) {
    const c = g.attributes.color.array, idx = g.index.array;
    let blurred = 0;
    for (let t = 0; t < idx.length; t += 3) {
      for (let k = 0; k < 3; k++) {
        const a = idx[t + k] * 3, b = idx[t + ((k + 1) % 3)] * 3;
        if (Math.max(...[0, 1, 2].map((i) => Math.abs(c[a + i] - c[b + i]))) > 0.1) blurred++;
      }
    }
    assert.ok(blurred < idx.length / 500, `${blurred} of ${idx.length} edges still blend`);
  }
});
