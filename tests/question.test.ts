import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseQuestion } from '../src/learning/question';

test('Q2 accepts only four distinct answers and a valid integer index', () => {
  const question = { question: 'Choose', options: ['A', 'B', 'C', 'D'], correctIndex: 0 };
  assert.deepEqual(parseQuestion('```json\n' + JSON.stringify(question) + '\n```'), question);
  for (const change of [{ options: undefined }, { options: ['A', 'A ', 'C', 'D'] }, { options: ['A', '', 'C', 'D'] },
    { correctIndex: 8 }, { correctIndex: 0.5 }, { question: '  ' }]) {
    assert.equal(parseQuestion(JSON.stringify({ ...question, ...change })), null);
  }
  assert.equal(parseQuestion('bad JSON'), null);
});
