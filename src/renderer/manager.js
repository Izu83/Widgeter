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

  const themesFor = type => THEMES.filter(t => !t.mediaOnly || type === 'media');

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
  function toast(msg) {
    let el = $('.toast');
    if (!el) { el = document.createElement('div'); el.className = 'toast'; document.body.appendChild(el); }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  const previewSrc = (type, theme) => {
    const s = state.settings;
    return `widget.html?type=${type}&preview=1&theme=${theme}&clock24=${s.clock24 ? 1 : 0}&mon=${s.weekStartsMonday ? 1 : 0}`;
  };

  // ------------------------------------------------------------ gallery
  function renderGallery() {
    const host = $('#galleryGrid');
    host.innerHTML = '';
    for (const cat of window.CATALOG.CATEGORIES) {
      host.insertAdjacentHTML('beforeend', `<h2 class="cat">${cat.name}</h2><div class="gallery" data-cat="${cat.id}"></div>`);
    }
    for (const [type, def] of Object.entries(WIDGETS)) {
      const grid = host.querySelector(`.gallery[data-cat="${def.cat}"]`);
      const wide = def.w > def.h * 1.5;
      const theme = galleryTheme[type] || def.defaultTheme || state.settings.defaultTheme;
      const item = document.createElement('div');
      item.className = 'item' + (wide ? ' wide' : '');
      const scale = 0.92;
      const fw = def.w + 28, fh = def.h + 28;
      item.innerHTML = `
        <div class="preview"><div class="frame" style="width:${fw * scale}px;height:${fh * scale}px">
          <iframe src="${previewSrc(type, theme)}" width="${fw}" height="${fh}" style="transform:scale(${scale});transform-origin:0 0" tabindex="-1"></iframe>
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
    }
  }

  // ------------------------------------------------------------ my widgets
  function renderMine() {
    const list = $('#mineList');
    $('#mineCount').textContent = state.widgets.length || '';
    $('#toggleHidden').textContent = state.settings.hidden ? 'Show widgets' : 'Hide widgets';
    list.innerHTML = '';
    if (!state.widgets.length) {
      list.innerHTML = `<div class="empty">No widgets yet. Head to <b>Add widgets</b> to pick some.</div>`;
      return;
    }
    for (const w of state.widgets) {
      const def = WIDGETS[w.type];
      const t = THEMES.find(x => x.id === w.theme) || THEMES[0];
      const row = document.createElement('div');
      row.className = 'mine-row';
      row.innerHTML = `
        <div class="thumb${def.w > def.h * 1.5 ? '' : ' small'}" style="background:${swatchBg(t)}"></div>
        <div class="txt"><div class="name">${def.name}</div><div class="sub">${t.name}</div></div>`;
      row.appendChild(swatches(w.type, w.theme, id => api.setTheme(w.id, id)));
      const sizes = document.createElement('div');
      sizes.className = 'seg sm';
      sizes.title = 'Size';
      for (const [v, label] of [[0.7, 'XS'], [0.85, 'S'], [1, 'M'], [1.15, 'L']]) {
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
      const del = document.createElement('button');
      del.className = 'icon-btn';
      del.title = 'Remove';
      del.innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 7h14M10 11v6M14 11v6M6.5 7l.8 11.2A2 2 0 0 0 9.3 20h5.4a2 2 0 0 0 2-1.8L17.5 7M9.5 7V5.5A1.5 1.5 0 0 1 11 4h2a1.5 1.5 0 0 1 1.5 1.5V7"/></svg>';
      del.onclick = () => api.removeWidget(w.id);
      row.appendChild(del);
      list.appendChild(row);
    }
  }
  $('#resetLayout').onclick = () => { api.resetLayout(); toast('Widgets tidied up'); };
  $('#toggleHidden').onclick = () => api.updateSettings({ hidden: !state.settings.hidden });

  // ------------------------------------------------------------ settings
  function renderSettings() {
    const s = state.settings;
    $$('.seg').forEach(seg => {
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
    renderAbout();
  }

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

  $$('.seg').forEach(seg => seg.addEventListener('click', e => {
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
    if (!prev || prev.clock24 !== s.clock24 || prev.weekStartsMonday !== s.weekStartsMonday || prev.defaultTheme !== s.defaultTheme) renderGallery();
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
      settings: { units: 'c', clock24: true, weekStartsMonday: true, scale: 1, defaultTheme: 'midnight', lockPositions: false, reduceMotion: false, launchAtStartup: true, hidden: false, location: null },
      widgets: [{ id: 'a', type: 'clock-cal', theme: 'midnight' }, { id: 'b', type: 'media', theme: 'auto' }],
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
      checkUpdates: () => {},
      installUpdate: () => {},
      open: () => {},
    };
  }
})();
