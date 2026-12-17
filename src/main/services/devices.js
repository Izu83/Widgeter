// Bluetooth battery levels, polled every 2 minutes through devices.ps1.
const { EventEmitter } = require('events');
const { scriptPath, run } = require('./util');

class DevicesService extends EventEmitter {
  constructor() {
    super();
    this.timer = null;
    this.state = null;   // array of { name, battery, connected } once loaded
    this.busy = false;
  }

  start() {
    if (this.timer) return;
    this.poll();
    this.timer = setInterval(() => this.poll(), 120000);
  }

  stop() { clearInterval(this.timer); this.timer = null; }

  async poll() {
    if (this.busy) return;
    this.busy = true;
    const out = await run('powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', scriptPath('devices.ps1')], 60000);
    this.busy = false;
    if (out === null) return;
    try {
      const list = JSON.parse(out.trim() || '[]');
      this.state = Array.isArray(list) ? list : [list];
      this.emit('update', this.state);
    } catch {}
  }
}

module.exports = new DevicesService();
