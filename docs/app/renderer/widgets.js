// Every widget is a function (el, ctx) that renders into `el` and may return { settings() }
// to react when global settings or its own options change.
(function () {
  const { UI, deviceIcon, weatherIcon, condition } = window.Icons;
  const LOCALE = 'en-GB';
  const W = {};

  // ---------------------------------------------------------------- helpers
  const $ = (root, sel) => root.querySelector(sel);
  const pad2 = n => String(n).padStart(2, '0');

  function timeParts(d, clock24) {
    const m = pad2(d.getMinutes());
    if (clock24) return { hm: `${d.getHours()}:${m}`, ampm: '' };
    const h = d.getHours() % 12 || 12;
    return { hm: `${h}:${m}`, ampm: d.getHours() < 12 ? 'AM' : 'PM' };
  }
  const timeHTML = (d, clock24) => {
    const t = timeParts(d, clock24);
    return t.hm + (t.ampm ? `<span class="ampm">${t.ampm}</span>` : '');
  };

  function isoWeek(d) {
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const day = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - day);
    const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return Math.ceil(((t - y0) / 864e5 + 1) / 7);
  }
  const dayOfYear = d => Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(d.getFullYear(), 0, 1)) / 864e5) + 1;
  const daysInYear = y => ((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0) ? 366 : 365;
  const fmt = (d, opts) => d.toLocaleDateString(LOCALE, opts);

  function greeting(h) {
    if (h >= 5 && h < 12) return 'Good morning';
    if (h >= 12 && h < 17) return 'Good afternoon';
    if (h >= 17 && h < 22) return 'Good evening';
    return 'Good night';
  }

  function ring(size, stroke) {
    const r = (size - stroke) / 2;
    const c = 2 * Math.PI * r;
    const html = `<svg class="ring" viewBox="0 0 ${size} ${size}">
        <circle class="track" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke-width="${stroke}"/>
        <circle class="bar" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="#fff" stroke-width="${stroke}"
          stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c}"/></svg>`;
    return {
      html,
      set(svgRoot, pct, color) {
        const bar = svgRoot.querySelector('.bar');
        const p = Math.max(0, Math.min(100, pct || 0));
        bar.style.strokeDashoffset = c * (1 - p / 100);
        bar.style.opacity = pct === null ? 0 : 1;
        if (color) bar.setAttribute('stroke', color);
      },
    };
  }

  const levelColor = p => (p <= 15 ? 'var(--bad)' : p <= 35 ? 'var(--warn)' : 'var(--good)');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /** Calls fn now and then at the start of every second (keeps clocks crisp). */
  function everySecond(fn) {
    fn();
    const loop = () => { fn(); setTimeout(loop, 1000 - (Date.now() % 1000) + 5); };
    setTimeout(loop, 1000 - (Date.now() % 1000) + 5);
  }

  // ---------------------------------------------------------------- clock & calendar
  W['clock-cal'] = (el, ctx) => {
    el.innerHTML = `
      <div class="left">
        <div class="eyebrow date"></div>
        <div class="big-time"></div>
        <div class="small muted foot"></div>
      </div>
      <div class="cal"></div>`;
    let lastMin = null, lastDay = null;

    function renderCal(now) {
      const mon = ctx.settings.weekStartsMonday;
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const offset = mon ? (start.getDay() + 6) % 7 : start.getDay();
      start.setDate(start.getDate() - offset);
      const letters = mon ? ['M', 'T', 'W', 'T', 'F', 'S', 'S'] : ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
      const weekend = mon ? [5, 6] : [0, 6];
      let html = letters.map((l, i) => `<div class="h${weekend.includes(i) ? ' we' : ''}">${l}</div>`).join('');
      for (let i = 0; i < 21; i++) {
        const d = new Date(start); d.setDate(start.getDate() + i);
        const cls = ['d'];
        if (d.toDateString() === now.toDateString()) cls.push('today');
        else if (d < now) cls.push('past');
        else if (d.getDate() === 1) cls.push('first');
        html += `<div class="${cls.join(' ')}">${d.getDate()}</div>`;
      }
      $(el, '.cal').innerHTML = html;
    }

    function tick() {
      const now = new Date();
      const minKey = now.getHours() * 60 + now.getMinutes();
      if (minKey !== lastMin) { lastMin = minKey; $(el, '.big-time').innerHTML = timeHTML(now, ctx.settings.clock24); }
      if (now.getDate() !== lastDay) {
        lastDay = now.getDate();
        $(el, '.date').textContent = fmt(now, { weekday: 'long', day: 'numeric', month: 'long' });
        const left = daysInYear(now.getFullYear()) - dayOfYear(now);
        $(el, '.foot').textContent = `Week ${isoWeek(now)} · ${left === 0 ? 'last day of the year' : `${left} day${left === 1 ? '' : 's'} left this year`}`;
        renderCal(now);
      }
    }
    everySecond(tick);
    return { settings() { lastMin = lastDay = null; tick(); } };
  };

  // ---------------------------------------------------------------- small clock
  W.clock = (el, ctx) => {
    el.innerHTML = `
      <div class="greet"></div>
      <div>
        <div class="time"></div>
        <div class="sec-bar"><i></i></div>
      </div>
      <div class="small muted date"></div>`;
    let lastMin = null;
    function tick() {
      const now = new Date();
      $(el, '.sec-bar i').style.width = (now.getSeconds() / 59) * 100 + '%';
      const minKey = now.getHours() * 60 + now.getMinutes();
      if (minKey === lastMin) return;
      lastMin = minKey;
      $(el, '.time').innerHTML = timeHTML(now, ctx.settings.clock24);
      $(el, '.greet').textContent = greeting(now.getHours());
      $(el, '.date').textContent = fmt(now, { weekday: 'long', day: 'numeric', month: 'short' });
    }
    everySecond(tick);
    return { settings() { lastMin = null; tick(); } };
  };

  // ---------------------------------------------------------------- analog clock
  W.analog = (el, ctx) => {
    let ticks = '';
    for (let i = 0; i < 60; i++) {
      const major = i % 5 === 0;
      const a = (i * 6 * Math.PI) / 180;
      const r1 = major ? 78 : 83, r2 = 87;
      ticks += `<line x1="${100 + r1 * Math.sin(a)}" y1="${100 - r1 * Math.cos(a)}" x2="${100 + r2 * Math.sin(a)}" y2="${100 - r2 * Math.cos(a)}"
        stroke="#fff" stroke-opacity="${major ? 0.9 : 0.3}" stroke-width="${major ? 3 : 1.3}" stroke-linecap="round"/>`;
    }
    el.innerHTML = `
      <svg class="face" viewBox="0 0 200 200">
        <defs>
          <radialGradient id="faceGrad" cx="35%" cy="25%" r="90%">
            <stop offset="0" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#fff" stop-opacity=".02"/>
          </radialGradient>
          <filter id="handShadow" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="2" stdDeviation="2" flood-opacity=".35"/></filter>
        </defs>
        <circle cx="100" cy="100" r="94" fill="url(#faceGrad)" stroke="rgba(255,255,255,.14)"/>
        ${ticks}
        <g font-family="Segoe UI Variable Display, Segoe UI" font-weight="600" font-size="17" fill="#fff" fill-opacity=".88" text-anchor="middle" dominant-baseline="central">
          <text x="100" y="54">12</text><text x="100" y="147">6</text><text x="53" y="100">9</text>
        </g>
        <g class="datewin">
          <rect x="128" y="88" width="34" height="24" rx="8" fill="rgba(255,255,255,.14)" stroke="rgba(255,255,255,.2)"/>
          <text class="dnum" x="145" y="100.5" text-anchor="middle" dominant-baseline="central" font-family="Segoe UI Variable Display, Segoe UI" font-size="14" font-weight="700" fill="var(--accent)"></text>
        </g>
        <g filter="url(#handShadow)">
          <line class="hand hr" x1="100" y1="106" x2="100" y2="54" stroke="#fff" stroke-width="7" stroke-linecap="round"/>
          <line class="hand min" x1="100" y1="108" x2="100" y2="30" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/>
          <g class="hand sec"><line x1="100" y1="122" x2="100" y2="22" stroke="var(--accent)" stroke-width="1.8" stroke-linecap="round"/>
            <circle cx="100" cy="100" r="4.5" fill="var(--accent)"/></g>
          <circle cx="100" cy="100" r="2.2" fill="#1b1b1f"/>
        </g>
      </svg>`;
    const hr = $(el, '.hr'), mn = $(el, '.min'), sc = $(el, '.sec');
    const startSec = Math.floor(Date.now() / 1000);
    const startAngle = new Date().getSeconds() * 6;
    function tick() {
      const now = new Date();
      const s = now.getSeconds(), m = now.getMinutes(), h = now.getHours() % 12;
      hr.style.transform = `rotate(${h * 30 + m * 0.5 + s / 120}deg)`;
      mn.style.transform = `rotate(${m * 6 + s * 0.1}deg)`;
      const showSec = !(ctx.options && ctx.options.seconds === false);
      sc.style.display = showSec ? '' : 'none';
      // monotonic angle so the hand never spins backwards at :00
      sc.style.transform = `rotate(${startAngle + (Math.floor(Date.now() / 1000) - startSec) * 6}deg)`;
      $(el, '.dnum').textContent = now.getDate();
    }
    everySecond(tick);
    return { settings: tick };
  };

  // ---------------------------------------------------------------- date
  W.date = (el) => {
    el.innerHTML = `
      <div class="month"></div>
      <div class="day"></div>
      <div><div class="wd"></div><div class="small muted sub"></div></div>`;
    let last = null;
    function tick() {
      const now = new Date();
      if (now.getDate() === last) return;
      last = now.getDate();
      $(el, '.month').textContent = fmt(now, { month: 'long' });
      $(el, '.day').textContent = now.getDate();
      $(el, '.wd').textContent = fmt(now, { weekday: 'long' });
      $(el, '.sub').textContent = `Day ${dayOfYear(now)} of ${daysInYear(now.getFullYear())} · Week ${isoWeek(now)}`;
    }
    everySecond(tick);
  };

  // ---------------------------------------------------------------- weather
  function weatherEmpty(el, ctx, data) {
    if (data && data.needsLocation) {
      el.innerHTML = `<div class="empty-state">
          <div class="icon">${weatherIcon(2, true)}</div>
          <div class="title">Where are you?</div>
          <button class="pill-btn" data-nodrag>Set your city</button></div>`;
      $(el, 'button').onclick = () => ctx.openManager('settings');
      return true;
    }
    if (!data || data.error) {
      el.innerHTML = `<div class="empty-state">
          <div class="icon" style="opacity:.6">${weatherIcon(3, true)}</div>
          <div class="small muted">${data ? 'Can’t reach the weather right now' : 'Loading weather…'}</div></div>`;
      return true;
    }
    return false;
  }

  W.weather = (el, ctx) => {
    let data = null;
    function render() {
      if (weatherEmpty(el, ctx, data)) return;
      const mode = (ctx.options && ctx.options.forecast) || 'daily';
      const items = mode === 'hourly'
        ? data.hourly.slice(0, 6).map(h => {
          const d = new Date(h.time);
          const lbl = ctx.settings.clock24 ? `${d.getHours()}:00` : `${d.getHours() % 12 || 12} ${d.getHours() < 12 ? 'AM' : 'PM'}`;
          return { lbl, icon: weatherIcon(h.code, h.isDay), t: `${h.temp}°` };
        })
        : data.daily.slice(1, 7).map(d => ({
          lbl: fmt(new Date(d.date + 'T12:00'), { weekday: 'short' }),
          icon: weatherIcon(d.code, true),
          t: `${d.max}°<span>${d.min}°</span>`,
        }));
      el.innerHTML = `
        <div class="top">
          <div class="grow">
            <div class="city">${UI.pin}<span class="ellipsis">${esc(data.location)}</span></div>
            <div class="temp">${data.temp}°</div>
          </div>
          <div class="now">
            <div><div class="cond">${condition(data.code)}</div>
              <div class="hl">H ${data.high}° · L ${data.low}°</div></div>
            <div class="icon">${weatherIcon(data.code, data.isDay)}</div>
          </div>
        </div>
        <div class="fc">${items.map(i => `<div><div class="lbl">${i.lbl}</div><div class="icon">${i.icon}</div><div class="t">${i.t}</div></div>`).join('')}</div>`;
    }
    render();
    ctx.subscribe('weather', d => { data = d; render(); });
    return { settings: render };
  };

  W['weather-small'] = (el, ctx) => {
    let data = null;
    function render() {
      if (weatherEmpty(el, ctx, data)) return;
      el.innerHTML = `
        <div class="row" style="align-items:flex-start">
          <div class="grow city">${UI.pin}<span class="ellipsis">${esc(data.location)}</span></div>
          <div class="icon">${weatherIcon(data.code, data.isDay)}</div>
        </div>
        <div class="temp">${data.temp}°</div>
        <div class="cond ellipsis">${condition(data.code)}</div>
        <div class="hl">H ${data.high}° · L ${data.low}° · Feels ${data.feels}°</div>`;
    }
    render();
    ctx.subscribe('weather', d => { data = d; render(); });
    return { settings: render };
  };

  // ---------------------------------------------------------------- now playing
  function extractPalette(img) {
    const N = 28;
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, N, N);
    const px = g.getImageData(0, 0, N, N).data;
    const buckets = new Map();
    for (let i = 0; i < px.length; i += 4) {
      const r = px[i], gg = px[i + 1], b = px[i + 2];
      const key = (r >> 5) << 6 | (gg >> 5) << 3 | (b >> 5);
      const max = Math.max(r, gg, b), min = Math.min(r, gg, b);
      const sat = max ? (max - min) / max : 0;
      const e = buckets.get(key) || { r: 0, g: 0, b: 0, n: 0, w: 0 };
      e.r += r; e.g += gg; e.b += b; e.n++; e.w += 0.35 + sat;
      buckets.set(key, e);
    }
    const ranked = [...buckets.values()].map(e => ({ rgb: [e.r / e.n, e.g / e.n, e.b / e.n], w: e.w }))
      .sort((a, b) => b.w - a.w);
    const picked = [];
    for (const c2 of ranked) {
      if (picked.every(p => Math.hypot(p[0] - c2.rgb[0], p[1] - c2.rgb[1], p[2] - c2.rgb[2]) > 70)) picked.push(c2.rgb);
      if (picked.length === 3) break;
    }
    while (picked.length < 3) picked.push(picked[0] || [60, 60, 70]);
    return picked;
  }

  function rgbToHsl([r, g, b]) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0; const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h /= 6;
    }
    return [h * 360, s * 100, l * 100];
  }
  const hsl = (rgb, lMin, lMax, sBoost = 1) => {
    const [h, s, l] = rgbToHsl(rgb);
    return `hsl(${h.toFixed(0)} ${Math.min(90, s * sBoost).toFixed(0)}% ${Math.max(lMin, Math.min(lMax, l)).toFixed(0)}%)`;
  };

  const fmtDur = s => {
    s = Math.max(0, Math.round(s));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return h ? `${h}:${pad2(m)}:${pad2(sec)}` : `${m}:${pad2(sec)}`;
  };

  W.media = (el, ctx) => {
    el.innerHTML = `
      <div class="art">${UI.music}<img alt=""></div>
      <div class="info">
        <div class="src"><span class="eq"><i></i><i></i><i></i></span><span class="ellipsis srctext"></span></div>
        <div class="title"></div>
        <div class="artist ellipsis"></div>
        <div class="prog"><div class="bar"><i></i></div><div class="times"><span class="cur"></span><span class="rem"></span></div></div>
        <div class="ctrls">
          <button class="btn prev" data-nodrag title="Previous">${UI.prev}</button>
          <button class="btn glass play" data-nodrag title="Play / pause">${UI.play}</button>
          <button class="btn next" data-nodrag title="Next">${UI.next}</button>
        </div>
      </div>`;
    const img = $(el, '.art img');
    let st = { active: false };
    let thumb = null;

    $(el, '.prev').onclick = () => ctx.command('prev');
    $(el, '.next').onclick = () => ctx.command('next');
    $(el, '.play').onclick = () => {
      ctx.command('toggle');
      st.status = st.status === 4 ? 5 : 4;   // optimistic
      renderStatus();
    };

    img.onload = () => {
      img.classList.add('show');
      try {
        const [a, b, c] = extractPalette(img);
        ctx.setPalette({ base: hsl(a, 8, 16, 1.1), blobs: [hsl(a, 28, 46, 1.25), hsl(b, 20, 38, 1.2), hsl(c, 32, 55, 1.2)] });
      } catch { ctx.setPalette(null); }
    };

    function position() {
      if (!st.duration) return 0;
      let p = st.position || 0;
      if (st.status === 4 && st.updated) p += (Date.now() - st.updated) / 1000;
      return Math.min(st.duration, Math.max(0, p));
    }

    function renderStatus() {
      const playing = st.status === 4;
      $(el, '.play').innerHTML = playing ? UI.pause : UI.play;
      $(el, '.eq').classList.toggle('paused', !playing);
    }

    function renderProgress() {
      const hasTimeline = st.active && st.duration > 1;
      $(el, '.prog').style.display = hasTimeline ? '' : 'none';
      if (!hasTimeline) return;
      const p = position();
      $(el, '.bar i').style.width = (100 * p / st.duration) + '%';
      $(el, '.cur').textContent = fmtDur(p);
      $(el, '.rem').textContent = '-' + fmtDur(st.duration - p);
    }

    function render() {
      const active = st.active && (st.title || st.artist);
      $(el, '.ctrls').style.visibility = active ? '' : 'hidden';
      $(el, '.eq').style.display = active ? '' : 'none';
      if (!active) {
        $(el, '.srctext').textContent = 'Now playing';
        $(el, '.title').textContent = 'Nothing playing';
        $(el, '.artist').textContent = 'Play something in Spotify or your browser';
        img.classList.remove('show'); img.removeAttribute('src'); thumb = null;
        ctx.setPalette(null);
        renderProgress();
        return;
      }
      $(el, '.srctext').innerHTML = `Now playing · ${esc(st.appName || 'Media')}` + (st.duration > 1 ? '' : ' <span class="live">LIVE</span>');
      $(el, '.title').textContent = st.title || 'Unknown title';
      $(el, '.artist').textContent = st.artist || st.album || '';
      $(el, '.prev').disabled = st.canPrev === false;
      $(el, '.next').disabled = st.canNext === false;
      if (st.thumb !== thumb) {
        thumb = st.thumb;
        img.classList.remove('show');
        if (thumb) img.src = thumb; else { img.removeAttribute('src'); ctx.setPalette(null); }
      }
      renderStatus();
      renderProgress();
    }

    render();
    ctx.subscribe('media', d => { st = d || { active: false }; render(); });
    setInterval(renderProgress, 500);
  };

  // ---------------------------------------------------------------- system
  W.system = (el, ctx) => {
    const R = ring(78, 7);
    el.innerHTML = `
      <div class="rings">
        <div class="gauge cpu">${R.html}<div class="val"><span><span class="v">–</span><small>%</small></span></div><div class="lbl">CPU</div></div>
        <div class="gauge ram">${R.html}<div class="val"><span><span class="v">–</span><small>%</small></span></div><div class="lbl">Memory</div></div>
      </div>
      <div class="foot"></div>`;
    const tone = p => (p >= 90 ? 'var(--bad)' : p >= 75 ? 'var(--warn)' : '#fff');
    ctx.subscribe('system', s => {
      if (!s) return;
      for (const k of ['cpu', 'ram']) {
        const g = $(el, '.gauge.' + k);
        R.set(g, s[k], tone(s[k]));
        $(g, '.v').textContent = s[k];
      }
      $(el, '.gauge.ram').title = `${s.ramUsedGB} of ${s.ramTotalGB} GB`;
      const bits = [];
      if (s.gpu) bits.push(`<span><b>GPU</b>${s.gpu.temp}°</span>`);
      if (s.disk !== null) bits.push(`<span><b>Disk</b>${s.disk}%</span>`);
      if (!s.gpu) {
        const h = Math.floor(s.uptime / 3600), m = Math.floor((s.uptime % 3600) / 60);
        bits.push(`<span><b>Up</b>${h ? h + 'h ' : ''}${m}m</span>`);
      }
      $(el, '.foot').innerHTML = bits.join('');
    });
  };

  // ---------------------------------------------------------------- devices / batteries
  W.devices = (el, ctx) => {
    const R = ring(60, 5);
    let list = null;
    let pc = null;

    function render() {
      const items = [];
      if (pc) items.push(pc);
      if (list) {
        const sorted = [...list].sort((a, b) => (b.connected - a.connected) || a.name.localeCompare(b.name));
        items.push(...sorted);
      }
      // One or two devices get a roomier layout with names instead of a mostly empty grid.
      el.classList.remove('solo', 'duo');
      if (items.length === 1 || items.length === 2) {
        const big = items.length === 1;
        const RB = ring(big ? 104 : 74, big ? 7 : 6);
        el.classList.add(big ? 'solo' : 'duo');
        el.innerHTML = items.map(d => `
          <div class="dev${d.connected === false ? ' off' : ''}">
            <div class="ringbox">${RB.html}<div class="ico">${d.pc ? UI.laptop : deviceIcon(d.name)}</div>
              ${d.charging ? `<div class="charge">${UI.bolt}</div>` : ''}</div>
            <div class="pct">${d.battery}%</div>
            <div class="name ellipsis">${esc(d.name)}</div>
          </div>`).join('');
        el.querySelectorAll('.dev').forEach((n, i) => RB.set(n, items[i].battery, levelColor(items[i].battery)));
        return;
      }
      const tiles = items.slice(0, 4);
      while (tiles.length < 4) tiles.push(null);
      el.innerHTML = tiles.map(d => {
        if (!d) return `<div class="dev empty"><div class="ringbox">${R.html}<div class="ico faint">${list === null ? '' : UI.bluetooth}</div></div><div class="pct">${list === null ? '···' : '—'}</div></div>`;
        return `<div class="dev${d.connected === false ? ' off' : ''}" title="${esc(d.name)}${d.connected === false ? ' (disconnected)' : ''}">
            <div class="ringbox">${R.html}<div class="ico">${d.pc ? UI.laptop : deviceIcon(d.name)}</div>
              ${d.charging ? `<div class="charge">${UI.bolt}</div>` : ''}</div>
            <div class="pct">${d.battery}%</div></div>`;
      }).join('');
      const nodes = el.querySelectorAll('.dev');
      tiles.forEach((d, i) => {
        if (d) R.set(nodes[i], d.battery, levelColor(d.battery));
        else R.set(nodes[i], null);
      });
    }

    render();
    ctx.subscribe('devices', d => { list = Array.isArray(d) ? d : null; render(); });

    // Laptop battery, if this machine has one (desktops report "charging, 100%, chargingTime 0").
    if (!ctx.demo && navigator.getBattery) {
      navigator.getBattery().then(b => {
        const update = () => {
          const isDesktop = b.charging && b.level === 1 && b.chargingTime === 0;
          pc = isDesktop ? null : { name: 'This PC', battery: Math.round(b.level * 100), charging: b.charging, connected: true, pc: true };
          render();
        };
        update();
        b.addEventListener('levelchange', update);
        b.addEventListener('chargingchange', update);
      });
    }
  };

  window.Widgets = W;
  window.WidgetKit = { $, pad2, timeParts, timeHTML, isoWeek, dayOfYear, daysInYear, fmt, greeting, ring, levelColor, esc, everySecond, weatherEmpty, LOCALE };
})();
