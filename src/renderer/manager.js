(async function () {
  const { WIDGETS, THEMES } = window.CATALOG;
  const api = window.widgeter || mockApi();
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];

  let state = await api.getState();
  const galleryTheme = {};   // type -> chosen theme in the gallery

  // ------------------------------------------------------------ navigation
  function goto(section) {
    $$('.nav').forEach(b => b.classList.toggle('active', b.dataset.section === section));
    $$('.section').forEach(s => s.classList.toggle('active', s.id === section));
    if (section === 'settings') setTimeout(() => !state.settings.location && $('#locInput').focus(), 50);
  }
  $$('.nav').forEach(b => b.addEventListener('click', () => goto(b.dataset.section)));
  api.onGoto(goto);
  const initial = new URLSearchParams(location.search).get('section');
  if (initial) goto(initial);

  // ------------------------------------------------------------ helpers
  const swatchBg = t => t.clear
    ? 'linear-gradient(135deg, rgba(255,255,255,.35), rgba(255,255,255,.08))'
    : t.id === 'auto'
      ? 'conic-gradient(from 200deg, #ff6b8b, #ffc24d, #5ee39a, #4fa3ff, #a46bff, #ff6b8b)'
      : `radial-gradient(circle at 30% 30%, ${t.blobs[2] || t.blobs[0]}, ${t.blobs[0]} 55%, ${t.base})`;

  const themed = t => (t.custom ? { ...t, ...window.CATALOG.tint(state.settings.customColor) } : t);
  const themesFor = type => THEMES.filter(t => !t.mediaOnly || type === 'media').map(themed);

  function swatches(type, current, onPick) {
    const wrap = document.createElement('div');
    wrap.className = 'swatches';
    for (const t of themesFor(type)) {
      const b = document.createElement('button');
      b.className = 'sw' + (t.id === current ? ' on' : '');
      b.title = t.name;
      b.style.background = swatchBg(t);
      b.onclick = () => {
        wrap.querySelectorAll('.sw').forEach(x => x.classList.toggle('on', x === b));
        onPick(t.id);
      };
      wrap.appendChild(b);
    }
    return wrap;
  }

  let toastTimer;
  /** A short message, with an Undo button when what just happened can be undone. */
  function toast(msg, canUndo) {
    let el = $('.toast');
    if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = msg;
    if (canUndo) {
      const b = document.createElement('button');
      b.textContent = 'Undo';
      b.onclick = () => { api.manage('undo'); el.classList.remove('show'); };
      el.appendChild(b);
    }
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), canUndo ? 5000 : 2200);
  }

  const previewSrc = (type, theme) => {
    const s = state.settings;
    return 'widget.html?' + new URLSearchParams({
      type, preview: 1, theme, clock24: s.clock24 ? 1 : 0, mon: s.weekStartsMonday ? 1 : 0,
      glass: s.glass, corners: s.corners, font: s.font, color: s.customColor,
    });
  };

  // ------------------------------------------------------------ gallery
  const themeIn = type => galleryTheme[type] || WIDGETS[type].defaultTheme || state.settings.defaultTheme;

  // Every preview is a real running widget, so only the ones on screen are kept alive.
  const alive = new IntersectionObserver(entries => {
    for (const e of entries) {
      const f = e.target;
      const src = e.isIntersecting ? previewSrc(f.dataset.type, themeIn(f.dataset.type)) : 'about:blank';
      if (f.getAttribute('src') !== src) f.setAttribute('src', src);
    }
  }, { root: $('.main'), rootMargin: '250px 0px' });

  let category = 'all';
  function filterGallery() {
    const words = $('#galleryFind').value.toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    $$('#galleryGrid .item').forEach(item => {
      const def = WIDGETS[item.dataset.type];
      const text = `${def.name} ${def.desc}`.toLowerCase();
      // a search looks everywhere, whichever tab is open
      item.hidden = !(words.length ? words.every(w => text.includes(w)) : category === 'all' || def.cat === category);
      if (!item.hidden) shown++;
    });
    $$('#galleryGrid .gallery').forEach(g => {
      const none = !g.querySelector('.item:not([hidden])');
      g.hidden = g.previousElementSibling.hidden = none;
    });
    $('#galleryNone').hidden = shown > 0;
    $$('#galleryTabs button').forEach(b => b.classList.toggle('on', !words.length && b.dataset.cat === category));
  }
  $('#galleryFind').addEventListener('input', filterGallery);
  for (const c of [{ id: 'all', name: 'All' }, ...window.CATALOG.CATEGORIES]) {
    const b = document.createElement('button');
    b.dataset.cat = c.id;
    b.textContent = c.tab || c.name;
    b.onclick = () => { category = c.id; $('#galleryFind').value = ''; filterGallery(); $('.main').scrollTop = 0; };
    $('#galleryTabs').appendChild(b);
  }

  function renderGallery() {
    const host = $('#galleryGrid');
    alive.disconnect();
    host.innerHTML = '';
    for (const cat of window.CATALOG.CATEGORIES) {
      host.insertAdjacentHTML('beforeend', `<h2 class="cat">${cat.name}</h2><div class="gallery" data-cat="${cat.id}"></div>`);
    }
    for (const [type, def] of Object.entries(WIDGETS)) {
      const grid = host.querySelector(`.gallery[data-cat="${def.cat}"]`);
      const wide = def.w > def.h * 1.5;
      const theme = themeIn(type);
      const item = document.createElement('div');
      item.className = 'item' + (wide ? ' wide' : '');
      item.dataset.type = type;
      const scale = 0.92;
      const fw = def.w + 28, fh = def.h + 28;
      item.innerHTML = `
        <div class="preview"><div class="frame" style="width:${fw * scale}px;height:${fh * scale}px">
          <iframe data-type="${type}" title="${def.name} preview" width="${fw}" height="${fh}" style="transform:scale(${scale});transform-origin:0 0" tabindex="-1"></iframe>
        </div></div>
        <div class="meta"><div class="txt"><div class="name">${def.name}</div><div class="desc">${def.desc}</div></div>
          <button class="primary">Add</button></div>`;
      const iframe = item.querySelector('iframe');
      item.appendChild(swatches(type, theme, id => {
        galleryTheme[type] = id;
        iframe.src = previewSrc(type, id);
      }));
      item.querySelector('.primary').onclick = async () => {
        const w = await api.addWidget(type);
        if (w && galleryTheme[type] && galleryTheme[type] !== w.theme) await api.setTheme(w.id, galleryTheme[type]);
        toast(`${def.name} added to your desktop`);
        if (w && def.editable && api.editWidget) api.editWidget(w.id);
      };
      grid.appendChild(item);
      alive.observe(iframe);
    }
    filterGallery();
  }

  // ------------------------------------------------------------ my widgets
  const svg = path => `<svg viewBox="0 0 24 24">${path}</svg>`;
  function iconButton(title, path, onClick, cls = 'calm') {
    const b = document.createElement('button');
    b.className = 'icon-btn ' + cls;
    b.title = title;
    b.setAttribute('aria-label', title);
    b.innerHTML = svg(path);
    b.onclick = onClick;
    return b;
  }

  function renderLayouts() {
    const host = $('#layoutList');
    host.innerHTML = '';
    for (const l of state.layouts || []) {
      const el = document.createElement('div');
      el.className = 'layout';
      const go = document.createElement('button');
      go.textContent = l.name;
      go.title = 'Switch to this layout';
      const n = document.createElement('span');
      n.textContent = l.types.length;
      go.appendChild(n);
      go.onclick = async () => { await api.manage('applyLayout', l.id); toast(`Switched to ${l.name}`, true); };
      const del = document.createElement('button');
      del.textContent = '✕';
      del.title = `Delete ${l.name}`;
      del.setAttribute('aria-label', del.title);
      del.onclick = async () => { await api.manage('deleteLayout', l.id); toast(`Layout ${l.name} deleted`, true); };
      el.append(go, del);
      host.appendChild(el);
    }
  }
  $('#layoutForm').addEventListener('submit', async e => {
    e.preventDefault();
    const name = $('#layoutName').value.trim();
    if (!name) { $('#layoutName').focus(); return; }
    await api.manage('saveLayout', name);
    $('#layoutName').value = '';
    toast(`Layout ${name} saved`);
  });
  $('#surprise').onclick = async () => { await api.manage('shuffleThemes'); toast('New colours everywhere', true); };
  $('#undo').onclick = () => api.manage('undo');

  function renderMine() {
    const list = $('#mineList');
    $('#undo').hidden = !state.undo;
    $('#undo').title = state.undo ? `Undo: ${state.undo}` : '';
    const all = swatches('clock', null, async id => { await api.manage('themeAll', id); toast('Theme changed for all widgets', true); });
    $('#allThemes').replaceWith(Object.assign(all, { id: 'allThemes' }));
    renderLayouts();
    $('#mineCount').textContent = state.widgets.length || '';
    $('#toggleHidden').textContent = state.settings.hidden ? 'Show widgets' : 'Hide widgets';
    list.innerHTML = '';
    if (!state.widgets.length) {
      list.innerHTML = `<div class="empty">No widgets yet. Head to <b>Add widgets</b> to pick some.</div>`;
      return;
    }
    for (const w of state.widgets) {
      const def = WIDGETS[w.type];
      const t = themed(THEMES.find(x => x.id === w.theme) || THEMES[0]);
      const row = document.createElement('div');
      row.className = 'mine-row';
      row.innerHTML = `
        <div class="thumb${def.w > def.h * 1.5 ? '' : ' small'}" style="background:${swatchBg(t)}"></div>
        <div class="txt"><div class="name">${def.name}</div><div class="sub">${t.name}</div></div>`;
      row.appendChild(swatches(w.type, w.theme, id => api.setTheme(w.id, id)));
      const sizes = document.createElement('div');
      sizes.className = 'seg sm';
      sizes.title = 'Size';
      for (const [v, label] of [[0.7, 'XS'], [0.85, 'S'], [1, 'M'], [1.15, 'L'], [1.35, 'XL']]) {
        const b = document.createElement('button');
        b.textContent = label;
        b.className = (w.size || 1) === v ? 'on' : '';
        b.onclick = () => api.setSize(w.id, v);
        sizes.appendChild(b);
      }
      row.appendChild(sizes);
      if (def.editable) {
        const edit = document.createElement('button');
        edit.className = 'ghost';
        edit.textContent = w.type.startsWith('photo') ? 'Choose photo' : 'Edit';
        edit.onclick = () => api.editWidget(w.id);
        row.appendChild(edit);
      }
      const icons = document.createElement('div');
      icons.className = 'icons';
      icons.append(
        iconButton(w.locked ? 'Unlock position' : 'Lock position', w.locked
          ? '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>'
          : '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V7a4 4 0 0 1 7.6-1.7"/>', () => api.manage('lock', w.id, !w.locked), 'calm' + (w.locked ? ' on' : '')),
        iconButton('Duplicate', '<rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5V7A2.5 2.5 0 0 0 13 4.5H7A2.5 2.5 0 0 0 4.5 7v6A2.5 2.5 0 0 0 7 15.5h1.5"/>', async () => { await api.manage('duplicate', w.id); toast(`${def.name} duplicated`); }),
        iconButton('Remove', '<path d="M5 7h14M10 11v6M14 11v6M6.5 7l.8 11.2A2 2 0 0 0 9.3 20h5.4a2 2 0 0 0 2-1.8L17.5 7M9.5 7V5.5A1.5 1.5 0 0 1 11 4h2a1.5 1.5 0 0 1 1.5 1.5V7"/>', async () => { await api.removeWidget(w.id); toast(`${def.name} removed`, true); }, ''),
      );
      row.appendChild(icons);
      list.appendChild(row);
    }
  }
  $('#resetLayout').onclick = async () => { await api.resetLayout(); toast('Widgets tidied up', true); };
  $('#toggleHidden').onclick = () => api.updateSettings({ hidden: !state.settings.hidden });

  // ------------------------------------------------------------ settings
  function renderSettings() {
    const s = state.settings;
    $$('.seg[data-key]').forEach(seg => {
      const v = String(s[seg.dataset.key]);
      seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
    });
    $$('.toggle input').forEach(inp => { inp.checked = !!s[inp.dataset.key]; });
    const startup = $('input[data-key="launchAtStartup"]');
    startup.disabled = !state.canLaunchAtStartup;
    $('#startupNote').textContent = state.canLaunchAtStartup ? 'Widgets appear as soon as you log in' : 'Available in the installed app';
    $('#locNow').textContent = s.location
      ? [s.location.name, s.location.admin, s.location.country].filter(Boolean).join(', ')
      : 'Not set — search for your city below';
    const dt = $('#defaultTheme');
    dt.replaceWith(Object.assign(swatches('clock', s.defaultTheme, id => api.updateSettings({ defaultTheme: id })), { id: 'defaultTheme' }));
    $('#version').textContent = state.version ? 'Version ' + state.version : '';
    for (const key of ['glass', 'customColor', 'nightFrom', 'nightTo']) {
      const inp = $('#' + key);
      if (document.activeElement !== inp) inp.value = s[key];
    }
    renderHotkeys();
    renderAbout();
  }

  for (const key of ['customColor', 'nightFrom', 'nightTo']) {
    $('#' + key).addEventListener('change', e => { if (e.target.value) api.updateSettings({ [key]: e.target.value }); });
  }
  let glassTimer;
  $('#glass').addEventListener('input', e => {
    clearTimeout(glassTimer);
    glassTimer = setTimeout(() => api.updateSettings({ glass: Number(e.target.value) }), 60);
  });

  // ------------------------------------------------------------ keyboard shortcuts
  let recording = null;
  function renderHotkeys() {
    $$('.key').forEach(b => {
      const name = b.dataset.hotkey;
      const keys = (state.settings.hotkeys || {})[name];
      b.classList.toggle('rec', recording === name);
      b.textContent = recording === name ? 'Press the keys…' : keys ? keys.replace('Control', 'Ctrl').replace('Super', 'Win').replace(/\+/g, ' + ') : 'Not set';
      const note = $('#hk-' + name);
      const bad = !!(state.hotkeyProblems || {})[name];
      note.classList.toggle('bad', bad);
      note.textContent = recording === name ? 'Esc to cancel, Backspace to remove' : bad ? 'Another app already uses these keys' : '';
    });
  }
  $$('.key').forEach(b => {
    b.addEventListener('click', () => { recording = recording === b.dataset.hotkey ? null : b.dataset.hotkey; renderHotkeys(); });
    b.addEventListener('blur', () => { if (recording === b.dataset.hotkey) { recording = null; renderHotkeys(); } });
  });
  window.addEventListener('keydown', e => {
    if (!recording) return;
    e.preventDefault();
    const name = recording;
    const done = keys => { recording = null; if (keys !== null) api.manage('hotkey', name, keys); renderHotkeys(); };
    if (e.key === 'Escape') return done(null);
    if (e.key === 'Backspace' || e.key === 'Delete') return done('');
    if (['Control', 'Alt', 'Shift', 'Meta', 'AltGraph'].includes(e.key)) return;
    const NAMED = { Space: 'Space', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown', Insert: 'Insert' };
    // the physical key, so Shift+1 is "1" and not "!"
    const key = /^Key[A-Z]$/.test(e.code) ? e.code.slice(3) : /^Digit\d$/.test(e.code) ? e.code.slice(5) : /^F\d{1,2}$/.test(e.code) ? e.code : NAMED[e.code];
    const mods = [e.ctrlKey && 'Control', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Super'].filter(Boolean);
    const strong = e.ctrlKey || e.altKey || e.metaKey || /^F\d/.test(key || '');
    if (!key || !strong) { $('#hk-' + name).textContent = 'Use Ctrl, Alt or Win with another key'; return; }
    done([...mods, key].join('+'));
  });

  // ------------------------------------------------------------ backup
  const backup = name => async () => {
    const res = await api.manage(name);
    if (res) toast(res.message, res.ok && name === 'loadBackup');
  };
  $('#saveBackup').onclick = backup('saveBackup');
  $('#loadBackup').onclick = backup('loadBackup');

  function renderAbout() {
    const u = state.update || { status: 'unsupported', reason: 'dev' };
    $('#aboutVersion').textContent = state.version ? (/^\d/.test(state.version) ? 'v' : '') + state.version : '';
    const btn = $('#updateBtn');
    const note = {
      idle: 'Checks for updates automatically',
      checking: 'Checking for updates…',
      current: 'You have the latest version',
      downloading: `Downloading version ${u.version}… ${u.progress || 0}%`,
      ready: `Version ${u.version} is ready to install`,
      error: u.error || 'Couldn’t check for updates',
      unsupported: u.reason === 'portable' ? 'The portable version doesn’t update itself. Use the installer to get automatic updates.'
        : u.reason === 'dev' ? 'Development build' : 'Automatic updates aren’t set up for this build',
    }[u.status] || '';
    $('#updateNote').textContent = note;
    btn.textContent = u.status === 'ready' ? 'Restart & update' : 'Check for updates';
    btn.classList.toggle('primary', u.status === 'ready');
    btn.disabled = u.status === 'unsupported' || u.status === 'checking' || u.status === 'downloading';
    btn.hidden = u.status === 'unsupported';
  }
  $('#updateBtn').onclick = () => (state.update && state.update.status === 'ready' ? api.installUpdate() : api.checkUpdates());
  $('#openData').onclick = () => api.open('data');
  $('#openLogs').onclick = () => api.open('logs');
  $('#openMeteo').onclick = () => api.open('open-meteo');
  $('#openRates').onclick = () => api.open('frankfurter');

  $$('.seg[data-key]').forEach(seg => seg.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const raw = b.dataset.v;
    const v = raw === 'true' ? true : raw === 'false' ? false : isNaN(+raw) ? raw : +raw;
    api.updateSettings({ [seg.dataset.key]: v });
  }));
  $$('.toggle input').forEach(inp => inp.addEventListener('change', () => api.updateSettings({ [inp.dataset.key]: inp.checked })));

  let searchTimer, searchSeq = 0;
  $('#locInput').addEventListener('input', e => {
    clearTimeout(searchTimer);
    const q = e.target.value;
    searchTimer = setTimeout(async () => {
      const seq = ++searchSeq;
      const res = q.trim().length < 2 ? [] : await api.searchLocation(q);
      if (seq !== searchSeq) return;
      const box = $('#locResults');
      box.innerHTML = '';
      if (q.trim().length >= 2 && !res.length) { box.innerHTML = '<div class="none">No places found</div>'; return; }
      for (const r of res) {
        const b = document.createElement('button');
        b.className = 'result';
        b.innerHTML = `<b></b><span></span>`;
        b.querySelector('b').textContent = r.name;
        b.querySelector('span').textContent = [r.admin, r.country].filter(Boolean).join(', ');
        b.onclick = () => {
          api.updateSettings({ location: r });
          box.innerHTML = '';
          $('#locInput').value = '';
          toast(`Weather set to ${r.name}`);
        };
        box.appendChild(b);
      }
    }, 280);
  });

  // ------------------------------------------------------------ state sync
  function renderAll(prev) {
    renderMine();
    renderSettings();
    const s = state.settings;
    // the previews themselves pick up the other look settings when they come on screen
    if (!prev || prev.defaultTheme !== s.defaultTheme || prev.customColor !== s.customColor) renderGallery();
  }
  renderAll();
  api.onState(next => {
    const prev = state.settings;
    state = next;
    renderAll({ ...prev });
  });

  // ------------------------------------------------------------ browser fallback (for previewing the UI outside Electron)
  function mockApi() {
    const listeners = [];
    const st = {
      settings: { units: 'c', clock24: true, weekStartsMonday: true, scale: 1, defaultTheme: 'midnight', lockPositions: false, reduceMotion: false, launchAtStartup: true, hidden: false, location: null,
        glass: 1, corners: 'round', font: 'default', customColor: '#3f7f8c', nightDim: false, nightFrom: '22:00', nightTo: '07:00', snap: true, hotkeys: { peek: 'Control+Alt+W', hide: '', note: '' } },
      widgets: [{ id: 'a', type: 'clock-cal', theme: 'midnight' }, { id: 'b', type: 'media', theme: 'auto' }, { id: 'c', type: 'agenda', theme: 'custom', locked: true }],
      layouts: [{ id: 'l1', name: 'Work', types: ['clock', 'todo', 'agenda'] }, { id: 'l2', name: 'Evening', types: ['fire'] }],
      undo: 'remove Clock', hotkeyProblems: {},
      canLaunchAtStartup: false, version: 'dev',
    };
    const emit = () => listeners.forEach(f => f(JSON.parse(JSON.stringify(st))));
    return {
      getState: async () => JSON.parse(JSON.stringify(st)),
      onState: f => listeners.push(f),
      onGoto: () => {},
      addWidget: async type => { const w = { id: Math.random().toString(36).slice(2, 8), type, theme: WIDGETS[type].defaultTheme || st.settings.defaultTheme }; st.widgets.push(w); emit(); return w; },
      removeWidget: async id => { st.widgets = st.widgets.filter(w => w.id !== id); emit(); },
      setTheme: async (id, theme) => { const w = st.widgets.find(x => x.id === id); if (w) w.theme = theme; emit(); },
      setSize: async (id, size) => { const w = st.widgets.find(x => x.id === id); if (w) w.size = size; emit(); },
      editWidget: () => {},
      updateSettings: async p => { Object.assign(st.settings, p); emit(); },
      searchLocation: async () => [{ name: 'Example City', admin: '', country: 'Somewhere' }],
      resetLayout: async () => {},
      manage: async (name, a, b) => { if (name === 'hotkey') st.settings.hotkeys[a] = b; if (name === 'lock') st.widgets.find(w => w.id === a).locked = b; emit(); },
      checkUpdates: () => {},
      installUpdate: () => {},
      open: () => {},
    };
  }
})();
