import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';
import { page } from './page-boot.mjs';

const require = createRequire(import.meta.url);
const Quiz = require('../overlay/reading/quiz-maker.js');
const flat = (s) => ` ${s.toLowerCase().replace(/’/g, "'").replace(/[^a-z0-9]+/g, ' ').trim()} `;
globalThis.window = {};
(0, eval)(readFileSync('overlay/reading/story-data.js', 'utf8'));
const dir = 'www/reading/starter-books/';
const BOOKS = [...window.SHORT_STORIES.map((s) => s.text), ...readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'manifest.json').map((f) => JSON.parse(readFileSync(dir + f, 'utf8')).sections.join('\n\n'))];

test('every answer in every made quiz is in the book, and no wrong answer is', () => {
  let asked = 0;
  for (const text of BOOKS) for (let turn = 0; turn < 12; turn++) {
    const made = Quiz.make(text, { turn }), whole = flat(text);
    for (const q of made ? made.quizVersions.flat() : []) {
      asked++;
      const right = q.choices[q.answer], wrong = q.choices.filter((c) => c !== right), says = q.q.match(/“(.*)”/s);
      assert.ok(whole.includes(flat(q.evidence)), q.evidence);
      assert.equal(new Set(q.choices.map(flat)).size, q.choices.length, q.q);
      if (q.kind === 'missing') {
        for (const w of wrong) if (/^[a-z]+$/.test(right)) assert.ok(!w.endsWith(right) && !right.endsWith(w), `${q.q} ${right} ${w}`);
        assert.ok(whole.includes(flat(says[1].replace('_____', right))), q.q);
        for (const w of wrong) assert.ok(!whole.includes(flat(says[1].replace('_____', w))), `${q.q} ${w}`);
      }
      if (q.kind === 'real') { assert.ok(whole.includes(flat(right))); for (const w of wrong) assert.ok(!whole.includes(flat(w)), w); }
      if (q.kind === 'changed') assert.equal(q.answer === 0, whole.includes(flat(says[1])), q.q);
      if (q.kind === 'next') { assert.ok(whole.includes(flat(`${says[1]} ${right}`)), q.q); for (const w of wrong) assert.ok(!whole.includes(flat(`${says[1]} ${w}`)), w); }
      if (q.kind === 'first') for (const w of wrong) assert.ok(whole.indexOf(flat(right)) < whole.indexOf(flat(w)), q.q);
      if (q.kind === 'who') assert.ok(whole.includes(flat(`${right} ${q.q.slice(4, -1)}`)), q.q);
    }
  }
  assert.ok(asked > 1000, String(asked));
});

test('too little writing, or a badly read photo, gives no quiz instead of a broken one', () => {
  assert.equal(Quiz.make('I like cats.', { hers: true }), null);
  assert.equal(Quiz.make(''), null);
  assert.equal(Quiz.make('Th3 qu1ck br0wn f~x jmpd 0ver. |||| PAGE 12 xq zzt. 88 ## the rnn ltl.'), null);
});

test('a story with choices is never asked what comes first or next', () => {
  for (const text of BOOKS) for (const q of (Quiz.make(text, { order: false }) || { quizVersions: [] }).quizVersions.flat()) assert.ok(!['next', 'first'].includes(q.kind));
});

test('a long book is ready quickly', () => {
  const long = Array.from({ length: 60 }, (_, i) => BOOKS.join('\n\n').replace(/\b(Pip|Leo|Rosa)\b/g, `$1`).replace(/\./g, i % 2 ? '.' : '!')).join('\n\n').slice(0, 300000), at = Date.now();
  Quiz.make(long);
  assert.ok(Date.now() - at < 4000, `${Date.now() - at} ms`);
});

test('her own question needs a right answer and a different wrong one', () => {
  assert.ok(Quiz.herQuestion({ q: '', right: 'a', wrong: ['b'] }).problem);
  assert.ok(Quiz.herQuestion({ q: 'Who?', right: 'Fox', wrong: [] }).problem);
  assert.ok(Quiz.herQuestion({ q: 'Who?', right: 'Fox', wrong: ['fox'] }).problem);
  const quiz = Quiz.fromHer([{ q: 'Who hid?', right: 'Fox', wrong: ['Bear', 'Owl'] }, 'junk']);
  assert.equal(quiz.questions.length, 1);
  assert.equal(quiz.questions[0].choices[quiz.questions[0].answer], 'Fox');
});

test('the home computer helper is off: it takes nothing until switched on, and then only a sound quiz', () => {
  const reply = { title: 'T', questions: [{ q: 'Who?', choices: ['A', 'B', 'C'], answer: 1 }] };
  assert.equal(Quiz.HOME.on, false);
  assert.equal(Quiz.fromHome(reply), null);
  Quiz.HOME.on = true;
  try {
    assert.equal(Quiz.fromHome(reply).questions.length, 1);
    assert.equal(Quiz.fromHome({ questions: [{ q: 'Who?', choices: ['A', 'A'], answer: 5 }] }), null);
  } finally { Quiz.HOME.on = false; }
  for (const f of ['library-look.js', 'quiz-maker.js']) assert.doesNotMatch(readFileSync(`overlay/reading/${f}`, 'utf8'), /fetch\(|HOME\.on = true/);
});

const book = { v: 2, id: 'b1', title: 'Fox Day', done: true, backdrop: '#fff', made: '', updated: '2026-12-01', pages: BOOKS[5].split(/(?<=\.) /).map((text, i) => ({ id: 'p' + i, text, pic: null })) };
const KEY = 'kid.books.v2.b1';

test('she can take a made quiz on her own book, and all her books together pay once a day', async () => {
  const { w, $, all, press, errors, tick } = await page('book-maker/index.html', { store: { [KEY]: JSON.stringify(book) } });
  assert.match($('.tome .by').textContent, /^Authored by Me$/);
  const coins = () => (JSON.parse(w.localStorage.getItem('kid.coins.v1') || '{}').balance || 0);
  let first = 0;
  for (let round = 0; round < 2; round++) {
    $('.tome').click(); $('.quizzes').click(); $('.make').click(); await tick();
    for (let i = 0; i < 9 && $('.pick'); i++) {
      const total = Number($('.step').textContent.match(/of (\d+)/)[1]), at = Number($('.step').textContent.match(/\d+/)[0]);
      const q = $('.ask').textContent, made = w.QuizMaker.make(book.pages.map((p) => p.text).join('\n\n'), { hers: true }).quizVersions.flat().find((v) => v.q === q && v.choices.every((c, i) => c === all('.pick')[i].textContent));
      all('.pick').find((b) => b.textContent === made.choices[made.answer]).click();
      $('.card.quiz .go').click();
      if (at === total) break;
    }
    assert.match($('.card.quiz h2').textContent, /Quiz done/, $('.card.quiz').textContent + errors);
    if (!round) { first = coins(); assert.ok(first > 0); } else assert.equal(coins(), first);
    press('Done', '.card');
  }
  assert.deepEqual(errors, []);
});

test('a miss shows the sentence from the book', async () => {
  const { w, $, all } = await page('book-maker/index.html', { store: { [KEY]: JSON.stringify(book), 'kid.name': 'Robin' } });
  assert.equal($('.tome .by').textContent, 'Authored by Robin');
  $('.tome').click(); $('.quizzes').click(); $('.make').click();
  const q = $('.ask').textContent, made = w.QuizMaker.make(book.pages.map((p) => p.text).join('\n\n'), { hers: true }).quizVersions.flat().find((v) => v.q === q && v.choices.every((c, i) => c === all('.pick')[i].textContent));
  all('.pick').find((b) => b.textContent !== made.choices[made.answer]).click();
  assert.ok(flat($('.proof').textContent).includes(flat(made.evidence)));
  assert.equal(all('.pick.right').length, 1);
});

test('her own questions are kept in the book, a half-written one survives leaving at once, and nothing else changes', async () => {
  const first = await page('book-maker/index.html', { store: { [KEY]: JSON.stringify(book) } });
  const set = (p, i, v) => { const f = p.all('.quiz input')[i]; f.value = v; f.dispatchEvent(new p.w.Event('input', { bubbles: true })); };
  first.$('.tome').click(); first.$('.quizzes').click(); first.$('.own').click(); first.$('.add').click();
  set(first, 0, 'What stopped?');
  first.w.dispatchEvent(new first.w.Event('pagehide'));
  const p = await page('book-maker/index.html', { store: { [KEY]: first.w.localStorage.getItem(KEY) } });
  p.$('.tome').click(); p.$('.quizzes').click(); p.$('.own').click(); p.$('.add').click();
  assert.equal(p.all('.quiz input')[0].value, 'What stopped?');
  p.$('.keep').click();
  assert.match(p.$('.card.quiz [role=status]').textContent, /right answer/);
  set(p, 1, 'The clock'); set(p, 2, 'The cat');
  p.$('.keep').click();
  const kept = JSON.parse(p.w.localStorage.getItem(KEY));
  assert.deepEqual(kept.quiz, [{ q: 'What stopped?', right: 'The clock', wrong: ['The cat'] }]);
  assert.equal(kept.quizDraft, undefined);
  assert.deepEqual(kept.pages, book.pages);
  p.press('Done', '.card'); p.$('.take').click();
  assert.equal(p.$('.ask').textContent, 'What stopped?');
});
