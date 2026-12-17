// Automatic updates for the installed app (electron-updater).
// They only switch on when the build was made with a "publish" location (see PUBLISHING.md);
// the portable .exe and development runs just report that updates aren't available.
const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');
const { app } = require('electron');
const log = require('./log');

const CHECK_EVERY = 6 * 60 * 60 * 1000;

class Updater extends EventEmitter {
  constructor() {
    super();
    this.state = { status: 'idle', version: null, progress: 0, error: null, reason: null };
    this.au = null;
  }

  set(patch) {
    Object.assign(this.state, patch);
    this.emit('change', { ...this.state });
  }

  init() {
    if (!app.isPackaged) return this.set({ status: 'unsupported', reason: 'dev' });
    if (process.env.PORTABLE_EXECUTABLE_FILE) return this.set({ status: 'unsupported', reason: 'portable' });
    if (!fs.existsSync(path.join(process.resourcesPath, 'app-update.yml'))) return this.set({ status: 'unsupported', reason: 'not-configured' });

    const { autoUpdater } = require('electron-updater');
    this.au = autoUpdater;
    autoUpdater.logger = log;
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.on('checking-for-update', () => this.set({ status: 'checking', error: null }));
    autoUpdater.on('update-not-available', () => this.set({ status: 'current', checkedAt: Date.now() }));
    autoUpdater.on('update-available', i => this.set({ status: 'downloading', version: i.version, progress: 0 }));
    autoUpdater.on('download-progress', p => this.set({ status: 'downloading', progress: Math.round(p.percent || 0) }));
    autoUpdater.on('update-downloaded', i => this.set({ status: 'ready', version: i.version }));
    autoUpdater.on('error', err => {
      log.warn('update check failed:', err);
      this.set({ status: 'error', error: 'Couldn’t reach the update server' });
    });
    setTimeout(() => this.check(), 30 * 1000);
    setInterval(() => this.check(), CHECK_EVERY);
  }

  check() {
    if (!this.au || ['checking', 'downloading', 'ready'].includes(this.state.status)) return;
    this.au.checkForUpdates().catch(() => {});
  }

  /** Close Widgeter, install the downloaded version quietly and start it again. */
  install() {
    if (this.au && this.state.status === 'ready') this.au.quitAndInstall(true, true);
  }
}

module.exports = new Updater();
