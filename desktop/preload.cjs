const { contextBridge } = require('electron');
contextBridge.exposeInMainWorld('sstDesktop', Object.freeze({ enabled: true, platform: process.platform }));
