// Download / upload speed, from the byte counters `netstat -e` prints (fast, no admin needed).
const { EventEmitter } = require('events');
const { run } = require('./util');

const HISTORY = 40;

function parse(out) {
  // The first line with two big numbers is the "Bytes received / sent" row (its label is localized).
  for (const line of String(out).split(/\r?\n/)) {
    const nums = line.trim().split(/\s+/).filter(t => /^\d+$/.test(t));
    if (nums.length >= 2) return { rx: Number(nums[nums.length - 2]), tx: Number(nums[nums.length - 1]) };
  }
  return null;
}

class NetworkService extends EventEmitter {
  constructor() {
    super();
    this.timer = null;
    this.prev = null;
    this.state = null;
    this.history = [];
    this.busy = false;
  }

  start() {
    if (this.timer) return;
    this.prev = null;
    this.poll();
    this.timer = setInterval(() => this.poll(), 2000);
  }

  stop() { clearInterval(this.timer); this.timer = null; }

  async poll() {
    if (this.busy) return;
    this.busy = true;
    const out = await run('netstat', ['-e'], 5000);
    this.busy = false;
    const now = parse(out);
    if (!now) return;
    now.t = Date.now();
    if (this.prev) {
      const dt = (now.t - this.prev.t) / 1000;
      // counters can wrap or reset (adapter change): treat negatives as zero
      const down = Math.max(0, now.rx - this.prev.rx) / dt;
      const up = Math.max(0, now.tx - this.prev.tx) / dt;
      this.history.push({ down, up });
      if (this.history.length > HISTORY) this.history.shift();
      this.state = { down, up, history: this.history.slice() };
      this.emit('update', this.state);
    }
    this.prev = now;
  }
}

module.exports = new NetworkService();
