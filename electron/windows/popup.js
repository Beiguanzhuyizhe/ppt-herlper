const path = require('path');

function popupBounds(position, area) {
  const width = Math.min(388, area.width);
  const height = Math.min(360, area.height);
  return {
    width, height,
    x: Math.max(area.x, Math.min(position.x + 20, area.x + area.width - width)),
    y: Math.max(area.y, Math.min(position.y + 10, area.y + area.height - height)),
  };
}

function createPopup({ BrowserWindow, screen }, send) {
  let current, dismissed;
  function publish() {
    const { win, view } = current;
    const topmost = win.isAlwaysOnTop();
    // If Windows cannot keep the popup on top, it must remain reachable from the taskbar.
    if (!topmost) win.setSkipTaskbar(false);
    win.webContents.send('popup-view', { ...view, topmost });
  }
  function close(id) {
    if (!current || (id && current.id !== id)) return;
    const { win } = current;
    dismissed = current.id;
    current = undefined;
    if (!win.isDestroyed()) win.destroy();
  }
  function action(sender, data) {
    if (!current || current.win.webContents !== sender || current.id !== data.id) return;
    if (!['ask', 'collect', 'close'].includes(data.kind)) return;
    if (data.kind === 'close') close(data.id);
    send('popup-action', data);
  }
  async function show(view) {
    if (dismissed === view.id) return true;
    if (current?.id === view.id) {
      current.view = view;
      if (current.ready) publish();
      return true;
    }
    close();
    const { id, position } = view;
    const area = screen.getDisplayNearestPoint(position).workArea;
    const win = new BrowserWindow({
      ...popupBounds(position, area),
      frame: false, alwaysOnTop: true, skipTaskbar: true, resizable: false, show: false,
      webPreferences: {
        preload: path.join(__dirname, '../popup-preload.js'), contextIsolation: true, nodeIntegration: false,
      },
    });
    current = { win, id, view, ready: false };
    win.on('closed', () => {
      if (current?.win !== win) return;
      dismissed = id;
      current = undefined;
      send('popup-action', { id, kind: 'close' });
    });
    try {
      await win.loadFile(path.join(__dirname, '../popup.html'));
      if (current?.win !== win) return false;
      win.showInactive();
      if (!win.isAlwaysOnTop()) win.setAlwaysOnTop(true);
      current.ready = true;
      publish();
      return true;
    } catch {
      close(id);
      return false;
    }
  }
  return { show, close, action };
}

module.exports = { createPopup, popupBounds };
