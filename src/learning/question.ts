export interface Question {
  question: string;
  options: string[];
  correctIndex: number;
}

export function parseQuestion(content: string): Question | null {
  try {
    const value = JSON.parse(content.trim().replace(/^\`\`\`(?:json)?\s*/i, '').replace(/\s*\`\`\`$/, ''));
    if (typeof value?.question !== 'string' || !value.question.trim()) return null;
    if (!Array.isArray(value.options) || value.options.length !== 4) return null;
    const options = value.options.map((x: unknown) => typeof x === 'string' ? x.trim() : '');
    if (options.includes('') || new Set(options).size !== 4) return null;
    const correctIndex = value.correctIndex;
    if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) return null;
    return { question: value.question.trim(), options, correctIndex };
  } catch {
    return null;
  }
}
