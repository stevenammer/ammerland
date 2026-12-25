import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile, readdir, stat } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
import { boot } from './parent-harness.mjs';

const require = createRequire(import.meta.url);
const Store = require('../overlay/book-maker/store.js');
const Words = require('../overlay/book-maker/words.js');
const Paint = require('../overlay/book-maker/paint.js');
const Pictures = require('../overlay/reading/pictures.js');

function memory(start = {}) {
  const data = new Map(Object.entries(start));
  return {
    data, full: false,
    get length() { return data.size; },
    key: (i) => [...data.keys()][i] ?? null,
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem(k, v) { if (this.full) throw new Error('full'); data.set(k, String(v)); },
    removeItem: (k) => data.delete(k),
  };
}
const OLD = JSON.stringify([{ id: 'book_1', title: 'Fox', status: 'published', backdrop: '#d7f2c7', pages: [{ text: 'A fox.', stickers: [{ art: 'walkingFox', x: 30, y: 60 }] }, { text: 'Home.', stickers: [] }] }]);

test('a book from the first Story Maker still opens, and editing it never touches the old list', () => {
  const s = memory({ [Store.OLD]: OLD });
  const [book] = Store.list(s).books;
  assert.equal(book.title, 'Fox');
  assert.equal(book.done, true);
  assert.deepEqual(book.pages.map((p) => p.text), ['A fox.', 'Home.']);
  assert.equal(book.pages[0].stickers[0].art, 'walkingFox');
  book.title = 'Fox again';
  assert.ok(Store.save(s, book));
  assert.equal(s.getItem(Store.OLD), OLD);
  assert.deepEqual(Store.list(s).books.map((b) => b.title), ['Fox again']);
  assert.ok(Store.remove(s, book));
  assert.deepEqual(Store.list(s).books, []);
  assert.equal(s.getItem(Store.OLD), OLD);
});

test('a save that cannot be read is reported and never written over or cleaned up around', () => {
  const s = memory({ [Store.OLD]: '[{"half', [Store.BOOK + 'b9']: '{"id":"b9","pages":[', [Store.PIC + 'd1']: 'data:image/webp;base64,AAAA' });
  const seen = Store.list(s);
  assert.deepEqual(seen.books, []);
  assert.deepEqual(seen.broken.sort(), [Store.BOOK + 'b9', Store.OLD].sort());
  assert.equal(Store.save(s, { id: 'b9', pages: [Store.page()] }), false);
  assert.equal(s.getItem(Store.BOOK + 'b9'), '{"id":"b9","pages":[');
  const book = Store.fresh('story');
  assert.ok(Store.save(s, book));
  assert.equal(Store.tidy(s), 0);
  assert.ok(s.getItem(Store.PIC + 'd1'), 'the drawing may belong to the book that could not be read');
  assert.equal(s.getItem(Store.OLD), '[{"half');
});

test('a full tablet says so and leaves the last good book', () => {
  const s = memory();
  const book = Store.fresh('story');
  book.pages[0].text = 'one';
  assert.ok(Store.save(s, book));
  s.full = true;
  book.pages[0].text = 'two';
  assert.equal(Store.save(s, book), false);
  assert.equal(Store.savePic(s, 'data:image/webp;base64,AA'), null);
  assert.equal(Store.list(s).books[0].pages[0].text, 'one');
});

test('drawings no book uses are cleared away, and only real drawings are shown', () => {
  const s = memory();
  const book = Store.fresh('story');
  const kept = Store.savePic(s, 'data:image/webp;base64,AAAA'), dropped = Store.savePic(s, 'data:image/webp;base64,BBBB');
  book.pages[0].pic = { draw: kept };
  Store.save(s, book);
  assert.equal(Store.tidy(s), 1);
  assert.equal(Store.getPic(s, kept), 'data:image/webp;base64,AAAA');
  assert.equal(Store.getPic(s, dropped), null);
  s.setItem(Store.PIC + 'bad', 'https://example.com/x.png');
  assert.equal(Store.getPic(s, 'bad'), null);
});

// Every page a reader can get to, following turns and choices.
function reach(book) {
  const seen = new Set(), todo = [book.pages[0].id];
  while (todo.length) {
    const id = todo.pop(), p = book.pages.find((q) => q.id === id);
    if (!p || seen.has(id)) continue;
    seen.add(id);
    if (p.choices) todo.push(...p.choices.map((c) => c.to));
    else if (Store.after(book, p)) todo.push(Store.after(book, p));
  }
  return seen.size;
}

test('choices make two new ways, and adding or tearing out pages keeps the story joined', () => {
  const book = Store.fresh('choose');
  assert.equal(book.pages.length, 3);
  assert.equal(reach(book), 3);
  const [first, a, b] = book.pages;
  assert.deepEqual(first.choices.map((c) => c.to), [a.id, b.id]);
  assert.equal(Store.after(book, a), null, 'one way does not run on into the other');
  const more = Store.addAfter(book, a.id);
  assert.equal(Store.after(book, a), more.id);
  assert.equal(Store.after(book, more), null);
  assert.equal(reach(book), 4);
  assert.ok(Store.removePage(book, a.id));
  assert.equal(first.choices[0].to, more.id);
  assert.equal(reach(book), 3);

  const plain = Store.fresh('story');
  const two = Store.addAfter(plain, plain.pages[0].id), three = Store.addAfter(plain, two.id);
  Store.branch(plain, two.id);
  assert.equal(reach(plain), 5, 'the page that came next is still reachable');
  assert.ok(plain.pages.includes(three));
  const one = Store.fresh('story');
  assert.equal(Store.removePage(one, one.pages[0].id), false);
});

test('tapped words get the right spaces and capitals', () => {
  let t = '';
  for (const w of ['once', 'the dragon', 'said', ',', '"', 'hi', '!', '"', 'then', 'we', 'ran', '.']) t = Words.add(t, w);
  assert.equal(t, 'Once the dragon said, "Hi!" Then we ran.');
  assert.equal(Words.drop('We ran.'), 'We ran');
  assert.equal(Words.drop('We ran'), 'We');
});

test('fill colors inside a line and stops at it', () => {
  const w = 20, h = 10, seen = new Uint8ClampedArray(w * h * 4).fill(255), ink = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (const x of [9, 10, 11]) seen.set([0, 0, 0, 255], (y * w + x) * 4);
  Paint.fill(seen, ink, w, h, 2, 5, [200, 0, 0]);
  const at = (x, y) => ink[(y * w + x) * 4 + 3];
  assert.equal(at(0, 0), 255);
  assert.equal(at(8, 9), 255);
  assert.equal(at(12, 5), 0);
  assert.equal(at(19, 0), 0);
});

test('"Make it new" takes her books and drawings too', async () => {
  const files = new Map();
  const device = { put: (k, v) => (files.set(k, v), true), get: (k) => files.get(k) ?? null, remove: (k) => (files.delete(k), true), keys: () => JSON.stringify([...files.keys()]) };
  const env = boot({ device, store: {}, session: {} });
  const s = env.window.localStorage;
  const book = Store.fresh('story');
  s.setItem(Store.OLD, OLD);
  s.setItem(Store.BOOK + book.id, JSON.stringify(book));
  s.setItem(Store.PIC + 'd1', 'data:image/webp;base64,AAAA');
  assert.equal(await env.window.parentWipe(), true);
  for (const key of [Store.OLD, Store.BOOK + book.id, Store.PIC + 'd1']) {
    assert.equal(s.getItem(key), null, key);
    assert.equal(files.has(key), false, key);
  }
});

test('the picture library is complete and small', async () => {
  let bytes = 0;
  for (const a of Pictures.list) bytes += (await stat('overlay/reading/art/' + a.id + '.webp')).size;
  assert.ok(Pictures.list.length >= 100, String(Pictures.list.length));
  assert.ok(bytes < 8e6, String(bytes));
  assert.equal((await readdir('overlay/reading/art')).length, Pictures.list.length);
});

test('looking through an old book writes nothing', async () => {
  const { window: w } = new JSDOM(await readFile('overlay/book-maker/index.html', 'utf8'), { url: 'https://localhost/book-maker/index.html', runScripts: 'outside-only' });
  w.localStorage.setItem(Store.OLD, OLD);
  w.HTMLCanvasElement.prototype.getContext = () => null;
  w.matchMedia = () => ({ matches: true });
  for (const file of ['reading/pictures.js', 'reading/legacy-art.js', 'reading/storybook.js', 'book-maker/store.js', 'book-maker/words.js', 'book-maker/paint.js', 'book-maker/maker.js']) w.eval(await readFile('overlay/' + file, 'utf8'));
  const $ = (s) => w.document.querySelector(s);
  $('.tome').click();
  $('.veil .change').click();
  [...w.document.querySelectorAll('.leafbtn')][1].click();
  $('.editor .close').click();
  assert.equal(w.localStorage.length, 1);
});

test('a book made on the screen is saved, reopens and reads with its choices', async () => {
  const { window: w } = new JSDOM(await readFile('overlay/book-maker/index.html', 'utf8'), { url: 'https://localhost/book-maker/index.html', runScripts: 'outside-only' });
  w.HTMLCanvasElement.prototype.getContext = () => null;
  w.matchMedia = () => ({ matches: true });
  for (const file of ['reading/pictures.js', 'reading/legacy-art.js', 'reading/storybook.js', 'book-maker/store.js', 'book-maker/words.js', 'book-maker/paint.js', 'book-maker/maker.js']) w.eval(await readFile('overlay/' + file, 'utf8'));
  const $ = (s) => w.document.querySelector(s);
  $('#newBookBtn').click();
  $('.veil .choose').click();
  $('.writing').value = 'A door!';
  $('.writing').dispatchEvent(new w.Event('input'));
  $('.pick-it').click();
  $('.veil .thumb').click();
  $('.editor .close').click();
  assert.equal($('.editor'), null);
  const [book] = Store.list(w.localStorage).books;
  assert.equal(book.pages[0].text, 'A door!');
  assert.match(book.pages[0].pic.lib, /^place-/);
  $('.tome').click();
  $('.veil .read').click();
  assert.equal($('.reader .words').textContent, 'A door!');
  assert.equal(w.document.querySelectorAll('.reader .choice').length, 2);
  $('.reader .choice').click();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal($('.reader .the-end').hidden, false);
});

test('books from before are read from the very key the old Story Maker wrote', async () => {
  const built = /STORE_KEY *= *"([^"]+)"/;
  const source = process.env.APP_SOURCE || (await import('node:os')).homedir() + '/family-web-app';
  const key = (await readFile(source + '/book-maker/index.html', 'utf8')).match(built)[1];
  assert.equal(Store.OLD, key.replace(['hai', 'ley'].join(''), 'kid'));
});

test('new screens do not write over any file of the app they sit on', async () => {
  const { execFileSync } = await import('node:child_process');
  const source = process.env.APP_SOURCE || (await import('node:os')).homedir() + '/family-web-app';
  const theirs = new Set(execFileSync('git', ['-C', source, 'ls-files', 'reading', 'book-maker'], { encoding: 'utf8' }).split('\n'));
  const ours = [];
  for (const dir of ['reading', 'book-maker']) for (const f of await readdir('overlay/' + dir, { recursive: true })) ours.push(dir + '/' + f);
  // The Story Maker screen is the one thing replaced on purpose.
  assert.deepEqual(ours.filter((f) => theirs.has(f)), ['book-maker/index.html']);
});
