// Bootstraps one widget: theme, data wiring, dragging and the right-click menu.
// Without the preload bridge (e.g. inside the manager's gallery) it runs as a live preview on demo data.
(async function () {
  const { WIDGETS, THEMES } = window.CATALOG;
  const q = new URLSearchParams(location.search);
  const type = q.get('type');
  const id = q.get('id');
  const api = window.widgeter;
  const demo = !api || q.has('preview');
  const card = document.getElementById('card');
  const content = document.getElementById('content');

  if (!WIDGETS[type]) return;
  document.body.classList.add('w-' + type);

  const DEMO = {
    weather: {
      location: 'Your city', temp: 7, feels: 4, code: 2, isDay: true, high: 9, low: 3, units: 'c',
      wind: 18, windUnit: 'km/h', windDir: 225, gusts: 31, humidity: 58, pressure: 1016, clouds: 46, visibility: 18200, rainToday: 2.4,
      air: { aqi: 27, usAqi: 41, pm25: 8, pm10: 14, ozone: 52, uv: 2.4 },
      next24: Array.from({ length: 25 }, (_, i) => {
        const t = new Date(Date.now() + i * 36e5);
        const h = t.getHours();
        return {
          time: t.toISOString().slice(0, 13) + ':00',
          temp: +(4 + 4 * Math.sin((h - 9) / 24 * 2 * Math.PI) + (i > 14 ? -1.2 : 0)).toFixed(1),
          code: i > 9 && i < 14 ? 61 : h > 7 && h < 17 ? 2 : 1, isDay: h > 7 && h < 17,
          rain: i > 8 && i < 15 ? [20, 45, 70, 80, 60, 30][i - 9] : 5,
        };
      }),
      ...(() => {
        // sun times around "now" so the preview always shows the sun on its arc
        const loc = Date.now() - new Date().getTimezoneOffset() * 60000;
        const iso = ms => new Date(ms).toISOString().slice(0, 16);
        return { utcOffset: -new Date().getTimezoneOffset() * 60, sunrise: iso(loc - 4.5 * 36e5), sunset: iso(loc + 3.5 * 36e5), tomorrowSunrise: iso(loc + 20 * 36e5) };
      })(),
      hourly: [1, 2, 3, 4, 5, 6].map(i => ({ time: new Date(Date.now() + i * 36e5).toISOString().slice(0, 13) + ':00', temp: 7 - (i > 3 ? i - 3 : 0), code: [2, 2, 3, 61, 3, 1][i - 1], isDay: true })),
      daily: [0, 1, 2, 3, 4, 5, 6].map(i => {
        const d = new Date(Date.now() + i * 864e5);
        return { date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, code: [2, 61, 3, 0, 2, 71, 1][i], max: [9, 8, 6, 9, 10, 2, 4][i], min: [3, 3, 1, 1, 4, -1, -2][i] };
      }),
    },
    media: { active: true, title: 'Rain on the Window', artist: 'Slow Sundays', appName: 'Spotify', status: 4, position: 74, duration: 196, updated: Date.now(), thumb: demoArt() },
    system: {
      cpu: 23, ram: 61, ramUsedGB: 19.5, ramTotalGB: 32, disk: 41, uptime: 11520, gpu: { temp: 46 },
      history: Array.from({ length: 60 }, (_, i) => ({
        cpu: Math.round(24 + 12 * Math.sin(i / 5) + 9 * Math.sin(i / 1.9) + (i > 34 && i < 43 ? 30 : 0)),
        ram: Math.round(57 + i / 15 + 2 * Math.sin(i / 7)),
        gpu: Math.round(31 + 16 * Math.sin(i / 8 + 1) + 6 * Math.sin(i / 2.3)),
      })),
      drives: [
        { letter: 'C:', label: '', totalGB: 476.9, freeGB: 201.2, used: 58 },
        { letter: 'D:', label: 'Games', totalGB: 931.5, freeGB: 96.4, used: 90 },
        { letter: 'E:', label: 'Photos', totalGB: 1863, freeGB: 1210, used: 35 },
      ],
    },
    brightness: { monitors: [
      { id: 'a', short: 'Left', name: 'Left', value: 70, soft: true },
      { id: 'b', short: 'Main', name: 'Main', value: 55, primary: true },
      { id: 'c', short: 'Right', name: 'Right', value: 40 },
    ] },
    audio: { volume: 42, muted: false, device: 'Speakers' },
    network: (() => {
      const history = Array.from({ length: 40 }, (_, i) => ({
        down: 1.2e6 + 0.9e6 * Math.sin(i / 4) + 0.5e6 * Math.sin(i / 1.7) + (i > 28 ? 1.6e6 : 0),
        up: 0.2e6 + 0.12e6 * Math.sin(i / 3),
      }));
      return { down: 3.4e6, up: 0.31e6, history };
    })(),
    devices: [
      { name: 'Galaxy Buds', battery: 64, connected: true },
      { name: 'MX Keys Mini', battery: 100, connected: true },
      { name: 'MX Anywhere Mouse', battery: 18, connected: true },
      { name: 'Xbox Controller', battery: 42, connected: false },
    ],
    mic: { volume: 74, muted: false, device: 'Microphone' },
    awake: { on: false, until: null },
    clipboard: { items: [
      { id: 4, text: 'See you at the café at half past six!' }, { id: 3, text: 'https://izu83.github.io/Widgeter/' },
      { id: 2, text: 'Two cups flour, one cup oat milk, a pinch of salt' }, { id: 1, text: '#3f7f8c' },
    ] },
    topapps: { apps: [{ name: 'Browser', mb: 2380 }, { name: 'Code editor', mb: 1240 }, { name: 'Music', mb: 520 }, { name: 'Chat', mb: 410 }] },
    ping: { ms: 18, history: Array.from({ length: 30 }, (_, i) => Math.round(19 + 6 * Math.sin(i / 2.5) + (i === 17 ? 34 : 0))) },
    bin: { items: 12, bytes: 348e6 },
    rates: { date: day(0), rates: { EUR: 1, USD: 1.08, GBP: 0.85, JPY: 162.4 } }, // example numbers, for previews only
  };

  /** A date n days from today as YYYY-MM-DD. */
  function day(n) {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  /** A time h hours from now as HH:MM, kept within today. */
  function hour(h) {
    return String(Math.min(23, Math.max(0, new Date().getHours() + h))).padStart(2, '0') + ':30';
  }

  const NOTE = { text: 'Water the plants 🌱\nCall grandma on Sunday\nBuy oat milk' };
  const DEMO_OPTIONS = {
    note: NOTE,
    'note-wide': { text: 'Things that made today good:\nfresh bread, the first snow, and a very long walk ☃️' },
    todo: { items: [
      { text: 'Reply to emails', done: true }, { text: 'Groceries', done: true },
      { text: 'Book dentist', done: false }, { text: 'Finish the slides', done: false }, { text: 'Evening walk', done: false },
    ] },
    water: { count: 5, goal: 8, day: new Date().toDateString() },
    since: { title: 'Learning guitar', date: day(-128) },
    dates: { items: [{ name: 'Mum’s birthday', date: day(6) }, { name: 'Anniversary', date: day(23) }, { name: 'Leo turns 7', date: day(41) }, { name: 'Moved in', date: day(80) }] },
    alarm: { on: true, time: '07:15', days: [1, 2, 3, 4, 5], label: 'Wake up' },
    timer: { left: 300, total: 300 },
    stopwatch: { acc: 754300, laps: [251200, 248700], lapAt: 499900 },
    agenda: { items: [{ time: hour(-2), text: 'Coffee & emails' }, { time: hour(1), text: 'Lunch with Ana' }, { time: hour(3), text: 'Dentist' }, { time: hour(6), text: 'Film night' }] },
    habits: { items: [
      { name: 'Read', done: [-6, -5, -4, -2, -1, 0].map(day) }, { name: 'Stretch', done: [-6, -4, -3, -1].map(day) },
      { name: 'Walk', done: [-5, -4, -3, -2, -1, 0].map(day) }, { name: 'Early night', done: [-5, -2].map(day) },
    ] },
    goal: { title: 'Trip to Japan', target: 2000, now: 1360, step: 20, unit: '€' },
    counter: { title: 'Books this year', count: 23 },
    mood: { log: Object.fromEntries([4, 3, 5, 4, 2, 3, 4, 5, 5, 3, 4, 4, 5].map((v, i) => [day(i - 13), v])) },
    eyes: { nextAt: Date.now() + 13 * 60000 },
    links: { items: ['Mail', 'Videos', 'Maps', 'News', 'Music', 'Recipes'].map(name => ({ name, url: 'https://example.com' })) },
    plant: { waters: 11, last: day(-1) },
    tictactoe: { you: 3, pc: 2 },
  };

  // A soft sunset gradient standing in for album art in previews.
  function demoArt() {
    const c = document.createElement('canvas');
    c.width = c.height = 160;
    const g = c.getContext('2d');
    const lin = g.createLinearGradient(0, 0, 160, 160);
    lin.addColorStop(0, '#ff7a8a'); lin.addColorStop(0.5, '#a768e8'); lin.addColorStop(1, '#3a8cf0');
    g.fillStyle = lin; g.fillRect(0, 0, 160, 160);
    const sun = g.createRadialGradient(56, 62, 4, 56, 62, 46);
    sun.addColorStop(0, 'rgba(255,236,180,.95)'); sun.addColorStop(1, 'rgba(255,236,180,0)');
    g.fillStyle = sun; g.fillRect(0, 0, 160, 160);
    g.fillStyle = 'rgba(20,16,60,.55)';
    g.beginPath(); g.moveTo(0, 120); g.bezierCurveTo(40, 96, 90, 132, 160, 104); g.lineTo(160, 160); g.lineTo(0, 160); g.fill();
    return c.toDataURL('image/png');
  }

  let cfg;
  if (demo) {
    cfg = {
      widget: {
        id: 'preview', type, theme: q.get('theme') || WIDGETS[type].defaultTheme || 'midnight',
        options: DEMO_OPTIONS[type] || {},
      },
      settings: {
        clock24: q.get('clock24') !== '0', weekStartsMonday: q.get('mon') !== '0', scale: 1, reduceMotion: q.has('calm'),
        glass: Number(q.get('glass')) || 1, corners: q.get('corners'), font: q.get('font'), customColor: q.get('color'),
      },
    };
  } else {
    cfg = await api.getWidget(id);
    if (!cfg) return;
  }

  // ------------------------------------------------------------ theme
  let palette = null;
  function applyTheme() {
    let t = THEMES.find(x => x.id === cfg.widget.theme) || THEMES[0];
    if (t.custom) t = { ...t, ...window.CATALOG.tint(cfg.settings.customColor) };
    const useArt = t.id === 'auto' && palette;
    const base = useArt ? palette.base : t.base;
    const blobs = useArt ? palette.blobs : t.blobs;
    card.classList.toggle('clear', !!t.clear);
    card.style.setProperty('--base', base);
    ['--b1', '--b2', '--b3'].forEach((v, i) => blobs[i] && card.style.setProperty(v, blobs[i]));
    card.style.setProperty('--silk', t.silk);
  }

  function applySettings() {
    const s = cfg.settings;
    document.documentElement.style.zoom = demo ? 1 : (s.scale || 1) * (cfg.widget.size || 1);
    const body = document.body;
    body.classList.toggle('calm', !!s.reduceMotion);
    body.dataset.corners = s.corners || 'round';
    body.dataset.font = s.font || 'default';
    card.style.setProperty('--glass', Math.min(1, Math.max(0.3, Number(s.glass) || 1)));
    applyNight();
  }

  function applyNight() {
    const s = cfg.settings;
    const now = new Date();
    const hm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    const from = s.nightFrom || '22:00', to = s.nightTo || '07:00';
    // "22:00 to 07:00" runs past midnight
    const inside = from <= to ? hm >= from && hm < to : hm >= from || hm < to;
    document.body.classList.toggle('night', !!s.nightDim && inside);
  }
  if (!demo) setInterval(applyNight, 30000);

  applyTheme();
  applySettings();

  // Previews (the website, the gallery) can recolour a running widget without reloading it.
  if (demo) {
    window.addEventListener('message', e => {
      if (e.source !== window.parent || !e.data || typeof e.data.widgeterTheme !== 'string') return;
      if (!THEMES.some(t => t.id === e.data.widgeterTheme)) return;
      cfg.widget.theme = e.data.widgeterTheme;
      applyTheme();
    });
  }

  // ------------------------------------------------------------ mount
  const ctx = {
    demo,
    get settings() { return cfg.settings; },
    get options() { return cfg.widget.options || {}; },
    subscribe(kind, cb) {
      if (demo) { cb(DEMO[kind]); return; }
      api.getData(kind).then(d => { if (d !== null && d !== undefined) cb(d); });
      api.onData(kind, cb);
    },
    command(cmd) { if (!demo) api.mediaCommand(cmd); },
    setPalette(p) { palette = p; applyTheme(); },
    openManager(section) { if (!demo) api.openManager(section); },
    edit() { if (!demo) api.editWidget(id); },
    setOptions(patch) {
      cfg.widget.options = { ...(cfg.widget.options || {}), ...patch };
      if (!demo) api.setOptions(id, patch);
    },
    getPhoto() { return demo ? Promise.resolve(null) : api.getPhoto(id); },
    notify(title, body) { if (!demo) api.notify(title, body); },
    setBrightness(monitorId, value) { if (!demo) api.setBrightness(monitorId, value); },
    setVolume(value) { if (!demo) api.setVolume(value); },
    toggleMute() { if (!demo) api.toggleMute(); },
    shortcutIcon(index) { return demo ? Promise.resolve(null) : api.shortcutIcon(id, index); },
    openShortcut(index) { if (!demo) api.openShortcut(id, index); },
    pickShortcuts() { if (!demo) api.pickShortcuts(id); },
    /** An alarm, timer or reminder went off ('start'), or its notification was clicked ('stop'). */
    onRing(cb) { if (!demo) api.onRing(cb); },
    /** Ask the main process for something; see ACTIONS in main.js. */
    act(name, arg) { return demo ? Promise.resolve(null) : api.act(id, name, arg); },
  };

  const instance = window.Widgets[type](content, ctx) || {};

  if (demo) return;

  api.onConfig(next => {
    cfg = next;
    applyTheme();
    applySettings();
    if (instance.settings) instance.settings();
  });

  // ------------------------------------------------------------ drag + menu
  let down = null;
  let dragging = false;

  card.addEventListener('pointerdown', e => {
    if (e.button !== 0 || e.target.closest('[data-nodrag]')) return;
    down = { x: e.screenX, y: e.screenY };
    card.setPointerCapture(e.pointerId);
  });

  card.addEventListener('pointermove', e => {
    if (!down || dragging) return;
    if (Math.hypot(e.screenX - down.x, e.screenY - down.y) > 3) {
      if (cfg.settings.lockPositions || cfg.widget.locked) { down = null; return; }
      dragging = true;
      document.body.classList.add('dragging');
      api.dragStart(id);
    }
  });

  const end = () => {
    if (dragging) api.dragEnd();
    dragging = false;
    down = null;
    document.body.classList.remove('dragging');
  };
  card.addEventListener('pointerup', end);
  card.addEventListener('pointercancel', end);
  card.addEventListener('lostpointercapture', end);

  if (WIDGETS[type].editable) {
    card.addEventListener('dblclick', e => { if (!e.target.closest('[data-nodrag]')) api.editWidget(id); });
  }

  window.addEventListener('contextmenu', e => {
    e.preventDefault();
    api.showMenu(id);
  });
})();
