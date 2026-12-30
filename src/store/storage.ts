import { z } from 'zod';
import { legacyData, learningSchema, migrateLearning, type Learning } from '../learning/data';

const config = z.object({
  apiKey: z.string().default(''), apiBaseUrl: z.string().default(''),
  apiProvider: z.string().default('deepseek'), modelName: z.string().default('deepseek-chat'),
  personality: z.string().default('academic'), hoverDelay: z.number().default(500),
  clipboardMode: z.boolean().default(false), ocrMode: z.boolean().default(false),
  previousModes: z.object({ clipboard: z.boolean(), ocr: z.boolean() }).optional(),
  sidebarCollapsed: z.boolean().default(false),
});
export const defaults = config.parse({});
export type Settings = z.infer<typeof config>;
export const keys = {
  old: 'ppt-helper-storage', learning: 'ppt-helper-learning-v2', settings: 'ppt-helper-settings-v2',
  stage: 'ppt-helper-migration-stage',
};
type Disk = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const versioned = z.object({ version: z.literal(2), state: learningSchema });

export function encodeLearning(data: Learning) {
  // Explicit allowlist excludes credentials, model settings, UI state and Zustand actions.
  return JSON.stringify({ version: 2, state: learningSchema.parse(data) });
}
export function encodeSettings(settings: Settings) {
  return JSON.stringify(config.parse(settings));
}

// For local downgrade only. Never export this snapshot as a learning backup.
export function rollbackSnapshot(profile: Learning & Settings) {
  const state = { ...legacyData.parse(profile), ...config.parse(profile) };
  return JSON.stringify({ version: 0, state });
}

export function loadProfile(disk: Disk) {
  const current = disk.getItem(keys.learning);
  if (current !== null) {
    const preferences = disk.getItem(keys.settings);
    if (preferences === null) throw new Error('缺少配置快照');
    return { ...versioned.parse(JSON.parse(current)).state, ...config.parse(JSON.parse(preferences)) };
  }

  // The original profile remains the rollback copy. Only the last write activates v2.
  const original = disk.getItem(keys.old);
  const source = original === null ? {} : z.object({
    state: z.record(z.string(), z.unknown()), version: z.literal(0).optional(),
  }).parse(JSON.parse(original)).state;
  const data = migrateLearning(source);
  // Legacy clipboard monitoring defaulted to on. Require explicit consent after upgrade.
  const settings = config.parse({
    ...source, clipboardMode: false, ocrMode: false,
    previousModes: original ? { clipboard: source.clipboardMode === true, ocr: source.ocrMode === true } : undefined,
  });
  const encoded = encodeLearning(data);
  try {
    disk.setItem(keys.stage, encoded);
    const verified = versioned.parse(JSON.parse(disk.getItem(keys.stage) ?? 'null'));
    if (encodeLearning(verified.state) !== encoded) throw new Error('学习记录校验失败');
    disk.setItem(keys.settings, encodeSettings(settings));
    if (disk.getItem(keys.settings) !== encodeSettings(settings)) throw new Error('设置校验失败');
    disk.removeItem(keys.stage);
    disk.setItem(keys.learning, encoded);
    return { ...verified.state, ...settings };
  } catch {
    disk.removeItem(keys.stage);
    // Keep the original readable. No further writes are allowed in this session.
    return { ...data, ...settings, storageError: '迁移未完成，已保留原记录。当前只在内存中使用，请导出备份，释放空间后重启。' };
  }
}
