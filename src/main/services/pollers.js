// Small data services: clipboard history, hungry apps, connection speed, Recycle Bin, exchange rates, stay awake.
// Each one only runs while a widget that needs it is on the desktop.
const { EventEmitter } = require('events');
const net = require('net');
const { clipboard, powerSaveBlocker, net: web } = require('electron');
const { run } = require('./util');

let koffi = null;
try { koffi = require('koffi'); } catch (err) { console.warn('[pollers] native calls unavailable:', err.message); }
const native = (lib, signature) => {
  try { return koffi && koffi.load(lib).func(signature); } catch (err) { console.warn('[pollers]', err.message); return null; }
};

class Poller extends EventEmitter {
  constructor(every) { super(); this.every = every; this.timer = null; this.state = null; this.busy = false; }
  start() {
    if (this.timer) return;
    this.timer = setInterval(() => this.poll(), this.every);
    this.poll();
  }
  stop() { clearInterval(this.timer); this.timer = null; }
  async poll() {
    if (this.busy) return;
    this.busy = true;
    try { await this.tick(); } catch (err) { console.warn(`[${this.constructor.name}]`, err.message); } finally { this.busy = false; }
  }
  set(state) {
    if (JSON.stringify(state) === JSON.stringify(this.state)) return;
    this.state = state;
    this.emit('update', state);
  }
}

// ---------------------------------------------------------------- clipboard
// Kept in memory only, never on disk. Password managers mark what they copy as private; those copies are skipped.
const KEEP = 8;
const seqNumber = native('user32.dll', 'uint32 __stdcall GetClipboardSequenceNumber()');
const registerFormat = native('user32.dll', 'uint32 __stdcall RegisterClipboardFormatW(str16)');
const hasFormat = native('user32.dll', 'bool __stdcall IsClipboardFormatAvailable(uint32)');
const PRIVATE = ['ExcludeClipboardContentFromMonitorProcessing', 'Clipboard Viewer Ignore', 'CanIncludeInClipboardHistory'];
const privateIds = registerFormat ? PRIVATE.map(f => registerFormat(f)) : [];

class Clipboard extends Poller {
  constructor() { super(1000); this.items = []; this.seq = null; this.next = 1; }
  start() {
    if (this.timer) return;
    // whatever was copied before the widget existed is none of its business
    this.seq = seqNumber ? seqNumber() : null;
    this.last = clipboard.readText();
    super.start();
    this.push();
  }
  stop() { super.stop(); this.items = []; this.push(); }
  isPrivate() {
    return !!hasFormat && privateIds.some(id => id && hasFormat(id));
  }
  tick() {
    if (seqNumber) {
      const n = seqNumber();
      if (n === this.seq) return;
      this.seq = n;
    }
    if (this.isPrivate()) return;
    const text = clipboard.readText();
    if (!text.trim() || text === this.last || text.length > 200000) return;
    this.last = text;
    this.items = [{ id: this.next++, text }, ...this.items.filter(i => i.text !== text)].slice(0, KEEP);
    this.push();
  }
  push() { this.set({ items: this.items.map(i => ({ id: i.id, text: i.text.trim().slice(0, 160) })) }); }
  copy(id) {
    const item = this.items.find(i => i.id === id);
    if (!item) return;
    this.last = item.text;
    clipboard.writeText(item.text);
  }
  clear() { this.items = []; this.push(); }
}

// ---------------------------------------------------------------- hungry apps
const NAMES = { msedge: 'Edge', chrome: 'Chrome', firefox: 'Firefox', explorer: 'Explorer', code: 'VS Code', msedgewebview2: 'WebView', dwm: 'Windows desktop', svchost: 'Windows services', msmpeng: 'Defender', searchhost: 'Search', widgeter: 'Widgeter' };

class TopApps extends Poller {
  constructor() { super(15000); }
  async tick() {
    const out = await run('tasklist', ['/fo', 'csv', '/nh'], 10000);
    if (!out) return;
    const total = new Map();
    for (const line of out.split(/\r?\n/)) {
      const cols = line.slice(1, -1).split('","');
      if (cols.length < 5 || !/\.exe$/i.test(cols[0])) continue;
      const kb = Number(cols[cols.length - 1].replace(/\D/g, '')); // "123,456 K", with the local separators
      const raw = cols[0].replace(/\.exe$/i, '');
      const name = NAMES[raw.toLowerCase()] || raw.charAt(0).toUpperCase() + raw.slice(1);
      total.set(name, (total.get(name) || 0) + kb);
    }
    this.set({ apps: [...total].map(([name, kb]) => ({ name, mb: Math.round(kb / 1024) })).sort((a, b) => b.mb - a.mb).slice(0, 5) });
  }
}

// ---------------------------------------------------------------- connection
// Times a plain connection to 1.1.1.1 (a public DNS server); nothing is sent over it.
class Connection extends Poller {
  constructor() { super(5000); this.history = []; }
  measure() {
    return new Promise(resolve => {
      const t = process.hrtime.bigint();
      const socket = net.connect({ host: '1.1.1.1', port: 443 });
      const done = ms => { socket.destroy(); resolve(ms); };
      socket.setTimeout(3000, () => done(null));
      socket.once('connect', () => done(Math.max(1, Math.round(Number(process.hrtime.bigint() - t) / 1e6))));
      socket.once('error', () => done(null));
    });
  }
  async tick() {
    const ms = await this.measure();
    if (!this.timer) return;
    this.history = [...this.history, ms].slice(-30);
    this.state = { ms, history: this.history };
    this.emit('update', this.state);
  }
}

// ---------------------------------------------------------------- Recycle Bin
let queryBin = null, emptyBin = null;
if (koffi) {
  try {
    koffi.struct('WG_BININFO', { cbSize: 'uint32', size: 'int64', items: 'int64' });
    queryBin = native('shell32.dll', 'int32 __stdcall SHQueryRecycleBinW(str16, _Inout_ WG_BININFO *)');
    emptyBin = native('shell32.dll', 'int32 __stdcall SHEmptyRecycleBinW(void *, str16, uint32)');
  } catch (err) { console.warn('[bin]', err.message); }
}
const later = (fn, ...args) => new Promise((resolve, reject) => fn.async(...args, (err, res) => (err ? reject(err) : resolve(res))));

class Bin extends Poller {
  constructor() { super(10000); }
  async tick() {
    if (!queryBin) return this.set({ unavailable: true });
    const info = { cbSize: koffi.sizeof('WG_BININFO'), size: 0, items: 0 };
    const hr = await later(queryBin, null, info);
    if (hr === 0) this.set({ items: Number(info.items), bytes: Number(info.size) });
  }
  async empty() {
    if (!emptyBin) return;
    // no second confirmation, progress window or sound: the app has already asked
    await later(emptyBin, null, null, 1 | 2 | 4);
    this.poll();
  }
}

// ---------------------------------------------------------------- exchange rates
// Daily reference rates of the European Central Bank, through frankfurter.dev (free, no key).
class Rates extends Poller {
  constructor() { super(3 * 3600 * 1000); }
  stop() { super.stop(); clearTimeout(this.retry); }
  async tick() {
    try {
      const res = await web.fetch('https://api.frankfurter.dev/v1/latest?base=EUR');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const j = await res.json();
      this.set({ date: j.date, rates: { EUR: 1, ...j.rates } });
    } catch (err) {
      if (!this.state || !this.state.rates) this.set({ error: String(err.message || err) });
      clearTimeout(this.retry);
      this.retry = setTimeout(() => this.timer && this.poll(), 2 * 60 * 1000);
    }
  }
}

// ---------------------------------------------------------------- stay awake
class Awake extends EventEmitter {
  constructor() { super(); this.state = { on: false, until: null }; this.blocker = null; this.timer = null; }
  start() {}
  stop() { if (this.state.on) this.keep(0); }
  /** minutes: 0 turns it off, -1 means until it's turned off. */
  keep(minutes) {
    clearTimeout(this.timer);
    if (this.blocker !== null) { powerSaveBlocker.stop(this.blocker); this.blocker = null; }
    const m = Math.round(Number(minutes)) || 0;
    if (m !== 0) this.blocker = powerSaveBlocker.start('prevent-display-sleep');
    if (m > 0) this.timer = setTimeout(() => this.keep(0), m * 60000);
    this.state = { on: m !== 0, until: m > 0 ? Date.now() + m * 60000 : null };
    this.emit('update', this.state);
  }
}

module.exports = { clipboard: new Clipboard(), topapps: new TopApps(), ping: new Connection(), bin: new Bin(), rates: new Rates(), awake: new Awake() };
