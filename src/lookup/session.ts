import { askFollowUp, explainTerm } from '../services/api';
import { findTerm } from '../learning/dictionary';
import { useStore } from '../store/useStore';
import type { Action, Lookup } from '../shared/contracts';

type Input = Pick<Lookup, 'source' | 'term' | 'course' | 'context' | 'page' | 'position'>;

export function createSession(publish: (value?: Lookup) => void) {
  let active: Lookup | undefined;
  let controller: AbortController | undefined;

  function update(patch: Partial<Lookup>) {
    if (!active) return;
    active = { ...active, ...patch };
    publish(active);
  }
  function close() {
    controller?.abort();
    controller = undefined;
    active = undefined;
    publish();
  }
  function collect() {
    if (!active || active.loading || active.saved || !active.history[0]) return;
    const { term, course, context, source } = active;
    const result = useStore.getState().addDictEntry({
      term, course, context, source, definition: active.history[0].content,
    });
    if (result !== 'invalid') update({ saved: true });
    return result;
  }

  async function start(input: Input) {
    controller?.abort();
    controller = new AbortController();
    const { signal } = controller;
    active = { ...input, id: crypto.randomUUID(), history: [], saved: false, loading: true };
    const { dictionary, reviewTerm, apiKey, apiProvider, modelName, personality, apiBaseUrl } = useStore.getState();
    const cached = findTerm(dictionary, input.term, input.course);
    if (cached) {
      reviewTerm(cached.id);
      update({ history: [{ role: 'assistant', content: cached.definition }], loading: false, saved: true });
      return;
    }
    publish(active);
    try {
      if (!apiKey.trim()) throw new Error('请先在设置中配置 API Key');
      const content = await explainTerm(input.term, input.context, apiKey, apiProvider, modelName,
        personality, apiBaseUrl, signal);
      if (signal.aborted) return;
      update({ history: [{ role: 'assistant', content }], loading: false });
      if (input.source === 'ppt') return collect();
    } catch (err) {
      if (!signal.aborted) update({ loading: false, error: (err as Error).message });
    }
  }

  async function act(action: Action) {
    if (!active || action.id !== active.id || !controller) return;
    if (action.kind === 'close') return close();
    if (action.kind === 'collect') return collect();
    const question = action.question?.trim();
    if (action.kind !== 'ask' || active.loading || !active.history.length || !question) return;
    const { signal } = controller;
    const { history, term } = active;
    const { apiKey, apiProvider, modelName, apiBaseUrl } = useStore.getState();
    update({ loading: true, error: undefined });
    try {
      const reply = await askFollowUp(question, term, history, apiKey, apiProvider, modelName, apiBaseUrl, signal);
      if (!signal.aborted) update({ loading: false, history: [
        history[0], ...history.slice(1).slice(-4),
        { role: 'user', content: question }, { role: 'assistant', content: reply },
      ] });
    } catch (err) {
      if (!signal.aborted) update({ loading: false, error: (err as Error).message });
    }
  }
  return { start, close, act, current: () => active };
}
