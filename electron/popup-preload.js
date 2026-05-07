const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('popupAPI', {
  apiCall: (params) => ipcRenderer.invoke('api-call', params),
  getConfig: () => ipcRenderer.invoke('popup-get-config'),
  close: () => ipcRenderer.invoke('popup-close'),
  moveBy: (dx, dy) => ipcRenderer.invoke('popup-move-by', dx, dy),
  addDictEntry: (data) => ipcRenderer.invoke('popup-add-dict', data),
});
