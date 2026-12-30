import { chromium, type Page } from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';
import { deck, legacy, labels } from './fixtures';
import { keys } from '../src/store/storage';
import type { Learning } from '../src/learning/data';
import type { ModelRequest, ModelResult } from '../src/shared/contracts';

const origin = 'https://ppt.test';
const dist = path.resolve(process.env.PPT_TEST_DIST || 'dist');

async function install(page: Page, configured: boolean) {
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    const file = path.resolve(dist, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
    if (url.origin !== origin || !file.startsWith(dist + path.sep)) return route.abort();
    return route.fulfill({ path: file });
  });
  await page.addInitScript(({ configured, legacy, keys }) => {
    // tsx preserves function names when serializing the instrumentation below.
    Object.assign(window, { __name: Object });
    if (configured && !localStorage.getItem(keys.old)) {
      localStorage.setItem(keys.old, JSON.stringify({
        version: 0, state: { ...legacy, apiKey: 'test-only', hoverDelay: 50 },
      }));
    }
    const painted: string[] = [];
    const paint = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function(text, x, y, max) {
      painted.push(text);
      paint.call(this, text, x, y, max);
    };
    const requests: ModelRequest[] = [];
    const replies: ((reply: ModelResult) => void)[] = [];
    Object.assign(window, {
      painted, requests, resolve: (i: number, content: string) => replies[i]({ success: true, content }),
      electronAPI: {
        apiCall(request: ModelRequest) {
          requests.push(request);
          return new Promise<ModelResult>(resolve => replies.push(resolve));
        },
        cancelCall: async () => {},
        getModes: async () => ({ revision: 0, clipboard: false, ocr: false }),
        onModes: () => () => {}, onClipboardText: () => () => {},
        onOcrWord: () => () => {}, onPopupAction: () => () => {},
      },
    });
  }, { configured, legacy, keys });
  await page.goto(origin);
  await page.locator('.app-sidebar').waitFor();
}

declare global {
  interface Window {
    painted: string[];
    requests: ModelRequest[];
    resolve(i: number, content: string): void;
  }
}

async function run() {
  const browser = await chromium.launch({ channel: process.env.PPT_BROWSER || (process.platform === 'win32' ? 'msedge' : undefined) });
  const errors: string[] = [];
  function watch(page: Page) {
    page.setDefaultTimeout(8000);
    page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
    return (name: string) => page.locator('.app-sidebar').getByText(name, { exact: true }).click();
  }
  const page = await browser.newPage({ viewport: { width: 1360, height: 940 } });
  try {
    const fresh = await browser.newPage();
    const navigate = watch(fresh);
    await install(fresh, false);
    for (const name of ['PPT 阅读', '每日测验']) {
      await navigate(name);
      await fresh.getByText('前往设置').click();
      await fresh.getByText('API 配置').waitFor();
      await fresh.getByText('返回原页面', { exact: false }).click();
      await fresh.getByText('前往设置').waitFor();
    }
    await fresh.close();
    console.log('D5 PASS');
    const nav = watch(page);
    await install(page, true);
    const state = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)!).state as Learning, keys.learning);
    const request = (i: number) => page.waitForFunction(n => window.requests.length > n, i);
    const resolve = (i: number, text: string) => page.evaluate(({ i, text }) => window.resolve(i, text), { i, text });
    const upload = async (buffer: ArrayBuffer) => {
      await page.locator('input[type=file]').setInputFiles({
        name: 'fixture.pptx', mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        buffer: Buffer.from(buffer),
      });
    };
    const words = page.locator('.ppt-word');
    const hover = (word: string) => words.filter({ hasText: word }).first().dispatchEvent('mouseover');
    const popup = page.locator('.hover-popup');
    await nav('PPT 阅读');
    await upload(await deck(labels, [3,1,2]));
    await words.first().waitFor();
    assert.equal(await words.first().innerText(), 'Echo');
    await page.locator('canvas[aria-label]').waitFor();
    assert.match(await page.evaluate(() => window.painted.join('')), /Echo/);
    await page.setViewportSize({ width: 1160, height: 850 });
    await page.locator('.ppt-viewer .ant-btn').first().click();
    await page.getByText('本页文本', { exact: true }).waitFor();
    await page.locator('.ppt-viewer .ant-btn').first().click();
    await hover('Echo');
    await request(0);
    const prompt = await page.evaluate(() => window.requests[0].messages.at(-1)!.content);
    assert.match(prompt, /Echo Foxtrot/);
    assert.doesNotMatch(prompt, /Alpha/);
    await hover('Foxtrot');
    await request(1);
    await resolve(1, 'second reply');
    await popup.getByText('second reply').waitFor();
    await resolve(0, 'stale reply');
    await page.getByPlaceholder('继续追问').fill('more');
    await page.getByPlaceholder('继续追问').press('Enter');
    await request(2);
    await resolve(2, 'follow up');
    await popup.getByText('follow up').waitFor();
    assert.equal((await state()).totalXP, 90);
    await hover('Echo');
    await request(3);
    await resolve(3, 'first reply');
    await popup.getByText('first reply').waitFor();
    await page.getByText('下一页').click();
    await hover('Alpha');
    await request(4);
    await resolve(4, 'answer');
    await popup.getByText('answer', { exact: true }).waitFor();
    await page.getByText('上一页').click();
    await hover('Echo');
    await popup.getByText('first reply').waitFor();
    await page.getByText('下一页').click();
    await hover('Beta');
    await request(5);
    await page.getByText('更换PPT').click();
    await upload(await deck(['Another Course']));
    await words.first().waitFor();
    await resolve(5, 'stale after switch');
    await nav('词典');
    await page.getByText('备份学习记录').waitFor();
    const data = await state();
    assert.equal(data.totalXP, 110);
    assert.deepEqual(data.sessions.slice(0,2).map(s => s.termsLearned), [2,1]);
    const echo = data.dictionary.find(e => e.term === 'Echo');
    assert.equal(echo?.timesReviewed, 1);
    assert.equal(echo?.documentName, 'fixture.pptx');
    assert.equal(echo?.slidePath, 'ppt/slides/slide3.xml');
    assert.ok(data.courses.includes('Echo Foxtrot'));
    assert.ok(!JSON.stringify(data).includes('stale'));
    assert.equal(data.dictionary[0].quizWrong, 2);
    console.log('D2 canvas, labels and context + L1–L6 PASS');

    await nav('每日测验');
    await page.getByText('开始测验').click();
    for (let i = 6; i < 11; i++) {
      await request(i);
      await resolve(i, '{"question":"missing"}');
    }
    await page.getByText('重新生成').click();
    for (let i = 11; i < 16; i++) {
      await request(i);
      await resolve(i, i === 11 ? JSON.stringify({
        question: 'Sample', options: ['One','Two','Three','Four'], correctIndex: 0,
      }) : '{}');
    }
    await page.getByText('Two', { exact: true }).click();
    await page.getByText('再来一次').waitFor();
    const answered = await state();
    assert.equal(answered.totalXP, 115);
    const id = answered.quizHistory.at(-1)!.termId;
    assert.ok(id);
    assert.equal(answered.dictionary.find(e => e.id === id)!.quizWrong,
      data.dictionary.find(e => e.id === id)!.quizWrong + 1);
    await page.reload();
    await page.locator('.app-sidebar').waitFor();
    assert.deepEqual(await state(), answered);
    await nav('PPT 阅读');
    const cases = [
      { texts: labels, word: 'Alpha', index: 0 },
      { texts: ['First & Second\nThird < Fourth'], word: 'First', index: 0 },
      { texts: Array.from({ length: 201 }, (_, i) => 'Topic' + (i+1)), word: 'Topic201', index: 200 },
    ];
    for (const { texts, word, index } of cases) {
      await page.evaluate(() => { window.painted.length = 0; });
      await upload(await deck(texts));
      await words.first().waitFor();
      assert.equal(await page.locator('.ppt-viewer h4').innerText(), texts[0].split('\n')[0]);
      if (index) {
        await page.getByText('下一页').evaluate(async (button, count) => {
          for (let i = 0; i < count; i++) {
            (button as HTMLElement).click();
            await new Promise(resolve => setTimeout(resolve, 0));
          }
        }, index);
      }
      await page.locator(`canvas[aria-label="幻灯片 ${index + 1}"]`).waitFor();
      assert.ok((await page.evaluate(() => window.painted.join(''))).includes(word));
      assert.equal(await words.first().innerText(), word);
      if (word === 'First') assert.deepEqual(await words.allInnerTexts(), ['First','Second','Third','Fourth']);
      const n = await page.evaluate(() => window.requests.length);
      await hover(word);
      await request(n);
      assert.ok((await page.evaluate(i => window.requests[i].messages.at(-1)!.content, n)).includes(texts[index]));
      await page.getByText('更换PPT').click();
      await resolve(n, 'late');
    }
    assert.equal((await state()).totalXP, 115);
    console.log('D1 D3 D4 ordinary, special characters and 201st page cross-layer PASS');
    assert.deepEqual(errors, []);
    console.log('Q1 Q2 empty, partial, retry, answer and restart PASS');
  } catch (e) {
    console.error('Synthetic page:', (await page.locator('body').innerText()).slice(-450));
    throw e;
  } finally {
    await browser.close();
  }
}
run().catch(e => { console.error(e); process.exitCode = 1; });
