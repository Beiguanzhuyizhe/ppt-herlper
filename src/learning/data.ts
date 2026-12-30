import dayjs from 'dayjs';
import { z } from 'zod';

const count = z.number().int().nonnegative();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const word = z.object({
  id: z.string().min(1), term: z.string(), definition: z.string(), context: z.string().default(''),
  course: z.string().default('未分类'), createdAt: z.string(), timesReviewed: count.default(0),
  quizCorrect: count.default(0), quizWrong: count.default(0),
  documentName: z.string().optional(), slidePath: z.string().optional(),
  source: z.enum(['ppt', 'manual', 'clipboard', 'ocr']).optional(),
});
const index = z.preprocess(value => typeof value === 'string' && /^[0-3]$/.test(value)
  ? Number(value) : value, z.number().int().min(0).max(3));
const quiz = z.object({
  id: z.string(), question: z.string(), options: z.array(z.string()), correctAnswer: index,
  userAnswer: index.nullable(), termId: z.string().default(''), date,
});
const session = z.object({
  date, startTime: z.string(), endTime: z.string(), durationMinutes: z.number().nonnegative(),
  durationSeconds: z.number().nonnegative().optional(),
  termsLearned: count, quizzesTaken: count.default(0), quizzesCorrect: count.default(0), course: z.string(),
});
export const legacyData = z.object({
  dictionary: z.array(word).default([]), courses: z.array(z.string()).default([]),
  sessions: z.array(session).default([]), quizHistory: z.array(quiz).default([]),
  totalXP: count.default(0), unlockedSkins: z.array(z.string()).default(['default']),
  activeSkin: z.string().default('default'),
});
export const learningSchema = legacyData.required().extend({
  additions: z.record(date, count), reviews: z.record(date, count),
});
export type DictEntry = z.infer<typeof word>;
export type QuizRecord = z.infer<typeof quiz>;
export type LearningSession = z.infer<typeof session>;
export type Learning = z.infer<typeof learningSchema>;

export const rules = { quizSize: 5, newTerm: 10, correct: 15, wrong: 5 } as const;
export const skinLevels = { red: 50, gold: 150, rainbow: 300, calico: 500, tabby: 800 };
export function growth(xp: number) {
  return {
    level: Math.floor(xp / 30) + 1,
    stage: xp < 30 ? 'baby' : xp < 90 ? 'child' : xp < 180 ? 'teen' : 'adult',
  };
}

export function reward(s: Learning, amount: number) {
  const totalXP = s.totalXP + amount;
  const skins = new Set(s.unlockedSkins);
  for (const [skin, minimum] of Object.entries(skinLevels)) if (totalXP >= minimum) skins.add(skin);
  return { totalXP, unlockedSkins: [...skins] };
}

export function coursesFor(entries: DictEntry[], existing: string[] = []) {
  return [...new Set([...existing, ...entries.map(entry => entry.course)].filter(Boolean))];
}

// Preserve the first identity for historical links. Old versions used timestamps for IDs.
function uniqueIds<T extends { id: string }>(rows: T[]) {
  const reserved = new Set(rows.map(row => row.id));
  const seen = new Set<string>();
  return rows.map(row => {
    if (!seen.has(row.id)) {
      seen.add(row.id);
      return row;
    }
    let suffix = 2;
    while (reserved.has(row.id + '-' + suffix)) suffix++;
    const id = row.id + '-' + suffix;
    reserved.add(id);
    return { ...row, id };
  });
}

export function recoverLegacy(source: Record<string, unknown>) {
  const fields: Record<string, unknown> = {};
  for (const [key, schema] of Object.entries(legacyData.shape)) {
    const field = schema.safeParse(source[key]);
    if (field.success) fields[key] = field.data;
    else if (Array.isArray(source[key])) {
      fields[key] = source[key].filter(row => schema.safeParse([row]).success);
    }
  }
  return migrateLearning(fields);
}

export function migrateLearning(input: unknown): Learning {
  const legacy = legacyData.parse(input);
  legacy.dictionary = uniqueIds(legacy.dictionary);
  legacy.quizHistory = uniqueIds(legacy.quizHistory);
  const additions: Record<string, number> = {};
  for (const entry of legacy.dictionary) {
    const day = entry.createdAt.slice(0, 10);
    if (date.safeParse(day).success) additions[day] = (additions[day] ?? 0) + 1;
  }
  return learningSchema.parse({
    ...legacy, courses: coursesFor(legacy.dictionary, legacy.courses), additions, reviews: {},
  });
}

export function summary(state: Learning, day = dayjs().format('YYYY-MM-DD')) {
  const quizzes = state.quizHistory.filter(q => q.date === day && q.userAnswer !== null);
  const seconds = state.sessions.reduce((sum, s) => s.date !== day ? sum :
    sum + (s.durationSeconds ?? s.durationMinutes * 60), 0);
  return {
    termsLearned: state.additions[day] ?? 0, reviews: state.reviews[day] ?? 0,
    quizzesCorrect: quizzes.filter(q => q.userAnswer === q.correctAnswer).length,
    quizzesTotal: quizzes.length, duration: seconds < 60 ? seconds / 60 : Math.floor(seconds / 60),
  };
}
