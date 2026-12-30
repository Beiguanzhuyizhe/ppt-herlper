import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import dayjs from 'dayjs';

export interface DictEntry {
  id: string;
  term: string;
  definition: string;
  context: string;
  course: string;
  createdAt: string;
  timesReviewed: number;
  quizCorrect: number;
  quizWrong: number;
}

export interface QuizRecord {
  id: string;
  question: string;
  options: string[];
  correctAnswer: number;
  userAnswer: number | null;
  termId: string;
  date: string;
}

export interface LearningSession {
  date: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  termsLearned: number;
  quizzesTaken: number;
  quizzesCorrect: number;
  course: string;
}

interface AppState {
  // Settings
  apiKey: string;
  apiProvider: string;
  apiBaseUrl: string;
  modelName: string;
  personality: string;
  hoverDelay: number;
  hoverModeEnabled: boolean;
  clipboardMode: boolean;
  ocrMode: boolean;

  // Dictionary
  dictionary: DictEntry[];
  courses: string[];

  // Quiz
  quizHistory: QuizRecord[];
  dailyQuizCount: number;

  // Learning
  sessions: LearningSession[];

  // Cat
  totalXP: number;
  unlockedSkins: string[];
  activeSkin: string;

  // UI
  sidebarCollapsed: boolean;

  // Actions
  setApiKey: (key: string) => void;
  setApiProvider: (p: string) => void;
  setApiBaseUrl: (url: string) => void;
  setModelName: (name: string) => void;
  setPersonality: (p: string) => void;
  setHoverDelay: (d: number) => void;
  setHoverMode: (v: boolean) => void;
  setClipboardMode: (v: boolean) => void;
  setOcrMode: (v: boolean) => void;
  setSidebarCollapsed: (v: boolean) => void;

  addDictEntry: (entry: DictEntry) => void;
  removeDictEntry: (id: string) => void;
  updateDictEntry: (id: string, data: Partial<DictEntry>) => void;
  addCourse: (name: string) => void;

  addQuizRecord: (record: QuizRecord) => void;
  addSession: (session: LearningSession) => void;

  addXP: (amount: number) => void;
  unlockSkin: (skinId: string) => void;
  setActiveSkin: (id: string) => void;

  getTodayStats: () => { termsLearned: number; quizzesCorrect: number; quizzesTotal: number; duration: number };
  getCatLevel: () => number;
  getCatStage: () => string;
}

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
      apiKey: '',
      apiProvider: 'deepseek',
      apiBaseUrl: '',
      modelName: 'deepseek-chat',
      personality: 'academic',
      hoverDelay: 500,
      hoverModeEnabled: false,
      clipboardMode: true,
      ocrMode: false,
      dictionary: [],
      courses: [],
      quizHistory: [],
      dailyQuizCount: 0,
      sessions: [],
      totalXP: 0,
      unlockedSkins: ['default'],
      activeSkin: 'default',
      sidebarCollapsed: false,

      setApiKey: (k) => set({ apiKey: k }),
      setApiProvider: (p) => set({ apiProvider: p }),
      setApiBaseUrl: (u) => set({ apiBaseUrl: u }),
      setModelName: (n) => set({ modelName: n }),
      setPersonality: (p) => set({ personality: p }),
      setHoverDelay: (d) => set({ hoverDelay: d }),
      setHoverMode: (v) => set({ hoverModeEnabled: v }),
      setClipboardMode: (v) => set({ clipboardMode: v }),
      setOcrMode: (v) => set({ ocrMode: v }),
      setSidebarCollapsed: (v) => set({ sidebarCollapsed: v }),

      addDictEntry: (entry) => set((s) => ({
        dictionary: s.dictionary.some(d => d.course === entry.course && d.term === entry.term) ? s.dictionary : [...s.dictionary, entry],
      })),
      removeDictEntry: (id) => set((s) => ({
        dictionary: s.dictionary.filter((e) => e.id !== id),
      })),
      updateDictEntry: (id, data) => set((s) => ({
        dictionary: s.dictionary.map((e) => (e.id === id ? { ...e, ...data } : e)),
      })),
      addCourse: (name) => set((s) => ({
        courses: s.courses.includes(name) ? s.courses : [...s.courses, name],
      })),

      addQuizRecord: (record) => set((s) => ({
        quizHistory: [...s.quizHistory, record],
        dailyQuizCount: s.dailyQuizCount + 1,
      })),
      addSession: (session) => set((s) => ({
        sessions: [...s.sessions, session],
      })),

      addXP: (amount) => set((s) => {
        const newXP = s.totalXP + amount;
        const newSkins = [...s.unlockedSkins];
        if (newXP >= 50 && !newSkins.includes('red')) newSkins.push('red');
        if (newXP >= 150 && !newSkins.includes('gold')) newSkins.push('gold');
        if (newXP >= 300 && !newSkins.includes('rainbow')) newSkins.push('rainbow');
        if (newXP >= 500 && !newSkins.includes('calico')) newSkins.push('calico');
        if (newXP >= 800 && !newSkins.includes('tabby')) newSkins.push('tabby');
        return { totalXP: newXP, unlockedSkins: newSkins };
      }),
      unlockSkin: (skinId) => set((s) => ({
        unlockedSkins: s.unlockedSkins.includes(skinId) ? s.unlockedSkins : [...s.unlockedSkins, skinId],
      })),
      setActiveSkin: (id) => set({ activeSkin: id }),

      getTodayStats: () => {
        const today = dayjs().format('YYYY-MM-DD');
        const todaySessions = get().sessions.filter((s) => s.date === today);
        const todayQuiz = get().quizHistory.filter((q) => q.date === today);
        // Count dictionary entries added today (covers PPT, clipboard, OCR, manual)
        const todayDictCount = get().dictionary.filter((d) =>
          d.createdAt.startsWith(today)
        ).length;
        return {
          // Use dict count as authoritative — ALL learning paths add to dictionary
          termsLearned: todayDictCount,
          quizzesCorrect: todayQuiz.filter((q) => q.userAnswer === q.correctAnswer).length,
          quizzesTotal: todayQuiz.filter((q) => q.userAnswer !== null).length,
          duration: todaySessions.reduce((a, s) => a + s.durationMinutes, 0),
        };
      },

      getCatLevel: () => Math.floor(get().totalXP / 30) + 1,

      getCatStage: () => {
        const xp = get().totalXP;
        if (xp < 30) return 'baby';
        if (xp < 90) return 'child';
        if (xp < 180) return 'teen';
        return 'adult';
      },
    }),
    { name: 'ppt-helper-storage' }
  )
);
