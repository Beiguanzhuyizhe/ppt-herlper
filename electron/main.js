const { app, BrowserWindow, Tray, Menu, ipcMain, clipboard, nativeImage, screen, globalShortcut } = require('electron');
const path = require('path');

let mainWindow = null;
let tray = null;
let popupWindow = null;
let lastClipboard = '';
let clipboardInterval = null;
let hoverModeActive = false;

const isDev = process.env.NODE_ENV === 'development';
const iconPath = path.join(__dirname, '../resources/icon.png');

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

  // Auto close after 8 seconds
  setTimeout(() => {
    if (popupWindow && !popupWindow.isDestroyed()) {
      popupWindow.close();
    }
  }, 8000);
}

function createTray() {
  try {
    tray = new Tray(iconPath);
  } catch {
    // Fallback: nativeImage from buffer
    const img = nativeImage.createFromPath(iconPath);
    tray = new Tray(img);
  }

  updateTrayMenu();
  tray.setToolTip('PPT课堂助手');
  tray.on('double-click', () => {
    if (mainWindow) mainWindow.show();
  });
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
