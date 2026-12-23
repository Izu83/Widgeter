// Rings alarms, timers, daily-plan reminders and eye breaks. Lives in the main process because widget
// windows are often covered or hidden, and Chromium slows down timers in windows nobody can see.
const { powerMonitor } = require('electron');

const pad2 = n => String(n).padStart(2, '0');
const LATE = 10 * 60 * 1000; // a timer that ended while the PC slept still rings if it's this recent

let timer = null;
let deps = null;          // { widgets(), setOptions(id, patch), ring(widget, title, body, sound) }
const rung = new Set();   // "<widget>|<day>|<time>": each time rings once
let day = '';

function once(w, now, hm) {
  const key = `${w.id}|${now.toDateString()}|${hm}`;
  if (rung.has(key)) return false;
  rung.add(key);
  return true;
}

const CHECKS = {
  alarm(w, o, now, hm) {
    if (!o.on || hm !== (o.time || '07:00')) return;
    if (!(o.days || [1, 2, 3, 4, 5]).includes(now.getDay())) return;
    if (once(w, now, hm)) deps.ring(w, o.label || 'Alarm', `It’s ${hm}`, true);
  },
  timer(w, o, now) {
    if (!o.endAt || now < o.endAt) return;
    deps.setOptions(w.id, { endAt: null, left: o.total || 300 });
    if (now - o.endAt < LATE) deps.ring(w, 'Time’s up', 'Your timer has finished', true);
  },
  agenda(w, o, now, hm) {
    if (o.remind === false) return;
    const due = (o.items || []).filter(i => i.time === hm);
    if (due.length && once(w, now, hm)) deps.ring(w, due.map(i => i.text).join(', '), `Now, at ${hm}`, false);
  },
  eyes(w, o, now) {
    if (o.on === false) return;
    const every = (Number(o.every) || 20) * 60000;
    if (!o.nextAt || o.nextAt - now > every) { deps.setOptions(w.id, { nextAt: now.getTime() + every }); return; }
    if (now < o.nextAt) return;
    deps.setOptions(w.id, { nextAt: now.getTime() + every });
    // away from the PC, or it was asleep: the eyes are resting already
    if (powerMonitor.getSystemIdleTime() > 60 || now - o.nextAt > 60000) return;
    deps.ring(w, 'Rest your eyes', 'Look at something far away for 20 seconds', false);
  },
};

function tick() {
  const now = new Date();
  if (now.toDateString() !== day) { day = now.toDateString(); rung.clear(); }
  const hm = pad2(now.getHours()) + ':' + pad2(now.getMinutes());
  for (const w of [...deps.widgets()]) {
    const check = CHECKS[w.type];
    if (check) check(w, w.options || {}, now, hm);
  }
}

function start(d) {
  deps = d;
  clearInterval(timer);
  timer = setInterval(tick, 1000);
}

module.exports = { start, stop: () => clearInterval(timer) };
