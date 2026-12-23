// CPU / RAM / disk / uptime from Node, GPU temperature from nvidia-smi when present.
const os = require('os');
const fs = require('fs');
const { EventEmitter } = require('events');
const { run } = require('./util');

function cpuTimes() {
  let idle = 0, total = 0;
  for (const c of os.cpus()) {
    for (const v of Object.values(c.times)) total += v;
    idle += c.times.idle;
  }
  return { idle, total };
}

// Volume labels ("Games", "Data"…) through kernel32; drive letters alone if that's unavailable.
let getVolumeInfo;
function volumeLabel(root) {
  if (getVolumeInfo === undefined) {
    try {
      const koffi = require('koffi');
      getVolumeInfo = koffi.load('kernel32.dll').func('bool __stdcall GetVolumeInformationW(str16, _Out_ uint16 *, uint32, void *, void *, void *, void *, uint32)');
    } catch { getVolumeInfo = null; }
  }
  if (!getVolumeInfo) return '';
  const buf = new Array(64).fill(0);
  try { return getVolumeInfo(root, buf, 64, null, null, null, null, 0) ? String.fromCharCode(...buf.filter(c => c)) : ''; } catch { return ''; }
}

function listDrives() {
  const out = [];
  for (let c = 67; c <= 90; c++) { // C..Z
    const root = String.fromCharCode(c) + ':\\';
    let st;
    try { st = fs.statfsSync(root); } catch { continue; }
    const total = st.blocks * st.bsize;
    if (!total) continue;
    const free = st.bavail * st.bsize;
    out.push({ letter: root.slice(0, 2), label: volumeLabel(root), totalGB: +(total / 1073741824).toFixed(1), freeGB: +(free / 1073741824).toFixed(1), used: Math.round(100 * (1 - free / total)) });
  }
  return out;
}

class SystemService extends EventEmitter {
  constructor() {
    super();
    this.timer = null;
    this.gpuTimer = null;
    this.prev = cpuTimes();
    this.gpu = null;          // { temp, util } | null
    this.hasNvidia = undefined;
    this.state = null;
  }

  start() {
    if (this.timer) return;
    this.prev = cpuTimes();
    this.tick();
    this.timer = setInterval(() => this.tick(), 2000);
    this.pollGpu();
    this.gpuTimer = setInterval(() => this.pollGpu(), 5000);
  }

  stop() {
    clearInterval(this.timer); clearInterval(this.gpuTimer);
    this.timer = this.gpuTimer = null;
  }

  async pollGpu() {
    if (this.hasNvidia === false) return;
    const out = await run('nvidia-smi', ['--query-gpu=temperature.gpu,utilization.gpu', '--format=csv,noheader,nounits'], 4000);
    if (!out) { if (this.hasNvidia === undefined) this.hasNvidia = false; return; }
    this.hasNvidia = true;
    const [temp, util] = out.split('\n')[0].split(',').map(s => parseInt(s, 10));
    this.gpu = Number.isFinite(temp) ? { temp, util: Number.isFinite(util) ? util : null } : null;
  }

  tick() {
    const now = cpuTimes();
    const dTotal = now.total - this.prev.total;
    const dIdle = now.idle - this.prev.idle;
    this.prev = now;
    const cpu = dTotal > 0 ? Math.max(0, Math.min(100, 100 * (1 - dIdle / dTotal))) : 0;

    const total = os.totalmem();
    const ram = 100 * (1 - os.freemem() / total);

    if (!this.drives || Date.now() - this.drivesAt > 30000) { this.drives = listDrives(); this.drivesAt = Date.now(); }

    let disk = null;
    try {
      const st = fs.statfsSync((process.env.SystemDrive || 'C:') + '\\');
      disk = 100 * (1 - st.bavail / st.blocks);
    } catch {}

    // two minutes of history for the performance widget
    this.history = [...(this.history || []), { cpu: Math.round(cpu), ram: Math.round(ram), gpu: this.gpu ? this.gpu.util : null }].slice(-60);

    this.state = {
      history: this.history,
      cpu: Math.round(cpu),
      ram: Math.round(ram),
      ramUsedGB: +((total - os.freemem()) / 1073741824).toFixed(1),
      ramTotalGB: Math.round(total / 1073741824),
      disk: disk === null ? null : Math.round(disk),
      uptime: os.uptime(),
      gpu: this.gpu,
      drives: this.drives,
    };
    this.emit('update', this.state);
  }
}

module.exports = new SystemService();
