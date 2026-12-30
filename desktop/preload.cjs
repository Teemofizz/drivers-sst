const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('sstDesktop', Object.freeze({
  enabled: true,
  platform: process.platform,
  saveMonthlyCsv: (filename, content) => ipcRenderer.invoke('sst:save-monthly-csv', filename, content)
}));
