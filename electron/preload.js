const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // API calls
  apiCall: (params) => ipcRenderer.invoke('api-call', params),

  // Clipboard / hover
  getCursorPos: () => ipcRenderer.invoke('get-cursor-pos'),
  setHoverMode: (active) => ipcRenderer.invoke('set-hover-mode', active),
  showPopup: (data) => ipcRenderer.invoke('show-popup', data),

  // Events from main process
  onClipboardText: (callback) => {
    const handler = (event, data) => callback(data);
    ipcRenderer.on('clipboard-text', handler);
    return () => ipcRenderer.removeListener('clipboard-text', handler);
  },
  onHoverModeChanged: (callback) => {
    const handler = (event, active) => callback(active);
    ipcRenderer.on('hover-mode-changed', handler);
    return () => ipcRenderer.removeListener('hover-mode-changed', handler);
  },
});
