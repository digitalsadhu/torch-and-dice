'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopBridge', {
  isDesktop: true,
  getSavesDir: () => ipcRenderer.invoke('saves:get-dir'),
  putSaveRecord: (key, payloadJson) => ipcRenderer.invoke('saves:put', key, payloadJson),
  getSaveRecord: (key) => ipcRenderer.invoke('saves:get', key),
  deleteSaveRecord: (key) => ipcRenderer.invoke('saves:delete', key),
  openSavesFolder: () => ipcRenderer.invoke('saves:open-folder'),
  toggleFullscreen: () => ipcRenderer.invoke('window:toggle-fullscreen'),
  quit: () => ipcRenderer.invoke('app:quit'),
});
