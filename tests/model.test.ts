import assert from 'node:assert/strict';
import { test } from 'node:test';

const { createClient, resolveModel } = require('../electron/model/client');
const request = { id: 'one', messages: [], apiKey: 'test-only' };

test('providers and custom endpoints resolve once', () => {
  const suffix = '/v1/chat/completions';
  assert.equal(resolveModel({provider: 'qwen'}).url, 'https://dashscope.aliyuncs.com/compatible-mode' + suffix);
  assert.equal(resolveModel({provider: 'openai'}).model, 'gpt-4o-mini');
  assert.equal(resolveModel({provider: 'deepseek'}).model, 'deepseek-chat');
  for (const extra of ['', '/', '/v1/', suffix]) {
    assert.deepEqual(resolveModel({ baseUrl: 'https://example.test' + extra, model: 'local' }),
      { url: 'https://example.test' + suffix, model: 'local' });
  }
});

test('E5 distinguish HTTP failures from bad payloads', async () => {
  for (const [status, body, code] of [[429, '{}','limit'], [502,'html','http'],
    [200, 'html','format'], [200,'{}','empty']] as const) {
    const result = await createClient(async () => new Response(body, { status })).call(request);
    assert.equal(result.code, code);
    assert.equal(result.success, false);
  }
  const ok = createClient(async () => Response.json({choices: [{message: {content: ' ok '}}]}));
  assert.deepEqual(await ok.call(request), { success: true, content: 'ok' });
});

test('request timeout, cancellation and shutdown release the in-flight ID', async () => {
  const client = createClient((_: string, {signal}: RequestInit) =>
    new Promise((_, reject) => signal!.addEventListener('abort', () => reject())), 25);
  const task = client.call(request);
  client.cancel(request.id);
  assert.equal((await task).code, 'cancelled');
  assert.equal((await client.call(request)).code, 'timeout');
  const other = client.call(request);
  client.stop();
  assert.equal((await other).code, 'cancelled');
});
