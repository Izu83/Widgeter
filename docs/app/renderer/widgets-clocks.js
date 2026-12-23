// More time and weather widgets: flip clock, rings, binary, 24-hour dial, week, days since, dates, workday,
// alarm, timer, stopwatch, five days, rain, wind, air details, what to wear and the moon.
(function () {
  const W = window.Widgets;
  const { UI, weatherIcon } = window.Icons;
  const { $, pad2, timeParts, timeHTML, isoWeek, fmt, esc, everySecond, weatherEmpty, moonPhase, moonSVG, chime } = window.WidgetKit;

  const midnight = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const daysBetween = (a, b) => Math.round((midnight(b) - midnight(a)) / 864e5);
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const span = ms => {
    const m = Math.max(0, Math.ceil(ms / 60000));
    const h = Math.floor(m / 60);
    return h ? `${h}h ${pad2(m % 60)}m` : `${m}m`;
  };
  const hmText = (h, m, clock24) => {
    const t = timeParts(new Date(2000, 0, 1, h, m), clock24);
    return t.hm + (t.ampm ? ' ' + t.ampm : '');
  };
  const parseHM = s => {
    const m = /^(\d{1,2}):(\d{2})$/.exec(s || '');
    return m ? [Number(m[1]), Number(m[2])] : null;
  };

  // ---------------------------------------------------------------- flip clock
  W.flip = (el, ctx) => {
    let shown = '';
    function digits() {
      const now = new Date();
      let h = now.getHours();
      if (!ctx.settings.clock24) h = h % 12 || 12;
      return pad2(h) + pad2(now.getMinutes());
    }
    el.innerHTML = [0, 1, 2, 3].map(i => `${i === 2 ? '<div class="fcolon"><i></i><i></i></div>' : ''}
      <div class="fd"><span class="ht"></span><span class="hb"></span><span class="ht leaf1"></span><span class="hb leaf2"></span></div>`).join('')
      + '<div class="fampm small muted"></div>';
    function tick() {
      const next = digits();
      $(el, '.fampm').textContent = timeParts(new Date(), ctx.settings.clock24).ampm;
      if (next === shown) return;
      el.querySelectorAll('.fd').forEach((d, i) => {
        const was = shown[i] ?? next[i], now = next[i];
        const [top, bottom, leaf1, leaf2] = d.children;
        top.textContent = leaf2.textContent = now;
        bottom.textContent = leaf1.textContent = was;
        d.classList.remove('go');
        if (was !== now) {
          void d.offsetWidth;
          d.classList.add('go');
          setTimeout(() => { bottom.textContent = now; d.classList.remove('go'); }, 620);
        }
      });
      shown = next;
    }
    everySecond(tick);
    return { settings: tick };
  };

  // ---------------------------------------------------------------- time rings
  W.rings = (el, ctx) => {
    const R = [80, 64, 48], colors = ['#8af0c8', '#9db4ff', '#ffb7a1'];
    el.innerHTML = `<svg viewBox="0 0 180 180">${R.map((r, i) => {
      const c = 2 * Math.PI * r;
      return `<circle cx="90" cy="90" r="${r}" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="10"/>
        <circle class="r${i}" cx="90" cy="90" r="${r}" fill="none" stroke="${colors[i]}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c}" transform="rotate(-90 90 90)"/>`;
    }).join('')}</svg><div class="rtime num"></div>`;
    everySecond(() => {
      const d = new Date();
      const s = d.getSeconds(), m = d.getMinutes() + s / 60, h = (d.getHours() % 12) + m / 60;
      [h / 12, m / 60, s / 60].forEach((p, i) => {
        const c = 2 * Math.PI * R[i];
        const ring = $(el, '.r' + i);
        ring.style.strokeDashoffset = c * (1 - p);
        ring.style.opacity = p < 0.004 ? 0 : 1;
      });
      $(el, '.rtime').innerHTML = timeHTML(d, ctx.settings.clock24);
    });
  };

  // ---------------------------------------------------------------- binary clock
  W.binary = (el, ctx) => {
    el.innerHTML = `<div class="bgrid">${[0, 1, 2, 3, 4, 5].map(() => `<div class="bcolm">${[8, 4, 2, 1].map(b => `<i data-b="${b}"></i>`).join('')}<b class="num"></b></div>`).join('')}</div>
      <div class="blab small muted"><span>Hours</span><span>Minutes</span><span>Seconds</span></div>`;
    const cols = [...el.querySelectorAll('.bcolm')];
    everySecond(() => {
      const d = new Date();
      const h = ctx.settings.clock24 ? d.getHours() : d.getHours() % 12 || 12;
      const text = pad2(h) + pad2(d.getMinutes()) + pad2(d.getSeconds());
      cols.forEach((col, i) => {
        const n = Number(text[i]);
        col.querySelectorAll('i').forEach(dot => dot.classList.toggle('on', !!(n & Number(dot.dataset.b))));
        $(col, 'b').textContent = n;
      });
    });
  };

  // ---------------------------------------------------------------- 24-hour dial
  W.daydial = (el, ctx) => {
    let data = null;
    const mins = s => { const [h, m] = s.split('T')[1].split(':').map(Number); return h * 60 + m; };
    // midnight at the bottom, noon at the top
    const point = (m, r) => { const a = ((m / 1440) * 360 + 90) * Math.PI / 180; return [90 + r * Math.cos(a), 90 + r * Math.sin(a)]; };
    function render() {
      const known = data && data.sunrise && data.sunset && !ctx.demo; // the preview's sun moves with the clock
      const rise = known ? mins(data.sunrise) : 360, set = known ? mins(data.sunset) : 1080;
      const now = new Date();
      const m = now.getHours() * 60 + now.getMinutes();
      const [x1, y1] = point(rise, 74), [x2, y2] = point(set, 74), [sx, sy] = point(m, 74);
      const day = m >= rise && m < set;
      const ticks = Array.from({ length: 24 }, (_, i) => {
        const [a, b] = point(i * 60, 62), [c, d] = point(i * 60, i % 6 ? 59 : 55);
        return `<path d="M${a.toFixed(1)} ${b.toFixed(1)}L${c.toFixed(1)} ${d.toFixed(1)}"/>`;
      }).join('');
      el.innerHTML = `<svg viewBox="0 0 180 180">
          <circle cx="90" cy="90" r="74" fill="none" stroke="rgba(10,14,50,.55)" stroke-width="12"/>
          <path d="M${x1} ${y1}A74 74 0 ${set - rise > 720 ? 1 : 0} 1 ${x2} ${y2}" fill="none" stroke="#ffcf6b" stroke-opacity=".85" stroke-width="12" stroke-linecap="round"/>
          <g stroke="rgba(255,255,255,.4)" stroke-width="1.5" stroke-linecap="round">${ticks}</g>
          <circle cx="${sx}" cy="${sy}" r="10" fill="${day ? '#fff4cf' : '#dfe3ff'}" stroke="#10163a" stroke-width="3"/></svg>
        <div class="dmid"><div class="dtime num">${timeHTML(now, ctx.settings.clock24)}</div><div class="small muted">${day ? `Dark in ${span((set - m) * 60000)}` : `Light in ${span(((rise - m + 1440) % 1440) * 60000)}`}</div></div>`;
    }
    let last = null;
    everySecond(() => { const k = new Date().getMinutes(); if (k !== last) { last = k; render(); } });
    ctx.subscribe('weather', d => { data = d; render(); });
    return { settings: render };
  };

  /** Re-render when the date changes. */
  function daily(render) {
    let last = null;
    everySecond(() => { const k = new Date().toDateString(); if (k !== last) { last = k; render(); } });
    return { settings: render };
  }

  // ---------------------------------------------------------------- this week
  W.week = (el, ctx) => daily(() => {
    const now = new Date();
    const start = midnight(now);
    start.setDate(start.getDate() - (ctx.settings.weekStartsMonday ? (now.getDay() + 6) % 7 : now.getDay()));
    const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
    el.innerHTML = `
      <div class="wkhead"><span class="wkmonth">${fmt(now, { month: 'long' })}</span><span class="small muted">Week ${isoWeek(now)}</span></div>
      <div class="wkrow">${days.map(d => {
        const today = d.toDateString() === now.toDateString();
        return `<div class="wkday${today ? ' today' : d < now ? ' past' : ''}"><span>${fmt(d, { weekday: 'short' })}</span><b class="num">${d.getDate()}</b></div>`;
      }).join('')}</div>`;
  });

  // ---------------------------------------------------------------- days since
  W.since = (el, ctx) => daily(() => {
    const o = ctx.options;
    const from = o.date ? new Date(o.date + 'T00:00') : null;
    if (!from || isNaN(from)) {
      el.innerHTML = `<div class="nempty">${UI.leaf}<div>Double-click to choose what you’re counting from</div></div>`;
      return;
    }
    const now = new Date();
    const n = daysBetween(from, now);
    let months = (now.getFullYear() - from.getFullYear()) * 12 + now.getMonth() - from.getMonth();
    if (now.getDate() < from.getDate()) months--;
    const y = Math.floor(months / 12), mo = months % 12;
    const longer = [y > 0 && plural(y, 'year'), mo > 0 && plural(mo, 'month')].filter(Boolean).join(', ');
    el.innerHTML = `<div class="ctitle"><span class="ellipsis">${esc(o.title || 'Going strong')}</span></div>
      <div class="cbig"><span class="n num${Math.abs(n) > 999 ? ' long' : ''}">${Math.abs(n)}</span><span class="u">${Math.abs(n) === 1 ? 'day' : 'days'}</span></div>
      <div class="cfoot small muted">${n < 0 ? 'to go' : longer || 'Since ' + fmt(from, { day: 'numeric', month: 'long' })}</div>`;
  });

  // ---------------------------------------------------------------- birthdays & dates
  W.dates = (el, ctx) => daily(() => {
    const now = midnight(new Date());
    const list = (ctx.options.items || []).filter(i => i.name && /^\d{4}-\d{2}-\d{2}$/.test(i.date)).map(i => {
      const [, m, d] = i.date.split('-').map(Number);
      const next = new Date(now.getFullYear(), m - 1, d);
      if (next < now) next.setFullYear(next.getFullYear() + 1);
      return { name: i.name, next, left: daysBetween(now, next) };
    }).sort((a, b) => a.left - b.left).slice(0, 4);
    if (!list.length) {
      el.innerHTML = `<div class="nempty">${UI.gift}<div>Double-click to add birthdays and dates</div></div>`;
      return;
    }
    el.innerHTML = `<div class="eyebrow">Coming up</div><div class="dlist">${list.map(i => `
      <div class="ditem${i.left === 0 ? ' now' : ''}"><div class="grow"><div class="dname ellipsis">${esc(i.name)}</div>
        <div class="small muted">${fmt(i.next, { day: 'numeric', month: 'short' })}</div></div>
        <b class="num">${i.left === 0 ? 'Today' : i.left === 1 ? 'Tomorrow' : i.left + 'd'}</b></div>`).join('')}</div>`;
  });

  // ---------------------------------------------------------------- workday
  W.workday = (el, ctx) => {
    el.innerHTML = `<div class="eyebrow">Workday</div><div class="wdbig num"></div><div class="small muted wds"></div>
      <div class="wdfoot"><div class="pbar"><i></i></div><div class="wdr small muted num"><span></span><span></span></div></div>`;
    function tick() {
      const now = new Date();
      const [sh, sm] = parseHM(ctx.options.start) || [9, 0];
      const [eh, em] = parseHM(ctx.options.end) || [17, 0];
      const days = ctx.options.days || [1, 2, 3, 4, 5];
      const start = new Date(now); start.setHours(sh, sm, 0, 0);
      const end = new Date(now); end.setHours(eh, em, 0, 0);
      const set = (big, sub, p) => {
        $(el, '.wdbig').textContent = big; $(el, '.wds').textContent = sub;
        $(el, '.pbar i').style.width = p * 100 + '%';
      };
      if (!days.includes(now.getDay())) set('Day off', 'Enjoy it', 0);
      else if (now < start) set(span(start - now), 'until you start', 0);
      else if (now >= end) set('All done', 'See you next time', 1);
      else set(span(end - now), 'until you’re done', (now - start) / (end - start));
      const foot = $(el, '.wdr').children;
      foot[0].textContent = hmText(sh, sm, ctx.settings.clock24);
      foot[1].textContent = hmText(eh, em, ctx.settings.clock24);
    }
    everySecond(tick);
    return { settings: tick };
  };

  // ---------------------------------------------------------------- alarm
  // The main process rings alarms and timers, so they work while the widget is covered or hidden.
  const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

  W.alarm = (el, ctx) => {
    let ringing = false, loop = null, off = null, last = null;
    const time = () => parseHM(ctx.options.time) || [7, 0];
    const days = () => ctx.options.days || [1, 2, 3, 4, 5];
    const ringsIn = ms => (ms > 864e5 ? plural(Math.floor(ms / 864e5), 'day') : span(ms));
    function next() {
      for (let i = 0; i < 8; i++) {
        const d = new Date(); d.setDate(d.getDate() + i); d.setHours(...time(), 0, 0);
        if (d > new Date() && days().includes(d.getDay())) return d;
      }
      return null;
    }
    function render() {
      const on = !!ctx.options.on;
      const order = ctx.settings.weekStartsMonday ? [1, 2, 3, 4, 5, 6, 0] : [0, 1, 2, 3, 4, 5, 6];
      const n = on ? next() : null;
      el.classList.toggle('off', !on);
      el.classList.toggle('ringing', ringing);
      el.innerHTML = `<div class="alhead"><span class="eyebrow ellipsis">${esc(ctx.options.label || 'Alarm')}</span>
          <button class="switch${on ? ' on' : ''}" data-nodrag role="switch" aria-checked="${on}" title="Turn the alarm on or off"><i></i></button></div>
        <div class="altime num">${timeHTML(new Date(2000, 0, 1, ...time()), ctx.settings.clock24)}</div>
        <div class="small muted">${ringing ? 'Click to stop' : !on ? 'Off' : n ? 'Rings in ' + ringsIn(n - Date.now()) : 'No days picked'}</div>
        <div class="aldays">${order.map(d => `<span class="${days().includes(d) ? 'on' : ''}">${DAY_LETTERS[d]}</span>`).join('')}</div>`;
      $(el, '.switch').onclick = e => { e.stopPropagation(); stop(); ctx.setOptions({ on: !ctx.options.on, fired: null }); render(); };
    }
    function stop() { ringing = false; clearInterval(loop); clearTimeout(off); }
    ctx.onRing(what => {
      stop();
      if (what === 'stop') return render();
      ringing = true;
      chime();
      loop = setInterval(chime, 3000);
      off = setTimeout(() => { stop(); render(); }, 60000);
      render();
    });
    el.addEventListener('click', () => { if (ringing) { stop(); render(); } });
    everySecond(() => { const k = new Date().getMinutes(); if (k !== last) { last = k; render(); } });
    return { settings: render };
  };

  // ---------------------------------------------------------------- timer
  W.timer = (el, ctx) => {
    el.innerHTML = `<div class="eyebrow">Timer</div><div class="tmbig num"></div>
      <div class="tmchips">${[1, 5, 10].map(m => `<button class="tchip" data-nodrag data-m="${m}">+${m}m</button>`).join('')}</div>
      <div class="tmctrl"><button class="btn rs" data-nodrag title="Reset">${UI.reset}</button><button class="btn glass go" data-nodrag title="Start / pause"></button></div>`;
    const running = () => !!ctx.options.endAt;
    const left = () => (running() ? Math.max(0, Math.ceil((ctx.options.endAt - Date.now()) / 1000)) : ctx.options.left ?? 300);
    function tick() {
      const s = left();
      const h = Math.floor(s / 3600);
      $(el, '.tmbig').textContent = h ? `${h}:${pad2(Math.floor((s % 3600) / 60))}:${pad2(s % 60)}` : `${Math.floor(s / 60)}:${pad2(s % 60)}`;
      $(el, '.tmbig').classList.toggle('long', h > 0);
      $(el, '.go').innerHTML = running() ? UI.pause : UI.play;
      $(el, '.go').disabled = !s;
    }
    el.querySelectorAll('.tchip').forEach(b => {
      b.onclick = () => {
        const s = Math.min(359999, left() + Number(b.dataset.m) * 60);
        ctx.setOptions(running() ? { endAt: Date.now() + s * 1000, total: s } : { left: s, total: s });
        tick();
      };
    });
    $(el, '.go').onclick = () => {
      const s = left();
      ctx.setOptions(running() ? { endAt: null, left: s } : { endAt: Date.now() + s * 1000, total: ctx.options.total || s });
      tick();
    };
    // the first press goes back to the full time, the next one clears it
    $(el, '.rs').onclick = () => {
      const total = ctx.options.total || 0;
      const full = left() === total ? 0 : total;
      ctx.setOptions({ endAt: null, left: full, total: full });
      tick();
    };
    let chimes = [];
    ctx.onRing(what => {
      chimes.forEach(clearTimeout);
      if (what === 'stop') { el.classList.remove('rung'); return; }
      chimes = [0, 2200, 4400].map(t => setTimeout(chime, t));
      el.classList.add('rung');
      setTimeout(() => el.classList.remove('rung'), 8000);
    });
    everySecond(tick);
    return { settings: tick };
  };

  // ---------------------------------------------------------------- stopwatch
  W.stopwatch = (el, ctx) => {
    el.innerHTML = `<div class="eyebrow">Stopwatch</div><div class="swbig num"></div><div class="swlaps small num"></div>
      <div class="tmctrl"><button class="btn rs" data-nodrag></button><button class="btn glass go" data-nodrag title="Start / stop"></button></div>`;
    let timer = null;
    const running = () => !!ctx.options.startAt;
    const ms = () => (ctx.options.acc || 0) + (running() ? Date.now() - ctx.options.startAt : 0);
    const text = v => {
      const t = Math.floor(v / 100), s = Math.floor(t / 10), h = Math.floor(s / 3600);
      return `${h ? h + ':' + pad2(Math.floor((s % 3600) / 60)) : Math.floor(s / 60)}:${pad2(s % 60)}${h ? '' : '.' + (t % 10)}`;
    };
    const paint = () => { $(el, '.swbig').textContent = text(ms()); };
    function render() {
      paint();
      const laps = ctx.options.laps || [];
      $(el, '.swlaps').innerHTML = laps.slice(-2).reverse().map((l, i) => `<div><span class="muted">Lap ${laps.length - i}</span><b>${text(l)}</b></div>`).join('');
      $(el, '.go').innerHTML = running() ? UI.pause : UI.play;
      $(el, '.rs').innerHTML = running() ? UI.flag : UI.reset;
      $(el, '.rs').title = running() ? 'Lap' : 'Reset';
      clearInterval(timer);
      if (running()) timer = setInterval(paint, 100);
    }
    $(el, '.go').onclick = () => {
      ctx.setOptions(running() ? { acc: ms(), startAt: null } : { startAt: Date.now() });
      render();
    };
    $(el, '.rs').onclick = () => {
      if (running()) {
        const laps = ctx.options.laps || [];
        // lapAt is the total at the last lap, so trimming old laps can't skew the next one
        const total = ms();
        ctx.setOptions({ laps: [...laps, total - (ctx.options.lapAt || 0)].slice(-50), lapAt: total });
      } else ctx.setOptions({ acc: 0, startAt: null, laps: [], lapAt: 0 });
      render();
    };
    render();
    return { settings: render };
  };

  /** A widget that only draws the weather: handles "no city yet" and loading states. */
  const weatherWidget = draw => (el, ctx) => {
    let data = null;
    const render = () => { if (!weatherEmpty(el, ctx, data)) draw(el, ctx, data); };
    ctx.subscribe('weather', d => { data = d; render(); });
    return { settings: render };
  };

  // ---------------------------------------------------------------- five days
  W.forecast = weatherWidget((el, ctx, data) => {
    const days = (data.daily || []).slice(0, 5);
    const lo = Math.min(...days.map(d => d.min)), hi = Math.max(...days.map(d => d.max));
    const range = Math.max(1, hi - lo);
    el.innerHTML = days.map((d, i) => `<div class="f5">
        <span class="fday">${i === 0 ? 'Today' : fmt(new Date(d.date + 'T12:00'), { weekday: 'short' })}</span>
        <span class="fico">${weatherIcon(d.code, true)}</span>
        <span class="flo num muted">${d.min}°</span>
        <span class="fbar"><i style="left:${((d.min - lo) / range) * 100}%;right:${((hi - d.max) / range) * 100}%"></i></span>
        <span class="fhi num">${d.max}°</span></div>`).join('');
  });

  // ---------------------------------------------------------------- rain
  W.rain = weatherWidget((el, ctx, data) => {
    const hrs = (data.next24 || []).slice(0, 12);
    if (!hrs.length) return;
    const peak = Math.max(...hrs.map(h => h.rain));
    const first = hrs.findIndex(h => h.rain >= 50);
    const at = i => hmText(Number(hrs[i].time.slice(11, 13)), 0, ctx.settings.clock24);
    const title = first === 0 ? 'Take an umbrella' : first > 0 ? `Rain around ${at(first)}` : peak >= 25 ? 'Maybe a few drops' : 'Staying dry';
    el.innerHTML = `<div class="rhead"><i>${first >= 0 || peak >= 25 ? UI.umbrella : UI.sun}</i><span class="small muted">Next 12 hours</span></div>
      <div class="rtitle">${title}</div>
      <div class="rbars">${hrs.map(h => `<i style="height:${Math.max(4, h.rain)}%;opacity:${0.35 + h.rain / 155}"></i>`).join('')}</div>
      <div class="rfoot small muted num"><span>Now</span><span>${typeof data.rainToday === 'number' ? data.rainToday + ' mm today' : peak + '% at most'}</span></div>`;
  });

  // ---------------------------------------------------------------- wind
  const POINTS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
  const windWord = (v, unit) => {
    const kmh = unit === 'mph' ? v * 1.609 : v;
    return [[2, 'Calm'], [12, 'Light breeze'], [29, 'Breezy'], [50, 'Windy'], [75, 'Very windy'], [Infinity, 'Stormy']].find(b => kmh < b[0])[1];
  };
  W.wind = weatherWidget((el, ctx, data) => {
    const dir = data.windDir ?? 0;
    const ticks = Array.from({ length: 36 }, (_, i) => `<path d="M60 6v${i % 9 ? 4 : 8}" transform="rotate(${i * 10} 60 60)" opacity="${i % 9 ? 0.35 : 0.9}"/>`).join('');
    // the wind is named after where it comes from; the arrow shows where it blows to
    el.innerHTML = `<div class="wcomp"><svg viewBox="0 0 120 120">
          <g stroke="#fff" stroke-width="1.6" stroke-linecap="round">${ticks}</g>
          <g transform="rotate(${dir + 180} 60 60)"><path d="M60 14l7 13q-7-4-14 0z" fill="var(--accent)"/><path d="M60 94v12" stroke="var(--accent)" stroke-width="3" stroke-linecap="round"/></g></svg>
        <div class="wspd"><b class="num">${data.wind ?? '–'}</b><span class="small muted">${data.windUnit || 'km/h'}</span></div></div>
      <div class="wfoot"><b>${windWord(data.wind || 0, data.windUnit)}</b><span class="small muted">From the ${POINTS[Math.round(dir / 45) % 8]}${data.gusts ? `, gusts ${data.gusts}` : ''}</span></div>`;
  });

  // ---------------------------------------------------------------- air details
  W.comfort = weatherWidget((el, ctx, data) => {
    const cell = (label, value, unit, note) => `<div><span class="small muted">${label}</span><b class="num">${value ?? '–'}<small>${value == null ? '' : unit}</small></b><span class="small muted">${value == null ? '' : note}</span></div>`;
    const h = data.humidity, vis = data.visibility, miles = data.units === 'f';
    const dist = vis == null ? null : Math.round((vis / (miles ? 1609 : 1000)) * 10) / 10;
    el.innerHTML = cell('Humidity', h, '%', h < 30 ? 'Dry' : h <= 60 ? 'Comfortable' : 'Humid')
      + cell('Pressure', data.pressure, ' hPa', data.pressure >= 1022 ? 'High' : data.pressure <= 1008 ? 'Low' : 'Normal')
      + cell('Clouds', data.clouds, '%', data.clouds < 25 ? 'Clear sky' : data.clouds < 75 ? 'Some clouds' : 'Covered')
      + cell('Visibility', dist === null || dist < 10 ? dist : Math.round(dist), miles ? ' mi' : ' km', vis < 1000 ? 'Foggy' : vis < 5000 ? 'Hazy' : 'Clear');
  });

  // ---------------------------------------------------------------- what to wear
  W.wear = weatherWidget((el, ctx, data) => {
    const c = data.units === 'f' ? (data.feels - 32) / 1.8 : data.feels;
    const [title, items] = c <= 0 ? ['Wrap up warm', ['🧥 Winter coat', '🧣 Scarf & hat', '🧤 Gloves']]
      : c <= 8 ? ['Coat weather', ['🧥 Warm coat', '🧣 Scarf']]
        : c <= 14 ? ['Bring a jacket', ['🧥 Jacket', '👖 Long trousers']]
          : c <= 20 ? ['A light layer', ['👕 Light jumper']]
            : c <= 27 ? ['T-shirt weather', ['👕 T-shirt', '👟 Light shoes']]
              : ['Keep it light', ['🩳 Shorts', '💧 Water bottle']];
    const list = [...items];
    if ((data.next24 || []).slice(0, 10).some(h => h.rain >= 50)) list.unshift('☔ Umbrella');
    if (data.air && data.air.uv >= 3) list.unshift('🧴 Sun cream');
    el.innerHTML = `<div class="small muted">Feels like ${data.feels}°</div><div class="wtitle">${title}</div>
      <div class="wlist">${list.slice(0, 3).map(i => `<span>${i}</span>`).join('')}</div>`;
  });

  // ---------------------------------------------------------------- moon
  W.moon = el => {
    let last = null;
    function render() {
      const { p, illum, name } = moonPhase();
      const toFull = Math.round(((1.5 - p) % 1) * 29.530588853);
      el.innerHTML = `<div class="mbig">${moonSVG(p, 42)}</div><div class="mtitle">${name}</div>
        <div class="small muted">${Math.round(illum * 100)}% lit · ${toFull === 0 || toFull >= 30 ? 'full tonight' : `full in ${plural(toFull, 'day')}`}</div>`;
    }
    everySecond(() => { const k = new Date().getHours(); if (k !== last) { last = k; render(); } });
  };

  Object.assign(window.WidgetKit, { parseHM, hmText, plural, midnight, span, daily });
})();
