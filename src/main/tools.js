// What the Quick tools, Power and Recycle Bin widgets can do. Widgets send a name from these lists, never a command.
const { app, dialog, shell } = require('electron');
const path = require('path');
const { run } = require('./services/util');

const system32 = name => path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', name);

const QUICK = {
  screenshot: () => shell.openExternal('ms-screenclip:'),
  files: () => shell.openPath(app.getPath('home')),
  downloads: () => shell.openPath(app.getPath('downloads')),
  tasks: () => shell.openPath(system32('Taskmgr.exe')),
  settings: () => shell.openExternal('ms-settings:'),
  bluetooth: () => shell.openExternal('ms-settings:bluetooth'),
  display: () => shell.openExternal('ms-settings:display'),
  sound: () => shell.openExternal('ms-settings:apps-volume'),
  night: () => shell.openExternal('ms-settings:nightlight'),
};

async function confirm(message, detail, yes) {
  const res = await dialog.showMessageBox({ type: 'question', title: 'Widgeter', message, detail, buttons: [yes, 'Cancel'], defaultId: 1, cancelId: 1, noLink: true });
  return res.response === 0;
}

const native = (lib, signature) => {
  try { return require('koffi').load(lib).func(signature); } catch (err) { console.warn('[tools]', err.message); return null; }
};

const POWER = {
  lock() { const f = native('user32.dll', 'bool __stdcall LockWorkStation()'); if (f) f(); },
  sleep() {
    // called on another thread: it only returns once the PC has woken up again
    const f = native('powrprof.dll', 'uint8 __stdcall SetSuspendState(uint8, uint8, uint8)');
    if (f) f.async(0, 0, 0, () => {});
  },
  async restart() {
    if (await confirm('Restart this PC?', 'Save your work first. Apps with unsaved work may ask you about it.', 'Restart')) run('shutdown', ['/r', '/t', '0']);
  },
  async shutdown() {
    if (await confirm('Shut down this PC?', 'Save your work first. Apps with unsaved work may ask you about it.', 'Shut down')) run('shutdown', ['/s', '/t', '0']);
  },
};

const call = (list, name) => (Object.hasOwn(list, name) ? list[name]() : null);

module.exports = {
  quick: async name => { await call(QUICK, name); },
  power: async name => { await call(POWER, name); },
  openBin: () => shell.openExternal('shell:RecycleBinFolder').catch(() => run('explorer.exe', ['shell:RecycleBinFolder'])),
  async confirmEmptyBin(state) {
    const n = (state && state.items) || 0;
    if (!n) return false;
    return confirm(n === 1 ? 'Permanently delete the item in the Recycle Bin?' : `Permanently delete the ${n} items in the Recycle Bin?`, 'This can’t be undone.', 'Empty Recycle Bin');
  },
};
