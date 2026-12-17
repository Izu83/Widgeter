// A small log file in %APPDATA%\Widgeter\logs, so problems on other people's PCs can be looked into.
// Keeps the current file under 1 MB (the previous one is kept as widgeter.old.log).
const fs = require('fs');
const path = require('path');
const { app } = require('electron');

const MAX = 1024 * 1024;
let file = null;

function dir() { return path.join(app.getPath('userData'), 'logs'); }

function write(level, args) {
  if (!file) return;
  const text = args.map(a => (a instanceof Error ? a.stack || a.message : typeof a === 'string' ? a : JSON.stringify(a))).join(' ');
  try { fs.appendFileSync(file, `${new Date().toISOString()} [${level}] ${text}\n`); } catch {}
}

function init() {
  try {
    fs.mkdirSync(dir(), { recursive: true });
    file = path.join(dir(), 'widgeter.log');
    if (fs.existsSync(file) && fs.statSync(file).size > MAX) fs.renameSync(file, path.join(dir(), 'widgeter.old.log'));
  } catch { file = null; }

  for (const level of ['warn', 'error']) {
    const orig = console[level].bind(console);
    console[level] = (...args) => { orig(...args); write(level, args); };
  }
  // A widget app lives in the tray: log unexpected errors instead of crashing or showing a scary dialog.
  process.on('uncaughtException', err => write('crash', [err]));
  process.on('unhandledRejection', err => write('crash', [err]));
  write('info', [`Widgeter ${app.getVersion()} starting (Electron ${process.versions.electron}, Windows ${require('os').release()})`]);
}

module.exports = {
  init,
  dir,
  info: (...a) => write('info', a),
  warn: (...a) => write('warn', a),
  error: (...a) => write('error', a),
  debug: () => {},
};
