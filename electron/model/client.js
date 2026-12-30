const providers = {
  deepseek: ['https://api.deepseek.com', 'deepseek-chat'],
  qwen: ['https://dashscope.aliyuncs.com/compatible-mode', 'qwen-plus'],
  openai: ['https://api.openai.com', 'gpt-4o-mini'],
};

function resolveModel({ provider, baseUrl, model }) {
  const [origin, name] = providers[provider] || providers.deepseek;
  const base = (baseUrl?.trim() || origin).replace(/\/+$/, '');
  const url = /\/chat\/completions$/i.test(base) ? base
    : base + (/\/v1$/i.test(base) ? '' : '/v1') + '/chat/completions';
  return { url, model: model?.trim() || name };
}

const failure = (code, error) => ({ success: false, code, error });
function createClient(request = fetch, timeout = 45000) {
  const pending = new Map();
  async function call(params) {
    const { id, messages, apiKey } = params;
    if (!id || pending.has(id) || !apiKey?.trim() || !Array.isArray(messages)) {
      return failure('config', '请检查模型和 API Key 设置');
    }
    const controller = new AbortController();
    pending.set(id, controller);
    const timer = setTimeout(() => controller.abort('timeout'), timeout);
    const { signal } = controller;
    try {
      const { url, model } = resolveModel(params);
      const response = await request(url, {
        method: 'POST', signal,
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiKey.trim() },
        body: JSON.stringify({ model, messages, temperature: 0.7, max_tokens: 2000 }),
      });
      signal.throwIfAborted();
      if (response.status === 429) return failure('limit', '请求过于频繁（429），请稍后重试');
      if (!response.ok) return failure('http', '模型服务返回错误（HTTP ' + response.status + '）');
      const text = await response.text();
      signal.throwIfAborted();
      let data;
      try { data = JSON.parse(text); }
      catch { return failure('format', '模型服务没有返回有效 JSON'); }
      const content = data?.choices?.[0]?.message?.content;
      return typeof content === 'string' && content.trim()
        ? { success: true, content: content.trim() } : failure('empty', '模型未返回有效内容，请重试');
    } catch {
      if (signal.reason === 'timeout') return failure('timeout', '请求超时，请稍后重试');
      if (signal.aborted) return failure('cancelled', '已取消请求');
      return failure('network', '无法连接到模型服务，请检查地址和网络');
    } finally {
      clearTimeout(timer);
      pending.delete(id);
    }
  }
  return {
    call,
    cancel(id) { pending.get(id)?.abort(); },
    stop() { for (const controller of pending.values()) controller.abort(); },
  };
}
module.exports = { createClient, resolveModel };
