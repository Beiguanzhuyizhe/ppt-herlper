const { app, BrowserWindow, Tray, Menu, ipcMain, clipboard, nativeImage, screen, globalShortcut, Notification, desktopCapturer } = require('electron');
const path = require('path');

let mainWindow = null;
let tray = null;
let lastClipboard = '';
let clipboardInterval = null;
let hoverModeActive = false;

const isDev = process.env.NODE_ENV === 'development';
const iconPath = path.join(__dirname, '../resources/icon.png');

// Lazy-load OCR module (only when OCR mode is activated)
let ocrModule = null;
function getOcrModule() {
  if (!ocrModule) ocrModule = require('./ocr-main.js');
  return ocrModule;
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: 'PPT课堂助手',
    icon: iconPath,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: false,
    },
    show: false,
  });

  mainWindow.on('ready-to-show', () => mainWindow.show());

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('close', (e) => {
    if (!app.isQuitting) {
      e.preventDefault();
      mainWindow.hide();
    }
  });
}

const popup = require('./windows/popup').createPopup({ BrowserWindow, screen }, (name, data) => {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(name, data);
});

function createTray() {
  let icon;
  try {
    icon = nativeImage.createFromPath(iconPath);
    if (icon.isEmpty()) throw new Error('empty icon');
    // Resize to appropriate tray size (16x16 on Windows)
    icon = icon.resize({ width: 16, height: 16 });
  } catch {
    // Fallback: create a visible icon from scratch
    icon = nativeImage.createFromDataURL(createTrayIconDataURL());
  }

  try {
    tray = new Tray(icon);
  } catch {
    // Last resort: re-create icon and retry
    icon = nativeImage.createFromDataURL(createTrayIconDataURL());
    tray = new Tray(icon);
  }

  updateTrayMenu();
  tray.setToolTip('PPT课堂助手');
  tray.on('double-click', () => {
    if (mainWindow) mainWindow.show();
  });
}

function createTrayIconDataURL() {
  // Create a visible 32x32 blue circle icon as data URL
  // Using a simple SVG embedded in a data URL
  const size = 32;
  // Build a simple PNG pixel-by-pixel is too complex, use SVG instead
  return 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAAXNSR0IArs4c6QAAAMlJREFUWEft1rENwjAQBdD/V2QERoDOTpSJKAGJBTI3EmUCJDZgAkaAEdLJR+TIVnyyLF1z3X//dAEAcM4BLgMwDIAhAIYAGAJgCIAhAIYAGE0EE9d1G7Ms2yZJso3j+C2K4pim6Y6IDoCYiO4AD5LneSGKeZ4fEb0AQBHRK4BURO8AUhH9A9AI0H4CjQAdJtAI0GkCjQCdJ9AI0HkCjQCdJ9AI0HkCjQCdJ9AI0HkCrQAdJ9AK0HkCrQAdJ9AK0HkCrQAdJ9AK0HkCTQAdJ/AH8AHB8UTJdtcMNQAAAABJRU5ErkJggg==';
}

function updateTrayMenu() {
  const contextMenu = Menu.buildFromTemplate([
    {
      label: '打开主界面',
      click: () => mainWindow && mainWindow.show(),
    },
    {
      label: hoverModeActive ? '关闭悬停模式' : '开启悬停模式',
      click: () => toggleHoverMode(),
    },
    { type: 'separator' },
    {
      label: '退出',
      click: () => {
        app.isQuitting = true;
        app.quit();
      },
    },
  ]);
  if (tray) tray.setContextMenu(contextMenu);
}

function toggleHoverMode() {
  hoverModeActive = !hoverModeActive;
  if (hoverModeActive) {
    startClipboardMonitor();
  } else {
    stopClipboardMonitor();
  }
  updateTrayMenu();
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('hover-mode-changed', hoverModeActive);
  }
}

function startClipboardMonitor() {
  if (clipboardInterval) return;
  lastClipboard = clipboard.readText();
  clipboardInterval = setInterval(() => {
    try {
      const text = clipboard.readText();
      if (text && text !== lastClipboard && text.trim().length > 1) {
        lastClipboard = text;
        const cursorPos = screen.getCursorScreenPoint();
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('clipboard-text', { text, position: cursorPos });
        }
      }
    } catch (e) {
      // ignore clipboard errors
    }
  }, 800);
}

function stopClipboardMonitor() {
  if (clipboardInterval) {
    clearInterval(clipboardInterval);
    clipboardInterval = null;
  }
}

// IPC Handlers
const model = require('./model/client').createClient();
ipcMain.handle('api-call', (event, params) => model.call(params));
ipcMain.handle('api-cancel', (event, id) => model.cancel(id));

ipcMain.handle('get-cursor-pos', () => {
  return screen.getCursorScreenPoint();
});

ipcMain.handle('set-hover-mode', (event, active) => {
  if (active && !hoverModeActive) {
    toggleHoverMode();
  } else if (!active && hoverModeActive) {
    toggleHoverMode();
  }
  return hoverModeActive;
});

ipcMain.handle('show-system-popup', (_, view) => popup.show(view));
ipcMain.handle('hide-system-popup', (_, id) => popup.close(id));
ipcMain.on('popup-action', (event, data) => popup.action(event.sender, data));

ipcMain.handle('ocr-start', () => {
  if (!mainWindow) return false;
  try {
    getOcrModule().startOcrMain(desktopCapturer, screen, mainWindow);
    return true;
  } catch (err) {
    console.error('OCR start error:', err);
    return false;
  }
});

ipcMain.handle('ocr-stop', () => {
  getOcrModule().stopOcrMain();
  return true;
});

// Take a screenshot for OCR mode (returns data URL of primary display)
ipcMain.handle('take-screenshot', async () => {
  try {
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: 1920, height: 1080 },
    });
    const source = sources[0];
    if (!source || !source.thumbnail || source.thumbnail.isEmpty()) {
      return { error: 'No screen source available' };
    }
    const dataUrl = source.thumbnail.toDataURL();
    const display = screen.getPrimaryDisplay();
    return { dataUrl, displayBounds: display.bounds, cursorPos: screen.getCursorScreenPoint() };
  } catch (err) {
    return { error: err.message };
  }
});

// App lifecycle
app.whenReady().then(() => {
  createMainWindow();
  createTray();
});

app.on('window-all-closed', () => {
  // On Windows we keep the app running in tray
});

app.on('before-quit', () => {
  popup.close();
  model.stop();
  app.isQuitting = true;
  stopClipboardMonitor();
});
