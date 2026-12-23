// More personal widgets: daily plan, habits, goal, counter, mood, eye breaks, slideshow, word of the day,
// web links, calculator and currencies.
(function () {
  const W = window.Widgets;
  const { UI } = window.Icons;
  const { $, pad2, fmt, esc, everySecond, clamp, dayKey, dayOfYear, parseHM, hmText, daily } = window.WidgetKit;

  /** The last n days, oldest first. */
  const lastDays = n => Array.from({ length: n }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (n - 1 - i)); return d; });

  // ---------------------------------------------------------------- daily plan
  W.agenda = (el, ctx) => {
    let last = null;
    function render() {
      const now = new Date();
      const mins = now.getHours() * 60 + now.getMinutes();
      const items = (ctx.options.items || []).filter(i => parseHM(i.time) && i.text)
        .map(i => { const [h, m] = parseHM(i.time); return { text: i.text, h, m, at: h * 60 + m }; })
        .sort((a, b) => a.at - b.at);
      if (!items.length) {
        el.innerHTML = `<div class="nempty">${UI.note}<div>Double-click to plan your day</div></div>`;
        return;
      }
      const next = items.findIndex(i => i.at > mins);
      // keep the next thing in view, with one finished thing above it
      const from = clamp((next < 0 ? items.length : next) - 1, 0, Math.max(0, items.length - 4));
      const left = next < 0 ? 0 : items[next].at - mins;
      const wait = next < 0 ? 'All done' : left >= 60 ? `in ${Math.floor(left / 60)}h ${pad2(left % 60)}m` : `in ${left}m`;
      el.innerHTML = `<div class="thead"><span class="eyebrow">Today</span><span class="small muted">${wait}</span></div>
        <div class="aglist">${items.slice(from, from + 4).map((i, k) => `
          <div class="agrow${from + k === next ? ' next' : i.at <= mins ? ' past' : ''}"><span class="num">${hmText(i.h, i.m, ctx.settings.clock24)}</span><b class="ellipsis">${esc(i.text)}</b></div>`).join('')}</div>`;
    }
    everySecond(() => { const k = new Date().getMinutes(); if (k !== last) { last = k; render(); } });
    return { settings: render };
  };

  // ---------------------------------------------------------------- habits
  W.habits = (el, ctx) => daily(function render() {
    const items = ctx.options.items || [];
    if (!items.length) {
      el.innerHTML = `<div class="nempty">${UI.check}<div>Double-click to add a habit or two</div></div>`;
      return;
    }
    const today = dayKey();
    const before = lastDays(7).slice(0, 6).map(dayKey);
    const done = items.filter(i => (i.done || []).includes(today)).length;
    el.innerHTML = `<div class="thead"><span class="eyebrow">Habits</span><span class="small muted">${done === items.length ? 'All done ✨' : `${done} of ${items.length}`}</span></div>
      <div class="hlist">${items.slice(0, 4).map((it, i) => {
        const set = new Set(it.done || []);
        return `<button class="hrow${set.has(today) ? ' on' : ''}" data-nodrag data-i="${i}">
          <span class="hname ellipsis">${esc(it.name)}</span>
          <span class="hdots">${before.map(d => `<i class="${set.has(d) ? 'on' : ''}"></i>`).join('')}</span>
          <span class="hcheck">${UI.check}</span></button>`;
      }).join('')}</div>`;
    el.querySelectorAll('.hrow').forEach(b => {
      b.onclick = () => {
        const next = (ctx.options.items || []).map((it, i) => {
          if (i !== Number(b.dataset.i)) return it;
          const list = it.done || [];
          return { ...it, done: list.includes(today) ? list.filter(d => d !== today) : [...list, today].slice(-400) };
        });
        ctx.setOptions({ items: next });
        render();
      };
    });
  });

  // ---------------------------------------------------------------- goal
  W.goal = (el, ctx) => {
    const R = 46, C = 2 * Math.PI * R;
    const nice = v => (Math.abs(v) >= 1e5 ? Math.round(v / 1000) + 'k' : v.toLocaleString('en-GB', { maximumFractionDigits: 2 }));
    function render() {
      const o = ctx.options;
      const target = Number(o.target) || 100, now = Number(o.now) || 0, step = Number(o.step) || 1;
      const p = clamp(now / target, 0, 1);
      const unit = v => { const u = o.unit || ''; return /^[€$£¥₺₹]$/.test(u) ? u + nice(v) : nice(v) + (u ? ' ' + esc(u) : ''); };
      el.innerHTML = `<div class="eyebrow ellipsis">${esc(o.title || 'My goal')}</div>
        <div class="gmid"><button class="btn less" data-nodrag title="Take ${nice(step)} off">${UI.minus}</button>
          <div class="gring"><svg viewBox="0 0 108 108"><circle cx="54" cy="54" r="${R}" fill="none" stroke="rgba(255,255,255,.16)" stroke-width="9"/>
            <circle cx="54" cy="54" r="${R}" fill="none" stroke="${p >= 1 ? '#5ee39a' : '#fff'}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - p)}" opacity="${p ? 1 : 0}" transform="rotate(-90 54 54)"/></svg>
            <b class="num">${Math.floor(p * 100)}<small>%</small></b></div>
          <button class="btn more" data-nodrag title="Add ${nice(step)}">${UI.plus}</button></div>
        <div class="small muted num ellipsis">${unit(now)} of ${unit(target)}</div>`;
      const add = v => { ctx.setOptions({ now: Math.max(0, +((Number(ctx.options.now) || 0) + v).toFixed(2)) }); render(); };
      $(el, '.less').onclick = () => add(-step);
      $(el, '.more').onclick = () => add(step);
    }
    render();
    return { settings: render };
  };

  // ---------------------------------------------------------------- counter
  W.counter = (el, ctx) => {
    el.innerHTML = `<div class="eyebrow ellipsis"></div><button class="cntbig num" data-nodrag title="Add"></button>
      <div class="cntrow"><button class="btn glass less" data-nodrag title="Take off">${UI.minus}</button><button class="btn glass more" data-nodrag title="Add">${UI.plus}</button></div>`;
    const step = () => Number(ctx.options.step) || 1;
    const big = $(el, '.cntbig');
    function render() {
      const text = String(Number(ctx.options.count) || 0);
      $(el, '.eyebrow').textContent = ctx.options.title || 'Counter';
      big.textContent = text;
      big.style.fontSize = ([86, 86, 86, 78, 60][text.length] || 42) + 'px';
    }
    const add = v => {
      ctx.setOptions({ count: +((Number(ctx.options.count) || 0) + v).toFixed(2) });
      render();
      big.classList.remove('bump'); void big.offsetWidth; big.classList.add('bump');
    };
    big.onclick = $(el, '.more').onclick = () => add(step());
    $(el, '.less').onclick = () => add(-step());
    render();
    return { settings: render };
  };

  // ---------------------------------------------------------------- mood
  const MOODS = [['😞', 'Rough'], ['😕', 'Meh'], ['😐', 'Okay'], ['🙂', 'Good'], ['😄', 'Great']];
  const MOOD_COLORS = ['#7d8bd6', '#8fb3e0', '#d9d3c4', '#ffd07a', '#ffa66b'];

  W.mood = (el, ctx) => daily(function render() {
    const log = ctx.options.log || {};
    const today = log[dayKey()];
    el.innerHTML = `<div class="eyebrow">${today ? `Today feels ${MOODS[today - 1][1].toLowerCase()}` : 'How’s today?'}</div>
      <div class="mfaces${today ? ' picked' : ''}">${MOODS.map(([e, name], i) => `<button data-nodrag data-v="${i + 1}" class="${today === i + 1 ? 'on' : ''}" title="${name}">${e}</button>`).join('')}</div>
      <div class="mbars">${lastDays(14).map(d => {
        const v = log[dayKey(d)];
        return `<i title="${fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}${v ? ': ' + MOODS[v - 1][1] : ''}" style="${v ? `height:${v * 20}%;background:${MOOD_COLORS[v - 1]}` : ''}"></i>`;
      }).join('')}</div>`;
    el.querySelectorAll('.mfaces button').forEach(b => {
      b.onclick = () => {
        const v = Number(b.dataset.v);
        const next = { ...(ctx.options.log || {}) };
        if (next[dayKey()] === v) delete next[dayKey()]; else next[dayKey()] = v;
        ctx.setOptions({ log: Object.fromEntries(Object.entries(next).sort().slice(-400)) });
        render();
      };
    });
  });

  // ---------------------------------------------------------------- eye breaks
  // The main process keeps the time (see reminders.js); this only shows it.
  W.eyes = (el, ctx) => {
    const R = 52, C = 2 * Math.PI * R;
    el.innerHTML = `<div class="ering"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="${R}" fill="none" stroke="rgba(255,255,255,.16)" stroke-width="7"/>
        <circle class="bar" cx="60" cy="60" r="${R}" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-dasharray="${C}" transform="rotate(-90 60 60)"/></svg>
        <button class="btn" data-nodrag title="Pause or start the reminders"><i>${UI.eye}</i><b class="num"></b></button></div>
      <div class="etext small muted"></div>`;
    let resting = 0;
    function tick() {
      const every = Number(ctx.options.every) || 20;
      const on = ctx.options.on !== false;
      const rest = Math.ceil((resting - Date.now()) / 1000);
      const left = clamp(((ctx.options.nextAt || Date.now() + every * 60000) - Date.now()) / 60000, 0, every);
      el.classList.toggle('off', !on);
      $(el, 'b').textContent = rest > 0 ? rest : on ? Math.ceil(left) + 'm' : 'Off';
      $(el, '.bar').style.strokeDashoffset = C * (1 - (rest > 0 ? rest / 20 : left / every));
      $(el, '.bar').style.opacity = on ? 1 : 0;
      $(el, '.etext').textContent = rest > 0 ? 'Look at something far away' : on ? 'until you rest your eyes' : 'Reminders are paused';
    }
    $(el, 'button').onclick = () => {
      ctx.setOptions(ctx.options.on === false ? { on: true, nextAt: Date.now() + (Number(ctx.options.every) || 20) * 60000 } : { on: false, nextAt: null });
      tick();
    };
    ctx.onRing(what => { if (what === 'start') { resting = Date.now() + 20000; tick(); } });
    everySecond(tick);
    return { settings: tick };
  };

  // ---------------------------------------------------------------- slideshow
  W.slideshow = (el, ctx) => {
    let n = Math.floor(Math.random() * 10000), timer = null, shown = null, busy = false;
    const empty = text => { el.innerHTML = `<div class="nempty">${UI.image}<div>${text}</div></div>`; };
    async function next() {
      if (busy) return;
      busy = true;
      const res = await ctx.act('slide', n);
      busy = false;
      if (!res || !res.count) return empty(res ? 'No pictures in that folder' : 'Double-click to choose a folder');
      // step through in order, or jump around without showing the same picture twice in a row
      n += ctx.options.order === 'name' ? 1 : 1 + Math.floor(Math.random() * Math.max(1, res.count - 1));
      if (!res.src) return;
      const img = new Image();
      img.className = 'ph slide';
      img.alt = '';
      img.style.objectFit = ctx.options.fit || 'cover';
      img.src = res.src;
      await img.decode().catch(() => {});
      const old = [...el.children];
      el.appendChild(img);
      requestAnimationFrame(() => requestAnimationFrame(() => img.classList.add('in')));
      setTimeout(() => old.forEach(o => o.remove()), 1300);
    }
    function render() {
      if (ctx.demo) { el.innerHTML = '<div class="ph demo"></div><div class="sdots"><i></i><i class="on"></i><i></i></div>'; return; }
      clearInterval(timer);
      if (!ctx.options.folder) return empty('Double-click to choose a folder');
      timer = setInterval(next, (Number(ctx.options.every) || 60) * 1000);
      const key = [ctx.options.folder, ctx.options.fit, ctx.options.order].join('|');
      if (key === shown) return;
      shown = key;
      if (ctx.options.order === 'name') n = 0;
      next();
    }
    render();
    return { settings: render };
  };

  // ---------------------------------------------------------------- word of the day
  const LEXICON = [
    ['petrichor', 'noun', 'the smell of rain on dry ground'],
    ['apricity', 'noun', 'the warmth of the sun in winter'],
    ['hygge', 'noun', 'a cosy, contented feeling (Danish)'],
    ['susurrus', 'noun', 'a soft murmuring or rustling sound'],
    ['serendipity', 'noun', 'finding good things by happy accident'],
    ['halcyon', 'adjective', 'calm, peaceful and happy'],
    ['ephemeral', 'adjective', 'lasting only a very short time'],
    ['mellifluous', 'adjective', 'sweet and smooth to hear'],
    ['gloaming', 'noun', 'the time just after sunset; twilight'],
    ['komorebi', 'noun', 'sunlight filtering through leaves (Japanese)'],
    ['luminous', 'adjective', 'giving off light; glowing'],
    ['fika', 'noun', 'a coffee break with something sweet (Swedish)'],
    ['quiescent', 'adjective', 'quiet, still, at rest'],
    ['effervescent', 'adjective', 'bubbly, in drinks and in people'],
    ['wanderlust', 'noun', 'a strong wish to travel'],
    ['defenestrate', 'verb', 'to throw someone or something out of a window'],
    ['sempiternal', 'adjective', 'everlasting; without end'],
    ['ebullient', 'adjective', 'full of cheerful energy'],
    ['crepuscular', 'adjective', 'active at dawn and dusk, like rabbits'],
    ['tsundoku', 'noun', 'letting unread books pile up (Japanese)'],
    ['gezellig', 'adjective', 'cosy, sociable and pleasant (Dutch)'],
    ['lagom', 'adverb', 'not too much, not too little (Swedish)'],
    ['saudade', 'noun', 'a tender longing for something absent (Portuguese)'],
    ['zephyr', 'noun', 'a soft, gentle breeze'],
    ['nebulous', 'adjective', 'vague or hazy, like a cloud'],
    ['palimpsest', 'noun', 'a page written over, with old text showing through'],
    ['somnolent', 'adjective', 'sleepy, or making you sleepy'],
    ['verdant', 'adjective', 'green with grass and leaves'],
    ['wabi-sabi', 'noun', 'beauty in imperfect, passing things (Japanese)'],
    ['meraki', 'noun', 'putting love into what you make (Greek)'],
    ['lambent', 'adjective', 'softly glowing or flickering'],
    ['incandescent', 'adjective', 'glowing with heat, or brilliantly bright'],
    ['ineffable', 'adjective', 'too great to be put into words'],
    ['reverie', 'noun', 'a pleasant daydream'],
    ['sonorous', 'adjective', 'deep, full and rich in sound'],
    ['dulcet', 'adjective', 'sweet and soothing to hear'],
    ['snuggery', 'noun', 'a small, cosy room'],
    ['burgeon', 'verb', 'to grow or flourish quickly'],
    ['alpenglow', 'noun', 'rosy light on mountains at sunrise or sunset'],
  ];

  W.word = (el, ctx) => daily(() => {
    const now = new Date();
    const [word, kind, meaning] = LEXICON[(dayOfYear(now) * 11 + now.getFullYear() + (ctx.options.shuffle || 0) * 5) % LEXICON.length];
    el.innerHTML = `<div class="small muted">Word of the day</div><div class="wword${word.length > 10 ? ' long' : ''}">${word}</div>
      <div class="small muted">${kind}</div><div class="wmean">${meaning}</div>`;
  });

  // ---------------------------------------------------------------- web links
  const TILE = ['#4f7fe0', '#cf6690', '#349a82', '#c08530', '#8a68d2', '#c95d47'];

  W.links = (el, ctx) => {
    function render() {
      const items = (ctx.options.items || []).slice(0, 6);
      if (!items.length) { el.innerHTML = `<div class="nempty">${UI.link}<div>Double-click to add your favourite sites</div></div>`; return; }
      el.innerHTML = items.map((l, i) => `<button class="lnk" data-nodrag data-i="${i}" title="${esc(l.url)}">
        <i style="background:${TILE[i % TILE.length]}">${esc((l.name || '?').trim().charAt(0).toUpperCase())}</i><span class="ellipsis">${esc(l.name)}</span></button>`).join('');
      el.querySelectorAll('.lnk').forEach(b => { b.onclick = () => ctx.act('link', Number(b.dataset.i)); });
    }
    render();
    return { settings: render };
  };

  // ---------------------------------------------------------------- calculator
  W.calc = (el, ctx) => {
    const KEYS = ['C', '±', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '0', '.', '⌫', '='];
    el.innerHTML = `<button class="cdisp num" data-nodrag title="Copy the result"></button>
      <div class="ckeys">${KEYS.map(k => `<button data-nodrag data-k="${k}" class="${'÷×−+='.includes(k) ? 'op' : 'C±%'.includes(k) ? 'fn' : ''}">${k}</button>`).join('')}</div>`;
    let cur = ctx.demo ? '128.5' : '0', acc = null, op = null, fresh = false;
    const OPS = { '+': (a, b) => a + b, '−': (a, b) => a - b, '×': (a, b) => a * b, '÷': (a, b) => a / b };
    // 12 significant digits hides binary rounding, so 0.1 + 0.2 shows 0.3
    const text = v => (Number.isFinite(v) ? String(+v.toPrecision(12)) : 'Error');
    const disp = $(el, '.cdisp');
    function show() {
      const shown = cur.length > 13 && cur !== 'Error' ? Number(cur).toExponential(6) : cur;
      disp.textContent = shown.replace('-', '−');
      disp.style.fontSize = shown.length > 9 ? '22px' : '32px';
      el.querySelectorAll('.op').forEach(b => b.classList.toggle('on', fresh && b.dataset.k === op));
    }
    const apply = () => { if (op !== null && acc !== null) cur = text(OPS[op](acc, Number(cur))); };
    function press(k) {
      if (cur === 'Error') { cur = '0'; acc = op = null; fresh = false; }
      if (/^\d$/.test(k)) {
        if (fresh || cur === '0') cur = k;
        else if (cur.replace(/\D/g, '').length < 12) cur += k;
        fresh = false;
      } else if (k === '.') {
        if (fresh) { cur = '0'; fresh = false; }
        if (!cur.includes('.')) cur += '.';
      } else if (k === 'C') {
        cur = '0'; acc = op = null; fresh = false;
      } else if (k === '±') {
        cur = text(-Number(cur));
      } else if (k === '%') {
        cur = text(Number(cur) / 100);
      } else if (k === '⌫') {
        if (!fresh) cur = /^-?\d$/.test(cur) || cur.includes('e') ? '0' : cur.slice(0, -1);
      } else if (k === '=') {
        apply(); acc = op = null; fresh = true;
      } else {
        if (!fresh) apply();
        acc = cur === 'Error' ? null : Number(cur);
        op = k; fresh = true;
      }
      show();
    }
    el.querySelectorAll('.ckeys button').forEach(b => { b.onclick = () => press(b.dataset.k); });
    disp.onclick = () => {
      if (cur === 'Error') return;
      ctx.act('copy', cur);
      disp.textContent = 'Copied'; disp.style.fontSize = '22px';
      setTimeout(show, 700);
    };
    show();
  };

  // ---------------------------------------------------------------- currencies
  W.currency = (el, ctx) => {
    let data = null;
    function render() {
      if (!data || !data.rates) {
        el.innerHTML = `<div class="empty-state"><div class="small muted">${data && data.error ? 'Can’t reach the exchange rates right now' : 'Loading rates…'}</div></div>`;
        return;
      }
      const r = data.rates;
      const base = r[ctx.options.base] ? ctx.options.base : 'EUR';
      const amount = Number(ctx.options.amount) || 1;
      const to = (ctx.options.to || ['USD', 'GBP', 'JPY', 'EUR']).filter(c => r[c] && c !== base).slice(0, 3);
      const money = v => v.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: v < 10 ? 4 : 2 });
      el.innerHTML = `<div class="curh"><b class="num">${amount.toLocaleString('en-GB')} ${base}</b><span class="small muted">${fmt(new Date(data.date + 'T12:00'), { day: 'numeric', month: 'short' })}</span></div>
        <div class="curl">${to.map(c => `<div><span>${c}</span><b class="num">${money((amount * r[c]) / r[base])}</b></div>`).join('')}</div>`;
    }
    ctx.subscribe('rates', d => { data = d; render(); });
    return { settings: render };
  };
})();
