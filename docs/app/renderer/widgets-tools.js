// PC tools: microphone, stay awake, quick tools, power, clipboard, performance, hungry apps, connection, Recycle Bin.
(function () {
  const W = window.Widgets;
  const { UI } = window.Icons;
  const { $, esc, hmText, pillSlider, pillHTML } = window.WidgetKit;

  // ---------------------------------------------------------------- microphone
  W.mic = (el, ctx) => {
    el.innerHTML = `<div class="micl"><div class="eyebrow">Microphone</div><button class="btn micb" data-nodrag></button><b class="mics"></b><div class="micd small muted ellipsis"></div></div>${pillHTML(UI.mic, 'title="Microphone level"')}`;
    let st = null;
    const slider = pillSlider($(el, '.pill'), v => { if (st) { st.volume = v; st.muted = false; } ctx.act('micLevel', v); paint(); });
    function paint() {
      const none = !st || st.volume === null;
      const off = none || st.muted;
      el.classList.toggle('muted-mic', off);
      $(el, '.micb').innerHTML = off ? UI.micOff : UI.mic;
      $(el, '.micb').title = off ? 'Unmute' : 'Mute';
      $(el, '.micb').disabled = none;
      $(el, '.mics').textContent = none ? 'No microphone' : off ? 'Muted' : 'On';
      $(el, '.micd').textContent = none ? '' : (st.device || '').replace(/\s*\(.*\)\s*$/, '');
      $(el, '.micd').title = none ? '' : st.device || '';
      $(el, '.pill').style.visibility = none ? 'hidden' : '';
    }
    $(el, '.micb').onclick = () => { ctx.act('micMute'); if (st) { st.muted = !st.muted; paint(); } };
    ctx.subscribe('mic', s => { if (!s) return; st = { ...s }; if (s.volume !== null) slider.set(s.volume); paint(); });
    paint();
  };

  // ---------------------------------------------------------------- stay awake
  W.awake = (el, ctx) => {
    let st = { on: false, until: null };
    el.innerHTML = `<div class="awtop"><i>${UI.cup}</i><div><b></b><span class="small muted"></span></div></div>
      <div class="awchips">${[[30, '30 min'], [60, '1 hour'], [120, '2 hours'], [-1, 'Until I stop it']].map(([m, t]) => `<button data-nodrag data-m="${m}">${t}</button>`).join('')}</div>`;
    function paint() {
      el.classList.toggle('on', st.on);
      $(el, 'b').textContent = st.on ? 'Awake' : 'Stay awake';
      const d = st.until && new Date(st.until);
      $(el, '.awtop span').textContent = !st.on ? 'Screen stays on' : d ? `Until ${hmText(d.getHours(), d.getMinutes(), ctx.settings.clock24)}` : 'Until you stop it';
      const last = $(el, '[data-m="-1"], [data-m="0"]');
      last.dataset.m = st.on ? '0' : '-1';
      last.textContent = st.on ? 'Let it sleep' : 'Until I stop it';
    }
    el.querySelectorAll('.awchips button').forEach(b => { b.onclick = () => ctx.act('awake', Number(b.dataset.m)); });
    ctx.subscribe('awake', s => { if (s) { st = s; paint(); } });
    paint();
    return { settings: paint };
  };

  // ---------------------------------------------------------------- quick tools
  const QUICK = [['screenshot', 'Screenshot', UI.camera], ['files', 'Files', UI.folder], ['downloads', 'Downloads', UI.download], ['tasks', 'Task Manager', UI.chart],
    ['settings', 'Windows settings', UI.gear], ['bluetooth', 'Bluetooth', UI.bluetooth], ['display', 'Display', UI.monitor], ['sound', 'Volume per app', UI.mixer], ['night', 'Night light', UI.moon]];
  W.quick = (el, ctx) => {
    el.innerHTML = QUICK.map(([k, name, icon]) => `<button class="btn glass" data-nodrag data-k="${k}" title="${name}">${icon}</button>`).join('');
    el.querySelectorAll('[data-k]').forEach(b => { b.onclick = () => ctx.act('quick', b.dataset.k); });
  };

  // ---------------------------------------------------------------- power
  const POWER = [['lock', 'Lock', UI.lock], ['sleep', 'Sleep', UI.moon], ['restart', 'Restart', UI.reset], ['shutdown', 'Shut down', UI.power]];
  W.power = (el, ctx) => {
    el.innerHTML = POWER.map(([k, name, icon]) => `<button class="pw" data-nodrag data-k="${k}"><i>${icon}</i><span>${name}</span></button>`).join('');
    el.querySelectorAll('[data-k]').forEach(b => { b.onclick = () => ctx.act('power', b.dataset.k); });
  };

  // ---------------------------------------------------------------- clipboard
  W.clipboard = (el, ctx) => {
    let items = [], copied = null;
    function render() {
      if (!items.length) {
        el.innerHTML = `<div class="nempty">${UI.copy}<div>Copy some text and it shows up here.<br>The list is never saved to disk.</div></div>`;
        return;
      }
      el.innerHTML = `<div class="thead"><span class="eyebrow">Clipboard</span><button class="clr small muted" data-nodrag>Clear</button></div>
        <div class="cliplist">${items.map(i => `<button data-nodrag data-id="${i.id}" title="Copy this again"><span class="ellipsis">${esc(i.text.replace(/\s+/g, ' '))}</span><i>${copied === i.id ? UI.check : UI.copy}</i></button>`).join('')}</div>`;
      $(el, '.clr').onclick = () => ctx.act('clipClear');
      el.querySelectorAll('[data-id]').forEach(b => {
        b.onclick = () => {
          copied = Number(b.dataset.id);
          ctx.act('clipCopy', copied);
          render();
          setTimeout(() => { copied = null; render(); }, 1200);
        };
      });
    }
    ctx.subscribe('clipboard', s => { items = (s && s.items) || []; render(); });
    render();
  };

  // ---------------------------------------------------------------- performance
  W.perf = (el, ctx) => {
    const ROWS = [['cpu', 'CPU', '#8af0c8'], ['ram', 'Memory', '#9db4ff'], ['gpu', 'GPU', '#ffb7a1']];
    ctx.subscribe('system', s => {
      if (!s || !s.history) return;
      const has = ROWS.filter(([k]) => k !== 'gpu' || s.history.some(h => h.gpu !== null));
      el.innerHTML = has.map(([k, name, color]) => {
        const vals = s.history.map(h => h[k] ?? 0);
        const x = i => 100 - (vals.length - 1 - i) * (100 / 59);
        const line = vals.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${(58 - v * 0.55).toFixed(1)}`).join('');
        return `<div class="pcol"><div class="ptop"><span class="small muted">${name}</span><b class="num">${vals[vals.length - 1]}<small>%</small></b></div>
          <svg viewBox="0 0 100 60" preserveAspectRatio="none"><path d="${line}L100 60L${x(0).toFixed(1)} 60Z" fill="${color}" opacity=".2"/><path d="${line}" fill="none" stroke="${color}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>
          <span class="small muted num">${k === 'ram' ? `${s.ramUsedGB} of ${s.ramTotalGB} GB` : k === 'gpu' && s.gpu ? `${s.gpu.temp}°C` : 'Last 2 minutes'}</span></div>`;
      }).join('');
    });
  };

  // ---------------------------------------------------------------- hungry apps
  W.topapps = (el, ctx) => {
    const size = mb => (mb >= 1024 ? (mb / 1024).toFixed(1) + ' GB' : mb + ' MB');
    ctx.subscribe('topapps', s => {
      const apps = (s && s.apps) || [];
      if (!apps.length) return;
      el.innerHTML = `<div class="eyebrow">Hungry apps</div><div class="talist">${apps.map(a => `
        <div><div class="tarow"><span class="ellipsis">${esc(a.name)}</span><span class="small muted num">${size(a.mb)}</span></div><div class="pbar"><i style="width:${(a.mb / apps[0].mb) * 100}%"></i></div></div>`).join('')}</div>`;
    });
    if (!el.innerHTML) el.innerHTML = '<div class="empty-state"><div class="small muted">Having a look…</div></div>';
  };

  // ---------------------------------------------------------------- connection
  W.ping = (el, ctx) => {
    ctx.subscribe('ping', s => {
      if (!s) return;
      const on = s.ms !== null;
      const [word, color] = !on ? ['Offline', 'var(--bad)'] : s.ms < 40 ? ['Fast', 'var(--good)'] : s.ms < 100 ? ['Good', 'var(--good)'] : s.ms < 250 ? ['Slow', 'var(--warn)'] : ['Very slow', 'var(--bad)'];
      const top = Math.max(60, ...s.history.map(v => v || 0));
      const pad = Array(Math.max(0, 30 - s.history.length)).fill(undefined);
      el.innerHTML = `<div class="pihead"><span class="eyebrow">Connection</span><span class="pistat"><i style="background:${color}"></i>${word}</span></div>
        <div class="pibig"><b class="num">${on ? s.ms : '–'}</b><span class="muted">ms</span></div>
        <div class="pibars">${[...pad, ...s.history].map(v => `<i class="${v === null ? 'lost' : ''}" style="height:${v ? Math.max(8, (v / top) * 100) : v === null ? 100 : 4}%"></i>`).join('')}</div>`;
    });
    if (!el.innerHTML) el.innerHTML = '<div class="empty-state"><div class="small muted">Checking…</div></div>';
  };

  // ---------------------------------------------------------------- Recycle Bin
  W.bin = (el, ctx) => {
    const size = b => (b >= 1073741824 ? (b / 1073741824).toFixed(1) + ' GB' : b >= 1048576 ? Math.round(b / 1048576) + ' MB' : Math.max(b ? 1 : 0, Math.round(b / 1024)) + ' KB');
    ctx.subscribe('bin', s => {
      if (!s) return;
      const n = s.items || 0;
      el.innerHTML = `<button class="binb" data-nodrag title="Open the Recycle Bin">${UI.trash}</button>
        <div><div class="bint">${s.unavailable ? 'Not available' : n ? `${n.toLocaleString('en-GB')} ${n === 1 ? 'item' : 'items'}` : 'Empty'}</div><div class="small muted">${n ? size(s.bytes) : 'Nice and tidy'}</div></div>
        <button class="pill-btn" data-nodrag ${n ? '' : 'disabled'}>Empty it</button>`;
      $(el, '.binb').onclick = () => ctx.act('binOpen');
      $(el, '.pill-btn').onclick = () => ctx.act('binEmpty');
    });
    if (!el.innerHTML) el.innerHTML = '<div class="empty-state"><div class="small muted">Having a look…</div></div>';
  };
})();
