// Draws the pictures in README.md: the banner, screenshots of the real widgets (rendered by the app's own
// widget code on sample data) and the section headers. Run with: npm run readme-images
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'assets', 'readme');
const { WIDGETS, CATEGORIES, THEMES } = require(path.join(ROOT, 'src', 'shared', 'catalog.js'));
const WIDGET_URL = pathToFileURL(path.join(ROOT, 'src', 'renderer', 'widget.html')).href;
const ICON = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'assets', 'icon.png')).toString('base64');
const FONT = "'Segoe UI Variable Display', 'Segoe UI', sans-serif";

const INK = '#f4f1ea';
const HONEY = '#f0b84f';
const NIGHT = '#0d0e12';

// One live widget, its card lined up on a 16px grid (the frame has 14px of soft edge around the card).
const widget = (type, theme, zoom = 1) => {
  const d = WIDGETS[type];
  return `<div style="position:relative;width:${d.w}px;height:${d.h}px;zoom:${zoom};flex:none">
    <iframe src="${WIDGET_URL}?type=${type}&preview=1&theme=${theme}&clock24=1&mon=1&calm=1" width="${d.w + 28}" height="${d.h + 28}"
      style="position:absolute;left:-14px;top:-14px;border:0;background:transparent"></iframe></div>`;
};

const hills = (sky, h1, h2, h3, moon) => `
  <svg viewBox="0 0 800 800" preserveAspectRatio="xMidYMax slice" style="position:absolute;inset:0;width:100%;height:100%">
    <rect width="800" height="800" fill="${sky}"/>
    <circle cx="610" cy="190" r="70" fill="${moon}"/>
    <path fill="${h1}" d="M0 520 C 120 450 220 470 330 510 S 560 430 800 470 V800 H0Z"/>
    <path fill="${h2}" d="M0 610 C 150 560 260 600 400 590 S 640 540 800 580 V800 H0Z"/>
    <path fill="${h3}" d="M0 700 C 180 660 330 700 470 690 S 700 650 800 670 V800 H0Z"/>
  </svg>`;
const DUSK_HILLS = hills('#151a3c', '#2c3c96', '#1b2766', '#0f1430', '#f1c86a');

const grid = (cols, items, gap = 16) =>
  `<div style="display:grid;grid-template-columns:repeat(${cols},210px);grid-auto-rows:210px;gap:${gap}px;grid-auto-flow:row dense">${
    items.map(([type, theme]) => `<div style="grid-column:span ${WIDGETS[type].w > 300 ? 2 : 1}">${widget(type, theme)}</div>`).join('')}</div>`;

const page = (w, h, body, bg = 'transparent') =>
  `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden;background:${bg};font-family:${FONT};color:${INK}}
  </style></head><body>${body}</body></html>`;

// ------------------------------------------------------------------ the pictures
const shots = [];

// The banner: name and promise on the left, a little desktop of real widgets on the right.
shots.push({
  file: 'banner.png', w: 1280, h: 400,
  html: page(1280, 400, `
    <div style="position:absolute;inset:0;border-radius:26px;overflow:hidden;background:#101326">
      <div style="position:absolute;left:640px;top:0;right:0;bottom:0">${DUSK_HILLS}</div>
      <div style="position:absolute;left:64px;top:58px;display:flex;align-items:center;gap:20px">
        <img src="${ICON}" style="width:76px;height:76px">
        <div style="font-size:84px;font-weight:700;letter-spacing:-.035em;line-height:1">Widgeter</div>
      </div>
      <div style="position:absolute;left:66px;top:168px;font-size:27px;line-height:1.35;color:rgba(244,241,234,.9)">
        Cozy glass widgets for your Windows desktop.<br>Free forever. No account, no subscription.</div>
      <div style="position:absolute;left:66px;top:268px;font-size:26px;font-weight:700;color:${HONEY}">Made by Izu83</div>
      <div style="position:absolute;left:66px;top:322px;font-size:19px;color:rgba(244,241,234,.62)">Electron  ·  Windows 10 &amp; 11  ·  ${Object.keys(WIDGETS).length} widgets  ·  ${THEMES.filter(t => !t.mediaOnly).length} themes</div>
      <div style="position:absolute;left:700px;top:38px">${'<div style="zoom:.73">' + grid(3, [['clock-cal', 'dusk'], ['weather-small', 'lagoon'], ['wordclock', 'midnight'], ['brightness', 'amethyst'], ['note', 'honey']]) + '</div>'}</div>
      <div style="position:absolute;inset:0;border-radius:26px;box-shadow:inset 0 0 0 2px rgba(244,241,234,.14)"></div>
    </div>`),
});

// The desktop: the site's hero, widgets pinned to a wallpaper.
shots.push({
  file: 'desktop.png', w: 1280, h: 820, scale: 1.5,
  html: page(1280, 820, `
    <div style="position:absolute;inset:0;border-radius:26px;overflow:hidden">
      ${hills('#151a3c', '#2c3c96', '#1b2766', '#0f1430', '#f1c86a')}
      <div style="position:absolute;left:83px;top:79px">${grid(5, [
        ['clock-cal', 'dusk'], ['weather', 'lagoon'],
        ['wordclock', 'midnight'], ['brightness', 'amethyst'], ['pet', 'peach'], ['volume', 'midnight'], ['note', 'honey'],
        ['media', 'auto'], ['todo', 'moss'], ['snowglobe', 'storm'], ['fire', 'cocoa'], ['plant', 'moss'],
      ])}</div>
    </div>`),
});

// Every widget, one picture per category: widgets-time.png, widgets-weather.png and so on.
{
  const rotation = ['dusk', 'lagoon', 'midnight', 'amethyst', 'moss', 'ember', 'sakura', 'honey', 'storm', 'aurora'];
  let turn = 0;
  const cols = 7;
  for (const cat of CATEGORIES) {
    const items = Object.keys(WIDGETS).filter(t => WIDGETS[t].cat === cat.id);
    const units = items.reduce((u, t) => u + (WIDGETS[t].w > 300 ? 2 : 1), 0);
    const w = 48 * 2 + cols * 226 - 16;
    const h = 48 * 2 + Math.ceil(units / cols) * 226 - 16;
    shots.push({
      file: `widgets-${cat.id}.png`, w, h, scale: 1.2,
      html: page(w, h, `<div style="position:absolute;inset:0;border-radius:26px;background:${NIGHT}"></div>
        <div style="position:relative;padding:48px">${grid(cols, items.map(t => [t, WIDGETS[t].defaultTheme || rotation[turn++ % rotation.length]]))}</div>`),
    });
  }
}

// The same widget in each theme.
{
  const themes = THEMES.filter(t => !t.mediaOnly && !t.clear);
  const w = 56 * 2 + 7 * 226 - 16, h = 2 * 262 + 72;
  shots.push({
    file: 'themes.png', w, h, scale: 1.25,
    html: page(w, h, `<div style="padding:40px 56px;display:grid;grid-template-columns:repeat(7,210px);gap:16px">${themes.map(t =>
      `<div style="display:grid;gap:14px;justify-items:center">${widget('weather-small', t.id)}
        <div style="font-size:22px;font-weight:600">${t.name}</div></div>`).join('')}</div>`, NIGHT),
  });
}

// Tiny to Huge.
{
  const sizes = [['Tiny', .7, 'moss'], ['Small', .85, 'lagoon'], ['Normal', 1, 'sakura'], ['Large', 1.15, 'ember'], ['Huge', 1.35, 'dusk']];
  shots.push({
    file: 'sizes.png', w: 1280, h: 400,
    html: page(1280, 400, `<div style="padding:40px 64px;display:flex;align-items:flex-end;justify-content:space-between;height:100%;box-sizing:border-box">${sizes.map(([name, z, theme]) =>
      `<div style="display:grid;gap:16px">${widget('clock', theme, z * .95)}<div style="font-size:24px;font-weight:600">${name}</div></div>`).join('')}</div>`, NIGHT),
  });
}

// Section headers, like the other READMEs: a dark bar with a coloured edge.
const HEADERS = ['What it does', 'The widgets', 'Themes and sizes', 'Download', 'Using it', 'Privacy', 'Troubleshooting', 'Build it yourself', 'Project layout', 'Credits'];
function headerSvg(title) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="76" viewBox="0 0 1000 76" role="img" aria-label="${title}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#0d0e12"/>
      <stop offset="1" stop-color="#1e2a6e"/>
    </linearGradient>
  </defs>
  <rect width="1000" height="76" rx="16" fill="url(#g)"/>
  <rect x="0" y="0" width="12" height="76" rx="6" fill="${HONEY}"/>
  <text x="38" y="51" font-family="'Segoe UI', 'Helvetica Neue', Helvetica, Arial, sans-serif" font-size="38" font-weight="700" fill="${INK}">${title}</text>
</svg>
`;
}
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ------------------------------------------------------------------ rendering
async function shoot({ file, w, h, html, scale = 2 }) {
  const win = new BrowserWindow({
    width: 320, height: 240, x: 0, y: 0, show: false, frame: false, transparent: true, focusable: false, skipTaskbar: true,
    webPreferences: { zoomFactor: 1, backgroundThrottling: false },
  });
  const tmp = path.join(os.tmpdir(), `widgeter-readme-${process.pid}-${file}.html`);
  fs.writeFileSync(tmp, html);
  await win.loadURL('about:blank'); // the debugger only answers once there is a page
  const dbg = win.webContents.debugger;
  dbg.attach('1.3');
  // It's always mid-morning in the pictures, wherever and whenever they are made.
  const ahead = Math.max(-12, 10 - new Date().getUTCHours());
  await dbg.sendCommand('Emulation.setTimezoneOverride', { timezoneId: ahead ? `Etc/GMT${ahead > 0 ? '-' : '+'}${Math.abs(ahead)}` : 'Etc/UTC' });
  try { await win.loadFile(tmp); } finally { fs.rmSync(tmp, { force: true }); }
  // Shown but fully see-through and unfocusable: Chromium only draws frames for shown windows.
  win.setOpacity(0);
  win.setIgnoreMouseEvents(true);
  win.showInactive();
  // A window can't be bigger than the screen, so let Chromium size the page itself, at 2x for high-DPI screens.
  await dbg.sendCommand('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: scale, mobile: false });
  await dbg.sendCommand('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
  await new Promise(r => setTimeout(r, 3500)); // widgets draw, fonts and sample data settle
  const { data } = await dbg.sendCommand('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: w, height: h, scale: 1 } });
  fs.writeFileSync(path.join(OUT, file), Buffer.from(data, 'base64'));
  console.log(file, `${Math.round(w * scale)}x${Math.round(h * scale)}`);
  dbg.detach();
  win.destroy();
}

app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
app.on('window-all-closed', () => {});
app.whenReady().then(async () => {
  fs.mkdirSync(path.join(OUT, 'headers'), { recursive: true });
  for (const h of HEADERS) fs.writeFileSync(path.join(OUT, 'headers', slug(h) + '.svg'), headerSvg(h));
  for (let i = 0; i < shots.length; i += 3) await Promise.all(shots.slice(i, i + 3).map(shoot));
  app.quit();
}).catch(err => { console.error(err); app.exit(1); });
