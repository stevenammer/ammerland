import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { DECKS } from '../overlay/study/decks/index.js';
import { prepareQuiz, flashcards } from '../overlay/study/decks-logic.js';

const require = createRequire(import.meta.url);
test('Brain Grower is a named offline room door with ready-made decks', () => {
  const doors = require('../overlay/ammerland/doors.js');
  const names = require('../overlay/shared/names.js')('');
  assert.deepEqual(doors.find((door) => door.app === 'study'), { app: 'study', thing: 'study', href: '/study/index.html', name: 'study' });
  assert.equal(names.study, 'Brain Grower');
  assert.equal(DECKS.length, 6);
  for (const deck of DECKS) {
    assert.ok(flashcards(deck).length >= 3);
    for (const question of prepareQuiz(deck)) assert.equal(question.choices[question.answer], question.why);
  }
});
