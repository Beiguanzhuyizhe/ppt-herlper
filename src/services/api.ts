import type { DictEntry } from '../learning/data';
import { parseQuestion } from '../learning/question';
import type { Message, ModelRequest } from '../shared/contracts';

async function call(params: Omit<ModelRequest, 'id'>, signal?: AbortSignal) {
  signal?.throwIfAborted();
  if (!window.electronAPI?.apiCall) throw new Error('请使用桌面应用连接模型服务');
  const id = crypto.randomUUID();
  const cancel = () => { void window.electronAPI.cancelCall(id).catch(() => {}); };
  signal?.addEventListener('abort', cancel, { once: true });
  try {
    const result = await window.electronAPI.apiCall({ ...params, id });
    signal?.throwIfAborted();
    if (!result.success) throw new Error(result.error);
    return result.content;
  } finally {
    signal?.removeEventListener('abort', cancel);
  }
}

const SYSTEM_PROMPTS: Record<string, string> = {
  academic:
    '你是一个严谨的学术助手。请用精确的定义、学术化的语言解释概念。使用专业术语，措辞严谨，必要时给出公式或引用。回答控制在200字以内。',
  metaphor:
    '你是一个擅长用比喻的助手。请用生动的类比、生活化的例子来解释概念，让初学者也能轻松理解。回答控制在200字以内。',
  concise:
    '你是一个简明扼要的助手。请用一两句话概括概念的核心含义，直击要点，不超过100字。',
  socratic:
    '你是一个苏格拉底式的导师。不要直接给出答案，而是通过反问和引导来帮助学生自己发现和理解概念。先问一个问题，引导学生思考。',
};

export async function explainTerm(
  term: string,
  context: string,
  apiKey: string,
  provider: string,
  model: string,
  personality: string,
  baseUrl?: string,
  signal?: AbortSignal
): Promise<string> {
  const sysPrompt = SYSTEM_PROMPTS[personality] || SYSTEM_PROMPTS.academic;

  const messages = [
    { role: 'system', content: sysPrompt },
    {
      role: 'user',
      content: context
        ? `请解释以下概念"${term}"。上下文（当前PPT内容）：\n"""\n${context}\n"""`
        : `请解释以下概念"${term}"。`,
    },
  ];

  return call({ messages, apiKey, provider, model, baseUrl }, signal);
}

export async function askFollowUp(
  question: string,
  term: string,
  history: Message[],
  apiKey: string,
  provider: string,
  model: string,
  baseUrl?: string,
  signal?: AbortSignal
): Promise<string> {
  const messages = [
    {
      role: 'system',
      content:
        '你是一个学习助手。之前已经在解释概念"' + term + '"，现在用户有后续问题，请针对性地回答。回答控制在300字以内。',
    },
    ...history.slice(0, 1),
    ...history.slice(1).slice(-6),
    { role: 'user', content: question },
  ];

  return call({ messages, apiKey, provider, model, baseUrl }, signal);
}

export async function generateQuiz(
  target: DictEntry,
  terms: string[],
  apiKey: string,
  provider: string,
  model: string,
  baseUrl?: string,
  signal?: AbortSignal
): Promise<{ question: string; options: string[]; correctIndex: number } | null> {
  const termsList = terms.join('、');
  const messages = [
    {
      role: 'system',
      content:
        '你是一个出题助手。只考查指定的目标词，依据其课程与释义出一道选择题。只输出JSON格式，不要其他文字：{"question": "题目", "options": ["选项A", "选项B", "选项C", "选项D"], "correctIndex": 0}',
    },
    {
      role: 'user',
      content: `目标词「${target.term}」\n课程「${target.course}」\n释义「${target.definition}」\n可选干扰词「${termsList}」`,
    },
  ];

  return parseQuestion(await call({ messages, apiKey, provider, model, baseUrl }, signal));
}
