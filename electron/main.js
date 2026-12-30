const electron = require('electron');
const { app, ipcMain } = electron;
const path = require('path');
const { createClient } = require('./model/client');
const { createModes } = require('./capture/modes');
const { clipboardSource } = require('./capture/clipboard');
const { ocrSource } = require('./ocr-main');
const { createPopup } = require('./windows/popup');
const { createMainWindow } = require('./windows/main');
const { createTray } = require('./windows/tray');

const icon = path.join(__dirname, '../resources/icon.png');
let main, tray, quitting = false;

function send(channel, data) {
  if (!quitting && main && !main.isDestroyed()) main.webContents.send(channel, data);
}

function open() {
  if (!main || main.isDestroyed()) return;
  if (main.isMinimized()) main.restore();
  main.show();
  main.focus();
}

const model = createClient();
const popup = createPopup(electron, send);
const modes = createModes({
  clipboard: clipboardSource(electron), ocr: ocrSource(electron),
}, state => {
  if (quitting) return;
  tray?.update();
  send('modes-changed', state);
}, (name, value) => send(name === 'ocr' ? 'ocr-word' : 'clipboard-text', value));

function command(name, handler) {
  ipcMain.handle(name, (event, ...args) => {
    if (!main || main.isDestroyed() || event.sender !== main.webContents) throw new Error('Unknown window');
    return handler(...args);
  });
}

app.whenReady().then(() => {
  command('api-call', model.call);
  command('api-cancel', model.cancel);
  command('show-system-popup', popup.show);
  command('hide-system-popup', popup.close);
  command('get-modes', modes.get);
  command('set-mode', modes.set);
  ipcMain.on('popup-action', (event, data) => popup.action(event.sender, data));
  main = createMainWindow(electron, icon, () => !quitting && !!tray);
  try {
    tray = createTray(electron, icon, open, modes);
  } catch {
    // Without a tray the close button must quit, otherwise the app becomes unreachable.
    tray = undefined;
  }
  main.on('closed', () => { if (!quitting) app.quit(); });
  main.webContents.on('did-start-loading', () => { popup.close(); model.stop(); });
  app.on('activate', open);
});

app.on('before-quit', () => {
  quitting = true;
  modes.stop();
  model.stop();
  popup.close();
  tray?.destroy();
  tray = undefined;
});
