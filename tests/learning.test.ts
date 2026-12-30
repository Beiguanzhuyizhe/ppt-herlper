import { test } from 'node:test';
import assert from 'node:assert/strict';
import { entry, legacy } from './fixtures';
import { growth, migrateLearning, reward, summary } from '../src/learning/data';
import { collectTerm, editEntry, markdown, review } from '../src/learning/dictionary';
import { readingSegments } from '../src/learning/sessions';
import { encodeLearning, keys, loadProfile, rollbackSnapshot } from '../src/store/storage';

function memory() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    removeItem: (k: string) => { map.delete(k); },
  };
}
const old = JSON.stringify({ version: 0, state: { ...legacy, courses: [], apiKey: 'test-only' } });

test('old profile survives repeated loads and rollback, export excludes settings', () => {
  const disk = memory();
  disk.setItem(keys.old, old);
  const s = loadProfile(disk);
  assert.deepEqual(loadProfile(disk), s);
  assert.deepEqual(s.courses, ['Saved']);
  assert.equal(s.activeSkin, 'red');
  assert.deepEqual(s.unlockedSkins, ['default', 'red']);
  assert.equal(s.totalXP, 80);
  assert.equal(s.quizHistory[0].termId, '');
  assert.equal(s.apiKey, 'test-only');
  assert.equal(s.clipboardMode, false);
  assert.doesNotMatch(encodeLearning(s), /test-only|apiKey|apiProvider/);
  assert.equal(disk.getItem(keys.old), old);
  const delta = { ...s, ...reward(s, 10) };
  const reverted = JSON.parse(rollbackSnapshot(delta));
  assert.equal(reverted.state.totalXP, 90);
  assert.deepEqual(migrateLearning(reverted.state).dictionary, s.dictionary);
  assert.equal(reverted.version, 0);
});

test('failed or malformed writes never replace the legacy snapshot', () => {
  for (const key of [keys.stage, keys.settings, keys.learning]) {
    const disk = memory();
    disk.setItem(keys.old, old);
    const data = loadProfile({ ...disk, setItem(k, v) {
      if (k === key) throw new Error('full');
      disk.setItem(k, v);
    } });
    assert.ok('storageError' in data);
    assert.equal(data.totalXP, 80);
    assert.equal(disk.getItem(keys.learning), null);
    assert.equal(disk.getItem(keys.old), old);
    assert.equal(disk.getItem(keys.stage), null);
    assert.equal(loadProfile(disk).totalXP, 80);
  }
  const disk = memory();
  disk.setItem(keys.old, '{');
  assert.throws(() => loadProfile(disk));
  assert.equal(disk.getItem(keys.learning), null);
});

test('L5/L6 duplicates, case conflict, review, edit and cross-course collection preserve identity', () => {
  const s = migrateLearning(legacy);
  assert.equal(collectTerm(s, { ...entry, term: ' Alpha ' }).kind, 'existing');
  assert.equal(collectTerm(s, { ...entry, term: 'alpha' }).kind, 'conflict');
  assert.equal(collectTerm(s, { ...entry, term: 'alpha' }, true).kind, 'created');
  const other = collectTerm(s, { ...entry, course: 'New' });
  assert.equal(other.kind, 'created');
  assert.equal(other.patch.totalXP, 90);
  assert.deepEqual(other.patch.courses, ['Saved', 'New']);
  assert.deepEqual(other.patch.dictionary[0], entry);
  const patch = editEntry(s, { ...entry, term: 'Renamed', quizWrong: 0 })!;
  assert.deepEqual(patch.dictionary[0], { ...entry, term: 'Renamed' });
  assert.match(markdown(patch.dictionary), /Renamed[\s\S]*original/);
  const reviewed = { ...s, ...review(s, entry.id, '2026-12-31') };
  assert.equal(summary(reviewed, '2026-12-31').reviews, 1);
  assert.equal(reviewed.dictionary[0].timesReviewed, 9);
  assert.equal(reviewed.totalXP, 80);
});

test('L3/L4 seconds accumulate across page changes and split at local midnight', () => {
  const t = new Date(2025, 0, 2).getTime();
  const sessions = readingSegments('Saved', t - 15000, t + 10000, [t-100, t-10, t]);
  assert.deepEqual(sessions.map(s => s.termsLearned), [2, 1]);
  assert.deepEqual(sessions.map(s => s.durationSeconds), [15, 10]);
  const data = migrateLearning({ sessions });
  assert.equal(summary(data, '2025-01-01').duration, 0.25);
  assert.equal(summary(data, '2025-01-02').duration, 1/6);
});

test('level, stage and skin boundaries', () => {
  assert.deepEqual([29, 30, 90, 180].map(n => growth(n).stage), ['baby','child','teen','adult']);
  assert.equal(growth(30).level, 2);
  for (const [i, xp] of [50, 150, 300, 500, 800].entries()) {
    assert.equal(reward(migrateLearning({}), xp - 1).unlockedSkins.length, i + 1);
    assert.equal(reward(migrateLearning({}), xp).unlockedSkins.length, i + 2);
  }
});

test('old numeric strings, duplicate timestamps, malformed data and broken v2 settings', () => {
  const disk = memory();
  const original = { ...legacy, dictionary: [entry, { ...entry, term: 'Beta' }],
    quizHistory: [{ ...legacy.quizHistory[0], correctAnswer: '0' }] };
  disk.setItem(keys.old, JSON.stringify({ state: original }));
  const loaded = loadProfile(disk);
  assert.equal(loaded.quizHistory[0].correctAnswer, 0);
  assert.equal(new Set(loaded.dictionary.map(e => e.id)).size, 2);
  disk.setItem(keys.learning, encodeLearning({ ...loaded, totalXP: 150 }));
  disk.setItem(keys.settings, '{');
  assert.equal(loadProfile(disk).totalXP, 150);
  assert.ok('storageError' in loadProfile(disk));
  disk.setItem(keys.learning, '{');
  assert.equal(loadProfile(disk).totalXP, 80);
  assert.ok('storageError' in loadProfile(disk));
  assert.equal(disk.getItem(keys.learning), '{');
  disk.removeItem(keys.learning);
  disk.setItem(keys.old, JSON.stringify({ state: { ...legacy, quizHistory: [...legacy.quizHistory, {}] } }));
  const recovered = loadProfile(disk);
  assert.equal(recovered.quizHistory.length, 1);
  assert.deepEqual(recovered.dictionary, legacy.dictionary);
  assert.equal(recovered.totalXP, 80);
  assert.ok('storageError' in recovered);
  assert.equal(disk.getItem(keys.learning), null);
});

test('downgrade a copy with added entries, answers, times and skin, keep v2 increments', () => {
  const disk = memory();
  disk.setItem(keys.old, old);
  const original = loadProfile(disk);
  const created = collectTerm(original, { ...entry, term: 'Beta' });
  assert.equal(created.kind, 'created');
  const extra = { ...original, ...created.patch, ...reward(original, 70), activeSkin: 'gold',
    sessions: readingSegments('Saved', 100000, 105000, [100100]),
    quizHistory: [...original.quizHistory, { ...original.quizHistory[0], termId: created.entry.id, id: 'later' }],
    reviews: { '2026-01-01': 3 } };
  const copy = memory();
  copy.setItem(keys.old, rollbackSnapshot(extra));
  const restored = loadProfile(copy);
  for (const k of ['dictionary','totalXP','sessions','quizHistory','activeSkin','unlockedSkins','apiKey'] as const) {
    assert.deepEqual(restored[k], extra[k]);
  }
  assert.deepEqual(JSON.parse(encodeLearning(extra)).state.reviews, extra.reviews);
  assert.equal(disk.getItem(keys.old), old);
});
