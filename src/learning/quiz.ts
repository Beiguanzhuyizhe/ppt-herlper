import { reward, rules, type DictEntry, type Learning, type QuizRecord } from './data';
import type { Question } from './question';

export type Item = Question & { id: string; termId: string; selectedIndex: number | null; answered: boolean };
type Generate = (entry: DictEntry, others: string[], signal: AbortSignal) => Promise<Question | null>;

export async function buildQuiz(entries: DictEntry[], generate: Generate, signal: AbortSignal) {
  const items: Item[] = [];
  const pool = [...entries];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i+1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  let error = '';
  for (let i = 0; pool.length && i < rules.quizSize; i++) {
    signal.throwIfAborted();
    const entry = pool[i % pool.length];
    const others = pool.filter(e => e.term !== entry.term).slice(0, 3).map(e => e.term);
    try {
      const result = await generate(entry, others, signal);
      signal.throwIfAborted();
      if (result) items.push({ ...result, id: crypto.randomUUID(), termId: entry.id,
        selectedIndex: null, answered: false });
      else error = '模型返回的题目格式不正确';
    } catch (err) {
      signal.throwIfAborted();
      error = (err as Error).message;
      break;
    }
  }
  return { items, error };
}

export function answer(state: Learning, item: Item, selected: number, date: string) {
  if (item.answered || !Number.isInteger(selected) || selected < 0 || selected >= item.options.length ||
      state.quizHistory.some(q => q.id === item.id)) return;
  const { id, termId, question, options, correctIndex } = item;
  const record: QuizRecord = { id, termId, date, question, options, correctAnswer: correctIndex, userAnswer: selected };
  const correct = correctIndex === selected;
  const field = correct ? 'quizCorrect' : 'quizWrong';
  return {
    dictionary: state.dictionary.map(entry => entry.id === termId ? { ...entry, [field]: entry[field] + 1 } : entry),
    quizHistory: [...state.quizHistory, record],
    ...reward(state, correct ? rules.correct : rules.wrong),
  };
}
