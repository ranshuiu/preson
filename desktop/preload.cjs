const { contextBridge, ipcRenderer } = require('electron');

const on = (name, callback) => {
  const listener = (_event, value) => callback(value);
  ipcRenderer.on(name, listener);
  return () => ipcRenderer.removeListener(name, listener);
};

contextBridge.exposeInMainWorld('petAPI', {
  getSettings: () => ipcRenderer.invoke('pet:get-settings'),
  updateSettings: settings => ipcRenderer.send('pet:update-settings', settings),
  beginDrag: point => ipcRenderer.send('pet:begin-drag', point),
  endDrag: () => ipcRenderer.send('pet:end-drag'),
  setIgnoreMouse: ignore => ipcRenderer.send('pet:ignore-mouse', ignore),
  openMenu: () => ipcRenderer.send('pet:open-menu'),
  onSettings: callback => on('pet:settings', callback),
  onCursor: callback => on('pet:cursor', callback),
  onLaugh: callback => on('pet:laugh', callback),
  onAction: callback => on('pet:action', callback),
});
