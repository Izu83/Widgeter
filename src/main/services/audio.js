// Master volume of the default playback device, through Core Audio (IAudioEndpointVolume) via koffi.
// Polls once a second so changes from the keyboard or the taskbar show up too.
const { EventEmitter } = require('events');

let com = null;
function loadCom() {
  if (com !== null) return com;
  try {
    const koffi = require('koffi');
    const ole32 = koffi.load('ole32.dll');
    const GUID = koffi.struct('WG_GUID', { d1: 'uint32', d2: 'uint16', d3: 'uint16', d4: koffi.array('uint8', 8) });
    const PROPERTYKEY = koffi.struct('WG_PROPERTYKEY', { fmtid: GUID, pid: 'uint32' });
    const PROPVARIANT = koffi.struct('WG_PROPVARIANT', { vt: 'uint16', r1: 'uint16', r2: 'uint16', r3: 'uint16', p: 'void *', p2: 'void *' });
    const guid = s => {
      const h = s.replace(/[{}-]/g, '');
      const b = [];
      for (let i = 16; i < 32; i += 2) b.push(parseInt(h.slice(i, i + 2), 16));
      return { d1: parseInt(h.slice(0, 8), 16), d2: parseInt(h.slice(8, 12), 16), d3: parseInt(h.slice(12, 16), 16), d4: b };
    };
    const P = {
      // IUnknown
      Release: koffi.proto('uint32 __stdcall WG_Release(void *self)'),
      // IMMDeviceEnumerator::GetDefaultAudioEndpoint
      GetDefault: koffi.proto('int32 __stdcall WG_GetDefault(void *self, int flow, int role, _Out_ void **dev)'),
      // IMMDevice::Activate / OpenPropertyStore
      Activate: koffi.proto('int32 __stdcall WG_Activate(void *self, WG_GUID *iid, uint32 ctx, void *params, _Out_ void **out)'),
      OpenStore: koffi.proto('int32 __stdcall WG_OpenStore(void *self, uint32 access, _Out_ void **store)'),
      // IPropertyStore::GetValue
      GetValue: koffi.proto('int32 __stdcall WG_GetValue(void *self, WG_PROPERTYKEY *key, _Out_ WG_PROPVARIANT *pv)'),
      // IAudioEndpointVolume
      SetScalar: koffi.proto('int32 __stdcall WG_SetScalar(void *self, float level, void *ctx)'),
      GetScalar: koffi.proto('int32 __stdcall WG_GetScalar(void *self, _Out_ float *level)'),
      SetMute: koffi.proto('int32 __stdcall WG_SetMute(void *self, int mute, void *ctx)'),
      GetMute: koffi.proto('int32 __stdcall WG_GetMute(void *self, _Out_ int *mute)'),
    };
    const vcall = (obj, index, proto, ...args) => {
      const vtbl = koffi.decode(obj, 'void *');
      const fn = koffi.decode(vtbl, index * koffi.sizeof('void *'), 'void *');
      return koffi.call(fn, proto, obj, ...args);
    };
    com = {
      koffi, P, vcall, PROPVARIANT,
      CoInitializeEx: ole32.func('int32 __stdcall CoInitializeEx(void *, uint32)'),
      CoCreateInstance: ole32.func('int32 __stdcall CoCreateInstance(WG_GUID *, void *, uint32, WG_GUID *, _Out_ void **)'),
      PropVariantClear: ole32.func('int32 __stdcall PropVariantClear(WG_PROPVARIANT *)'),
      CLSID_Enum: guid('BCDE0395-E52F-467C-8E3D-C4579291692E'),
      IID_Enum: guid('A95664D2-9614-4F35-A746-DE8DB63617E6'),
      IID_Volume: guid('5CDF2C82-841E-4546-9722-0CF74078229A'),
      PKEY_Name: { fmtid: guid('A45C254E-DF1C-4EFD-8020-67D146A850E0'), pid: 14 },
    };
  } catch (err) {
    console.warn('[audio] unavailable:', err.message);
    com = false;
  }
  return com;
}

const CLSCTX_ALL = 0x17;

class Audio extends EventEmitter {
  /** flow: 0 is what you hear (the default speakers), 1 is the default microphone. */
  constructor(flow) {
    super();
    this.flow = flow;
    this.state = null;
    this.timer = null;
    this.enumerator = null;
  }

  start() {
    if (this.timer) return;
    const c = loadCom();
    if (!c) return;
    c.CoInitializeEx(null, 2); // already initialised on Electron's main thread; harmless either way
    if (!this.enumerator) {
      const out = [null];
      if (c.CoCreateInstance(c.CLSID_Enum, null, CLSCTX_ALL, c.IID_Enum, out) !== 0) return;
      this.enumerator = out[0];
    }
    this.poll();
    this.timer = setInterval(() => this.poll(), 1000);
  }

  stop() {
    clearInterval(this.timer);
    this.timer = null;
  }

  /** Runs fn(volumeInterface, device) on the current default device and releases everything afterwards. */
  withEndpoint(fn) {
    const c = loadCom();
    if (!c || !this.enumerator) return null;
    const dev = [null];
    if (c.vcall(this.enumerator, 4, c.P.GetDefault, this.flow, 1, dev) !== 0 || !dev[0]) return null;
    try {
      const vol = [null];
      if (c.vcall(dev[0], 3, c.P.Activate, c.IID_Volume, CLSCTX_ALL, null, vol) !== 0 || !vol[0]) return null;
      try { return fn(vol[0], dev[0]); } finally { c.vcall(vol[0], 2, c.P.Release); }
    } finally {
      c.vcall(dev[0], 2, c.P.Release);
    }
  }

  deviceName(dev) {
    const c = loadCom();
    const store = [null];
    if (c.vcall(dev, 4, c.P.OpenStore, 0, store) !== 0 || !store[0]) return '';
    try {
      const pv = {};
      if (c.vcall(store[0], 5, c.P.GetValue, c.PKEY_Name, pv) !== 0) return '';
      let name = '';
      if (pv.vt === 31 && pv.p) name = c.koffi.decode(pv.p, 'char16_t', -1);
      c.PropVariantClear(pv);
      return name;
    } finally {
      c.vcall(store[0], 2, c.P.Release);
    }
  }

  poll() {
    let next = null;
    try {
      next = this.withEndpoint((vol, dev) => {
        const c = loadCom();
        const level = [0], mute = [0];
        c.vcall(vol, 9, c.P.GetScalar, level);
        c.vcall(vol, 15, c.P.GetMute, mute);
        return { volume: Math.round(level[0] * 100), muted: !!mute[0], device: this.deviceName(dev) };
      });
    } catch (err) {
      console.warn('[audio]', err.message);
    }
    const st = next || { volume: null, muted: false, device: '' };
    if (JSON.stringify(st) !== JSON.stringify(this.state)) {
      this.state = st;
      this.emit('update', st);
    }
  }

  set(volume) {
    const v = Math.max(0, Math.min(100, Math.round(Number(volume) || 0)));
    this.withEndpoint(vol => {
      const c = loadCom();
      c.vcall(vol, 7, c.P.SetScalar, v / 100, null);
      if (v > 0) c.vcall(vol, 14, c.P.SetMute, 0, null);
    });
    this.poll();
  }

  toggleMute() {
    this.withEndpoint(vol => {
      const c = loadCom();
      const mute = [0];
      c.vcall(vol, 15, c.P.GetMute, mute);
      c.vcall(vol, 14, c.P.SetMute, mute[0] ? 0 : 1, null);
    });
    this.poll();
  }
}

module.exports = { audio: new Audio(0), mic: new Audio(1) };
