const { app, BrowserWindow, Tray, Menu, ipcMain, clipboard, nativeImage, screen, globalShortcut, Notification, desktopCapturer } = require('electron');
const path = require('path');

let mainWindow = null;
let tray = null;
let popupWindow = null;
let systemPopupWindow = null;
let systemPopupConfig = null;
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

function createPopupWindow(explanation, position) {
  if (popupWindow && !popupWindow.isDestroyed()) {
    popupWindow.close();
  }

  popupWindow = new BrowserWindow({
    width: 350,
    height: 200,
    x: position.x + 20,
    y: position.y + 10,
    frame: false,
    transparent: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const popupHtml = `data:text/html;charset=utf-8,
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: -apple-system, "Microsoft YaHei", sans-serif; }
  .popup { padding: 12px 16px; border-radius: 8px; background: #fff; box-shadow: 0 4px 24px rgba(0,0,0,0.15); border: 1px solid #e8e8e8; }
  h3 { font-size: 14px; color: #1677ff; margin-bottom: 6px; }
  p { font-size: 13px; color: #333; line-height: 1.6; max-height: 120px; overflow-y: auto; }
  .footer { margin-top: 8px; display: flex; gap: 8px; }
  .footer button { font-size: 12px; padding: 2px 10px; border: 1px solid #d9d9d9; border-radius: 4px; background: #fff; cursor: pointer; color: #666; }
  .footer button:hover { color: #1677ff; border-color: #1677ff; }
</style></head>
<body>
<div class="popup">
  <h3>${explanation.term || '解释'}</h3>
  <p>${explanation.text || '加载中...'}</p>
  <div class="footer">
    <button onclick="window.close()">关闭</button>
  </div>
</div>
</body>
</html>`;
  popupWindow.loadURL(popupHtml);
  popupWindow.show();
  popupWindow.setPosition(position.x + 20, position.y + 10);

  setTimeout(() => {
    if (popupWindow && !popupWindow.isDestroyed()) {
      popupWindow.close();
    }
  }, 8000);
}

// Create an always-on-top system popup for clipboard explanations
function createSystemPopup(term, contentHtml, apiConfig) {
  if (systemPopupWindow && !systemPopupWindow.isDestroyed()) {
    systemPopupWindow.close();
  }

  systemPopupConfig = apiConfig || null;

  const cursorPos = screen.getCursorScreenPoint();
  const popupPath = path.join(__dirname, 'popup.html');

  systemPopupWindow = new BrowserWindow({
    width: 380,
    height: 350,
    x: Math.min(cursorPos.x + 20, screen.getPrimaryDisplay().workAreaSize.width - 400),
    y: Math.min(cursorPos.y + 10, screen.getPrimaryDisplay().workAreaSize.height - 430),
    frame: false,
    transparent: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'popup-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  systemPopupWindow.loadFile(popupPath);

  systemPopupWindow.webContents.on('did-finish-load', () => {
    if (!systemPopupWindow || systemPopupWindow.isDestroyed()) return;
    // Inject content via executeJavaScript
    const safeTerm = JSON.stringify(term);
    const safeHtml = JSON.stringify(contentHtml);
    systemPopupWindow.webContents.executeJavaScript(
      `window.setPopupData(${safeTerm}, ${safeHtml});`
    ).catch(() => {});
    systemPopupWindow.show();
    systemPopupWindow.focus();
  });
}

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
ipcMain.handle('api-call', async (event, { messages, apiKey, provider, model, baseUrl }) => {
  try {
    let url, headers, body;

    if (provider === 'deepseek') {
      url = (baseUrl || 'https://api.deepseek.com') + '/v1/chat/completions';
    } else if (provider === 'qwen') {
      url = (baseUrl || 'https://dashscope.aliyuncs.com/compatible-mode') + '/v1/chat/completions';
    } else if (provider === 'openai') {
      url = (baseUrl || 'https://api.openai.com') + '/v1/chat/completions';
    } else {
      url = (baseUrl || 'https://api.deepseek.com') + '/v1/chat/completions';
    }

    headers = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    };

    const modelName = model || (provider === 'deepseek' ? 'deepseek-chat' :
                        provider === 'qwen' ? 'qwen-plus' : 'gpt-4o-mini');

    body = JSON.stringify({
      model: modelName,
      messages: messages,
      temperature: 0.7,
      max_tokens: 2000,
    });

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body,
    });

    const data = await response.json();
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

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

ipcMain.handle('show-popup', (event, { text, position }) => {
  createPopupWindow({ text, term: '解释' }, position || screen.getCursorScreenPoint());
  return true;
});

// System-level always-on-top popup for clipboard explanations
ipcMain.handle('show-system-popup', (event, { term, contentHtml, apiConfig }) => {
  createSystemPopup(term, contentHtml, apiConfig);
  return true;
});

// System popup: return stored API config (sent from renderer when popup was created)
ipcMain.handle('popup-get-config', () => {
  return systemPopupConfig;
});

// System popup: close the popup
ipcMain.handle('popup-close', () => {
  if (systemPopupWindow && !systemPopupWindow.isDestroyed()) {
    systemPopupWindow.close();
  }
  return true;
});

// System popup: add entry to dictionary (forward to main window renderer)
ipcMain.handle('popup-add-dict', (event, { term, definition }) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('add-dict-entry', { term, definition });
  }
  return true;
});

// System popup: move window by delta
ipcMain.handle('popup-move-by', (event, dx, dy) => {
  if (systemPopupWindow && !systemPopupWindow.isDestroyed()) {
    const [x, y] = systemPopupWindow.getPosition();
    systemPopupWindow.setPosition(x + dx, y + dy);
  }
  return true;
});

// OCR mode start/stop (delegates to main-process OCR module)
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
  app.isQuitting = true;
  stopClipboardMonitor();
});
