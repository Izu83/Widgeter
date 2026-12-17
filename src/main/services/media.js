// Now-playing service: runs media.ps1 (Windows media session API) as a long-lived child process.
const { spawn } = require('child_process');
const { EventEmitter } = require('events');
const { scriptPath } = require('./util');

const APP_NAMES = {
  'spotify': 'Spotify', 'spotify.exe': 'Spotify', 'brave': 'Brave', 'chrome': 'Chrome',
  'msedge': 'Edge', 'firefox': 'Firefox', 'firefox.exe': 'Firefox', '308046b0af4a39cb': 'Firefox',
  'opera': 'Opera', 'vivaldi': 'Vivaldi', 'vlc': 'VLC', 'vlc.exe': 'VLC', 'foobar2000.exe': 'foobar2000',
  'microsoft.zunemusic': 'Media Player', 'microsoft.zunevideo': 'Movies & TV', 'applemusic': 'Apple Music',
  'tidal': 'TIDAL', 'deezer': 'Deezer', 'youtube music': 'YouTube Music', 'discord': 'Discord',
};

function friendlyApp(id = '') {
  let s = String(id);
  if (s.includes('!')) s = s.split('!').pop();          // packaged apps: Family!App
  s = s.replace(/_[a-z0-9]{13}$/i, '');                  // strip package hash
  const key = s.toLowerCase();
  if (APP_NAMES[key]) return APP_NAMES[key];
  for (const k of Object.keys(APP_NAMES)) if (key.includes(k.replace('.exe', ''))) return APP_NAMES[k];
  s = s.replace(/\.exe$/i, '').split('.').pop();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : 'Media';
}

class MediaService extends EventEmitter {
  constructor() {
    super();
    this.proc = null;
    this.state = { active: false };
    this.thumb = { key: null, data: null };
    this.buffer = '';
    this.stopped = true;
    this.restartDelay = 2000;
  }

  start() {
    if (!this.stopped) return;
    this.stopped = false;
    this.spawn();
  }

  spawn() {
    const p = spawn('powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', scriptPath('media.ps1')],
      { windowsHide: true });
    this.proc = p;
    p.stdout.setEncoding('utf8');
    p.stdout.on('data', chunk => {
      this.buffer += chunk;
      let i;
      while ((i = this.buffer.indexOf('\n')) >= 0) {
        const line = this.buffer.slice(0, i).trim();
        this.buffer = this.buffer.slice(i + 1);
        if (line) this.handle(line);
      }
    });
    p.stderr.on('data', () => {});
    p.on('exit', () => {
      if (this.proc === p) this.proc = null;
      if (!this.stopped) {
        setTimeout(() => !this.stopped && !this.proc && this.spawn(), this.restartDelay);
        this.restartDelay = Math.min(this.restartDelay * 2, 60000);
      }
    });
  }

  handle(line) {
    let msg;
    try { msg = JSON.parse(line); } catch { return; }
    this.restartDelay = 2000;
    if (msg.type === 'thumb') {
      this.thumb = { key: msg.key, data: msg.data || null };
    } else if (msg.type === 'state') {
      const { type, ...rest } = msg;
      this.state = rest;
      if (rest.active) this.state.appName = friendlyApp(rest.app);
    } else {
      return;
    }
    this.emit('update', this.snapshot());
  }

  snapshot() {
    const s = { ...this.state, receivedAt: Date.now() };
    s.thumb = s.active && this.thumb.key === s.key ? this.thumb.data : null;
    return s;
  }

  command(cmd) {
    if (!['toggle', 'next', 'prev'].includes(cmd)) return;
    if (this.proc && this.proc.stdin.writable) this.proc.stdin.write(cmd + '\n');
  }

  stop() {
    this.stopped = true;
    if (this.proc) { try { this.proc.stdin.end(); this.proc.kill(); } catch {} }
    this.proc = null;
  }
}

module.exports = new MediaService();
