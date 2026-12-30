import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import vm from 'node:vm';

const { createModes } = require('../electron/capture/modes');
const { ocrSource } = require('../electron/ocr-main');
const { popupBounds } = require('../electron/windows/popup');

test('E1 E4 repeated toggles, stop during a read, immediate restart and errors', async () => {
  const timers = new Set<() => Promise<void>>();
  const clock = { setTimeout(fn: () => Promise<void>) { timers.add(fn); return fn; },
    clearTimeout(fn: () => Promise<void>) { timers.delete(fn); } };
  const tick = () => { const fn = [...timers][0]; timers.delete(fn); return fn(); };
  let complete!: (result: unknown) => void;
  const source = { read: () => new Promise(resolve => { complete = resolve; }), delay: 1 };
  const values: string[] = [];
  const modes = createModes({ ocr: source, clipboard: { ...source, initial() { throw Error(); } } },
    () => {}, (_: string, value: { text: string }) => values.push(value.text), clock);
  assert.equal(modes.get().ocr, false);
  assert.equal(modes.set('clipboard', true).clipboard, false);
  modes.set('ocr', true);
  modes.set('ocr', true);
  assert.equal(timers.size, 1);
  const old = tick();
  modes.set('ocr', false);
  modes.set('ocr', true);
  assert.equal(timers.size, 0);
  complete({ text: 'late' });
  await old;
  assert.equal(timers.size, 1);
  const next = tick();
  complete({ text: 'current' });
  await next;
  assert.deepEqual(values, ['current']);
  modes.stop();
  assert.equal(timers.size, 0);
});

test('E4 secondary screen offset, nonuniform thumbnail scaling and work area', async () => {
  const bounds = { x: -1600, y: -50, width: 1600, height: 900 };
  const position = { x: -400, y: 400 };
  const source = ocrSource({
    screen: { getCursorScreenPoint: () => position, getDisplayNearestPoint: () => ({ id: 2, bounds }) },
    desktopCapturer: { getSources: async () => [{ display_id: '1' }, { display_id: '2',
      thumbnail: { isEmpty: () => false, toPNG: () => null, getSize: () => ({ width: 800, height: 300 }) } }] },
  }, async () => [{ text: 'Echo', bbox: { x0: 590, x1: 610, y0: 140, y1: 160 } }]);
  assert.deepEqual(await source.read(), { text: 'Echo', position });
  assert.equal(popupBounds({ x: -2, y: 800 }, bounds).x, -388);
});

test('preloads register paired listeners and remove only their own subscriptions', () => {
  for (const file of ['preload', 'popup-preload']) {
    const ipcRenderer = new EventEmitter();
    const contextBridge = { exposeInMainWorld(_: string, api: Record<string, (fn: () => void) => () => void>) {
      for (const [name, register] of Object.entries(api)) {
        if (!name.startsWith('on')) continue;
        const a = register(() => {}), b = register(() => {});
        const channel = ipcRenderer.eventNames()[0];
        assert.equal(ipcRenderer.listenerCount(channel), 2);
        a();
        assert.equal(ipcRenderer.listenerCount(channel), 1);
        b();
        assert.equal(ipcRenderer.listenerCount(channel), 0);
      }
    } };
    vm.runInNewContext(fs.readFileSync(`electron/${file}.js`, 'utf8'), { require: () => ({ contextBridge, ipcRenderer }) });
  }
});

test('inactive system popup expires after two minutes, inactivity reset and close use the current ID', () => {
  let render!: (view: unknown) => void;
  let timeout!: () => void;
  const actions: string[] = [];
  const listeners: Record<string, () => void> = {};
  const window = {
    popup: {
      onView(fn: typeof render) { render = fn; return () => {}; },
      act(action: unknown) { actions.push(JSON.stringify(action)); },
    },
    addEventListener(name: string, fn: () => void) { listeners[name] = fn; },
  };
  vm.runInNewContext(fs.readFileSync('electron/popup.js', 'utf8'), {
    window, document: { querySelector: () => ({}) },
    setTimeout(fn: () => void, ms: number) { assert.equal(ms, 120000); timeout = fn; },
    clearTimeout() {},
  });
  render({ id: 'current', history: [] });
  const initial = timeout;
  listeners.keydown();
  assert.notEqual(timeout, initial);
  timeout();
  assert.deepEqual(actions.map(a => JSON.parse(a)), [{ id: 'current', kind: 'close' }]);
});

test('a supported desktop keeps the popup on top, unavailable topmost exposes its taskbar entry', async () => {
  const { createPopup } = require('../electron/windows/popup');
  for (const supported of [true, false]) {
    let taskbar = false;
    let shown = false;
    let topmost: boolean | undefined;
    class WindowStub extends EventEmitter {
      constructor(options: { alwaysOnTop: boolean }) { super(); assert.equal(options.alwaysOnTop, true); }
      webContents = { send: (_: string, value: { topmost: boolean }) => { topmost = value.topmost; } };
      async loadFile() {}
      showInactive() { shown = true; }
      setAlwaysOnTop(value: boolean) { assert.ok(value); }
      isAlwaysOnTop() { return supported; }
      setSkipTaskbar(skip: boolean) { taskbar = !skip; }
      isDestroyed() { return false; }
      destroy() { this.emit('closed'); }
    }
    const area = { x: 0, y: 0, width: 1200, height: 800 };
    const popup = createPopup({
      BrowserWindow: WindowStub, screen: { getDisplayNearestPoint: () => ({ workArea: area }) },
    }, () => {});
    const view = { id: 'initial', position: { x: 0, y: 0 } };
    assert.ok(await popup.show(view));
    assert.ok(shown);
    assert.equal(taskbar, !supported);
    assert.equal(topmost, supported);
    popup.close(view.id);
    shown = false;
    await popup.show(view);
    assert.equal(shown, false);
  }
});
