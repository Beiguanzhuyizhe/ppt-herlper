import type { Modes } from '../shared/contracts';
import { answer, type Item } from '../learning/quiz';
import { create } from 'zustand';
import dayjs from 'dayjs';
import { coursesFor, migrateLearning, type DictEntry, type Learning,
  type LearningSession } from '../learning/data';
import { collectTerm, editEntry, review, type Submission } from '../learning/dictionary';
import { defaults, encodeLearning, encodeSettings, keys, loadProfile, type Settings } from './storage';

export type { DictEntry, LearningSession, QuizRecord } from '../learning/data';
interface State extends Learning, Settings {
  storageError?: string;
  setApiKey(value: string): void;
  setApiProvider(value: string): void;
  setApiBaseUrl(value: string): void;
  setModelName(value: string): void;
  setPersonality(value: string): void;
  setDesktopCourse(value: string): void;
  setHoverDelay(value: number): void;
  revision: number;
  modeError?: string;
  receiveModes(value: Modes): void;
  setSidebarCollapsed(value: boolean): void;
  setActiveSkin(value: string): void;
  addDictEntry(entry: Submission, distinctCase?: boolean): ReturnType<typeof collectTerm>['kind'];
  reviewTerm(id: string): void;
  removeDictEntry(id: string): void;
  edit(entry: DictEntry): boolean;
  submit(item: Item, selected: number): boolean;
  addSession(session: LearningSession): void;
}

function initialProfile() {
  if (typeof window === 'undefined') return { ...migrateLearning({}), ...defaults };
  try {
    return loadProfile(window.localStorage);
  } catch {
    return {
      ...migrateLearning({}), ...defaults,
      storageError: '无法读取本地记录，原数据未被覆盖。当前修改仅在内存中有效，请检查存储或恢复备份。',
    };
  }
}

export const useStore = create<State>((set, get) => ({
  ...initialProfile(),
  setApiKey: apiKey => set({ apiKey }),
  setApiProvider: apiProvider => set({ apiProvider }),
  setApiBaseUrl: apiBaseUrl => set({ apiBaseUrl }),
  setModelName: modelName => set({ modelName }),
  setPersonality: personality => set({ personality }),
  setDesktopCourse: desktopCourse => set({ desktopCourse }),
  setHoverDelay: hoverDelay => set({ hoverDelay }),
  revision: -1, clipboardMode: false, ocrMode: false,
  receiveModes({ clipboard, ocr, revision, error }) {
    if (revision <= get().revision) return;
    set({
      revision, clipboardMode: clipboard, ocrMode: ocr, modeError: error,
      previousModes: revision ? { clipboard, ocr } : get().previousModes,
    });
  },
  setSidebarCollapsed: sidebarCollapsed => set({ sidebarCollapsed }),
  setActiveSkin: activeSkin => {
    if (get().unlockedSkins.includes(activeSkin)) set({ activeSkin });
  },
  addDictEntry(input, distinct) {
    const result = collectTerm(get(), input, distinct);
    if (result.kind === 'created') set(result.patch);
    return result.kind;
  },
  reviewTerm: id => set(review(get(), id, dayjs().format('YYYY-MM-DD'))),
  removeDictEntry: id => {
    const dictionary = get().dictionary.filter(d => d.id !== id);
    set({ dictionary, courses: coursesFor(dictionary) });
  },
  edit(entry) {
    const patch = editEntry(get(), entry);
    if (patch) set(patch);
    return !!patch;
  },
  submit(item, selected) {
    const patch = answer(get(), item, selected, dayjs().format('YYYY-MM-DD'));
    if (patch) set(patch);
    return !!patch;
  },
  addSession: session => set(s => ({ sessions: [...s.sessions, session] })),
}));

const dataKeys = Object.keys(migrateLearning({})) as (keyof Learning)[];
useStore.subscribe((state, before) => {
  if (typeof window === 'undefined' || state.storageError) return;
  try {
    if (dataKeys.some(k => before[k] !== state[k])) localStorage.setItem(keys.learning, encodeLearning(state));
    const settings = encodeSettings(state);
    if (settings !== encodeSettings(before)) localStorage.setItem(keys.settings, settings);
  } catch {
    useStore.setState({ storageError: '本地写入失败，后续修改只在内存中有效。请先导出学习备份，再释放空间并重启。' });
  }
});
