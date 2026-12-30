const { _electron } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

async function run() {
  const root = fs.realpathSync(process.env.PPT_QA_ROOT || os.tmpdir());
  const tmp = fs.mkdtempSync(path.join(root, 'ppt-smoke-'));
  const profile = path.join(tmp, 'profile');
  const exe = process.env.PPT_TEST_EXE;
  const dev = process.env.PPT_DEV_TEST === '1';
  const options = {
    args: ['--user-data-dir=' + profile, '--disable-gpu', ...(exe ? [] : ['.'])],
    executablePath: exe || require('electron'),
    env: { ...process.env, NODE_ENV: dev ? 'development' : 'production', APPDATA: tmp, LOCALAPPDATA: tmp },
    timeout: 30000,
  };
  const server = require('node:http').createServer((req, res) => {
    req.resume();
    if (req.url !== '/v1/chat/completions' || req.headers.authorization !== 'Bearer test-only') {
      res.writeHead(400).end();
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ choices: [{ message: { content: 'synthetic reply' } }] }));
  });
  let app;
  try {
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
    const endpoint = 'http://127.0.0.1:' + server.address().port;
    app = await _electron.launch(options);
    await app.evaluate(({ dialog }) => {
      dialog.showErrorBox = title => console.error('Desktop test error', title);
    });
    const page = await app.firstWindow();
    page.setDefaultTimeout(15000);
    page.on('pageerror', err => console.error(err.message));
    const real = await app.evaluate(({ app }) => app.getPath('userData'));
    assert.equal(path.resolve(real).toLowerCase(), path.resolve(profile).toLowerCase());
    await page.locator('.app-sidebar').waitFor();
    assert.ok(page.url().startsWith(dev ? 'http://localhost:5173' : 'file:'));
    const modes = () => page.evaluate(() => window.electronAPI.getModes());
    assert.deepEqual(await modes(), { revision: 0, clipboard: false, ocr: false });
    console.log('Isolated startup PASS', dev ? 'dev' : exe ? 'packaged' : 'production');

    // Provide only generated pixels and text. Never enable a source before checking the substitutes.
    const image = await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = 1600;
      canvas.height = 960;
      const c = canvas.getContext('2d');
      c.fillStyle = '#fff';
      c.fillRect(0, 0, 1600, 960);
      c.fillStyle = '#111';
      c.font = 'bold 30px Arial';
      c.textAlign = 'center';
      for (let y = 50; y < 960; y += 80) {
        for (let x = 80; x < 1600; x += 160) c.fillText('ECHO', x, y);
      }
      return canvas.toDataURL();
    });
    const displays = await app.evaluate(({ desktopCapturer, nativeImage, screen, clipboard, Menu }, image) => {
      const sources = async () => screen.getAllDisplays().map(display => ({
        display_id: String(display.id), thumbnail: nativeImage.createFromDataURL(image),
      }));
      let text = '';
      const readText = () => text;
      const build = Menu.buildFromTemplate.bind(Menu);
      Object.defineProperty(clipboard, 'readText', { configurable: true, value: readText });
      Object.defineProperty(desktopCapturer, 'getSources', { configurable: true, value: sources });
      if (clipboard.readText !== readText || desktopCapturer.getSources !== sources) {
        throw Error('Synthetic inputs unavailable');
      }
      Menu.buildFromTemplate = template => {
        globalThis.menu = template;
        return build(template);
      };
      globalThis.setSample = sample => { text = sample; };
      return screen.getAllDisplays().map(d => d.scaleFactor);
    }, image);
    console.log('Display scale factors', displays);
    await page.locator('.app-sidebar').getByText('设置', { exact: true }).click();
    await page.getByPlaceholder('留空使用默认地址').fill(endpoint);
    await page.getByPlaceholder('输入你的 API Key').fill('test-only');
    assert.equal(await page.evaluate(() =>
      JSON.parse(localStorage.getItem('ppt-helper-settings-v2')).apiBaseUrl), endpoint);
    const probe = await page.evaluate(baseUrl => window.electronAPI.apiCall({
      id: 'check-local', apiKey: 'test-only', provider: 'deepseek', model: 'stub', baseUrl, messages: [],
    }), endpoint);
    assert.deepEqual(probe, { success: true, content: 'synthetic reply' });
    const switches = page.getByRole('switch');
    await page.getByPlaceholder('未分类').fill('Synthetic course');
    await switches.first().click();
    await page.waitForFunction(async () => (await window.electronAPI.getModes()).clipboard);
    const next = app.waitForEvent('window', { timeout: 12000 });
    await app.evaluate(() => globalThis.setSample('SAMPLE'));
    const popup = await next;
    popup.setDefaultTimeout(10000);
    await popup.getByText('synthetic reply').waitFor();
    assert.equal(await popup.evaluate(() => 'electronAPI' in window), false);
    const nativePopup = await app.browserWindow(popup);
    assert.ok(await nativePopup.evaluate(win => win.isVisible()));
    if (await nativePopup.evaluate(win => win.isAlwaysOnTop())) {
      console.log('Native popup topmost PASS');
    } else {
      // A separate window checks whether this desktop honors the same OS flag.
      const available = await app.evaluate(({ BrowserWindow }) => {
        const probe = new BrowserWindow({ show: false, alwaysOnTop: true });
        try {
          probe.showInactive();
          probe.setAlwaysOnTop(true);
          return probe.isAlwaysOnTop();
        } finally {
          probe.destroy();
        }
      });
      assert.equal(available, false, 'The desktop allows topmost windows, but the popup lost its flag');
      await popup.getByText('未置顶', { exact: true }).waitFor();
      console.log('Native topmost unavailable on control window, visible fallback PASS');
    }
    await nativePopup.dispose();
    await popup.locator('input').fill('repeat');
    await popup.locator('input').press('Enter');
    await popup.getByText(/repeat/).waitFor();
    await popup.locator('#save').click();
    await popup.getByText('已收录').waitFor();
    await popup.locator('#close').click();
    await app.evaluate(() => globalThis.menu.find(x => x.label?.startsWith('剪贴板模式')).click());
    await page.locator('[role=switch][aria-checked=false]').nth(1).waitFor();
    assert.equal((await modes()).clipboard, false);
    console.log('E1 IPC, popup, follow-up, click, tray sync PASS');

    const ocrWindow = app.waitForEvent('window', { timeout: 25000 });
    await switches.nth(1).click();
    const ocr = await ocrWindow;
    ocr.setDefaultTimeout(10000);
    await ocr.getByText(/OCR · ECHO/i).waitFor();
    await ocr.locator('#save').click();
    await ocr.getByText('已收录').waitFor();
    await switches.nth(1).click();
    await page.waitForFunction(async () => !(await window.electronAPI.getModes()).ocr);
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('ppt-helper-learning-v2')).state);
    const data = await saved();
    assert.deepEqual(data.dictionary.map(e => e.source), ['clipboard','ocr']);
    assert.ok(data.dictionary.every(e => e.course === 'Synthetic course'));
    assert.equal(data.totalXP, 20);
    console.log('E2 E4 real OCR engine on generated ECHO image PASS');

    const visible = await app.evaluate(({ BrowserWindow }) => {
      const main = BrowserWindow.getAllWindows().find(win => !win.webContents.getURL().endsWith('/popup.html'));
      main.close();
      const hidden = !main.isVisible();
      globalThis.menu.find(x => x.label === '打开主界面').click();
      return [hidden, main.isVisible()];
    });
    assert.deepEqual(visible, [true, true]);
    const closed = app.waitForEvent('close', { timeout: 12000 });
    await app.evaluate(() => { setImmediate(() => globalThis.menu.find(x => x.label === '退出').click()); });
    await closed;
    app = await _electron.launch(options);
    const restarted = await app.firstWindow();
    await restarted.locator('.app-sidebar').waitFor();
    assert.equal(await restarted.evaluate(() => JSON.parse(localStorage.getItem('ppt-helper-learning-v2')).state.totalXP), 20);
    assert.equal(await restarted.evaluate(async () => (await window.electronAPI.getModes()).clipboard), false);
    console.log('Tray hide, restore, quit and persisted restart PASS');
  } finally {
    server.close();
    if (app) {
      // The process belongs to this test launch and its isolated user-data directory only.
      const child = app.process();
      if (child.exitCode === null && !child.signalCode) {
        const stopped = new Promise(resolve => child.once('exit', resolve));
        const stop = setTimeout(() => { if (child.exitCode === null) child.kill(); }, 6000);
        void app.close().catch(() => {});
        await stopped;
        clearTimeout(stop);
      }
    }
    const resolved = fs.realpathSync(tmp);
    assert.equal(path.relative(root, path.dirname(resolved)), '');
    assert.ok(path.basename(resolved).startsWith('ppt-smoke-'));
    await fs.promises.rm(resolved, { recursive: true, maxRetries: 8, retryDelay: 250 });
    assert.ok(!fs.existsSync(resolved));
    console.log('Isolated profile removed');
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
