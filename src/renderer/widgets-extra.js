// The third batch: brightness, volume, storage, to-do, hydration, breathe, app shortcuts,
// word clock, year in dots, next 24 hours and air quality.
(function () {
  const W = window.Widgets;
  const { UI, weatherIcon } = window.Icons;
  const { $, pad2, timeParts, dayOfYear, daysInYear, fmt, esc, everySecond, weatherEmpty } = window.WidgetKit;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /**
   * A vertical pill slider. Calls onInput(value 0-100) while dragging or scrolling.
   * Returns { set(value) } for updates coming from outside (ignored while the user is dragging).
   */
  function pillSlider(pill, onInput) {
    let active = false, lastLocal = 0;
    const fill = $(pill, '.fill');
    const show = v => { pill.style.setProperty('--v', v); pill.classList.toggle('low', v < 16); };
    const fromEvent = e => {
      const r = pill.getBoundingClientRect();
      return clamp(Math.round(((r.bottom - e.clientY) / r.height) * 100), 0, 100);
    };
    const input = v => { lastLocal = Date.now(); show(v); onInput(v); };
    pill.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      active = true;
      pill.setPointerCapture(e.pointerId);
      pill.classList.add('active');
      input(fromEvent(e));
    });
    pill.addEventListener('pointermove', e => { if (active) input(fromEvent(e)); });
    const end = () => { active = false; pill.classList.remove('active'); };
    pill.addEventListener('pointerup', end);
    pill.addEventListener('lostpointercapture', end);
    pill.addEventListener('wheel', e => {
      e.preventDefault();
      const cur = Number(pill.style.getPropertyValue('--v')) || 0;
      input(clamp(cur + (e.deltaY < 0 ? 5 : -5), 0, 100));
    }, { passive: false });
    if (fill) fill.style.transition = '';
    return {
      set(v) { if (!active && Date.now() - lastLocal > 1500) show(v); },
      get value() { return Number(pill.style.getPropertyValue('--v')) || 0; },
    };
  }

  const pillHTML = (icon, extra = '') => `<div class="pill" data-nodrag ${extra}><div class="fill"></div><i class="pico">${icon}</i></div>`;

  // ---------------------------------------------------------------- brightness
  W.brightness = (el, ctx) => {
    let key = null, sliders = new Map(), data = null;

    function build() {
      const mons = data.monitors;
      if (!mons.length) {
        el.innerHTML = `<div class="empty-state"><div class="icon">${UI.sun}</div><div class="title">No monitors found</div></div>`;
        return;
      }
      const linked = !!ctx.options.linked;
      el.innerHTML = `
        <div class="bhead"><span class="eyebrow">Brightness</span>
          ${mons.length > 1 ? `<button class="btn link${linked ? ' on' : ''}" data-nodrag title="Move all monitors together">${UI.link}</button>` : ''}</div>
        <div class="pills n${Math.min(mons.length, 4)}">${mons.slice(0, 4).map(m => `
          <div class="bcol" data-id="${esc(m.id)}">
            <div class="bpct num"></div>
            ${pillHTML(m.soft ? UI.moon : UI.sun, m.soft ? 'title="This monitor doesn’t accept brightness commands, so Widgeter dims it with a dark layer instead."' : `title="${esc(m.name)}"`)}
            <div class="bname ellipsis">${esc(m.short)}</div>
          </div>`).join('')}</div>`;
      sliders = new Map();
      el.querySelectorAll('.bcol').forEach(col => {
        const id = col.dataset.id;
        const s = pillSlider($(col, '.pill'), v => {
          const targets = ctx.options.linked ? data.monitors.map(m => m.id) : [id];
          for (const t of targets) {
            ctx.setBrightness(t, v);
            const other = sliders.get(t);
            if (t !== id && other) other.force(v);
            const pc = el.querySelector(`.bcol[data-id="${CSS.escape(t)}"] .bpct`);
            if (pc) pc.textContent = v + '%';
          }
        });
        s.force = v => { $(col, '.pill').style.setProperty('--v', v); $(col, '.pill').classList.toggle('low', v < 16); };
        sliders.set(id, s);
      });
      const link = $(el, '.link');
      if (link) link.onclick = () => { ctx.setOptions({ linked: !ctx.options.linked }); link.classList.toggle('on', !!ctx.options.linked); };
    }

    function update() {
      if (!data || !data.monitors) return;
      const k = data.monitors.map(m => m.id + (m.soft ? 's' : '')).join('|');
      if (k !== key) { key = k; build(); }
      for (const m of data.monitors) {
        const s = sliders.get(m.id);
        if (!s) continue;
        const v = m.value ?? 0;
        s.set(v);
        const pc = el.querySelector(`.bcol[data-id="${CSS.escape(m.id)}"] .bpct`);
        if (pc && m.value !== null) pc.textContent = Math.round(s.value) + '%';
        else if (pc) pc.textContent = '…';
      }
    }
    ctx.subscribe('brightness', d => { data = d; update(); });
    return { settings() { key = null; update(); } };
  };

  // ---------------------------------------------------------------- volume
  W.volume = (el, ctx) => {
    el.innerHTML = `
      <div class="vleft">
        <div class="eyebrow">Volume</div>
        <div class="vbig"><span class="n num">–</span><span class="pc">%</span></div>
        <div class="vdev small muted ellipsis"></div>
        <button class="btn glass mute" data-nodrag title="Mute">${UI.volume}</button>
      </div>
      ${pillHTML(UI.volume)}`;
    let st = null;
    const pill = $(el, '.pill');
    const slider = pillSlider(pill, v => {
      ctx.setVolume(v);
      $(el, '.n').textContent = v;
      if (st) { st.volume = v; st.muted = false; paintMute(); }
    });
    function paintMute() {
      const muted = st && (st.muted || st.volume === 0);
      el.classList.toggle('silenced', !!muted);
      $(el, '.mute').innerHTML = muted ? UI.mute : st && st.volume < 40 ? UI.volumeLow : UI.volume;
      $(pill, '.pico').innerHTML = muted ? UI.mute : UI.volume;
    }
    $(el, '.mute').onclick = () => { ctx.toggleMute(); if (st) { st.muted = !st.muted; paintMute(); } };
    ctx.subscribe('audio', s => {
      if (!s) return;
      st = { ...s };
      if (s.volume === null) { $(el, '.n').textContent = '–'; $(el, '.vdev').textContent = 'No sound device'; return; }
      slider.set(s.volume);
      $(el, '.n').textContent = Math.round(slider.value);
      $(el, '.vdev').textContent = s.device ? s.device.replace(/\s*\(.*\)\s*$/, '') : '';
      $(el, '.vdev').title = s.device || '';
      paintMute();
    });
  };

  // ---------------------------------------------------------------- storage
  W.storage = (el, ctx) => {
    const gb = v => (v >= 1000 ? (v / 1024).toFixed(1) + ' TB' : Math.round(v) + ' GB');
    ctx.subscribe('system', s => {
      const drives = (s && s.drives) || [];
      if (!drives.length) { el.innerHTML = `<div class="empty-state"><div class="icon">${UI.drive}</div><div class="title">No drives found</div></div>`; return; }
      const list = drives.slice(0, 4);
      el.className = 'content n' + list.length;
      el.innerHTML = `<div class="eyebrow">Storage</div>` + list.map(d => {
        const name = d.label || (d.letter === 'C:' ? 'System' : 'Drive');
        const col = d.used >= 90 ? 'var(--bad)' : d.used >= 75 ? 'var(--warn)' : '#fff';
        return `<div class="drow">
            <div class="dtop"><span class="ellipsis"><b>${esc(name)}</b> <span class="muted">${d.letter}</span></span><span class="muted num">${gb(d.freeGB)} free</span></div>
            <div class="pbar"><i style="width:${d.used}%;background:${col}"></i></div>
          </div>`;
      }).join('');
    });
  };

  // ---------------------------------------------------------------- to-do
  W.todo = (el, ctx) => {
    function render() {
      const items = ctx.options.items || [];
      const left = items.filter(i => !i.done).length;
      if (!items.length) {
        el.innerHTML = `<div class="eyebrow">To do</div><div class="nempty">${UI.check}<div>Double-click to add a few tasks</div></div>`;
        return;
      }
      el.innerHTML = `
        <div class="thead"><span class="eyebrow">To do</span><span class="small muted">${left ? left + ' left' : 'All done ✨'}</span></div>
        <div class="tlist">${items.map((it, i) => `
          <div class="trow${it.done ? ' done' : ''}" data-nodrag data-i="${i}">
            <i class="tcheck">${UI.check}</i><span class="ttext">${esc(it.text)}</span>
          </div>`).join('')}</div>`;
      el.querySelectorAll('.trow').forEach(row => {
        row.onclick = () => {
          const next = (ctx.options.items || []).map((it, i) => (i === Number(row.dataset.i) ? { ...it, done: !it.done } : it));
          ctx.setOptions({ items: next });
          render();
        };
      });
    }
    render();
    return { settings: render };
  };

  // ---------------------------------------------------------------- hydration
  W.water = (el, ctx) => {
    const today = () => new Date().toDateString();
    el.innerHTML = `
      <div class="wtop">
        <svg class="glass" viewBox="0 0 64 92">
          <defs>
            <clipPath id="wclip"><path d="M8 6h48l-6 78a6 6 0 0 1-6 5.5H20a6 6 0 0 1-6-5.5z"/></clipPath>
            <linearGradient id="wg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fe6ff"/><stop offset="1" stop-color="#3fa9e8"/></linearGradient>
          </defs>
          <g clip-path="url(#wclip)">
            <rect x="0" y="0" width="64" height="92" fill="rgba(255,255,255,.08)"/>
            <g class="water"><path class="wave" fill="url(#wg)" d="M-64 6 q16 -5 32 0 t32 0 t32 0 t32 0 t32 0 V120 H-64z"/></g>
          </g>
          <path d="M8 6h48l-6 78a6 6 0 0 1-6 5.5H20a6 6 0 0 1-6-5.5z" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="2"/>
          <path d="M14 14l4 64" stroke="rgba(255,255,255,.35)" stroke-width="2.5" stroke-linecap="round"/>
        </svg>
        <div class="wnums">
          <div class="eyebrow">Water</div>
          <div class="wbig num"><span class="n"></span><span class="of muted"></span></div>
          <div class="wsub small muted"></div>
        </div>
      </div>
      <div class="wbtns">
        <button class="btn glass less" data-nodrag title="One less">${UI.minus}</button>
        <button class="btn glass more" data-nodrag title="I had a glass">${UI.plus}</button>
      </div>`;
    const count = () => (ctx.options.day === today() ? ctx.options.count || 0 : 0);
    const goal = () => Number(ctx.options.goal) || 8;
    const ml = () => Number(ctx.options.glass) || 250;
    const set = n => { ctx.setOptions({ count: clamp(n, 0, 40), day: today() }); render(); };
    $(el, '.more').onclick = () => set(count() + 1);
    $(el, '.less').onclick = () => set(count() - 1);
    const litres = v => (v >= 1000 ? +(v / 1000).toFixed(2) + ' L' : v + ' ml');
    function render() {
      const c = count(), g = goal();
      const p = Math.min(1, c / g);
      $(el, '.n').textContent = c;
      $(el, '.of').textContent = ' / ' + g;
      $(el, '.wsub').textContent = c >= g ? 'Goal reached, nice!' : `${litres(c * ml())} of ${litres(g * ml())}`;
      $(el, '.water').style.transform = `translateY(${(1 - p) * 84}px)`;
      el.classList.toggle('reached', c >= g);
    }
    everySecond(() => { if (ctx.options.day && ctx.options.day !== today() && ctx.options.count) render(); });
    render();
    return { settings: render };
  };

  // ---------------------------------------------------------------- breathe
  const PATTERNS = {
    calm: { name: 'Calm', steps: [['Breathe in', 4, 1], ['Breathe out', 6, 0]] },
    box: { name: 'Box', steps: [['Breathe in', 4, 1], ['Hold', 4, 1], ['Breathe out', 4, 0], ['Hold', 4, 0]] },
    '478': { name: '4-7-8', steps: [['Breathe in', 4, 1], ['Hold', 7, 1], ['Breathe out', 8, 0]] },
  };

  W.breathe = (el, ctx) => {
    el.innerHTML = `
      <div class="bstage" data-nodrag>
        <div class="halo"></div><div class="orb"></div>
        <div class="btext"><div class="phase">Breathe</div><div class="bcount num small"></div></div>
      </div>
      <div class="bfoot small muted"></div>`;
    const orb = $(el, '.orb'), halo = $(el, '.halo');
    let running = false, step = 0, stepEnd = 0, timer = null, cycles = 0;
    const pat = () => PATTERNS[ctx.options.pattern] || PATTERNS.calm;
    const size = s => { orb.style.transform = `scale(${s})`; halo.style.transform = `scale(${s * 1.18})`; };

    function begin(i) {
      const [name, secs, to] = pat().steps[i];
      step = i;
      stepEnd = Date.now() + secs * 1000;
      orb.style.transitionDuration = halo.style.transitionDuration = secs + 's';
      size(to ? 1 : 0.55);
      $(el, '.phase').textContent = name;
      tick();
    }
    function tick() {
      if (!running) return;
      const left = Math.ceil((stepEnd - Date.now()) / 1000);
      if (left <= 0) {
        const n = (step + 1) % pat().steps.length;
        if (n === 0) cycles++;
        begin(n);
        return;
      }
      $(el, '.bcount').textContent = left;
      $(el, '.bfoot').textContent = `${pat().name} · ${cycles} ${cycles === 1 ? 'round' : 'rounds'} · tap to stop`;
    }
    function idle() {
      running = false;
      clearInterval(timer);
      orb.style.transitionDuration = halo.style.transitionDuration = '1.2s';
      size(0.72);
      $(el, '.phase').textContent = 'Breathe';
      $(el, '.bcount').textContent = '';
      $(el, '.bfoot').textContent = `${pat().name} breathing · tap to begin`;
      el.classList.remove('running');
    }
    $(el, '.bstage').onclick = () => {
      if (running) return idle();
      running = true; cycles = 0;
      el.classList.add('running');
      begin(0);
      timer = setInterval(tick, 200);
    };
    idle();
    return { settings() { if (!running) idle(); } };
  };

  // ---------------------------------------------------------------- app shortcuts
  const DEMO_APPS = [['Files', UI.folder], ['Browser', UI.globe], ['Notes', UI.note], ['Music', UI.music], ['Photos', UI.image], ['Garden', UI.leaf]];

  W.shortcuts = (el, ctx) => {
    const wide = document.body.classList.contains('w-shortcuts-wide');
    const slots = wide ? 8 : 4;
    const icons = new Map(); // path -> data URL
    function render() {
      const apps = ctx.demo ? DEMO_APPS.slice(0, slots - 1).map(([name]) => ({ name, path: name })) : (ctx.options.apps || []).slice(0, slots);
      let html = '';
      for (let i = 0; i < slots; i++) {
        const a = apps[i];
        if (a) {
          const demoIcon = ctx.demo ? DEMO_APPS[i][1] : null;
          html += `<button class="app" data-nodrag data-i="${i}" title="${esc(a.name)}">
              <span class="aico">${demoIcon ? `<i class="glyph">${demoIcon}</i>` : icons.get(a.path) ? `<img alt="" src="${icons.get(a.path)}">` : `<i class="glyph">${UI.app}</i>`}</span>
              <span class="aname ellipsis">${esc(a.name)}</span></button>`;
        } else if (i === apps.length) {
          html += `<button class="app add" data-nodrag title="Add apps"><span class="aico">${UI.plus}</span><span class="aname">Add</span></button>`;
        } else {
          html += `<div class="app ghost"></div>`;
        }
      }
      el.innerHTML = html;
      el.querySelectorAll('.app[data-i]').forEach(b => {
        b.onclick = () => {
          b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
          ctx.openShortcut(Number(b.dataset.i));
        };
      });
      const add = $(el, '.add');
      if (add) add.onclick = () => ctx.pickShortcuts();
      if (!ctx.demo) {
        apps.forEach((a, i) => {
          if (icons.has(a.path)) return;
          icons.set(a.path, null);
          ctx.shortcutIcon(i).then(src => { if (src) { icons.set(a.path, src); render(); } });
        });
      }
    }
    render();
    return { settings: render };
  };
  W['shortcuts-wide'] = W.shortcuts;
  Object.assign(window.WidgetKit, { clamp, pillSlider, pillHTML });

  // ---------------------------------------------------------------- word clock
  // Twelve letters wide. Words are read left to right, top to bottom; the spare letters are just texture.
  const GRID = [
    'ITAISMTWENTY',
    'QUARTERHALFE',
    'FIVEKTENPAST',
    'TOONETWOFIVE',
    'THREEFOURSIX',
    'SEVENEIGHTCO',
    'NINEWTENZYLA',
    'ELEVENTWELVE',
    'ROCLOCKSNUGH',
  ];
  // [row, start, length]
  const WORDS = {
    it: [0, 0, 2], is: [0, 3, 2], twenty: [0, 6, 6], quarter: [1, 0, 7], half: [1, 7, 4],
    mfive: [2, 0, 4], mten: [2, 5, 3], past: [2, 8, 4], to: [3, 0, 2],
    h1: [3, 2, 3], h2: [3, 5, 3], h5: [3, 8, 4], h3: [4, 0, 5], h4: [4, 5, 4], h6: [4, 9, 3],
    h7: [5, 0, 5], h8: [5, 5, 5], h9: [6, 0, 4], h10: [6, 5, 3], h11: [7, 0, 6], h12: [7, 6, 6], oclock: [8, 1, 6],
  };

  function phrase(d) {
    const m = d.getMinutes();
    const five = Math.floor(m / 5) * 5;
    let h = d.getHours() % 12 || 12;
    const words = ['it', 'is'];
    const next = (h % 12) + 1;
    const map = { 5: ['mfive', 'past'], 10: ['mten', 'past'], 15: ['quarter', 'past'], 20: ['twenty', 'past'], 25: ['twenty', 'mfive', 'past'], 30: ['half', 'past'],
      35: ['twenty', 'mfive', 'to'], 40: ['twenty', 'to'], 45: ['quarter', 'to'], 50: ['mten', 'to'], 55: ['mfive', 'to'] };
    if (five === 0) words.push('h' + h, 'oclock');
    else { words.push(...map[five]); words.push('h' + (five > 30 ? next : h)); }
    return { words, extra: m - five };
  }

  W.wordclock = el => {
    el.innerHTML = `<div class="wgrid">${GRID.map((row, r) => [...row].map((ch, c) => `<span data-k="${r}-${c}">${ch}</span>`).join('')).join('')}</div>
      <div class="wdots">${[1, 2, 3, 4].map(() => '<i></i>').join('')}</div>`;
    const cells = new Map([...el.querySelectorAll('.wgrid span')].map(s => [s.dataset.k, s]));
    let last = null;
    everySecond(() => {
      const d = new Date();
      const key = d.getHours() + ':' + d.getMinutes();
      if (key === last) return;
      last = key;
      const { words, extra } = phrase(d);
      const lit = new Set();
      for (const w of words) {
        const [r, s, len] = WORDS[w];
        for (let i = 0; i < len; i++) lit.add(`${r}-${s + i}`);
      }
      for (const [k, span] of cells) span.classList.toggle('on', lit.has(k));
      el.querySelectorAll('.wdots i').forEach((dot, i) => dot.classList.toggle('on', i < extra));
    });
  };

  // ---------------------------------------------------------------- year in dots
  W.year = el => {
    let last = null;
    function render() {
      const now = new Date();
      const y = now.getFullYear();
      const doy = dayOfYear(now), total = daysInYear(y);
      const rows = [];
      for (let m = 0; m < 12; m++) {
        const days = new Date(y, m + 1, 0).getDate();
        let dots = '';
        for (let d = 1; d <= 31; d++) {
          if (d > days) { dots += '<i class="none"></i>'; continue; }
          const date = new Date(y, m, d);
          const cls = date.toDateString() === now.toDateString() ? 'today' : date < now ? 'past' : '';
          const we = date.getDay() === 0 || date.getDay() === 6 ? ' we' : '';
          dots += `<i class="${cls}${we}"></i>`;
        }
        rows.push(`<div class="yrow${m === now.getMonth() ? ' cur' : ''}"><span class="ym">${fmt(new Date(y, m, 1), { month: 'narrow' })}</span><div class="ydots">${dots}</div></div>`);
      }
      el.innerHTML = `
        <div class="yhead"><span class="eyebrow">${y}</span><span class="small muted num">Day ${doy} of ${total} · ${Math.round((doy / total) * 100)}% · ${total - doy} to go</span></div>
        <div class="ygrid">${rows.join('')}</div>`;
    }
    everySecond(() => {
      const k = new Date().toDateString();
      if (k !== last) { last = k; render(); }
    });
  };

  // ---------------------------------------------------------------- next 24 hours
  /** Smooth path through points (Catmull-Rom turned into cubic Béziers). */
  function smooth(pts) {
    let d = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
    }
    return d;
  }

  W.temps = (el, ctx) => {
    let data = null;
    function render() {
      if (weatherEmpty(el, ctx, data)) return;
      const hrs = (data.next24 || []).slice(0, 25);
      if (hrs.length < 4) { el.innerHTML = '<div class="empty-state"><div class="title">No hourly forecast yet</div></div>'; return; }
      const W_ = 392, H = 96, top = 22, bottom = 70;
      const temps = hrs.map(h => h.temp);
      const lo = Math.min(...temps), hi = Math.max(...temps);
      const span = Math.max(4, hi - lo);
      const x = i => 8 + (i / (hrs.length - 1)) * (W_ - 16);
      const y = t => bottom - ((t - lo) / span) * (bottom - top);
      const pts = hrs.map((h, i) => [x(i), y(h.temp)]);
      const line = smooth(pts);
      const rain = hrs.map((h, i) => h.rain >= 10
        ? `<rect x="${(x(i) - 3.5).toFixed(1)}" y="${(H - (h.rain / 100) * 22).toFixed(1)}" width="7" height="${((h.rain / 100) * 22).toFixed(1)}" rx="2" fill="#7fc8ff" opacity="${(0.35 + h.rain / 200).toFixed(2)}"/>` : '').join('');
      const marks = [];
      for (let i = 0; i < hrs.length; i += 3) {
        const h = hrs[i];
        const tp = timeParts(new Date(2000, 0, 1, Number(h.time.slice(11, 13)), 0), ctx.settings.clock24);
        const label = i === 0 ? 'Now' : ctx.settings.clock24 ? tp.hm.replace(':00', '') : tp.hm.replace(':00', '') + tp.ampm.toLowerCase().slice(0, 1);
        marks.push(`<div class="tmark" style="left:${((x(i) / W_) * 100).toFixed(2)}%">
            <div class="ticon">${weatherIcon(h.code, h.isDay)}</div><div class="tlbl">${label}</div></div>`);
      }
      const hiI = temps.indexOf(hi), loI = temps.indexOf(lo);
      const tag = (i, cls) => `<text x="${pts[i][0].toFixed(1)}" y="${(pts[i][1] + (cls === 'hi' ? -8 : 16)).toFixed(1)}" class="ttag ${cls}" text-anchor="middle">${Math.round(temps[i])}°</text>`;
      el.innerHTML = `
        <div class="thead2"><span class="eyebrow">Next 24 hours</span><span class="small muted ellipsis">${esc(data.location || '')}${data.stale ? ' · offline' : ''}</span></div>
        <svg class="tchart" viewBox="0 0 ${W_} ${H}" preserveAspectRatio="none">
          <defs>
            <linearGradient id="tline" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ffd27a"/><stop offset="1" stop-color="#8fd3ff"/></linearGradient>
            <linearGradient id="tarea" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ffd27a" stop-opacity=".28"/><stop offset="1" stop-color="#8fd3ff" stop-opacity="0"/></linearGradient>
          </defs>
          ${rain}
          <path d="${line} L${pts[pts.length - 1][0]},${H} L${pts[0][0]},${H} Z" fill="url(#tarea)"/>
          <path d="${line}" fill="none" stroke="url(#tline)" stroke-width="2.4" stroke-linecap="round"/>
          <circle cx="${pts[0][0]}" cy="${pts[0][1]}" r="4" fill="#fff"/>
          ${tag(hiI, 'hi')}${loI !== hiI ? tag(loI, 'lo') : ''}
        </svg>
        <div class="tmarks">${marks.join('')}</div>`;
    }
    ctx.subscribe('weather', d => { data = d; render(); });
    return { settings: render };
  };

  // ---------------------------------------------------------------- air & UV
  const AQI_BANDS = [[20, 'Good', '#5ee39a'], [40, 'Fair', '#a9e05a'], [60, 'Moderate', '#ffc24d'], [80, 'Poor', '#ff8a4d'], [100, 'Very poor', '#ff6b6b'], [Infinity, 'Extremely poor', '#c47bff']];
  const UV_BANDS = [[3, 'Low'], [6, 'Moderate'], [8, 'High'], [11, 'Very high'], [Infinity, 'Extreme']];

  W.air = (el, ctx) => {
    let data = null;
    function render() {
      if (weatherEmpty(el, ctx, data)) return;
      const a = data.air;
      if (!a || a.aqi === null) {
        el.innerHTML = `<div class="eyebrow">Air quality</div><div class="nempty"><div>Air data isn’t available for ${esc(data.location || 'this place')} right now</div></div>`;
        return;
      }
      const [, label, color] = AQI_BANDS.find(b => a.aqi < b[0]);
      const uv = a.uv === null ? null : UV_BANDS.find(b => a.uv < b[0])[1];
      const pos = clamp((a.aqi / 100) * 100, 2, 98);
      el.innerHTML = `
        <div class="ahead"><span class="eyebrow">Air quality</span><span class="small muted ellipsis">${esc(data.location || '')}</span></div>
        <div class="abig"><span class="n num">${a.aqi}</span><span class="albl" style="color:${color}">${label}</span></div>
        <div class="ascale"><i style="left:${pos}%"></i></div>
        <div class="afoot">
          <div><span class="muted">UV</span><b class="num">${a.uv ?? '–'}</b><span class="small muted">${uv || ''}</span></div>
          <div><span class="muted">PM2.5</span><b class="num">${a.pm25 ?? '–'}</b><span class="small muted">µg/m³</span></div>
        </div>`;
    }
    ctx.subscribe('weather', d => { data = d; render(); });
    return { settings: render };
  };
})();
