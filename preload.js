const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (partial) => ipcRenderer.invoke('settings:set', partial),
  systemInfo: () => ipcRenderer.invoke('system:info'),
  listModels: (providerId, cfg) => ipcRenderer.invoke('models:list', { providerId, cfg }),

  generateStart: (payload) => ipcRenderer.send('generate:start', payload),
  generateCancel: (id) => ipcRenderer.send('generate:cancel', id),
  onGenerateChunk: (fn) => ipcRenderer.on('generate:chunk', (_e, data) => fn(data)),
  onGenerateDone: (fn) => ipcRenderer.on('generate:done', (_e, data) => fn(data)),
  onGenerateError: (fn) => ipcRenderer.on('generate:error', (_e, data) => fn(data)),

  getLibrary: () => ipcRenderer.invoke('library:get'),
  setLibrary: (items) => ipcRenderer.invoke('library:set', items),

  copyToClipboard: (text) => ipcRenderer.invoke('clipboard:write', text),
  exportSave: (defaultName, content) => ipcRenderer.invoke('export:save', { defaultName, content }),
  openExternal: (url) => ipcRenderer.invoke('shell:openExternal', url),
});
