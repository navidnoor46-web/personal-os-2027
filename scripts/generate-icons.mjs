/**
 * تولید آیکون‌های PWA موقع بیلد (PNGها در گیت نگه داشته نمی‌شوند).
 * حلقه پیشرفت سبز + تیک سفید روی پس‌زمینه دارک — هم‌هویت با داشبورد.
 * اجرا: node scripts/generate-icons.mjs  (خودکار با prebuild)
 */
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const outDir = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "icons");
mkdirSync(outDir, { recursive: true });

// --- PNG encoder مینیمال (RGBA) ---
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function encodePng(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// --- رسم آیکون ---
function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function render(size, maskable = false) {
  const rgba = Buffer.alloc(size * size * 4);
  const cx = size / 2;
  const cy = size / 2;
  const ringR = size * (maskable ? 0.3 : 0.37);
  const ringW = size * 0.075;
  const s = size * 0.16;
  const check = [
    [cx - s, cy, cx - s * 0.25, cy + s * 0.75],
    [cx - s * 0.25, cy + s * 0.75, cx + s * 1.15, cy - s * 0.85],
  ];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // پس‌زمینه دارک + هاله سبز گوشه بالا
      const glow = Math.max(0, 1 - Math.hypot(x - size * 0.85, y + size * 0.1) / (size * 0.75));
      let r = 9 + glow * 20;
      let g = 9 + glow * 55;
      let b = 11 + glow * 28;

      const dist = Math.hypot(x - cx, y - cy);
      if (Math.abs(dist - ringR) <= ringW / 2) {
        // حلقه خاکستری کم‌رنگ + بخش سبز پیشرفت (از بالا، ساعتگرد ۲۷۰ درجه)
        let angle = (Math.atan2(y - cy, x - cx) * 180) / Math.PI + 90;
        if (angle < 0) angle += 360;
        if (angle <= 270) [r, g, b] = [34, 197, 94];
        else [r, g, b] = [63, 63, 70];
      }
      const checkDist = Math.min(...check.map(([x1, y1, x2, y2]) => distToSegment(x, y, x1, y1, x2, y2)));
      if (checkDist <= size * 0.035) [r, g, b] = [250, 250, 250];

      const i = (y * size + x) * 4;
      rgba[i] = Math.round(r);
      rgba[i + 1] = Math.round(g);
      rgba[i + 2] = Math.round(b);
      rgba[i + 3] = 255;
    }
  }
  return encodePng(size, rgba);
}

const icons = [
  ["icon-192.png", 192, false],
  ["icon-512.png", 512, false],
  ["icon-maskable-512.png", 512, true],
  ["apple-touch-icon.png", 180, false],
];
for (const [name, size, maskable] of icons) {
  writeFileSync(join(outDir, name), render(size, maskable));
  console.log(`✅ public/icons/${name} (${size}x${size})`);
}
