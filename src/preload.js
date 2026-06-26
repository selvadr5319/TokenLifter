const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('claudeApp', {
  // Receive real-time usage from proxy (removeAllListeners prevents accumulation on reload)
  onUsageUpdate: (cb) => {
    ipcRenderer.removeAllListeners('usage-update');
    ipcRenderer.on('usage-update', (_, data) => cb(data));
  },
  onReset: (cb) => {
    ipcRenderer.removeAllListeners('reset');
    ipcRenderer.on('reset', () => cb());
  },
  onDebugLog: (cb) => {
    ipcRenderer.removeAllListeners('debug-log');
    ipcRenderer.on('debug-log', (_, msg) => cb(msg));
  },

  // Send commands to main
  setModel: (model) => ipcRenderer.send('set-model', model),
  resetSession: () => ipcRenderer.send('reset-session'),
  closeApp: () => ipcRenderer.send('close-app'),
  minimizeApp: () => ipcRenderer.send('minimize-app'),

  // Async queries
  getState: () => ipcRenderer.invoke('get-state'),
  getProxyPort: () => ipcRenderer.invoke('get-proxy-port')
});
