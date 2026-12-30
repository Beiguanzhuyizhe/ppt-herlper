const { contextBridge, ipcRenderer } = require('electron');

function listen(channel) {
  return callback => {
    const handle = (_, value) => callback(value);
    ipcRenderer.on(channel, handle);
    return () => ipcRenderer.removeListener(channel, handle);
  };
}
contextBridge.exposeInMainWorld('electronAPI', {
  apiCall: params => ipcRenderer.invoke('api-call', params),
  cancelCall: id => ipcRenderer.invoke('api-cancel', id),
  showSystemPopup: view => ipcRenderer.invoke('show-system-popup', view),
  hideSystemPopup: id => ipcRenderer.invoke('hide-system-popup', id),
  onPopupAction: listen('popup-action'),
  getModes: () => ipcRenderer.invoke('get-modes'),
  setMode: (name, enabled) => ipcRenderer.invoke('set-mode', name, enabled),
  onModes: listen('modes-changed'),
  onClipboardText: listen('clipboard-text'),
  onOcrWord: listen('ocr-word'),
});
