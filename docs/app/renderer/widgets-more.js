// The second batch of widgets: month, world clocks, countdown, progress, sun & moon,
// sticky note, photo, daily words, focus timer and network.
(function () {
  const W = window.Widgets;
  const { UI } = window.Icons;
  const { $, pad2, timeParts, timeHTML, dayOfYear, daysInYear, fmt, esc, everySecond, weatherEmpty } = window.WidgetKit;

  // ---------------------------------------------------------------- month calendar
  W.calendar = (el, ctx) => {
    let last = null;
    function render() {
      const now = new Date();
      const mon = ctx.settings.weekStartsMonday;
      const first = new Date(now.getFullYear(), now.getMonth(), 1);
      const lead = mon ? (first.getDay() + 6) % 7 : first.getDay();
      const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      const letters = mon ? ['M', 'T', 'W', 'T', 'F', 'S', 'S'] : ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
      const weekend = mon ? [5, 6] : [0, 6];
      let cells = letters.map((l, i) => `<div class="h${weekend.includes(i) ? ' we' : ''}">${l}</div>`).join('');
      for (let i = 0; i < lead; i++) cells += '<div></div>';
      for (let d = 1; d <= days; d++) {
        const col = (lead + d - 1) % 7;
        const cls = ['d'];
        if (d === now.getDate()) cls.push('today');
        else if (d < now.getDate()) cls.push('past');
        if (weekend.includes(col)) cls.push('we');
        cells += `<div class="${cls.join(' ')}">${d}</div>`;
      }
      el.innerHTML = `
        <div class="mhead"><span class="mname">${fmt(now, { month: 'long' })}</span><span class="yr">${now.getFullYear()}</span></div>
        <div class="mgrid">${cells}</div>`;
    }
    everySecond(() => {
      const key = new Date().toDateString();
      if (key !== last) { last = key; render(); }
    });
    return { settings: render };
  };

  // ---------------------------------------------------------------- world clocks
  const DEFAULT_CITIES = [
    { label: 'London', tz: 'Europe/London' },
    { label: 'New York', tz: 'America/New_York' },
    { label: 'Tokyo', tz: 'Asia/Tokyo' },
  ];

  /** Wall-clock parts of `date` in a time zone, plus that zone's offset from local time in minutes. */
  function zoned(date, tz) {
    let parts;
    try {
      parts = new Intl.DateTimeFormat('en-US', {
        timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
      }).formatToParts(date);
    } catch { return null; }
    const get = t => Number(parts.find(p => p.type === t).value);
    const asLocal = new Date(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'));
    const diff = Math.round((asLocal - new Date(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes())) / 60000);
    return { date: asLocal, diff };
  }

  W.world = (el, ctx) => {
    let lastMin = null;
    function render() {
      const now = new Date();
      const cities = (ctx.options.cities && ctx.options.cities.length ? ctx.options.cities : DEFAULT_CITIES).slice(0, 3);
      el.innerHTML = cities.map(c => {
        const z = zoned(now, c.tz);
        if (!z) return `<div class="city-col"><div class="cname">${esc(c.label)}</div><div class="small muted">Unknown time zone</div></div>`;
        const h = z.date.getHours();
        const night = h < 6 || h >= 20;
        const dayDiff = Math.round((new Date(z.date.getFullYear(), z.date.getMonth(), z.date.getDate()) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
        const dayLbl = dayDiff === 0 ? 'Today' : dayDiff > 0 ? 'Tomorrow' : 'Yesterday';
        const hrs = z.diff / 60;
        const off = z.diff === 0 ? 'Same time' : `${hrs > 0 ? '+' : '−'}${Math.abs(hrs) % 1 ? Math.abs(hrs).toFixed(1) : Math.abs(hrs)}h`;
        return `<div class="city-col${night ? ' night' : ''}">
            <div class="cname"><span class="ellipsis">${esc(c.label)}</span><i>${night ? UI.moon : UI.sun}</i></div>
            <div class="ctime">${timeHTML(z.date, ctx.settings.clock24)}</div>
            <div class="cmeta">${dayLbl} · ${off}</div>
          </div>`;
      }).join('');
    }
    everySecond(() => {
      const m = Math.floor(Date.now() / 60000);
      if (m !== lastMin) { lastMin = m; render(); }
    });
    return { settings() { lastMin = null; render(); } };
  };

  // ---------------------------------------------------------------- countdown
  function defaultTarget() {
    const y = new Date().getFullYear() + 1;
    return { title: 'New Year', date: `${y}-01-01T00:00` };
  }

  W.countdown = (el, ctx) => {
    el.innerHTML = `
      <div class="ctitle"><span class="ellipsis"></span></div>
      <div class="cbig"><span class="n num"></span><span class="u"></span></div>
      <div class="cfoot small muted"></div>`;
    function tick() {
      const o = ctx.options;
      const t = o.date ? o : defaultTarget();
      const target = new Date(t.date);
      $(el, '.ctitle span').textContent = t.title || 'Countdown';
      if (isNaN(target)) { $(el, '.n').textContent = '?'; $(el, '.u').textContent = ''; $(el, '.cfoot').textContent = 'Double-click to set a date'; return; }
      const ms = target - Date.now();
      const foot = fmt(target, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
      el.classList.toggle('done', ms <= 0);
      el.classList.toggle('close', ms > 0 && ms < 864e5);
      if (ms <= 0) {
        $(el, '.n').textContent = '🎉';
        $(el, '.u').textContent = 'It’s here!';
        $(el, '.cfoot').textContent = foot;
        return;
      }
      const s = Math.floor(ms / 1000);
      const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
      if (d >= 1) {
        $(el, '.n').textContent = d;
        $(el, '.u').textContent = d === 1 ? 'day' : 'days';
        $(el, '.cfoot').textContent = `${h}h ${m}m more · ${foot}`;
      } else {
        $(el, '.n').textContent = `${h}:${pad2(m)}:${pad2(sec)}`;
        $(el, '.u').textContent = '';
        $(el, '.cfoot').textContent = foot;
      }
    }
    everySecond(tick);
    return { settings: tick };
  };

  // ---------------------------------------------------------------- progress
  W.progress = (el, ctx) => {
    const rows = ['Day', 'Week', 'Month', 'Year'];
    el.innerHTML = rows.map(r => `
      <div class="prow"><div class="plbl"><span>${r === 'Day' ? 'Today' : 'This ' + r.toLowerCase()}</span><b class="num"></b></div>
      <div class="pbar"><i></i></div></div>`).join('');
    function tick() {
      const now = new Date();
      const sod = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const day = (now - sod) / 864e5;
      const wd = ctx.settings.weekStartsMonday ? (now.getDay() + 6) % 7 : now.getDay();
      const week = (wd + day) / 7;
      const dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      const month = (now.getDate() - 1 + day) / dim;
      const year = (dayOfYear(now) - 1 + day) / daysInYear(now.getFullYear());
      [day, week, month, year].forEach((p, i) => {
        const row = el.children[i];
        $(row, 'b').textContent = Math.floor(p * 100) + '%';
        $(row, '.pbar i').style.width = (p * 100).toFixed(2) + '%';
      });
    }
    everySecond(tick);
    return { settings: tick };
  };

  // ---------------------------------------------------------------- sun & moon
  const SYNODIC = 29.530588853;
  const NEW_MOON_REF = Date.UTC(2000, 0, 6, 18, 14) / 864e5;

  function moonPhase(date = new Date()) {
    const age = (((date.getTime() / 864e5 - NEW_MOON_REF) % SYNODIC) + SYNODIC) % SYNODIC;
    const p = age / SYNODIC;
    const illum = (1 - Math.cos(2 * Math.PI * p)) / 2;
    const name = p < 0.034 ? 'New moon' : p < 0.216 ? 'Waxing crescent' : p < 0.284 ? 'First quarter'
      : p < 0.466 ? 'Waxing gibbous' : p < 0.534 ? 'Full moon' : p < 0.716 ? 'Waning gibbous'
        : p < 0.784 ? 'Last quarter' : p < 0.966 ? 'Waning crescent' : 'New moon';
    return { p, illum, name, age };
  }

  function moonSVG(p, r = 15) {
    const c = r + 2;
    const k = Math.cos(2 * Math.PI * p);
    const waxing = p < 0.5;
    const rx = Math.abs(k) * r;
    const outer = waxing ? 1 : 0;
    const inner = waxing ? (k > 0 ? 0 : 1) : (k > 0 ? 1 : 0);
    const lit = `M${c} ${c - r} A${r} ${r} 0 0 ${outer} ${c} ${c + r} A${rx} ${r} 0 0 ${inner} ${c} ${c - r}Z`;
    return `<svg viewBox="0 0 ${c * 2} ${c * 2}" class="moon-art">
      <defs><radialGradient id="mg" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#fffdf2"/><stop offset="1" stop-color="#d8d2ee"/></radialGradient></defs>
      <circle cx="${c}" cy="${c}" r="${r}" fill="rgba(255,255,255,.10)" stroke="rgba(255,255,255,.18)"/>
      <path d="${lit}" fill="url(#mg)"/></svg>`;
  }

  // "YYYY-MM-DDTHH:MM" (wall time at the location) -> ms on a UTC-based scale
  const wallMs = s => {
    const [d, t] = s.split('T');
    const [y, mo, da] = d.split('-').map(Number);
    const [h, mi] = t.split(':').map(Number);
    return Date.UTC(y, mo - 1, da, h, mi);
  };

  W.sun = (el, ctx) => {
    let data = null;
    function hm(s) {
      const [h, m] = s.split('T')[1].split(':').map(Number);
      const t = timeParts(new Date(2000, 0, 1, h, m), ctx.settings.clock24);
      return t.hm + (t.ampm ? ' ' + t.ampm : '');
    }
    const dur = ms => {
      const m = Math.max(0, Math.round(ms / 60000)) || 0;
      return m >= 60 ? `${Math.floor(m / 60)}h ${pad2(m % 60)}m` : `${m}m`;
    };

    function render() {
      if (weatherEmpty(el, ctx, data)) return;
      if (!data.sunrise || !data.sunset) return;
      const rise = wallMs(data.sunrise), set = wallMs(data.sunset);
      const nowLoc = Date.now() + (data.utcOffset || 0) * 1000;
      const frac = (nowLoc - rise) / (set - rise);
      const day = frac >= 0 && frac <= 1;
      // the arc: an ellipse from (18,70) to (162,70)
      const f = Math.max(0, Math.min(1, frac));
      const ang = Math.PI * (1 - f);
      const sx = 90 + 72 * Math.cos(ang), sy = 70 - 54 * Math.sin(ang);
      let note;
      if (day) note = `${dur(set - nowLoc)} of light left`;
      else if (nowLoc < rise) note = `Sunrise in ${dur(rise - nowLoc)}`;
      else note = data.tomorrowSunrise ? `Sunrise in ${dur(wallMs(data.tomorrowSunrise) - nowLoc)}` : 'Night time';
      const moon = moonPhase();
      el.innerHTML = `
        <svg class="arc" viewBox="0 0 180 80">
          <defs><linearGradient id="arcg" x1="0" x2="1"><stop offset="0" stop-color="#ffb86b" stop-opacity=".25"/><stop offset=".5" stop-color="#ffe08a" stop-opacity=".9"/><stop offset="1" stop-color="#ff8a6b" stop-opacity=".25"/></linearGradient>
            <radialGradient id="sung"><stop offset="0" stop-color="#fff6c8"/><stop offset=".6" stop-color="#ffcf4a"/><stop offset="1" stop-color="#ff9f2e"/></radialGradient></defs>
          <path d="M8 70 H172" stroke="rgba(255,255,255,.22)" stroke-width="1.2" stroke-dasharray="2 4"/>
          <path d="M18 70 A72 54 0 0 1 162 70" fill="none" stroke="url(#arcg)" stroke-width="2.2" stroke-linecap="round"/>
          ${day ? `<circle cx="${sx}" cy="${sy}" r="16" fill="#ffcf4a" opacity=".22"/><circle cx="${sx}" cy="${sy}" r="8" fill="url(#sung)"/>` : ''}
        </svg>
        <div class="times">
          <div><i>${UI.sunrise}</i><b>${hm(data.sunrise)}</b></div>
          <div><i>${UI.sunset}</i><b>${hm(data.sunset)}</b></div>
        </div>
        <div class="snote small muted">${note}</div>
        <div class="moonrow">${moonSVG(moon.p)}<div><div class="mname">${moon.name}</div><div class="small muted">${Math.round(moon.illum * 100)}% lit</div></div></div>`;
    }
    ctx.subscribe('weather', d => { data = d; render(); });
    setInterval(render, 60000);
    render();
    return { settings: render };
  };

  // ---------------------------------------------------------------- sticky note
  W.note = (el, ctx) => {
    function render() {
      const text = (ctx.options.text || '').trim();
      const hand = ctx.options.font !== 'clean';
      el.classList.toggle('hand', hand);
      el.innerHTML = `<div class="tape"></div>` + (text
        ? `<div class="ntext">${esc(text).replace(/\n/g, '<br>')}</div>`
        : `<div class="nempty">${UI.edit}<div>Double-click to write a note</div></div>`);
    }
    render();
    return { settings: render };
  };

  // ---------------------------------------------------------------- photo
  W.photo = (el, ctx) => {
    let shown = null;
    async function render() {
      const fit = ctx.options.fit || 'cover';
      const key = ctx.options.photo || null;
      if (ctx.demo) {
        el.innerHTML = `<div class="ph demo"></div>`;
        return;
      }
      if (!key) {
        shown = null;
        el.innerHTML = `<div class="nempty">${UI.image}<div>Double-click to choose a photo</div></div>`;
        return;
      }
      if (key !== shown) {
        shown = key;
        const src = await ctx.getPhoto();
        el.innerHTML = src ? `<img class="ph" alt="" src="${src}">` : `<div class="nempty">${UI.image}<div>Photo missing — choose another</div></div>`;
      }
      const img = $(el, 'img');
      if (img) img.style.objectFit = fit;
    }
    render();
    return { settings: render };
  };
  W['photo-wide'] = W.photo;
  W['note-wide'] = W.note;

  // ---------------------------------------------------------------- daily words
  const WORDS = [
    'Small steps still move you forward.',
    'You don’t have to finish everything today.',
    'Drink some water. Stretch a little. Carry on.',
    'Rest is part of the work, not a break from it.',
    'Be as kind to yourself as you are to your friends.',
    'Done is better than perfect.',
    'One thing at a time. This thing, right now.',
    'The hard part is starting. You can do that.',
    'Slow is fine. Slow is still going.',
    'Make it simple, then make it good.',
    'A tidy desk, a clear head, a warm drink.',
    'You’ve survived every bad day so far.',
    'Look out the window for a minute.',
    'Progress, not pressure.',
    'Nothing is wasted if you learned something.',
    'Be curious before you are certain.',
    'Today is a good day to finish one small thing.',
    'Write it down so your head can let it go.',
    'You are allowed to change your mind.',
    'Breathe in for four, out for six.',
    'Make something today, even something tiny.',
    'Good things take time. So do you.',
    'Close a tab. Open a window.',
    'Your pace is the right pace.',
    'A walk fixes more than you’d think.',
    'Say thank you to someone today.',
    'Leave things a little better than you found them.',
    'Not every thought deserves your attention.',
    'Start before you feel ready.',
    'Quiet mornings make loud days easier.',
    'It’s okay to log off.',
    'Ask for help. It’s a skill, not a weakness.',
    'Be gentle with the person in the mirror.',
    'Curiosity beats motivation.',
    'Small habits, big changes.',
    'Every expert was once a beginner.',
    'You can do hard things, one minute at a time.',
    'Make room for the things you love.',
    'Let today be enough.',
    'The best time to begin was earlier. The next best is now.',
    'Fall seven times, stand up eight.',
    'A journey of a thousand miles begins with a single step.',
    'Still water runs deep.',
    'Little by little, a little becomes a lot.',
    'Where there’s tea, there’s hope.',
  ];

  W.quote = (el, ctx) => {
    let last = null;
    function render() {
      const now = new Date();
      const idx = (dayOfYear(now) * 7 + now.getFullYear() + (ctx.options.shuffle || 0) * 13) % WORDS.length;
      el.innerHTML = `
        <div class="qmark">“</div>
        <div class="qtext">${esc(WORDS[idx])}</div>
        <div class="qfoot small muted">${fmt(now, { weekday: 'long' })}’s words</div>`;
    }
    everySecond(() => {
      const key = new Date().toDateString() + ':' + (ctx.options.shuffle || 0);
      if (key !== last) { last = key; render(); }
    });
    return { settings: render };
  };

  // ---------------------------------------------------------------- focus timer
  function chime() {
    try {
      const ac = new AudioContext();
      [[659.25, 0], [880, 0.22], [1046.5, 0.44]].forEach(([f, t]) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0, ac.currentTime + t);
        g.gain.linearRampToValueAtTime(0.18, ac.currentTime + t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + t + 1.4);
        o.connect(g).connect(ac.destination);
        o.start(ac.currentTime + t); o.stop(ac.currentTime + t + 1.5);
      });
      setTimeout(() => ac.close(), 2500);
    } catch {}
  }

  /** "2026-01-31" in local time, for things that are remembered per day. */
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  Object.assign(window.WidgetKit, { moonPhase, moonSVG, chime, dayKey });

  W.focus = (el, ctx) => {
    const SIZE = 116, STROKE = 7;
    const r = (SIZE - STROKE) / 2, C = 2 * Math.PI * r;
    el.innerHTML = `
      <div class="fring">
        <svg class="ring" viewBox="0 0 ${SIZE} ${SIZE}">
          <circle class="track" cx="${SIZE / 2}" cy="${SIZE / 2}" r="${r}" fill="none" stroke-width="${STROKE}"/>
          <circle class="bar" cx="${SIZE / 2}" cy="${SIZE / 2}" r="${r}" fill="none" stroke="#fff" stroke-width="${STROKE}" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="0"/>
        </svg>
        <div class="fin"><div class="fmode"></div><div class="ftime num"></div><div class="fdots"></div></div>
      </div>
      <div class="fctrls">
        <button class="btn reset" data-nodrag title="Reset">${UI.reset}</button>
        <button class="btn glass go" data-nodrag title="Start / pause">${UI.play}</button>
        <button class="btn skip" data-nodrag title="Skip">${UI.skip}</button>
      </div>`;
    const bar = $(el, '.bar');
    const key = 'focus:' + (new URLSearchParams(location.search).get('id') || 'demo');
    const mins = () => ({
      focus: Number(ctx.options.work) || 25,
      short: Number(ctx.options.short) || 5,
      long: Number(ctx.options.long) || 15,
    });
    const today = () => new Date().toDateString();

    let st = null;
    try { st = JSON.parse(localStorage.getItem(key)); } catch {}
    if (!st || !st.mode) st = { mode: 'focus', remaining: mins().focus * 60, running: false, endAt: 0, done: 0, day: today() };
    if (st.day !== today()) { st.done = 0; st.day = today(); }
    if (ctx.demo) st = { mode: 'focus', remaining: 17 * 60 + 42, running: false, endAt: 0, done: 2, day: today() };
    const save = () => { if (!ctx.demo) localStorage.setItem(key, JSON.stringify(st)); };

    const total = () => mins()[st.mode] * 60;
    const left = () => Math.max(0, st.running ? Math.ceil((st.endAt - Date.now()) / 1000) : st.remaining);

    function next() {
      if (st.mode === 'focus') {
        st.done += 1;
        st.mode = st.done % 4 === 0 ? 'long' : 'short';
      } else st.mode = 'focus';
      st.remaining = total();
      st.running = false;
      save();
    }

    function finish() {
      const was = st.mode;
      next();
      chime();
      ctx.notify(was === 'focus' ? 'Focus session done' : 'Break’s over',
        was === 'focus' ? `Nice work. Time for a ${st.mode === 'long' ? 'longer' : 'short'} break.` : 'Ready for another focus session?');
    }

    $(el, '.go').onclick = () => {
      if (st.running) { st.remaining = left(); st.running = false; }
      else { st.endAt = Date.now() + left() * 1000; st.running = true; }
      save(); render();
    };
    $(el, '.reset').onclick = () => { st.running = false; st.remaining = total(); save(); render(); };
    $(el, '.skip').onclick = () => { next(); render(); };

    function render() {
      const l = left();
      if (st.running && l <= 0) { finish(); return render(); }
      const m = Math.floor(l / 60), s = l % 60;
      $(el, '.ftime').textContent = `${m}:${pad2(s)}`;
      $(el, '.fmode').textContent = st.mode === 'focus' ? 'Focus' : st.mode === 'long' ? 'Long break' : 'Break';
      el.classList.toggle('resting', st.mode !== 'focus');
      el.classList.toggle('running', st.running);
      bar.style.strokeDashoffset = C * (1 - l / total());
      $(el, '.go').innerHTML = st.running ? UI.pause : UI.play;
      const inSet = st.done % 4;
      $(el, '.fdots').innerHTML = [0, 1, 2, 3].map(i => `<i class="${i < inSet ? 'on' : ''}"></i>`).join('');
    }
    everySecond(render);
    return {
      settings() {
        if (!st.running) st.remaining = Math.min(st.remaining, total()) || total();
        render();
      },
    };
  };

  // ---------------------------------------------------------------- network
  function rate(bytesPerSec) {
    const bits = bytesPerSec * 8;
    if (bits >= 1e9) return [(bits / 1e9).toFixed(2), 'Gbps'];
    if (bits >= 1e6) return [(bits / 1e6).toFixed(bits >= 1e8 ? 0 : 1), 'Mbps'];
    if (bits >= 1e3) return [(bits / 1e3).toFixed(0), 'Kbps'];
    return [bits.toFixed(0), 'bps'];
  }

  W.network = (el, ctx) => {
    el.innerHTML = `
      <div class="nrow down"><i>${UI.down}</i><div><span class="v num">–</span><span class="u"></span></div></div>
      <div class="nrow up"><i>${UI.up}</i><div><span class="v num">–</span><span class="u"></span></div></div>
      <svg class="spark" viewBox="0 0 160 46" preserveAspectRatio="none">
        <defs><linearGradient id="spg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fd4ff" stop-opacity=".55"/><stop offset="1" stop-color="#7fd4ff" stop-opacity="0"/></linearGradient></defs>
        <path class="area" fill="url(#spg)"/><path class="dl" fill="none" stroke="#9fe0ff" stroke-width="1.6" stroke-linejoin="round"/>
        <path class="ul" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.2" stroke-dasharray="3 3" stroke-linejoin="round"/>
      </svg>`;
    ctx.subscribe('network', s => {
      if (!s) return;
      for (const k of ['down', 'up']) {
        const [v, u] = rate(s[k]);
        $(el, `.${k} .v`).textContent = v;
        $(el, `.${k} .u`).textContent = u;
      }
      const h = s.history || [];
      if (h.length < 2) return;
      const max = Math.max(125000, ...h.map(x => Math.max(x.down, x.up))) * 1.15;
      const step = 160 / (h.length - 1);
      const pts = k => h.map((x, i) => `${(i * step).toFixed(1)},${(46 - (x[k] / max) * 44).toFixed(1)}`);
      const d = pts('down');
      $(el, '.dl').setAttribute('d', 'M' + d.join(' L'));
      $(el, '.ul').setAttribute('d', 'M' + pts('up').join(' L'));
      $(el, '.area').setAttribute('d', `M0,46 L${d.join(' L')} L160,46 Z`);
    });
  };
})();
