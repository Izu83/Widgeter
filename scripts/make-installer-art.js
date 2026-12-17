// Renders the installer's sidebar and header pictures with Chromium, so they get real fonts and smooth gradients,
// and saves them as the 24-bit BMPs NSIS wants. Run with: npm run art
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const BUILD = path.join(ROOT, 'build');
const ICON = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'assets', 'icon.png')).toString('base64');

const VERSION = require(path.join(ROOT, 'package.json')).version;
const FONT = "'Segoe UI Variable Display', 'Segoe UI', sans-serif"; // single quotes: it goes inside style="..."

// A few mini "widgets" floating on the sidebar, echoing the app itself.
const sidebar = (title, line) => `
<body style="margin:0;width:164px;height:314px;overflow:hidden;font-family:${FONT};color:#fff;
  background:radial-gradient(120% 70% at 0% 0%, #6d58ff 0%, transparent 60%),
             radial-gradient(120% 70% at 100% 100%, #14b3a8 0%, transparent 62%),
             linear-gradient(160deg, #241a5e, #0f1426 55%, #0b2a33);">
  <div style="position:absolute;inset:0;background:radial-gradient(60% 40% at 30% 20%, rgba(255,255,255,.16), transparent 70%)"></div>
  <img src="${ICON}" style="position:absolute;left:22px;top:28px;width:48px;height:48px;filter:drop-shadow(0 6px 12px rgba(0,0,0,.35))">
  <div style="position:absolute;left:22px;top:88px;font-size:23px;font-weight:700;letter-spacing:-.02em">Widgeter</div>
  <div style="position:absolute;left:22px;top:118px;width:124px;font-size:11.5px;line-height:1.4;color:rgba(255,255,255,.75)">${line}</div>

  <div style="position:absolute;left:22px;top:186px;width:84px;height:84px;border-radius:20px;
    background:linear-gradient(150deg, rgba(255,255,255,.22), rgba(255,255,255,.06));
    box-shadow:inset 0 1px 0 rgba(255,255,255,.45), 0 10px 20px -8px rgba(0,0,0,.6);">
    <div style="position:absolute;left:12px;top:10px;font-size:9px;font-weight:600;opacity:.8">${title}</div>
    <div style="position:absolute;left:11px;top:30px;font-size:30px;font-weight:600;letter-spacing:-.03em">9:41</div>
    <div style="position:absolute;left:12px;bottom:11px;width:60px;height:3px;border-radius:3px;background:rgba(255,255,255,.25)">
      <div style="width:62%;height:100%;border-radius:3px;background:#fff"></div></div>
  </div>
  <div style="position:absolute;left:96px;top:232px;width:52px;height:52px;border-radius:15px;
    background:linear-gradient(150deg, rgba(255,214,120,.55), rgba(255,140,90,.25));
    box-shadow:inset 0 1px 0 rgba(255,255,255,.45), 0 10px 20px -8px rgba(0,0,0,.6);">
    <div style="position:absolute;left:13px;top:12px;width:26px;height:26px;border-radius:50%;
      background:radial-gradient(circle at 40% 35%, #fff6c8, #ffcf4a 60%, #ff9f2e)"></div>
  </div>
  <div style="position:absolute;left:22px;bottom:12px;font-size:9.5px;color:rgba(255,255,255,.5)">Free forever · v${VERSION}</div>
</body>`;

const header = `
<body style="margin:0;width:150px;height:57px;overflow:hidden;background:#fff;font-family:${FONT}">
  <img src="${ICON}" style="position:absolute;right:12px;top:10px;width:37px;height:37px">
</body>`;

/** Chromium BGRA bitmap -> bottom-up 24-bit BMP. */
function bmp(bgra, width, height) {
  const rowSize = Math.ceil((width * 3) / 4) * 4;
  const data = Buffer.alloc(rowSize * height);
  for (let y = 0; y < height; y++) {
    const src = y * width * 4;
    const dst = (height - 1 - y) * rowSize;
    for (let x = 0; x < width; x++) {
      data[dst + x * 3] = bgra[src + x * 4];
      data[dst + x * 3 + 1] = bgra[src + x * 4 + 1];
      data[dst + x * 3 + 2] = bgra[src + x * 4 + 2];
    }
  }
  const head = Buffer.alloc(54);
  head.write('BM', 0);
  head.writeUInt32LE(54 + data.length, 2);
  head.writeUInt32LE(54, 10);
  head.writeUInt32LE(40, 14);
  head.writeInt32LE(width, 18);
  head.writeInt32LE(height, 22);
  head.writeUInt16LE(1, 26);
  head.writeUInt16LE(24, 28);
  head.writeUInt32LE(data.length, 34);
  head.writeInt32LE(2835, 38);
  head.writeInt32LE(2835, 42);
  return Buffer.concat([head, data]);
}

async function shoot(html, width, height, file) {
  const win = new BrowserWindow({
    width, height, show: false, frame: false, useContentSize: true,
    webPreferences: { zoomFactor: 1 },
  });
  const tmp = path.join(require('os').tmpdir(), `widgeter-art-${Date.now()}.html`);
  fs.writeFileSync(tmp, '<!DOCTYPE html><html><head><meta charset="utf-8"></head>' + html + '</html>');
  try { await win.loadFile(tmp); } finally { fs.rmSync(tmp, { force: true }); }
  await new Promise(r => setTimeout(r, 400)); // let the fonts and image settle
  const img = await win.webContents.capturePage({ x: 0, y: 0, width, height }, { stayHidden: true });
  const sized = img.getSize().width === width ? img : img.resize({ width, height, quality: 'best' });
  fs.writeFileSync(path.join(BUILD, file), bmp(sized.toBitmap(), width, height));
  fs.writeFileSync(path.join(BUILD, file.replace('.bmp', '.preview.png')), sized.toPNG());
  win.destroy();
}

app.commandLine.appendSwitch('force-device-scale-factor', '1'); // exact pixel sizes on any display
app.on('window-all-closed', () => {}); // we close each window after its picture; don't quit in between
app.whenReady().then(async () => {
  fs.mkdirSync(BUILD, { recursive: true });
  await shoot(sidebar('Clock', 'Cozy glass widgets for your desktop.'), 164, 314, 'installerSidebar.bmp');
  await shoot(sidebar('Bye', 'Thanks for giving it a try.'), 164, 314, 'uninstallerSidebar.bmp');
  await shoot(header, 150, 57, 'installerHeader.bmp');
  console.log('installer art written to', BUILD);
  app.quit();
}).catch(err => { console.error(err); app.exit(1); });
