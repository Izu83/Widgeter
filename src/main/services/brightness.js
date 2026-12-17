// Monitor brightness.
//  - Monitors that speak DDC/CI get their real backlight changed (dxva2 SetMonitorBrightness), like the buttons on the monitor.
//  - Monitors that don't (or that refuse) get a "soft" dimmer: a black, click-through layer over that screen.
// Hardware calls run on koffi's worker threads, so a slow monitor never freezes the app.
const { EventEmitter } = require('events');
const { screen, BrowserWindow } = require('electron');

let api = null;
function loadApi() {
  if (api !== null) return api;
  try {
    const koffi = require('koffi');
    const user32 = koffi.load('user32.dll');
    const dxva2 = koffi.load('dxva2.dll');
    const RECT = koffi.struct('WG_RECT', { left: 'int32', top: 'int32', right: 'int32', bottom: 'int32' });
    const MONITORINFOEXW = koffi.struct('WG_MONITORINFOEXW', {
      cbSize: 'uint32', rcMonitor: RECT, rcWork: RECT, dwFlags: 'uint32', szDevice: koffi.array('uint16', 32),
    });
    koffi.pack('WG_PHYSICAL_MONITOR', { h: 'intptr_t', desc: koffi.array('uint16', 128) }); // #pragma pack(1) in the SDK
    koffi.proto('bool __stdcall WG_MonitorEnumProc(intptr_t, intptr_t, WG_RECT *, intptr_t)');
    api = {
      koffi, MONITORINFOEXW,
      EnumDisplayMonitors: user32.func('bool __stdcall EnumDisplayMonitors(intptr_t, intptr_t, WG_MonitorEnumProc *, intptr_t)'),
      GetMonitorInfoW: user32.func('bool __stdcall GetMonitorInfoW(intptr_t, _Inout_ WG_MONITORINFOEXW *)'),
      GetNumber: dxva2.func('bool __stdcall GetNumberOfPhysicalMonitorsFromHMONITOR(intptr_t, _Out_ uint32 *)'),
      GetPhysical: dxva2.func('bool __stdcall GetPhysicalMonitorsFromHMONITOR(intptr_t, uint32, _Out_ WG_PHYSICAL_MONITOR *)'),
      Destroy: dxva2.func('bool __stdcall DestroyPhysicalMonitor(intptr_t)'),
      GetBrightness: dxva2.func('bool __stdcall GetMonitorBrightness(intptr_t, _Out_ uint32 *, _Out_ uint32 *, _Out_ uint32 *)'),
      SetBrightness: dxva2.func('bool __stdcall SetMonitorBrightness(intptr_t, uint32)'),
    };
  } catch (err) {
    console.warn('[brightness] native calls unavailable:', err.message);
    api = false;
  }
  return api;
}

const wstr = a => String.fromCharCode(...a.filter(c => c));
const callAsync = (fn, ...args) => new Promise(resolve => {
  fn.async(...args, (err, res) => resolve(err ? false : res));
});
const SOFT_FLOOR = 10;      // the dimmest a soft-dimmed screen can go, so it never turns fully black
const POLL_MS = 60 * 1000;  // pick up changes made with the monitor's own buttons

class Brightness extends EventEmitter {
  constructor() {
    super();
    this.monitors = [];     // { id, name, short, primary, handle, ddc, value, min, max, display }
    this.state = null;
    this.timer = null;
    this.soft = {};         // id -> level (only for soft-dimmed screens), saved by main
    this.overlays = new Map();
    this.queues = new Map(); // id -> { busy, pending }
    this.lastSet = 0;
  }

  /** Soft-dimmer levels saved from last time. */
  configure(soft) { this.soft = { ...(soft || {}) }; }

  start() {
    if (this.timer) return;
    this.enumerate();
    this.timer = setInterval(() => { if (Date.now() - this.lastSet > 5000) this.readAll(); }, POLL_MS);
  }

  stop() {
    clearInterval(this.timer);
    this.timer = null;
    this.release();
    for (const win of this.overlays.values()) if (!win.isDestroyed()) win.destroy();
    this.overlays.clear();
  }

  release() {
    const a = loadApi();
    if (a) for (const m of this.monitors) if (m.handle) a.Destroy(m.handle);
    this.monitors = [];
  }

  /** Displays plugged in or out, or moved around: start over. */
  refresh() {
    if (!this.timer) return;
    this.enumerate();
  }

  enumerate() {
    this.release();
    const a = loadApi();
    const displays = screen.getAllDisplays();
    const primary = screen.getPrimaryDisplay();
    const found = [];
    if (a) {
      const hmons = [];
      a.EnumDisplayMonitors(0, 0, h => { hmons.push(h); return true; }, 0);
      for (const h of hmons) {
        const mi = { cbSize: a.koffi.sizeof(a.MONITORINFOEXW), rcMonitor: {}, rcWork: {}, dwFlags: 0, szDevice: new Array(32).fill(0) };
        if (!a.GetMonitorInfoW(h, mi)) continue;
        const n = [0];
        let handle = 0;
        if (a.GetNumber(h, n) && n[0] >= 1) {
          const arr = Array.from({ length: n[0] }, () => ({}));
          if (a.GetPhysical(h, n[0], arr)) {
            handle = arr[0].h;
            for (const extra of arr.slice(1)) a.Destroy(extra.h);
          }
        }
        // match to Electron's display (for its friendly name and DIP bounds)
        const r = mi.rcMonitor;
        const display = displays.find(d => {
          const p = screen.dipToScreenRect(null, d.bounds);
          return Math.abs(p.x - r.left) < 4 && Math.abs(p.y - r.top) < 4;
        }) || displays.find(d => d.id === primary.id);
        found.push({ id: wstr(mi.szDevice), handle, display, primary: !!(mi.dwFlags & 1), ddc: null, value: null });
      }
    } else {
      for (const d of displays) found.push({ id: 'display-' + d.id, handle: 0, display: d, primary: d.id === primary.id, ddc: false, value: null });
    }
    // order left to right, and give them short names that fit under a slider
    found.sort((x, y) => x.display.bounds.x - y.display.bounds.x || x.display.bounds.y - y.display.bounds.y);
    const pb = primary.bounds;
    const counts = {};
    for (const m of found) {
      const b = m.display.bounds;
      m.short = m.primary ? 'Main' : b.x + b.width <= pb.x ? 'Left' : b.x >= pb.x + pb.width ? 'Right' : b.y < pb.y ? 'Top' : 'Bottom';
      counts[m.short] = (counts[m.short] || 0) + 1;
      m.name = m.display.label || m.short;
    }
    const seen = {};
    for (const m of found) {
      if (counts[m.short] > 1) { seen[m.short] = (seen[m.short] || 0) + 1; m.short += ' ' + seen[m.short]; }
    }
    this.monitors = found;
    this.emitState();
    this.readAll();
  }

  async readAll() {
    const a = loadApi();
    await Promise.all(this.monitors.map(async m => {
      if (a && m.handle && m.ddc !== false) {
        let ok = false;
        const mn = [0], cur = [0], mx = [0];
        // some monitors miss the first request after waking up: try twice
        for (let i = 0; i < 2 && !ok; i++) ok = await this.serial(m.id, () => callAsync(a.GetBrightness, m.handle, mn, cur, mx));
        if (ok && mx[0] > mn[0]) {
          m.ddc = true; m.min = mn[0]; m.max = mx[0];
          m.value = Math.round(100 * (cur[0] - mn[0]) / (mx[0] - mn[0]));
          return;
        }
      }
      m.ddc = false;
      m.value = this.soft[m.id] ?? 100;
      this.applySoft(m);
    }));
    this.emitState();
  }

  /** One DDC request at a time per monitor (the bus is slow and doesn't like overlap). */
  async serial(id, job) {
    const q = this.queues.get(id) || Promise.resolve();
    const next = q.then(job, job);
    this.queues.set(id, next.catch(() => {}));
    return next;
  }

  set(id, value) {
    const m = this.monitors.find(x => x.id === id);
    if (!m) return;
    const v = Math.max(m.ddc ? 0 : SOFT_FLOOR, Math.min(100, Math.round(Number(value) || 0)));
    m.value = v;
    this.lastSet = Date.now();
    this.emitState();
    if (m.ddc) {
      // while dragging a slider, only the newest value matters
      m.want = v;
      if (m.writing) return;
      m.writing = true;
      const a = loadApi();
      (async () => {
        while (m.want !== undefined) {
          const target = m.want;
          m.want = undefined;
          const raw = Math.round(m.min + (m.max - m.min) * target / 100);
          await this.serial(m.id, () => callAsync(a.SetBrightness, m.handle, raw));
        }
        m.writing = false;
      })();
    } else {
      this.soft[m.id] = v;
      this.applySoft(m);
      this.emit('soft', { ...this.soft });
    }
  }

  applySoft(m) {
    const level = m.value ?? 100;
    let win = this.overlays.get(m.id);
    if (level >= 100) {
      if (win && !win.isDestroyed()) win.hide();
      return;
    }
    if (!win || win.isDestroyed()) {
      const b = m.display.bounds;
      win = new BrowserWindow({
        x: b.x, y: b.y, width: b.width, height: b.height,
        frame: false, show: false, focusable: false, skipTaskbar: true, resizable: false, movable: false,
        minimizable: false, maximizable: false, hasShadow: false, enableLargerThanScreen: true,
        backgroundColor: '#000000', title: 'Widgeter dimmer',
        webPreferences: { sandbox: true },
      });
      win.setIgnoreMouseEvents(true);
      win.setAlwaysOnTop(true, 'screen-saver');
      win.setBounds(b);
      this.overlays.set(m.id, win);
    }
    win.setOpacity(Math.min(0.9, (100 - level) / 100));
    if (!win.isVisible()) win.showInactive();
  }

  emitState() {
    this.state = {
      monitors: this.monitors.map(m => ({ id: m.id, name: m.name, short: m.short, primary: m.primary, value: m.value, soft: m.ddc === false })),
    };
    this.emit('update', this.state);
  }
}

module.exports = new Brightness();
