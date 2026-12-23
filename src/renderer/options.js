// "Edit…" window for widgets with personal settings. Changes save as you type.
(async function () {
  const { WIDGETS } = window.CATALOG;
  const api = window.widgeter;
  const id = new URLSearchParams(location.search).get('id');
  const cfg = await api.getWidget(id);
  if (!cfg) return window.close();
  const w = cfg.widget;
  const o = { ...(w.options || {}) };
  const form = document.getElementById('form');
  document.getElementById('title').textContent = 'Edit ' + WIDGETS[w.type].name.toLowerCase();
  document.getElementById('done').onclick = () => window.close();
  window.addEventListener('keydown', e => { if (e.key === 'Escape') window.close(); });

  let timer, pending = {};
  const save = patch => {
    Object.assign(o, patch);
    Object.assign(pending, patch);
    clearTimeout(timer);
    timer = setTimeout(() => { const p = pending; pending = {}; api.setOptions(id, p); }, 150);
  };
  window.addEventListener('beforeunload', () => { if (Object.keys(pending).length) api.setOptions(id, pending); });
  const h = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
  const add = html => form.appendChild(h(html));

  function seg(label, values, current, onPick) {
    const el = add(`<div class="field"><div class="lbl">${label}</div><div class="seg"></div></div>`);
    const s = el.querySelector('.seg');
    for (const [v, text] of values) {
      const b = document.createElement('button');
      b.textContent = text;
      b.className = v === current ? 'on' : '';
      b.onclick = () => { s.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); onPick(v); };
      s.appendChild(b);
    }
  }

  const pad = n => String(n).padStart(2, '0');
  const local = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

  // ------------------------------------------------------------ per type
  if (w.type === 'note' || w.type === 'note-wide') {
    const f = add(`<div class="field"><label for="t">Your note</label><textarea id="t" placeholder="Write anything…"></textarea></div>`);
    const ta = f.querySelector('textarea');
    ta.value = o.text || '';
    ta.addEventListener('input', () => save({ text: ta.value }));
    setTimeout(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 50);
    seg('Handwriting', [['hand', 'Handwritten'], ['clean', 'Clean']], o.font === 'clean' ? 'clean' : 'hand', v => save({ font: v }));
  }

  if (w.type === 'countdown') {
    const y = new Date().getFullYear() + 1;
    add(`<div class="field"><label for="ct">What are you counting down to?</label><input id="ct" type="text" maxlength="40" placeholder="Holiday, birthday, payday…"></div>`);
    add(`<div class="field"><label for="cd">When</label><input id="cd" type="datetime-local"></div>`);
    const title = form.querySelector('#ct'), date = form.querySelector('#cd');
    title.value = o.title || (o.date ? '' : 'New Year');
    date.value = o.date || `${y}-01-01T00:00`;
    title.addEventListener('input', () => save({ title: title.value, date: date.value }));
    date.addEventListener('input', () => save({ title: title.value, date: date.value }));
    const now = new Date();
    const xmas = new Date(now.getFullYear(), 11, 25);
    if (xmas < now) xmas.setFullYear(xmas.getFullYear() + 1);
    const fri = new Date(now); fri.setDate(now.getDate() + ((5 - now.getDay() + 7) % 7 || 7)); fri.setHours(17, 0, 0, 0);
    const summer = new Date(now.getFullYear(), 5, 21);
    if (summer < now) summer.setFullYear(summer.getFullYear() + 1);
    const presets = [['New Year', new Date(y, 0, 1)], ['Christmas', xmas], ['Weekend', fri], ['Summer', summer]];
    const chips = add(`<div class="field"><div class="lbl">Quick picks</div><div class="chips"></div></div>`).querySelector('.chips');
    for (const [name, d] of presets) {
      const b = document.createElement('button');
      b.className = 'chip'; b.textContent = name;
      b.onclick = () => { title.value = name; date.value = local(d); save({ title: name, date: date.value }); };
      chips.appendChild(b);
    }
    setTimeout(() => title.focus(), 50);
  }

  if (w.type === 'world') {
    const zones = await api.timezones();
    const defaults = [
      { label: 'London', tz: 'Europe/London' }, { label: 'New York', tz: 'America/New_York' }, { label: 'Tokyo', tz: 'Asia/Tokyo' },
    ];
    const cities = (o.cities && o.cities.length ? o.cities : defaults).map(c => ({ ...c }));
    while (cities.length < 3) cities.push({ label: '', tz: '' });
    add(`<datalist id="zones">${zones.map(z => `<option value="${z}">`).join('')}</datalist>`);
    add(`<div class="hint">Pick a time zone (start typing a city, like “Paris” or “Los_Angeles”), then name it however you like.</div>`);
    cities.forEach((c, i) => {
      const f = add(`<div class="field"><div class="lbl">Clock ${i + 1}</div>
        <div class="city"><input type="text" class="lbl-in" maxlength="24" placeholder="Name"><input type="text" class="tz-in" list="zones" placeholder="Time zone"></div></div>`);
      const nameIn = f.querySelector('.lbl-in'), tzIn = f.querySelector('.tz-in');
      nameIn.value = c.label; tzIn.value = c.tz;
      const commit = () => {
        const valid = zones.includes(tzIn.value);
        tzIn.style.boxShadow = tzIn.value && !valid ? 'inset 0 0 0 1px rgba(255,107,107,.8)' : '';
        if (!valid) return;
        c.tz = tzIn.value;
        if (!nameIn.value.trim() || nameIn.dataset.auto === '1') {
          nameIn.value = c.tz.split('/').pop().replace(/_/g, ' ');
          nameIn.dataset.auto = '1';
        }
        c.label = nameIn.value.trim() || c.tz;
        save({ cities: cities.filter(x => x.tz) });
      };
      tzIn.addEventListener('input', commit);
      nameIn.addEventListener('input', () => { nameIn.dataset.auto = '0'; c.label = nameIn.value.trim(); if (c.tz) save({ cities: cities.filter(x => x.tz) }); });
    });
  }

  if (w.type === 'focus') {
    add(`<div class="hint">Classic Pomodoro: focus, short break, and a longer break after every fourth session.</div>`);
    const f = add(`<div class="row">
        <div class="field"><label>Focus (min)</label><input type="number" min="1" max="180" data-k="work"></div>
        <div class="field"><label>Break (min)</label><input type="number" min="1" max="60" data-k="short"></div>
        <div class="field"><label>Long break</label><input type="number" min="1" max="90" data-k="long"></div></div>`);
    const defs = { work: 25, short: 5, long: 15 };
    f.querySelectorAll('input').forEach(inp => {
      inp.value = o[inp.dataset.k] || defs[inp.dataset.k];
      inp.addEventListener('input', () => {
        const v = Math.round(Number(inp.value));
        if (v >= 1 && v <= Number(inp.max)) save({ [inp.dataset.k]: v });
      });
    });
  }

  if (w.type === 'todo') {
    const f = add(`<div class="field"><label for="t">Tasks, one per line</label><textarea id="t" placeholder="Buy flowers&#10;Call the bank&#10;Water the plants"></textarea></div>`);
    const ta = f.querySelector('textarea');
    const items = () => o.items || [];
    ta.value = items().map(i => i.text).join('\n');
    ta.addEventListener('input', () => {
      // keep ticks on tasks whose text didn't change
      const done = new Map(items().map(i => [i.text, i.done]));
      const next = ta.value.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 30).map(text => ({ text, done: !!done.get(text) }));
      save({ items: next });
    });
    add(`<div class="hint">Click a task on the widget to tick it off. Right-click → Clear finished removes the done ones.</div>`);
    setTimeout(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 50);
  }

  if (w.type === 'water') {
    const f = add(`<div class="row">
        <div class="field"><label>Daily goal (glasses)</label><input type="number" min="1" max="30" data-k="goal"></div>
        <div class="field"><label>Glass size (ml)</label><input type="number" min="50" max="1000" step="50" data-k="glass"></div></div>`);
    const defs = { goal: 8, glass: 250 };
    f.querySelectorAll('input').forEach(inp => {
      inp.value = o[inp.dataset.k] || defs[inp.dataset.k];
      inp.addEventListener('input', () => {
        const v = Math.round(Number(inp.value));
        if (v >= Number(inp.min) && v <= Number(inp.max)) save({ [inp.dataset.k]: v });
      });
    });
    add(`<div class="hint">The count starts again every morning.</div>`);
  }

  if (w.type === 'breathe') {
    seg('Pattern', [['calm', 'Calm 4·6'], ['box', 'Box 4·4·4·4'], ['478', '4·7·8']], o.pattern || 'calm', v => save({ pattern: v }));
    add(`<div class="hint">Calm: in for 4, out for 6. Box: in, hold, out, hold, 4 seconds each. 4·7·8: in for 4, hold for 7, out for 8. Click the circle to start and stop.</div>`);
  }

  if (w.type === 'shortcuts' || w.type === 'shortcuts-wide') {
    const slots = w.type === 'shortcuts-wide' ? 8 : 4;
    const box = add(`<div class="field"><div class="lbl">Apps (up to ${slots})</div><div class="applist"></div></div>`).querySelector('.applist');
    const addBtn = add(`<button class="chip addapp">+ Add apps…</button>`);
    add(`<div class="hint">Pick apps from the Start menu folder that opens, or any program, file or folder shortcut.</div>`);
    const draw = () => {
      const apps = o.apps || [];
      box.innerHTML = apps.length ? '' : '<div class="hint">No apps yet.</div>';
      apps.forEach((a, i) => {
        const row = h(`<div class="approw"><input type="text" maxlength="24"><button class="mini up" title="Move up">↑</button><button class="mini del" title="Remove">✕</button></div>`);
        const name = row.querySelector('input');
        name.value = a.name;
        name.title = a.path;
        name.addEventListener('input', () => { const next = (o.apps || []).map((x, j) => (j === i ? { ...x, name: name.value.trim() || x.name } : x)); save({ apps: next }); });
        row.querySelector('.del').onclick = () => { const next = (o.apps || []).filter((_, j) => j !== i); save({ apps: next }); draw(); };
        const up = row.querySelector('.up');
        up.disabled = i === 0;
        up.onclick = () => { const next = [...(o.apps || [])]; [next[i - 1], next[i]] = [next[i], next[i - 1]]; save({ apps: next }); draw(); };
        box.appendChild(row);
      });
      addBtn.disabled = apps.length >= slots;
    };
    addBtn.onclick = async () => {
      await api.pickShortcuts(id);
      const fresh = await api.getWidget(id);
      if (fresh) { o.apps = (fresh.widget.options || {}).apps || []; draw(); }
    };
    draw();
  }

  // ------------------------------------------------------------ building blocks for the newer editors
  /** A labelled input that saves o[key]. Returns the input. */
  function input(label, key, type, def, attrs = '', host = form) {
    const f = h(`<div class="field"><label for="f-${key}">${label}</label><input id="f-${key}" type="${type}" ${attrs}></div>`);
    const inp = f.querySelector('input');
    inp.value = o[key] ?? def ?? '';
    inp.addEventListener('input', () => {
      if (type !== 'number') return save({ [key]: inp.value });
      const v = Number(inp.value);
      if (inp.value !== '' && inp.checkValidity()) save({ [key]: v });
    });
    host.appendChild(f);
    return inp;
  }
  const row = () => add('<div class="row"></div>');
  const hint = text => add(`<div class="hint">${text}</div>`);

  /** An editable list. fields: [[key, type, placeholder, extra attributes]]. make() gives a new empty item. */
  function list(label, fields, max, make, addText, valid, clean = i => i) {
    const box = add(`<div class="field"><div class="lbl">${label}</div><div class="applist"></div></div>`).querySelector('.applist');
    const more = add(`<button class="chip addapp">+ ${addText}</button>`);
    let items = (o.items || []).map(i => ({ ...i }));
    // rows that aren't filled in yet stay here and aren't saved
    const commit = () => save({ items: items.filter(valid).map(clean) });
    const draw = focusLast => {
      box.innerHTML = '';
      items.forEach((it, i) => {
        const r = h(`<div class="approw">${fields.map(([k, type, ph, attrs = '']) => `<input type="${type}" data-k="${k}" placeholder="${ph}" aria-label="${ph}" ${attrs}>`).join('')}<button class="mini del" title="Remove">✕</button></div>`);
        r.querySelectorAll('input').forEach(inp => {
          inp.value = it[inp.dataset.k] || '';
          inp.addEventListener('input', () => { it[inp.dataset.k] = inp.value; commit(); });
        });
        r.querySelector('.del').onclick = () => { items.splice(i, 1); commit(); draw(); };
        box.appendChild(r);
      });
      more.disabled = items.length >= max;
      if (focusLast) box.lastChild.querySelector('input[type=text]').focus();
    };
    more.onclick = () => { items.push(make()); draw(true); };
    if (!items.length) items.push(make());
    draw();
  }

  function days(label) {
    const wrap = add(`<div class="field"><div class="lbl">${label}</div><div class="chips"></div></div>`).querySelector('.chips');
    let on = o.days || [1, 2, 3, 4, 5];
    for (const [n, name] of [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']]) {
      const b = h(`<button class="chip pick">${name}</button>`);
      const paint = () => { b.classList.toggle('on', on.includes(n)); b.setAttribute('aria-pressed', on.includes(n)); };
      b.onclick = () => { on = on.includes(n) ? on.filter(d => d !== n) : [...on, n]; save({ days: on }); paint(); };
      paint();
      wrap.appendChild(b);
    }
  }

  // ------------------------------------------------------------ the newer editors
  const EDITORS = {
    since() {
      input('What are you counting?', 'title', 'text', '', 'maxlength="40" placeholder="Learning guitar, no sugar, us two…"').focus();
      input('Since', 'date', 'date');
      hint('A date in the future counts down to it instead.');
    },
    dates() {
      list('Birthdays and dates', [['name', 'text', 'Name', 'maxlength="40"'], ['date', 'date', 'Date']], 20, () => ({ name: '', date: '' }), 'Add a date', i => i.name && i.date);
      hint('They come back every year. The widget shows the next four.');
    },
    workday() {
      const r = row();
      input('Start', 'start', 'time', '09:00', '', r);
      input('End', 'end', 'time', '17:00', '', r);
      days('Working days');
    },
    alarm() {
      const r = row();
      input('Time', 'time', 'time', '07:00', '', r);
      input('Name', 'label', 'text', '', 'maxlength="24" placeholder="Alarm"', r);
      days('Rings on');
      seg('Alarm', [[true, 'On'], [false, 'Off']], !!o.on, v => save({ on: v }));
      hint('Rings with a soft chime for a minute while your PC is on and awake. Click the widget to stop it.');
    },
    agenda() {
      list('Your day', [['time', 'time', 'Time'], ['text', 'text', 'What', 'maxlength="60"']], 20, () => ({ time: '', text: '' }), 'Add something', i => i.time && i.text);
      seg('Remind me when it’s time', [[true, 'Yes'], [false, 'No']], o.remind !== false, v => save({ remind: v }));
      hint('The plan repeats every day until you change it.');
    },
    habits() {
      list('Habits', [['name', 'text', 'Read, stretch, walk…', 'maxlength="24"']], 4, () => ({ name: '', done: [] }), 'Add a habit', i => i.name.trim());
      hint('Click a habit on the widget to tick it for today. The dots are the six days before.');
    },
    goal() {
      input('What’s the goal?', 'title', 'text', '', 'maxlength="40" placeholder="Trip to Japan, 24 books, 500 km…"').focus();
      const r = row();
      input('So far', 'now', 'number', 0, 'min="0" step="any"', r);
      input('Goal', 'target', 'number', 100, 'min="0.01" step="any"', r);
      const r2 = row();
      input('Each + adds', 'step', 'number', 1, 'min="0.01" step="any"', r2);
      input('Unit', 'unit', 'text', '', 'maxlength="8" placeholder="€, km, pages"', r2);
    },
    counter() {
      input('What are you counting?', 'title', 'text', '', 'maxlength="40" placeholder="Books, coffees, days without…"').focus();
      const r = row();
      input('Count', 'count', 'number', 0, 'step="any"', r);
      input('Each tap adds', 'step', 'number', 1, 'min="0.01" step="any"', r);
    },
    eyes() {
      seg('Remind me every', [[15, '15 min'], [20, '20 min'], [30, '30 min'], [45, '45 min'], [60, '1 hour']], o.every || 20, v => save({ every: v, nextAt: Date.now() + v * 60000 }));
      hint('A common rule is 20-20-20: every 20 minutes, look at something 6 metres (20 feet) away for 20 seconds. Click the ring on the widget to pause. It skips the reminder when you’re already away.');
    },
    slideshow() {
      const f = add('<div class="field"><div class="lbl">Folder</div><div class="hint folder"></div><button class="chip addapp">Choose folder…</button></div>');
      const show = () => { f.querySelector('.folder').textContent = o.folder || 'No folder chosen yet'; };
      show();
      f.querySelector('button').onclick = async () => {
        await api.act(id, 'folder');
        const fresh = await api.getWidget(id);
        if (fresh) { o.folder = (fresh.widget.options || {}).folder; show(); }
      };
      seg('New picture every', [[15, '15 s'], [60, '1 min'], [300, '5 min'], [1800, '30 min'], [3600, '1 hour']], o.every || 60, v => save({ every: v }));
      seg('Order', [['mix', 'Mixed'], ['name', 'By name']], o.order || 'mix', v => save({ order: v }));
      seg('Fit', [['cover', 'Fill the frame'], ['contain', 'Whole picture']], o.fit || 'cover', v => save({ fit: v }));
    },
    links() {
      // people can leave out the https://
      const tidy = u => (!u ? '' : /^https?:\/\//i.test(u.trim()) ? u.trim() : 'https://' + u.trim());
      list('Sites', [['name', 'text', 'Name', 'maxlength="20"'], ['url', 'text', 'example.com', 'maxlength="500" spellcheck="false"']], 6, () => ({ name: '', url: '' }), 'Add a site',
        i => i.name && /^https?:\/\/[^\s]+\.[^\s]+/i.test(tidy(i.url)), i => ({ ...i, url: tidy(i.url) }));
      hint('They open in your normal browser.');
    },
    async currency() {
      const data = await api.getData('rates');
      const codes = Object.keys((data && data.rates) || { EUR: 1, USD: 1, GBP: 1, JPY: 1 }).sort();
      const names = new Intl.DisplayNames(['en'], { type: 'currency' });
      const pick = (label, value, onPick, host) => {
        const f = h(`<div class="field"><label>${label}</label><select>${codes.map(c => `<option value="${c}">${c} · ${names.of(c)}</option>`).join('')}</select></div>`);
        const s = f.querySelector('select');
        s.setAttribute('aria-label', label);
        s.value = value;
        s.onchange = () => onPick(s.value);
        host.appendChild(f);
      };
      const r = row();
      input('Amount', 'amount', 'number', 1, 'min="0.01" step="any"', r);
      pick('From', o.base || 'EUR', v => save({ base: v }), r);
      const to = (o.to || ['USD', 'GBP', 'JPY']).slice(0, 3);
      to.forEach((c, i) => pick(['To', 'And', 'And also'][i], c, v => { to[i] = v; save({ to: [...to] }); }, form));
      hint('European Central Bank reference rates, updated every working day.');
    },
    pet() {
      input('Name', 'name', 'text', 'Biscuit', 'maxlength="16"').focus();
      seg('Coat', [['ginger', 'Ginger'], ['grey', 'Grey'], ['black', 'Black'], ['cream', 'Cream']], o.coat || 'ginger', v => save({ coat: v }));
      hint('Click the cat to pet it. It sleeps from ten in the evening to seven in the morning.');
    },
    decide() {
      input('What are you deciding?', 'title', 'text', '', 'maxlength="32" placeholder="Dinner tonight"');
      const ta = add('<div class="field"><label for="t">Choices, one per line (2 to 10)</label><textarea id="t"></textarea></div>').querySelector('textarea');
      ta.value = (o.items || ['Pizza', 'Pasta', 'Sushi', 'Tacos', 'Soup', 'Salad']).join('\n');
      ta.addEventListener('input', () => save({ items: ta.value.split('\n').map(s => s.trim().slice(0, 40)).filter(Boolean).slice(0, 10) }));
    },
  };
  if (EDITORS[w.type]) await EDITORS[w.type]();

  // ------------------------------------------------------------ size, for every widget
  const size = w.size || 1;
  seg('Size', [[0.7, 'Tiny'], [0.85, 'Small'], [1, 'Normal'], [1.15, 'Large'], [1.35, 'Huge']], size, v => api.setSize(id, v));
})();
