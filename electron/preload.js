const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  cancelCall: id => ipcRenderer.invoke('api-cancel', id),
  apiCall: (params) => ipcRenderer.invoke('api-call', params),

  // Clipboard / hover
  getCursorPos: () => ipcRenderer.invoke('get-cursor-pos'),
  setHoverMode: (active) => ipcRenderer.invoke('set-hover-mode', active),
  showPopup: (data) => ipcRenderer.invoke('show-popup', data),

  // System popup (always-on-top window for clipboard explanations)
  showSystemPopup: (data) => ipcRenderer.invoke('show-system-popup', data),

  // Screenshot capture for OCR mode
  takeScreenshot: () => ipcRenderer.invoke('take-screenshot'),

  // OCR mode start/stop
  startOcr: () => ipcRenderer.invoke('ocr-start'),
  stopOcr: () => ipcRenderer.invoke('ocr-stop'),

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
  onOcrWord: (callback) => {
    const handler = (event, data) => callback(data);
    ipcRenderer.on('ocr-word', handler);
    return () => ipcRenderer.removeListener('ocr-word', handler);
  },
  onAddDictEntry: (callback) => {
    const handler = (event, data) => callback(data);
    ipcRenderer.on('add-dict-entry', handler);
    return () => ipcRenderer.removeListener('add-dict-entry', handler);
  },
});
