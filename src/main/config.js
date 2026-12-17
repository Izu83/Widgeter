// Persistent settings + widget layout, stored as JSON in the app's userData folder.
const fs = require('fs');
const path = require('path');
const { app } = require('electron');

const DEFAULT_SETTINGS = {
  location: null,          // { name, admin, country, lat, lon }
  units: 'c',              // 'c' | 'f'
  clock24: true,
  weekStartsMonday: true,
  scale: 1,                // 0.85 | 1 | 1.15
  defaultTheme: 'midnight',
  lockPositions: false,
  reduceMotion: false,
  launchAtStartup: true,
  hidden: false,
};

let file;
let data;
let saveTimer = null;

function load() {
  file = path.join(app.getPath('userData'), 'config.json');
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    data = {
      settings: { ...DEFAULT_SETTINGS, ...(raw.settings || {}) },
      widgets: Array.isArray(raw.widgets) ? raw.widgets : [],
      firstRun: false,
    };
  } catch {
    data = { settings: { ...DEFAULT_SETTINGS }, widgets: [], firstRun: true };
  }
  return data;
}

function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 300);
}

function saveNow() {
  clearTimeout(saveTimer);
  if (!data) return;
  const { firstRun, ...persisted } = data;
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file + '.tmp', JSON.stringify(persisted, null, 2));
    fs.renameSync(file + '.tmp', file);
  } catch (err) {
    console.error('[config] save failed', err);
  }
}

module.exports = { load, save, saveNow, get: () => data, DEFAULT_SETTINGS };
