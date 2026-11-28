import * as THREE from 'three';
import { isRed } from '../core/deck.js';

export const CARD_W = 0.63;
export const CARD_H = 0.88;

const W = 512;
const H = Math.round((W * CARD_H) / CARD_W);
const RED = '#9e1b1b';
const INK = '#1b1814';
const STOCK = '#ddd3bb';
const GOLD = '#a8894a';
export const PIXEL_FONT = '"VT323", "Courier New", monospace';
const SUIT_FONT = '"Segoe UI Symbol", "Apple Symbols", "DejaVu Sans", serif';

const cache = new Map();
let anisotropy = 4;
export const setAnisotropy = (n) => (anisotropy = n);

function canvas(w = W, h = H) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function toTexture(c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropy;
  return t;
}

/** Eskimiş kart zemini: lekeler ve kenar aşınması */
function base(ctx, fill) {
  ctx.clearRect(0, 0, W, H);
  ctx.beginPath();
  ctx.roundRect(4, 4, W - 8, H - 8, 30);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.save();
  ctx.clip();
  for (let i = 0; i < 7; i++) {
    const x = Math.random() * W;
    const y = Math.random() * H;
    const r = 20 + Math.random() * 90;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(110,80,40,.10)');
    g.addColorStop(1, 'rgba(110,80,40,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const edge = ctx.createLinearGradient(0, 0, 0, H);
  edge.addColorStop(0, 'rgba(60,40,20,.18)');
  edge.addColorStop(0.08, 'rgba(60,40,20,0)');
  edge.addColorStop(0.92, 'rgba(60,40,20,0)');
  edge.addColorStop(1, 'rgba(60,40,20,.18)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(40,30,20,.35)';
  ctx.beginPath();
  ctx.roundRect(5, 5, W - 10, H - 10, 29);
  ctx.stroke();
}

const PIPS = {
  2: [[.5, 0], [.5, 1]],
  3: [[.5, 0], [.5, .5], [.5, 1]],
  4: [[0, 0], [1, 0], [0, 1], [1, 1]],
  5: [[0, 0], [1, 0], [.5, .5], [0, 1], [1, 1]],
  6: [[0, 0], [1, 0], [0, .5], [1, .5], [0, 1], [1, 1]],
  7: [[0, 0], [1, 0], [.5, .25], [0, .5], [1, .5], [0, 1], [1, 1]],
  8: [[0, 0], [1, 0], [.5, .25], [0, .5], [1, .5], [.5, .75], [0, 1], [1, 1]],
  9: [[0, 0], [1, 0], [0, 1 / 3], [1, 1 / 3], [.5, .5], [0, 2 / 3], [1, 2 / 3], [0, 1], [1, 1]],
  10: [[0, 0], [1, 0], [.5, 1 / 6], [0, 1 / 3], [1, 1 / 3], [0, 2 / 3], [1, 2 / 3], [.5, 5 / 6], [0, 1], [1, 1]],
};

function corner(ctx, rank, suit) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `${rank === '10' ? 118 : 136}px ${PIXEL_FONT}`;
  ctx.fillText(rank, 66, 118);
  ctx.font = `66px ${SUIT_FONT}`;
  ctx.fillText(suit, 66, 186);
}

export function frontTexture(card) {
  const key = card.rank + card.suit;
  if (cache.has(key)) return cache.get(key);
  const c = canvas();
  const ctx = c.getContext('2d');
  base(ctx, STOCK);
  const color = isRed(card.suit) ? RED : INK;
  ctx.fillStyle = color;

  corner(ctx, card.rank, card.suit);
  ctx.save();
  ctx.translate(W, H);
  ctx.rotate(Math.PI);
  corner(ctx, card.rank, card.suit);
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const n = Number(card.rank);
  if (card.rank === 'A') {
    ctx.font = `300px ${SUIT_FONT}`;
    ctx.fillText(card.suit, W / 2, H / 2 + 10);
  } else if (n >= 2 && n <= 10) {
    const x0 = 165, x1 = W - 165, y0 = 160, y1 = H - 160;
    ctx.font = `${n >= 9 ? 90 : 102}px ${SUIT_FONT}`;
    for (const [px, py] of PIPS[n]) {
      const x = x0 + (x1 - x0) * px;
      const y = y0 + (y1 - y0) * py;
      ctx.save();
      ctx.translate(x, y);
      if (py > 0.5) ctx.rotate(Math.PI);
      ctx.fillText(card.suit, 0, 6);
      ctx.restore();
    }
  } else {
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(125, 140, W - 250, H - 280, 14);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = `300px ${PIXEL_FONT}`;
    ctx.fillText(card.rank, W / 2, H / 2 - 40);
    ctx.font = `110px ${SUIT_FONT}`;
    ctx.fillText(card.suit, W / 2, H / 2 + 135);
  }

  const tex = toTexture(c);
  cache.set(key, tex);
  return tex;
}

export function backTexture() {
  if (cache.has('back')) return cache.get('back');
  const c = canvas();
  const ctx = c.getContext('2d');
  base(ctx, STOCK);
  ctx.beginPath();
  ctx.roundRect(26, 26, W - 52, H - 52, 18);
  ctx.fillStyle = '#5a1414';
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(168,137,74,.45)';
  ctx.lineWidth = 3;
  const s = 40;
  for (let i = -H; i < W + H; i += s) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + H, H); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i, H); ctx.lineTo(i + H, 0); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(46, 46, W - 92, H - 92, 10);
  ctx.stroke();
  ctx.fillStyle = '#5a1414';
  ctx.beginPath();
  ctx.ellipse(W / 2, H / 2, 105, 105, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `150px ${PIXEL_FONT}`;
  ctx.fillText('CC', W / 2, H / 2 + 4);
  const tex = toTexture(c);
  cache.set('back', tex);
  return tex;
}

function noisy(size, color, amount, blotches = 0) {
  const c = canvas(size, size);
  const ctx = c.getContext('2d');
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < blotches; i++) {
    const x = Math.random() * size, y = Math.random() * size, r = 10 + Math.random() * size * 0.15;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,.22)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const img = ctx.getImageData(0, 0, size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * amount;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
  const t = toTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export const feltTexture = () => noisy(512, '#24402f', 22, 14);
export const woodTexture = () => noisy(256, '#3a2416', 26, 6);
export const wallTexture = () => noisy(512, '#2a2622', 30, 30);

/** Keçe üzerindeki soluk yay baskı */
export function feltPrintTexture(lines) {
  const c = canvas(2048, 1024);
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(190,160,100,.45)';
  ctx.strokeStyle = 'rgba(190,160,100,.35)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cx = 1024, cy = -900;
  const drawArc = (text, radius, size) => {
    ctx.font = `${size}px ${PIXEL_FONT}`;
    const chars = [...text];
    const widths = chars.map((ch) => ctx.measureText(ch).width + size * 0.12);
    const total = widths.reduce((a, b) => a + b, 0);
    let angle = -total / radius / 2;
    chars.forEach((ch, i) => {
      const a = angle + widths[i] / radius / 2;
      ctx.save();
      ctx.translate(cx + Math.sin(a) * radius, cy + Math.cos(a) * radius);
      ctx.rotate(-a);
      ctx.fillText(ch, 0, 0);
      ctx.restore();
      angle += widths[i] / radius;
    });
  };
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, 1560, Math.PI * 0.3, Math.PI * 0.7);
  ctx.stroke();
  drawArc(lines[0], 1640, 120);
  drawArc(lines[1], 1760, 74);
  return toTexture(c);
}

/** Arka duvardaki yarı bozuk neon tabela */
export function signTexture(text) {
  const c = canvas(1024, 200);
  const ctx = c.getContext('2d');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `150px ${PIXEL_FONT}`;
  ctx.shadowColor = '#ff2a1a';
  ctx.shadowBlur = 30;
  ctx.fillStyle = '#ff5a40';
  ctx.fillText(text, 512, 104);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffd0c0';
  ctx.fillText(text, 512, 104);
  return toTexture(c);
}

/** Küçük yazılı yüzeyler (tahta, kitap kapağı, kronometre) */
export function labelTexture(draw, w = 512, h = 512) {
  const c = canvas(w, h);
  draw(c.getContext('2d'), w, h);
  return toTexture(c);
}
