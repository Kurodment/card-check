// Uygulama simgelerini üretir (ek paket gerekmez): node scripts/make-icons.mjs
// Kırmızı bir kil fiş: kenarında 6 krem şerit, ortada kesik çizgili halka. Sitenin favicon'uyla aynı tasarım.
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, pixel) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = pixel(x, y);
      const o = y * (size * 4 + 1) + 1 + x * 4;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
}

const BG = [13, 11, 10, 255];
const RED = [142, 28, 28, 255];
const CREAM = [217, 207, 184, 255];
const DARKRED = [110, 20, 20, 255];

/** maskable: arka plan dolu, fiş güvenli bölgede (%80) */
function chip(size, maskable) {
  const c = size / 2;
  const R = size * (maskable ? 0.36 : 0.47);
  return (x, y) => {
    const dx = x + 0.5 - c;
    const dy = y + 0.5 - c;
    const d = Math.hypot(dx, dy) / R;
    const a = (Math.atan2(dy, dx) + Math.PI * 2) % (Math.PI * 2);
    if (d > 1) return maskable ? BG : [0, 0, 0, 0];
    // Kenarda 6 krem şerit
    if (d > 0.74) {
      const seg = (a / (Math.PI * 2)) * 6;
      return Math.abs(seg - Math.round(seg)) < 0.09 ? CREAM : RED;
    }
    // Kesik çizgili iç halka
    if (d > 0.55 && d < 0.64) {
      const dash = (a / (Math.PI * 2)) * 24;
      return dash - Math.floor(dash) < 0.6 ? CREAM : RED;
    }
    if (d < 0.46) return DARKRED;
    return RED;
  };
}

const out = new URL('../public/', import.meta.url);
mkdirSync(out, { recursive: true });
writeFileSync(new URL('icon-192.png', out), png(192, chip(192, false)));
writeFileSync(new URL('icon-512.png', out), png(512, chip(512, false)));
writeFileSync(new URL('icon-maskable-512.png', out), png(512, chip(512, true)));
writeFileSync(new URL('apple-touch-icon.png', out), png(180, chip(180, true)));
console.log('Simgeler public/ içine yazıldı.');
