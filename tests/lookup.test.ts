import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSession } from '../src/lookup/session';
import { useStore } from '../src/store/useStore';
import type { ModelRequest, ModelResult } from '../src/shared/contracts';

const pending: { request: ModelRequest; resolve: (result: ModelResult) => void }[] = [];
const api = {
  apiCall: (request: ModelRequest) => new Promise<ModelResult>(resolve => pending.push({ request, resolve })),
  cancelCall: async () => {},
};
const target = { course: 'Echo', source: 'ppt' as const, context: 'Echo Foxtrot',
  documentName: 'deck.pptx', slidePath: 'slide1.xml', term: 'Echo', position: { x: 0, y: 0 } };
const ok = (content: string) => ({ success: true as const, content });

test('L1 L2 E2 E3 superseded responses, errors and popup actions never affect the next session', async () => {
  useStore.getState().setApiKey('test-only');
  Object.assign(globalThis, { window: { electronAPI: api }, localStorage: { setItem() {} } });
  const reader = createSession(() => {});
  const desktop = createSession(() => {});
  const a = reader.start(target);
  const b = reader.start({ ...target, term: 'Foxtrot' });
  const c = desktop.start({ ...target, source: 'ocr', course: 'OCR' });
  const id = desktop.current()!.id;
  await desktop.act({ id, kind: 'collect' });
  assert.equal(useStore.getState().totalXP, 0);
  pending[1].resolve(ok('second'));
  assert.equal(await b, 'created');
  await reader.act({ id: reader.current()!.id, kind: 'collect' });
  pending[0].resolve(ok('stale'));
  await a;
  assert.equal(reader.current()?.term, 'Foxtrot');
  assert.equal(useStore.getState().totalXP, 10);
  pending[2].resolve(ok('desktop'));
  await c;
  assert.equal(useStore.getState().totalXP, 10);
  await desktop.act({ id, kind: 'collect' });
  await desktop.act({ id, kind: 'collect' });
  assert.equal(useStore.getState().dictionary[1].source, 'ocr');
  assert.equal(useStore.getState().totalXP, 20);
  for (let i = 0; i < 5; i++) {
    const ask = desktop.act({ id, kind: 'ask', question: 'next ' + i });
    const next = pending.at(-1)!;
    assert.equal(next.request.messages[1].content, 'desktop');
    assert.ok(next.request.messages.length <= 9);
    next.resolve(ok('reply'));
    await ask;
  }
  const delayed = desktop.start({ ...target, source: 'clipboard', course: '剪贴板' });
  await desktop.act({ id, kind: 'close' });
  assert.ok(desktop.current());
  desktop.close();
  reader.close();
  pending.at(-1)!.resolve({ success: false, code: 'limit', error: 'late' });
  await delayed;
  assert.equal(desktop.current(), undefined);
  const switched = reader.start(target);
  reader.close();
  pending.at(-1)!.resolve(ok('replaced file'));
  await switched;
  assert.equal(useStore.getState().totalXP, 20);
  await reader.start({ ...target, term: 'Foxtrot' });
  assert.equal(useStore.getState().dictionary[0].timesReviewed, 1);
  assert.equal(useStore.getState().totalXP, 20);
});

test('E3 the latest clipboard request owns the popup and its manual collection', async () => {
  useStore.getState().setApiKey('test-only');
  Object.assign(globalThis, { window: { electronAPI: api }, localStorage: { setItem() {} } });
  const desktop = createSession(() => {});
  const input = { ...target, source: 'clipboard' as const, course: 'Science' };
  const first = desktop.start({ ...input, term: 'Alpha' });
  const last = desktop.start({ ...input, term: 'Beta' });
  pending.at(-1)!.resolve(ok('new'));
  await last;
  pending.at(-2)!.resolve(ok('late'));
  await first;
  assert.deepEqual(desktop.current()?.history, [{ role: 'assistant', content: 'new' }]);
  await desktop.act({ kind: 'collect', id: desktop.current()!.id });
  assert.equal(useStore.getState().dictionary.at(-1)?.term, 'Beta');
  assert.equal(useStore.getState().dictionary.at(-1)?.course, 'Science');
});
