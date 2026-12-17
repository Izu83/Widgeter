// Generates assets/icon.png (256px app icon) and tray icons by rasterizing simple shapes.
// Run with: npm run icons
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const OUT = path.join(__dirname, '..', 'assets');
fs.mkdirSync(OUT, { recursive: true });

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function png(size, rgba) {
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
}

// signed distance to a rounded rectangle (in pixels)
function sdRect(px, py, x, y, w, h, r) {
  const cx = x + w / 2, cy = y + h / 2;
  const qx = Math.abs(px - cx) - (w / 2 - r);
  const qy = Math.abs(py - cy) - (h / 2 - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

const lerp = (a, b, t) => a + (b - a) * t;
const mix = (c1, c2, t) => c1.map((v, i) => lerp(v, c2[i], t));

function render(size) {
  const s = size / 256;
  const buf = Buffer.alloc(size * size * 4);
  const top = [118, 92, 255], bottom = [24, 186, 178];
  const tiles = [
    { x: 58, y: 62, w: 140, h: 60, r: 18, a: 1.0 },
    { x: 58, y: 134, w: 64, h: 60, r: 18, a: 0.78 },
    { x: 134, y: 134, w: 64, h: 60, r: 18, a: 0.55 },
  ];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = (x + 0.5) / s, py = (y + 0.5) / s;
      const dBg = sdRect(px, py, 10, 10, 236, 236, 58) * s;
      const aBg = Math.max(0, Math.min(1, 0.5 - dBg));
      if (aBg <= 0) continue;
      const t = (px + py) / 512;
      let col = mix(top, bottom, t);
      // soft highlight top-left
      const hl = Math.max(0, 1 - Math.hypot(px - 60, py - 40) / 180) * 0.35;
      col = mix(col, [255, 255, 255], hl);
      for (const tl of tiles) {
        const d = sdRect(px, py, tl.x, tl.y, tl.w, tl.h, tl.r) * s;
        const a = Math.max(0, Math.min(1, 0.5 - d)) * tl.a;
        col = mix(col, [255, 255, 255], a);
      }
      const i = (y * size + x) * 4;
      buf[i] = Math.round(col[0]); buf[i + 1] = Math.round(col[1]); buf[i + 2] = Math.round(col[2]);
      buf[i + 3] = Math.round(aBg * 255);
    }
  }
  return png(size, buf);
}

/** A Windows .ico holding PNG images at every size Explorer, the taskbar and the installer ask for. */
function ico(sizes) {
  const images = sizes.map(s => render(s));
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(sizes.length, 4);
  const dir = Buffer.alloc(16 * sizes.length);
  let offset = 6 + dir.length;
  sizes.forEach((s, i) => {
    const e = i * 16;
    dir[e] = s >= 256 ? 0 : s; dir[e + 1] = s >= 256 ? 0 : s; dir[e + 2] = 0; dir[e + 3] = 0;
    dir.writeUInt16LE(1, e + 4); dir.writeUInt16LE(32, e + 6);
    dir.writeUInt32LE(images[i].length, e + 8); dir.writeUInt32LE(offset, e + 12);
    offset += images[i].length;
  });
  return Buffer.concat([header, dir, ...images]);
}

const BUILD = path.join(__dirname, '..', 'build');
fs.mkdirSync(BUILD, { recursive: true });
fs.writeFileSync(path.join(BUILD, 'icon.ico'), ico([16, 20, 24, 32, 40, 48, 64, 96, 128, 256]));

fs.writeFileSync(path.join(OUT, 'icon.png'), render(256));
fs.writeFileSync(path.join(OUT, 'tray.png'), render(16));
fs.writeFileSync(path.join(OUT, 'tray@1.5x.png'), render(24));
fs.writeFileSync(path.join(OUT, 'tray@2x.png'), render(32));
console.log('icons written to', OUT);
