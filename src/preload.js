const { contextBridge, ipcRenderer } = require('electron');

const on = channel => cb => {
  const fn = (_e, ...args) => cb(...args);
  ipcRenderer.on(channel, fn);
  return () => ipcRenderer.removeListener(channel, fn);
};

contextBridge.exposeInMainWorld('widgeter', {
  // widget windows
  getWidget: id => ipcRenderer.invoke('widget:get', id),
  getData: kind => ipcRenderer.invoke('data:get', kind),
  onConfig: on('widget:config'),
  onData: (kind, cb) => on('data:' + kind)(cb),
  mediaCommand: cmd => ipcRenderer.send('media:command', cmd),
  showMenu: id => ipcRenderer.send('widget:menu', id),
  dragStart: id => ipcRenderer.send('drag:start', id),
  dragEnd: () => ipcRenderer.send('drag:end'),
  openManager: section => ipcRenderer.send('widget:open-manager', section),
  editWidget: id => ipcRenderer.send('widget:edit', id),
  setOptions: (id, patch) => ipcRenderer.invoke('widget:set-options', id, patch),
  setSize: (id, size) => ipcRenderer.invoke('widget:size', id, size),
  getPhoto: id => ipcRenderer.invoke('photo:get', id),
  timezones: () => ipcRenderer.invoke('timezones'),
  notify: (title, body) => ipcRenderer.send('notify', title, body),
  setBrightness: (monitorId, value) => ipcRenderer.send('brightness:set', monitorId, value),
  setVolume: value => ipcRenderer.send('audio:set', value),
  toggleMute: () => ipcRenderer.send('audio:mute'),
  shortcutIcon: (id, index) => ipcRenderer.invoke('shortcut:icon', id, index),
  openShortcut: (id, index) => ipcRenderer.send('shortcut:open', id, index),
  pickShortcuts: id => ipcRenderer.invoke('shortcut:pick', id),
  onRing: on('widget:ring'),
  act: (id, name, arg) => ipcRenderer.invoke('widget:act', id, name, arg),

  // manager window
  getState: () => ipcRenderer.invoke('manager:state'),
  onState: on('manager:state'),
  onGoto: on('manager:goto'),
  addWidget: type => ipcRenderer.invoke('manager:add', type),
  removeWidget: id => ipcRenderer.invoke('manager:remove', id),
  setTheme: (id, theme) => ipcRenderer.invoke('manager:theme', id, theme),
  updateSettings: patch => ipcRenderer.invoke('manager:settings', patch),
  searchLocation: q => ipcRenderer.invoke('manager:search-location', q),
  resetLayout: () => ipcRenderer.invoke('manager:reset-layout'),
  manage: (name, ...args) => ipcRenderer.invoke('manager:do', name, ...args),
  checkUpdates: () => ipcRenderer.send('app:check-updates'),
  installUpdate: () => ipcRenderer.send('app:install-update'),
  open: what => ipcRenderer.send('app:open', what),
});
