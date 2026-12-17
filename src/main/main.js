const { app, BrowserWindow, ipcMain, Menu, Tray, screen, nativeImage, dialog, Notification, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const config = require('./config');
const desktop = require('./desktop');
const media = require('./services/media');
const system = require('./services/system');
const devices = require('./services/devices');
const weather = require('./services/weather');
const network = require('./services/network');
const audio = require('./services/audio');
const brightness = require('./services/brightness');
const log = require('./log');
const updater = require('./updater');
const { WIDGETS, THEMES, MARGIN, GAP } = require('../shared/catalog');

// Development aid: WIDGETER_PROFILE=<folder> runs with a separate config (and its own single-instance lock).
if (!app.isPackaged && process.env.WIDGETER_PROFILE) app.setPath('userData', process.env.WIDGETER_PROFILE);

if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}

app.setAppUserModelId('app.widgeter.desktop');
log.init();

const ROOT = path.join(__dirname, '..', '..');
const RENDERER = path.join(__dirname, '..', 'renderer');
const PRELOAD = path.join(__dirname, '..', 'preload.js');
const EDGE_PAD = 24;

const windows = new Map();   // widget id -> BrowserWindow
let manager = null;
let tray = null;
let drag = null;

const settings = () => config.get().settings;
const widgets = () => config.get().widgets;
const findWidget = id => widgets().find(w => w.id === id);

// ---------------------------------------------------------------- geometry

const SIZES = [
  { id: 0.7, label: 'Tiny' },
  { id: 0.85, label: 'Small' },
  { id: 1, label: 'Normal' },
  { id: 1.15, label: 'Large' },
];

/** Effective zoom of a widget: the global size setting times its own size. */
const scaleOf = w => (settings().scale || 1) * ((w && w.size) || 1);

function cardSize(w) {
  const def = WIDGETS[w.type];
  const s = scaleOf(w);
  return { w: Math.round(def.w * s), h: Math.round(def.h * s) };
}

function windowSize(w) {
  const { w: cw, h } = cardSize(w);
  const m = Math.round(MARGIN * scaleOf(w));
  return { width: cw + m * 2, height: h + m * 2, m };
}

/** Card rectangle (the visible part) of a widget in screen DIPs. */
function cardRect(w) {
  const { w: cw, h: ch } = cardSize(w);
  const m = Math.round(MARGIN * scaleOf(w));
  return { x: w.x + m, y: w.y + m, width: cw, height: ch };
}

const overlaps = (a, b, pad = 0) =>
  a.x < b.x + b.width + pad && a.x + a.width + pad > b.x && a.y < b.y + b.height + pad && a.y + a.height + pad > b.y;

/** Find a free spot for a new widget, scanning columns from the right edge of the primary display. */
function autoPlace(type, existing = widgets(), size = 1) {
  const wa = screen.getPrimaryDisplay().workArea;
  const s = settings().scale * size;
  const { w: cw, h: ch } = cardSize({ type, size });
  const unit = Math.round((WIDGETS.clock.w + GAP) * s);
  const pad = Math.round(EDGE_PAD * s);
  const m = Math.round(MARGIN * s);
  const rects = existing.map(cardRect);
  for (let c = 0; c * unit < wa.width; c++) {
    for (let r = 0; r * unit < wa.height; r++) {
      const rect = { x: wa.x + wa.width - pad - c * unit - cw, y: wa.y + pad + r * unit, width: cw, height: ch };
      if (rect.x < wa.x + pad || rect.y + ch > wa.y + wa.height - pad) continue;
      if (rects.some(o => overlaps(rect, o, GAP * s - 1))) continue;
      return { x: rect.x - m, y: rect.y - m };
    }
  }
  return { x: wa.x + Math.round(wa.width / 2 - cw / 2) - m, y: wa.y + Math.round(wa.height / 2 - ch / 2) - m };
}

/** Make sure a widget is still on a connected display (monitors get unplugged). */
function ensureVisible(w) {
  const r = cardRect(w);
  const onScreen = screen.getAllDisplays().some(d => overlaps(r, d.workArea, -40));
  if (!onScreen) Object.assign(w, autoPlace(w.type, widgets().filter(o => o !== w), w.size || 1));
}

/** Magnetic snapping: align card edges with neighbours (keeping the standard gap) and screen edges. */
function snap(id, x, y) {
  const w = findWidget(id);
  const s = scaleOf(w);
  const m = Math.round(MARGIN * s);
  const g = Math.round(GAP * settings().scale);
  const pad = Math.round(EDGE_PAD * settings().scale);
  const { w: cw, h: ch } = cardSize(w);
  const card = { x: x + m, y: y + m };
  const display = screen.getDisplayNearestPoint({ x: card.x + cw / 2, y: card.y + ch / 2 });
  const wa = display.workArea;
  const xs = [wa.x + pad, wa.x + wa.width - pad - cw];
  const ys = [wa.y + pad, wa.y + wa.height - pad - ch];
  for (const o of widgets()) {
    if (o.id === id) continue;
    const r = cardRect(o);
    xs.push(r.x, r.x + r.width - cw, r.x + r.width + g, r.x - g - cw);
    ys.push(r.y, r.y + r.height - ch, r.y + r.height + g, r.y - g - ch);
  }
  const pick = (v, list) => {
    let best = v, dist = 14 * s;
    for (const c of list) if (Math.abs(c - v) < dist) { dist = Math.abs(c - v); best = c; }
    return best;
  };
  return { x: pick(card.x, xs) - m, y: pick(card.y, ys) - m };
}

// ---------------------------------------------------------------- widget windows

function createWidgetWindow(w) {
  if (windows.has(w.id)) return windows.get(w.id);
  ensureVisible(w);
  const { width, height } = windowSize(w);
  const win = new BrowserWindow({
    x: w.x, y: w.y, width, height,
    frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false,
    resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false,
    skipTaskbar: true, focusable: false, show: false, title: 'Widgeter widget',
    webPreferences: { preload: PRELOAD, spellcheck: false, backgroundThrottling: true },
  });
  win.setMenu(null);
  win.loadFile(path.join(RENDERER, 'widget.html'), { query: { id: w.id, type: w.type } });
  win.once('ready-to-show', () => {
    if (settings().hidden) return;
    win.showInactive();
    desktop.pin(win);
  });
  win.on('closed', () => windows.delete(w.id));
  windows.set(w.id, win);
  return win;
}

function widgetPayload(w) {
  return { widget: w, settings: settings() };
}

function pushWidgetConfig(w) {
  const win = windows.get(w.id);
  if (win && !win.isDestroyed()) win.webContents.send('widget:config', widgetPayload(w));
}

function addWidget(type) {
  if (!WIDGETS[type]) return null;
  const w = {
    id: crypto.randomUUID().slice(0, 8),
    type,
    theme: WIDGETS[type].defaultTheme || settings().defaultTheme,
    options: {},
    ...autoPlace(type),
  };
  widgets().push(w);
  config.save();
  createWidgetWindow(w);
  refreshServices();
  notifyManager();
  return w;
}

function removeWidget(id) {
  const i = widgets().findIndex(w => w.id === id);
  if (i < 0) return;
  widgets().splice(i, 1);
  const win = windows.get(id);
  if (win && !win.isDestroyed()) win.close();
  const opt = optionWindows.get(id);
  if (opt && !opt.isDestroyed()) opt.close();
  fs.rm(photoFile(id), { force: true }, () => {});
  config.save();
  refreshServices();
  notifyManager();
}

function setWidgetTheme(id, theme) {
  const w = findWidget(id);
  if (!w || !THEMES.some(t => t.id === theme)) return;
  w.theme = theme;
  config.save();
  pushWidgetConfig(w);
  notifyManager();
}

function setWidgetOption(id, key, value) {
  const w = findWidget(id);
  if (!w) return;
  w.options = { ...(w.options || {}), [key]: value };
  config.save();
  pushWidgetConfig(w);
}

function relayoutAll() {
  for (const w of widgets()) {
    const win = windows.get(w.id);
    if (!win || win.isDestroyed()) continue;
    ensureVisible(w);
    win.setBounds({ x: w.x, y: w.y, ...windowSize(w) });
  }
  config.save();
}

/** Resize one widget, keeping the top-left corner of its card where it is. */
function setWidgetSize(id, size) {
  const w = findWidget(id);
  if (!w || !SIZES.some(s => s.id === size)) return;
  const before = cardRect(w);
  w.size = size;
  const m = Math.round(MARGIN * scaleOf(w));
  w.x = before.x - m;
  w.y = before.y - m;
  const win = windows.get(id);
  if (win && !win.isDestroyed()) win.setBounds({ x: w.x, y: w.y, ...windowSize(w) });
  config.save();
  pushWidgetConfig(w);
  notifyManager();
}

function setWidgetOptions(id, patch) {
  const w = findWidget(id);
  if (!w || !patch || typeof patch !== 'object') return;
  w.options = { ...(w.options || {}), ...patch };
  config.save();
  pushWidgetConfig(w);
  notifyManager();
}

// ---------------------------------------------------------------- photos
// Pictures are shrunk and copied into the app's own folder, so moving the original doesn't break the widget.

const photoDir = () => path.join(app.getPath('userData'), 'photos');
const photoFile = id => path.join(photoDir(), id + '.jpg');

async function pickPhoto(id) {
  const w = findWidget(id);
  if (!w) return;
  const res = await dialog.showOpenDialog({
    title: 'Choose a photo',
    properties: ['openFile'],
    filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'gif'] }],
  });
  if (res.canceled || !res.filePaths[0]) return;
  let img = nativeImage.createFromPath(res.filePaths[0]);
  if (img.isEmpty()) return;
  const { width, height } = img.getSize();
  const max = 1000;
  if (Math.max(width, height) > max) {
    img = width >= height ? img.resize({ width: max, quality: 'best' }) : img.resize({ height: max, quality: 'best' });
  }
  fs.mkdirSync(photoDir(), { recursive: true });
  fs.writeFileSync(photoFile(id), img.toJPEG(88));
  setWidgetOptions(id, { photo: Date.now() });
}

function readPhoto(id) {
  try { return 'data:image/jpeg;base64,' + fs.readFileSync(photoFile(id)).toString('base64'); } catch { return null; }
}

// ---------------------------------------------------------------- app shortcuts
// The widget only ever sends an index; the path comes from the saved config, so a page can't launch arbitrary files.

const START_MENU = path.join(process.env.ProgramData || 'C:\\ProgramData', 'Microsoft', 'Windows', 'Start Menu', 'Programs');
const shortcutSlots = w => (w.type === 'shortcuts-wide' ? 8 : 4);

async function pickShortcuts(id) {
  const w = findWidget(id);
  if (!w) return;
  const apps = [...((w.options && w.options.apps) || [])];
  const room = shortcutSlots(w) - apps.length;
  if (room <= 0) return;
  const res = await dialog.showOpenDialog({
    title: room > 1 ? `Choose up to ${room} apps` : 'Choose an app',
    defaultPath: START_MENU,
    properties: ['openFile', 'multiSelections', 'dontAddToRecent'],
    filters: [{ name: 'Apps and shortcuts', extensions: ['lnk', 'exe', 'url', 'appref-ms', 'bat', 'cmd'] }, { name: 'Any file', extensions: ['*'] }],
  });
  if (res.canceled) return;
  for (const file of res.filePaths.slice(0, room)) {
    apps.push({ path: file, name: path.basename(file).replace(/\.(lnk|exe|url|appref-ms|bat|cmd)$/i, '') });
  }
  setWidgetOptions(id, { apps });
}

async function shortcutIcon(id, index) {
  const w = findWidget(id);
  const entry = w && w.options && w.options.apps && w.options.apps[index];
  if (!entry) return null;
  let file = entry.path;
  if (/\.lnk$/i.test(file)) {
    try {
      const link = shell.readShortcutLink(file);
      if (link.icon && fs.existsSync(link.icon)) file = link.icon;
      else if (link.target && fs.existsSync(link.target)) file = link.target;
    } catch {}
  }
  try { return (await app.getFileIcon(file, { size: 'large' })).toDataURL(); } catch { return null; }
}

function openShortcut(id, index) {
  const w = findWidget(id);
  const entry = w && w.options && w.options.apps && w.options.apps[index];
  if (entry) shell.openPath(entry.path).then(err => { if (err) console.warn('[shortcuts]', err); });
}

// ---------------------------------------------------------------- options editor

const optionWindows = new Map();

function openOptions(id) {
  const w = findWidget(id);
  if (!w || !WIDGETS[w.type].editable) return;
  if (w.type === 'photo' || w.type === 'photo-wide') { pickPhoto(id); return; }
  const existing = optionWindows.get(id);
  if (existing && !existing.isDestroyed()) { existing.show(); existing.focus(); return; }
  const r = cardRect(w);
  const display = screen.getDisplayNearestPoint({ x: r.x, y: r.y });
  const wa = display.workArea;
  const tall = { world: 470, note: 430, todo: 470, 'shortcuts-wide': 560, shortcuts: 420 };
  const width = 400, height = tall[w.type] || 400;
  let x = r.x + r.width + 12;
  if (x + width > wa.x + wa.width) x = r.x - width - 12;
  x = Math.max(wa.x + 8, Math.min(x, wa.x + wa.width - width - 8));
  const y = Math.max(wa.y + 8, Math.min(r.y, wa.y + wa.height - height - 8));
  const win = new BrowserWindow({
    x, y, width, height, resizable: false, minimizable: false, maximizable: false, fullscreenable: false,
    title: 'Edit ' + WIDGETS[w.type].name, icon: path.join(ROOT, 'assets', 'icon.png'),
    backgroundColor: '#15161c', show: false, titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#00000000', symbolColor: '#e8e8ee', height: 40 },
    webPreferences: { preload: PRELOAD, spellcheck: true },
  });
  win.setMenu(null);
  win.loadFile(path.join(RENDERER, 'options.html'), { query: { id } });
  win.once('ready-to-show', () => win.show());
  win.on('closed', () => optionWindows.delete(id));
  optionWindows.set(id, win);
}

function setHidden(hidden) {
  settings().hidden = hidden;
  config.save();
  for (const win of windows.values()) {
    if (win.isDestroyed()) continue;
    if (hidden) win.hide();
    else { win.showInactive(); desktop.pin(win); }
  }
  updateTrayMenu();
  notifyManager();
}

// ---------------------------------------------------------------- data services

const latest = { media: null, system: null, devices: null, weather: null, network: null, audio: null, brightness: null };
const services = { media, system, devices, weather, network, audio, brightness };

function broadcast(kind, data) {
  latest[kind] = data;
  for (const w of widgets()) {
    if (!WIDGETS[w.type].data.includes(kind)) continue;
    const win = windows.get(w.id);
    if (win && !win.isDestroyed()) win.webContents.send('data:' + kind, data);
  }
}

for (const [kind, svc] of Object.entries(services)) svc.on('update', d => broadcast(kind, d));
brightness.on('soft', levels => { settings().softDim = levels; config.save(); });

function refreshServices() {
  const needed = new Set(widgets().flatMap(w => WIDGETS[w.type].data));
  weather.configure(settings().location, settings().units);
  brightness.configure(settings().softDim);
  for (const [kind, svc] of Object.entries(services)) {
    if (needed.has(kind)) svc.start(); else svc.stop();
  }
}

// ---------------------------------------------------------------- manager window

function openManager(section) {
  if (manager && !manager.isDestroyed()) {
    if (manager.isMinimized()) manager.restore();
    manager.show(); manager.focus();
    if (section) manager.webContents.send('manager:goto', section);
    return;
  }
  manager = new BrowserWindow({
    width: 1120, height: 780, minWidth: 900, minHeight: 620,
    title: 'Widgeter', icon: path.join(ROOT, 'assets', 'icon.png'),
    backgroundColor: '#121318', show: false,
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#00000000', symbolColor: '#e8e8ee', height: 44 },
    webPreferences: { preload: PRELOAD, spellcheck: false },
  });
  manager.setMenu(null);
  manager.loadFile(path.join(RENDERER, 'manager.html'), { query: section ? { section } : {} });
  manager.once('ready-to-show', () => manager.show());
  manager.on('closed', () => { manager = null; });
}

function managerState() {
  return {
    settings: settings(),
    widgets: widgets(),
    canLaunchAtStartup: app.isPackaged,
    pinning: desktop.available(),
    version: app.getVersion(),
    update: updater.state,
  };
}

function notifyManager() {
  if (manager && !manager.isDestroyed()) manager.webContents.send('manager:state', managerState());
}

function updateSettings(patch) {
  const s = settings();
  const prev = { ...s };
  Object.assign(s, patch);
  config.save();
  if (patch.scale !== undefined && patch.scale !== prev.scale) relayoutAll();
  if (patch.launchAtStartup !== undefined) applyLoginItem();
  if (patch.hidden !== undefined && patch.hidden !== prev.hidden) setHidden(patch.hidden);
  refreshServices();
  for (const w of widgets()) pushWidgetConfig(w);
  updateTrayMenu();
  notifyManager();
}

function applyLoginItem() {
  if (!app.isPackaged) return; // in dev this would register the bare electron.exe
  // A portable build runs from a temp folder: register the real Widgeter.exe the user opened instead.
  const exe = process.env.PORTABLE_EXECUTABLE_FILE || process.execPath;
  app.setLoginItemSettings({ openAtLogin: !!settings().launchAtStartup, path: exe, args: ['--hidden'] });
}

// ---------------------------------------------------------------- tray

function createTray() {
  const img = nativeImage.createFromPath(path.join(ROOT, 'assets', 'tray.png'));
  tray = new Tray(img);
  tray.setToolTip('Widgeter');
  tray.on('click', () => openManager());
  updateTrayMenu();
}

function updateTrayMenu() {
  if (!tray) return;
  const s = settings();
  tray.setContextMenu(Menu.buildFromTemplate([
    ...(updater.state.status === 'ready' ? [{ label: `Restart to update to ${updater.state.version}`, click: () => updater.install() }, { type: 'separator' }] : []),
    { label: 'Open Widgeter', click: () => openManager() },
    { label: 'Add widget…', click: () => openManager('gallery') },
    { type: 'separator' },
    { label: 'Show widgets', type: 'checkbox', checked: !s.hidden, click: i => setHidden(!i.checked) },
    { label: 'Lock positions', type: 'checkbox', checked: !!s.lockPositions, click: i => updateSettings({ lockPositions: i.checked }) },
    ...(app.isPackaged ? [{ label: 'Start with Windows', type: 'checkbox', checked: !!s.launchAtStartup, click: i => updateSettings({ launchAtStartup: i.checked }) }] : []),
    { type: 'separator' },
    { label: 'Quit Widgeter', click: () => app.quit() },
  ]));
}

// ---------------------------------------------------------------- widget context menu

function widgetMenu(id) {
  const w = findWidget(id);
  if (!w) return;
  const win = windows.get(id);
  const themes = THEMES.filter(t => !t.mediaOnly || w.type === 'media');
  const extra = [];
  if (w.type === 'weather') {
    const mode = (w.options && w.options.forecast) || 'daily';
    extra.push({
      label: 'Forecast', submenu: [
        { label: 'Daily', type: 'radio', checked: mode === 'daily', click: () => setWidgetOption(id, 'forecast', 'daily') },
        { label: 'Hourly', type: 'radio', checked: mode === 'hourly', click: () => setWidgetOption(id, 'forecast', 'hourly') },
      ],
    });
  }
  if (WIDGETS[w.type].data.includes('weather')) {
    extra.push({ label: 'Change location…', click: () => openManager('settings') });
  }
  if (w.type === 'devices') {
    extra.push({ label: 'Refresh now', click: () => devices.poll() });
  }
  if (w.type === 'analog') {
    const on = !(w.options && w.options.seconds === false);
    extra.push({ label: 'Seconds hand', type: 'checkbox', checked: on, click: i => setWidgetOption(id, 'seconds', i.checked) });
  }
  if (w.type === 'todo') {
    const items = (w.options && w.options.items) || [];
    extra.push({ label: 'Clear finished', enabled: items.some(i => i.done), click: () => setWidgetOptions(id, { items: items.filter(i => !i.done) }) });
  }
  if (w.type === 'water') {
    extra.push({ label: 'Start over today', click: () => setWidgetOptions(id, { count: 0, day: new Date().toDateString() }) });
  }
  if (w.type === 'brightness') {
    extra.push({ label: 'Look for monitors again', click: () => brightness.refresh() });
  }
  if (w.type === 'shortcuts' || w.type === 'shortcuts-wide') {
    const full = ((w.options && w.options.apps) || []).length >= shortcutSlots(w);
    extra.push({ label: 'Add apps…', enabled: !full, click: () => pickShortcuts(id) });
  }
  if (w.type === 'quote') {
    extra.push({ label: 'Show another', click: () => setWidgetOption(id, 'shuffle', ((w.options && w.options.shuffle) || 0) + 1) });
  }
  if (w.type === 'photo' || w.type === 'photo-wide') {
    const fit = (w.options && w.options.fit) || 'cover';
    extra.push({ label: 'Choose photo…', click: () => pickPhoto(id) });
    extra.push({
      label: 'Fit', submenu: [
        { label: 'Fill the frame', type: 'radio', checked: fit === 'cover', click: () => setWidgetOption(id, 'fit', 'cover') },
        { label: 'Show whole photo', type: 'radio', checked: fit === 'contain', click: () => setWidgetOption(id, 'fit', 'contain') },
      ],
    });
  } else if (WIDGETS[w.type].editable) {
    extra.push({ label: 'Edit…', click: () => openOptions(id) });
  }
  const size = w.size || 1;
  const menu = Menu.buildFromTemplate([
    { label: WIDGETS[w.type].name, enabled: false },
    { type: 'separator' },
    ...extra,
    ...(extra.length ? [{ type: 'separator' }] : []),
    {
      label: 'Theme', submenu: themes.map(t => ({
        label: t.name, type: 'radio', checked: w.theme === t.id, click: () => setWidgetTheme(id, t.id),
      })),
    },
    {
      label: 'Size', submenu: SIZES.map(s => ({
        label: s.label, type: 'radio', checked: size === s.id, click: () => setWidgetSize(id, s.id),
      })),
    },
    { type: 'separator' },
    { label: 'Lock positions', type: 'checkbox', checked: !!settings().lockPositions, click: i => updateSettings({ lockPositions: i.checked }) },
    { label: 'Add widget…', click: () => openManager('gallery') },
    { label: 'Widgeter settings…', click: () => openManager('settings') },
    { type: 'separator' },
    { label: 'Remove widget', click: () => removeWidget(id) },
  ]);
  menu.popup(win && !win.isDestroyed() ? { window: win } : {});
}

// ---------------------------------------------------------------- dragging
// The renderer only says "start"/"end"; the main process follows the cursor itself,
// which stays smooth even when the pointer outruns the window.

function startDrag(id) {
  if (settings().lockPositions) return;
  const w = findWidget(id);
  const win = windows.get(id);
  if (!w || !win) return;
  stopDrag(false);
  const cursor = screen.getCursorScreenPoint();
  const size = windowSize(w);
  drag = {
    id, win,
    dx: cursor.x - w.x, dy: cursor.y - w.y,
    size: { width: size.width, height: size.height },
    timer: setInterval(() => {
      if (win.isDestroyed()) return stopDrag(false);
      const p = screen.getCursorScreenPoint();
      win.setBounds({ x: p.x - drag.dx, y: p.y - drag.dy, ...drag.size });
    }, 8),
  };
}

function stopDrag(commit = true) {
  if (!drag) return;
  clearInterval(drag.timer);
  const { id, win, dx, dy, size } = drag;
  drag = null;
  if (!commit || win.isDestroyed()) return;
  const p = screen.getCursorScreenPoint();
  const snapped = snap(id, p.x - dx, p.y - dy);
  win.setBounds({ ...snapped, ...size });
  const w = findWidget(id);
  if (w) { w.x = snapped.x; w.y = snapped.y; config.save(); }
  desktop.sendToBack(win);
}

// ---------------------------------------------------------------- IPC

ipcMain.handle('widget:get', (_e, id) => {
  const w = findWidget(id);
  return w ? widgetPayload(w) : null;
});
ipcMain.handle('data:get', (_e, kind) => latest[kind] ?? (services[kind] && services[kind].state) ?? null);
ipcMain.on('media:command', (_e, cmd) => media.command(cmd));
ipcMain.on('widget:menu', (_e, id) => widgetMenu(id));
ipcMain.on('drag:start', (_e, id) => startDrag(id));
ipcMain.on('drag:end', () => stopDrag(true));
ipcMain.on('widget:open-manager', (_e, section) => openManager(section));
ipcMain.on('widget:edit', (_e, id) => openOptions(id));
ipcMain.handle('widget:set-options', (_e, id, patch) => setWidgetOptions(id, patch));
ipcMain.handle('widget:size', (_e, id, size) => setWidgetSize(id, size));
ipcMain.handle('photo:get', (_e, id) => readPhoto(id));
ipcMain.on('brightness:set', (_e, monitorId, value) => brightness.set(String(monitorId), value));
ipcMain.on('audio:set', (_e, value) => audio.set(value));
ipcMain.on('audio:mute', () => audio.toggleMute());
ipcMain.handle('shortcut:icon', (_e, id, index) => shortcutIcon(id, index));
ipcMain.on('shortcut:open', (_e, id, index) => openShortcut(id, index));
ipcMain.handle('shortcut:pick', (_e, id) => pickShortcuts(id));
ipcMain.handle('timezones', () => (Intl.supportedValuesOf ? Intl.supportedValuesOf('timeZone') : []));
ipcMain.on('notify', (_e, title, body) => {
  if (Notification.isSupported()) {
    new Notification({ title: String(title).slice(0, 80), body: String(body).slice(0, 200), icon: path.join(ROOT, 'assets', 'icon.png') }).show();
  }
});

ipcMain.handle('manager:state', () => managerState());
ipcMain.on('app:check-updates', () => updater.check());
ipcMain.on('app:install-update', () => updater.install());
ipcMain.on('app:open', (_e, what) => {
  if (what === 'data') shell.openPath(app.getPath('userData'));
  else if (what === 'logs') shell.openPath(log.dir());
  else if (what === 'open-meteo') shell.openExternal('https://open-meteo.com/');
});
ipcMain.handle('manager:add', (_e, type) => addWidget(type));
ipcMain.handle('manager:remove', (_e, id) => removeWidget(id));
ipcMain.handle('manager:theme', (_e, id, theme) => setWidgetTheme(id, theme));
ipcMain.handle('manager:settings', (_e, patch) => updateSettings(patch));
ipcMain.handle('manager:search-location', (_e, q) => weather.search(q));
ipcMain.handle('manager:reset-layout', () => {
  const list = widgets();
  const placed = [];
  for (const w of list) { Object.assign(w, autoPlace(w.type, placed, w.size || 1)); placed.push(w); }
  relayoutAll();
  notifyManager();
});

// ---------------------------------------------------------------- lifecycle

const DEFAULT_LAYOUT = ['clock-cal', 'weather', 'media', 'system', 'devices'];

app.whenReady().then(() => {
  const data = config.load();
  if (data.firstRun) {
    for (const type of DEFAULT_LAYOUT) {
      data.widgets.push({
        id: crypto.randomUUID().slice(0, 8), type,
        theme: WIDGETS[type].defaultTheme || data.settings.defaultTheme, options: {},
        ...autoPlace(type, data.widgets),
      });
    }
    config.saveNow();
  }
  applyLoginItem();
  createTray();
  updater.on('change', st => {
    updateTrayMenu();
    notifyManager();
    if (st.status === 'ready' && Notification.isSupported()) {
      const n = new Notification({ title: 'Widgeter update ready', body: `Version ${st.version} is downloaded. Click to restart Widgeter now, or it will update next time it starts.`, icon: path.join(ROOT, 'assets', 'icon.png') });
      n.on('click', () => updater.install());
      n.show();
    }
  });
  updater.init();
  for (const w of widgets()) createWidgetWindow(w);
  refreshServices();

  if (!process.argv.includes('--hidden')) openManager();

  // Development aid: WIDGETER_SNAPSHOT=<folder> saves a picture of every widget after a few seconds.
  if (!app.isPackaged && process.env.WIDGETER_SNAPSHOT) {
    setTimeout(async () => {
      fs.mkdirSync(process.env.WIDGETER_SNAPSHOT, { recursive: true });
      for (const [id, win] of windows) {
        if (win.isDestroyed()) continue;
        const img = await win.webContents.capturePage();
        fs.writeFileSync(path.join(process.env.WIDGETER_SNAPSHOT, id + '.png'), img.toPNG());
      }
      fs.writeFileSync(path.join(process.env.WIDGETER_SNAPSHOT, 'data.json'), JSON.stringify({ brightness: latest.brightness, audio: latest.audio, drives: latest.system && latest.system.drives, air: latest.weather && latest.weather.air }, null, 1));
    }, Number(process.env.WIDGETER_SNAPSHOT_DELAY) || 9000);
  }

  // Explorer restarts recreate the desktop window; re-attach widgets when that happens.
  setInterval(() => {
    if (settings().hidden || drag) return;
    for (const win of windows.values()) if (!desktop.isPinned(win)) desktop.pin(win);
  }, 10000);

  const displaysChanged = () => { relayoutAll(); brightness.refresh(); };
  screen.on('display-added', () => brightness.refresh());
  screen.on('display-removed', displaysChanged);
  screen.on('display-metrics-changed', displaysChanged);
});

app.on('second-instance', () => openManager());
app.on('window-all-closed', () => { /* keep living in the tray */ });
app.on('before-quit', () => {
  config.saveNow();
  for (const svc of Object.values(services)) svc.stop();
});
