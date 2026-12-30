import JSZip from 'jszip';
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

test('D2 follows relationships, retaining blank and non-contiguous slides', async () => {
  const moved = await parsePPTX(await deck(labels, [3, 1, 2]));
  assert.equal(moved.title, 'Echo Foxtrot');
  assert.deepEqual(moved.slides.map(s => s.plainText), [labels[2], labels[0], labels[1]]);
  const sparse = await parsePPTX(await deck(['first', 'unused', ''], [1, 3]));
  assert.equal(sparse.slides[1].plainText, '');
  assert.equal(sparse.slides[1].path, 'ppt/slides/slide3.xml');
});

test('D3 no arbitrary page ceiling', async () => {
  const pages = Array.from({ length: 201 }, (_, i) => 'Topic ' + (i+1));
  assert.equal((await parsePPTX(await deck(pages))).slides[200].plainText, 'Topic 201');
});

test('D4 decodes XML entities and keeps paragraphs separate', async () => {
  const text = 'A & B\nC < D';
  assert.equal((await parsePPTX(await deck([text]))).slides[0].plainText, text);
});

test('rejects corrupt input, missing relationships, empty decks and canceled reads', async () => {
  await assert.rejects(parsePPTX(new ArrayBuffer(3)));
  await assert.rejects(parsePPTX(await deck(['A'], [9])), /对应关系/);
  await assert.rejects(parsePPTX(await deck([])), /没有幻灯片/);
  await assert.rejects(parsePPTX(await deck(), AbortSignal.abort()), { name: 'AbortError' });
});

test('D2 section metadata cannot introduce phantom slides', async () => {
  const zip = await JSZip.loadAsync(await deck());
  const file = 'ppt/presentation.xml';
  const xml = await zip.file(file)!.async('text');
  zip.file(file, xml.replace('</p:presentation>', `<p:extLst><p:ext uri="test">
    <p14:sectionLst xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main">
      <p14:section><p14:sldIdLst><p14:sldId id="256"/></p14:sldIdLst></p14:section>
    </p14:sectionLst></p:ext></p:extLst></p:presentation>`));
  assert.equal((await parsePPTX(await zip.generateAsync({ type: 'arraybuffer' }))).slides.length, 3);
});
