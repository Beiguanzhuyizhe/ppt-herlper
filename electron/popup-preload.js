const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('popup', {
  onView(fn) {
    const receive = (_, data) => fn(data);
    ipcRenderer.on('popup-view', receive);
    return () => ipcRenderer.removeListener('popup-view', receive);
  },
  act: action => ipcRenderer.send('popup-action', action),
});
