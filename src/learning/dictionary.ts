import dayjs from 'dayjs';
import { coursesFor, reward, type DictEntry, type Learning } from './data';

export type Submission = Pick<DictEntry, 'term' | 'course' | 'definition' | 'context' | 'source'>;
const clean = (s: string) => s.trim().replace(/\s+/g, ' ');
const key = (s: string) => clean(s).toLowerCase();

export function findTerm(entries: DictEntry[], term: string, course: string, exact = false) {
  const same = entries.filter(d => key(d.course) === key(course) && key(d.term) === key(term));
  return same.find(d => clean(d.term) === clean(term)) ?? (exact ? undefined : same[0]);
}

export function collectTerm(state: Learning, input: Submission, distinctCase = false) {
  const course = clean(input.course) || '未分类';
  const term = input.term.trim();
  if (!term || !input.definition.trim()) return { kind: 'invalid' as const };
  const existing = findTerm(state.dictionary, term, course, distinctCase);
  if (existing) {
    return { kind: clean(existing.term) === clean(term) ? 'existing' as const : 'conflict' as const, entry: existing };
  }
  const now = dayjs();
  const date = now.format('YYYY-MM-DD');
  const entry: DictEntry = {
    ...input, course, term, id: crypto.randomUUID(), createdAt: now.format('YYYY-MM-DD HH:mm'),
    timesReviewed: 0, quizCorrect: 0, quizWrong: 0,
  };
  const patch = {
    dictionary: [...state.dictionary, entry], courses: coursesFor([entry], state.courses),
    additions: { ...state.additions, [date]: (state.additions[date] ?? 0) + 1 },
    ...reward(state, 10),
  };
  return { kind: 'created' as const, entry, patch };
}

export function editEntry(state: Learning, next: DictEntry) {
  const course = clean(next.course) || '未分类';
  const term = next.term.trim();
  if (!term || !next.definition.trim() || !state.dictionary.some(d => d.id === next.id)) return;
  const others = state.dictionary.filter(d => d.id !== next.id);
  if (findTerm(others, term, course, true)) return;
  const dictionary = state.dictionary.map(d => d.id === next.id
    ? { ...d, term, course, definition: next.definition } : d);
  return { dictionary, courses: coursesFor(dictionary) };
}

export function review(state: Learning, id: string, date: string) {
  if (!state.dictionary.some(d => d.id === id)) return {};
  return {
    reviews: { ...state.reviews, [date]: (state.reviews[date] ?? 0) + 1 },
    dictionary: state.dictionary.map(d => d.id === id ? { ...d, timesReviewed: d.timesReviewed + 1 } : d),
  };
}

export function markdown(entries: DictEntry[]) {
  return entries.map(e =>
    `## ${e.term}\n- **释义**: ${e.definition}\n- **课程**: ${e.course}\n- **添加时间**: ${e.createdAt}\n`
  ).join('\n');
}
