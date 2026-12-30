import { parseQuestion } from '../learning/question';
declare global {
  interface Window {
    electronAPI: {
      apiCall: (params: {
        messages: { role: string; content: string }[];
        apiKey: string;
        provider: string;
        model: string;
        baseUrl?: string;
      }) => Promise<{ success: boolean; data?: any; error?: string }>;
      getCursorPos: () => Promise<{ x: number; y: number }>;
      setHoverMode: (active: boolean) => Promise<boolean>;
      showPopup: (data: { text: string; position?: { x: number; y: number } }) => Promise<boolean>;
      onClipboardText: (callback: (data: { text: string; position: { x: number; y: number } }) => void) => () => void;
      onHoverModeChanged: (callback: (active: boolean) => void) => () => void;
      showSystemPopup: (data: { term: string; contentHtml: string; apiConfig: { apiKey: string; provider: string; model: string; baseUrl: string } }) => Promise<boolean>;
      takeScreenshot: () => Promise<{
        dataUrl?: string;
        displayBounds?: { x: number; y: number; width: number; height: number };
        cursorPos?: { x: number; y: number };
        error?: string;
      }>;
      startOcr: () => Promise<boolean>;
      stopOcr: () => Promise<boolean>;
      onAddDictEntry: (cb: (data: { term: string; definition: string }) => void) => () => void;
      onOcrWord: (callback: (data: { text: string; position: { x: number; y: number } }) => void) => () => void;
    };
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
  baseUrl?: string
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

  const result = await window.electronAPI.apiCall({
    messages,
    apiKey,
    provider,
    model,
    baseUrl,
  });

  if (result.success && result.data?.choices?.[0]?.message?.content) {
    return result.data.choices[0].message.content;
  }
  throw new Error(result.error || 'API 调用失败');
}

export async function askFollowUp(
  question: string,
  term: string,
  history: { role: string; content: string }[],
  apiKey: string,
  provider: string,
  model: string,
  baseUrl?: string
): Promise<string> {
  const messages = [
    {
      role: 'system',
      content:
        '你是一个学习助手。之前已经在解释概念"' + term + '"，现在用户有后续问题，请针对性地回答。回答控制在300字以内。',
    },
    ...history.slice(-6),
    { role: 'user', content: question },
  ];

  const result = await window.electronAPI.apiCall({
    messages,
    apiKey,
    provider,
    model,
    baseUrl,
  });

  if (result.success && result.data?.choices?.[0]?.message?.content) {
    return result.data.choices[0].message.content;
  }
  throw new Error(result.error || 'API 调用失败');
}

export async function generateQuiz(
  terms: string[],
  apiKey: string,
  provider: string,
  model: string,
  baseUrl?: string
): Promise<{ question: string; options: string[]; correctIndex: number } | null> {
  const termsList = terms.join('、');
  const messages = [
    {
      role: 'system',
      content:
        '你是一个出题助手。根据给定的术语列表，出一道选择题。只输出JSON格式，不要其他文字：{"question": "题目", "options": ["选项A", "选项B", "选项C", "选项D"], "correctIndex": 0}',
    },
    {
      role: 'user',
      content: `请根据以下术语出一道选择题：${termsList}`,
    },
  ];

  const result = await window.electronAPI.apiCall({
    messages,
    apiKey,
    provider,
    model,
    baseUrl,
  });

  if (result.success && result.data?.choices?.[0]?.message?.content) {
    return parseQuestion(result.data.choices[0].message.content);
  }
  return null;
}
