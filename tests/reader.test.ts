import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DOMParser } from '@xmldom/xmldom';
import { parsePPTX } from '../src/services/pptParser';
import { deck, labels } from './fixtures';

Object.assign(globalThis, { DOMParser });

test('D1 ordinary deck retains all page text', async () => {
  const result = await parsePPTX(await deck());
  assert.deepEqual(result.slides.map(s => s.plainText), labels);
});
