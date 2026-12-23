// The backup file: settings, widgets, saved layouts and photos in one JSON document.
// Reading one back checks every field, because the file may be damaged, edited, or from somebody else.
const crypto = require('crypto');
const { DEFAULT_SETTINGS } = require('./config');
const { WIDGETS, THEMES } = require('../shared/catalog');

const FORMAT = 1;
const isObject = v => !!v && typeof v === 'object' && !Array.isArray(v);
const newId = () => crypto.randomUUID().slice(0, 8);
const SAFE_ID = /^[\w-]{1,40}$/; // ids become file names (photos/<id>.jpg)
const localPath = p => typeof p === 'string' && /^[a-z]:\\/i.test(p); // no network paths

function pack({ settings, widgets, layouts }, photos) {
  // hotkeys, startup and "hidden" belong to this PC, not to the backup
  const { launchAtStartup, hidden, hotkeys, softDim, ...rest } = settings;
  return JSON.stringify({ app: 'widgeter', format: FORMAT, savedAt: new Date().toISOString(), settings: rest, widgets, layouts, photos }, null, 1);
}

function cleanOptions(options) {
  const o = isObject(options) ? { ...options } : {};
  if (o.apps !== undefined) o.apps = (Array.isArray(o.apps) ? o.apps : []).filter(a => isObject(a) && localPath(a.path)).map(a => ({ path: a.path, name: String(a.name || '').slice(0, 40) }));
  if (o.folder !== undefined && !localPath(o.folder)) delete o.folder;
  return o;
}

function cleanWidget(w) {
  if (!isObject(w) || !Object.hasOwn(WIDGETS, w.type)) return null;
  const num = v => (Number.isFinite(v) ? Math.round(v) : 0);
  const out = {
    id: SAFE_ID.test(w.id) ? w.id : newId(),
    type: w.type,
    theme: THEMES.some(t => t.id === w.theme) ? w.theme : 'midnight',
    options: cleanOptions(w.options),
    x: num(w.x), y: num(w.y),
  };
  if (Number.isFinite(w.size) && w.size >= 0.5 && w.size <= 2) out.size = w.size;
  if (w.locked === true) out.locked = true;
  return out;
}

function cleanWidgets(list) {
  const seen = new Set();
  return (Array.isArray(list) ? list : []).slice(0, 200).map(cleanWidget).filter(Boolean).filter(w => !seen.has(w.id) && seen.add(w.id));
}

function cleanSettings(s) {
  const out = {};
  if (!isObject(s)) return out;
  for (const [key, def] of Object.entries(DEFAULT_SETTINGS)) {
    if (key === 'location' || key === 'hotkeys' || key === 'launchAtStartup' || key === 'hidden') continue;
    if (typeof s[key] === typeof def) out[key] = s[key];
  }
  const l = s.location;
  if (isObject(l) && Number.isFinite(l.lat) && Number.isFinite(l.lon)) {
    out.location = { name: String(l.name || ''), admin: String(l.admin || ''), country: String(l.country || ''), lat: l.lat, lon: l.lon };
  }
  return out;
}

/** Throws a message meant for people when the file isn't a usable backup. */
function unpack(text) {
  let raw;
  try { raw = JSON.parse(text); } catch { throw new Error('That file isn’t a Widgeter backup.'); }
  if (!isObject(raw) || raw.app !== 'widgeter') throw new Error('That file isn’t a Widgeter backup.');
  if (raw.format > FORMAT) throw new Error('That backup was made by a newer version of Widgeter. Update first, then try again.');
  const photos = {};
  for (const [id, b64] of Object.entries(isObject(raw.photos) ? raw.photos : {})) {
    if (SAFE_ID.test(id) && typeof b64 === 'string') photos[id] = Buffer.from(b64, 'base64');
  }
  return {
    settings: cleanSettings(raw.settings),
    widgets: cleanWidgets(raw.widgets),
    layouts: (Array.isArray(raw.layouts) ? raw.layouts : []).filter(isObject).slice(0, 50)
      .map(l => ({ id: SAFE_ID.test(l.id) ? l.id : newId(), name: String(l.name || 'Layout').slice(0, 40), widgets: cleanWidgets(l.widgets) })),
    photos,
  };
}

module.exports = { pack, unpack };
