import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answer, buildQuiz } from '../src/learning/quiz';
import { migrateLearning, summary } from '../src/learning/data';
import { entry, legacy } from './fixtures';

const question = { question: 'test', options: ['A','B','C','D'], correctIndex: 0 };
const signal = new AbortController().signal;

test('Q1 record the exact target and award once, preserving deleted and unlinked history', async () => {
  const state = migrateLearning({ ...legacy, dictionary: [entry, { ...entry, id: 'second', course: 'Other' }] });
  const { items } = await buildQuiz([entry], async target => {
    assert.equal(target.id, entry.id);
    return question;
  }, signal);
  const wrong = { ...state, ...answer(state, items[0], 2, '2026-01-01') };
  assert.equal(wrong.totalXP, 85);
  assert.equal(wrong.dictionary[0].quizWrong, 3);
  assert.equal(wrong.dictionary[1].quizWrong, 2);
  assert.equal(answer(wrong, items[0], 0, '2026-01-01'), undefined);
  const right = { ...wrong, ...answer(wrong, items[1], 0, '2026-01-02'), dictionary: [] };
  assert.equal(right.totalXP, 100);
  assert.deepEqual(right.quizHistory.map(q => q.termId), ['', entry.id, entry.id]);
  assert.equal(summary(right, '2026-01-01').quizzesCorrect, 0);
  assert.equal(summary(right, '2026-01-02').quizzesCorrect, 1);
});

test('Q2 no valid items, partial, complete, retry and cancel', async () => {
  for (const n of [0, 1, 3, 5]) {
    let i = 0;
    const result = await buildQuiz([entry], async () => i++ < n ? question : null, signal);
    assert.equal(result.items.length, n);
    assert.equal(new Set(result.items.map(q => q.id)).size, n);
  }
  const controller = new AbortController();
  await assert.rejects(buildQuiz([entry], async () => {
    controller.abort();
    return question;
  }, controller.signal));
});
