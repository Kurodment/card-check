import * as THREE from 'three';
import { isRed } from '../core/deck.js';

export const CARD_W = 0.63;
export const CARD_H = 0.88;

const W = 512;
const H = Math.round((W * CARD_H) / CARD_W);
const RED = '#B3242B';
const INK = '#1A1F1D';
const STOCK = '#F4EFE3';
const BRASS = '#C8A45C';
const DISPLAY = '"Big Shoulders Display", "Arial Narrow", sans-serif';
const SUIT_FONT = '"Segoe UI Symbol", "Apple Symbols", "DejaVu Sans", serif';

const cache = new Map();
let anisotropy = 4;
export const setAnisotropy = (n) => (anisotropy = n);

function canvas() {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  return c;
}

function toTexture(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropy;
  return t;
}

function base(ctx, fill) {
  ctx.clearRect(0, 0, W, H);
  ctx.beginPath();
  ctx.roundRect(4, 4, W - 8, H - 8, 34);
  ctx.fillStyle = fill;
  ctx.fill();
}

// Pip yerleşimleri: [x, y] (0–1 aralığında, pip alanına göre)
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
  ctx.font = `800 ${rank === '10' ? 84 : 96}px ${DISPLAY}`;
  ctx.fillText(rank, 62, 112);
  ctx.font = `64px ${SUIT_FONT}`;
  ctx.fillText(suit, 62, 182);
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
    const x0 = 160, x1 = W - 160, y0 = 150, y1 = H - 150;
    ctx.font = `${n >= 9 ? 92 : 104}px ${SUIT_FONT}`;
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
    // Resim kartları: pirinç çerçeve + büyük harf
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(120, 130, W - 240, H - 260, 18);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(136, 146, W - 272, H - 292, 10);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = `900 260px ${DISPLAY}`;
    ctx.fillText(card.rank, W / 2, H / 2 - 30);
    ctx.font = `110px ${SUIT_FONT}`;
    ctx.fillText(card.suit, W / 2, H / 2 + 140);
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
  ctx.roundRect(26, 26, W - 52, H - 52, 20);
  ctx.fillStyle = RED;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Pirinç baklava deseni
  ctx.strokeStyle = 'rgba(200,164,92,.55)';
  ctx.lineWidth = 3;
  const s = 44;
  for (let i = -H; i < W + H; i += s) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + H, H); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i, H); ctx.lineTo(i + H, 0); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(48, 48, W - 96, H - 96, 12);
  ctx.stroke();
  // Merkez madalyon
  ctx.fillStyle = RED;
  ctx.beginPath();
  ctx.ellipse(W / 2, H / 2, 110, 110, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = BRASS;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 120px ${DISPLAY}`;
  ctx.fillText('CC', W / 2, H / 2 + 6);
  const tex = toTexture(c);
  cache.set('back', tex);
  return tex;
}

export function feltTexture() {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#145045';
  ctx.fillRect(0, 0, size, size);
  const img = ctx.getImageData(0, 0, size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 18;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(8, 8);
  return t;
}

/** Keçe üzerindeki yay şeklinde baskı */
export function feltPrintTexture(lines) {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 1024;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(200,164,92,.72)';
  ctx.strokeStyle = 'rgba(200,164,92,.55)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cx = 1024, cy = -900;
  const drawArc = (text, radius, size, weight = 800) => {
    ctx.font = `${weight} ${size}px ${DISPLAY}`;
    const chars = [...text];
    const widths = chars.map((ch) => ctx.measureText(ch).width + size * 0.08);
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
  drawArc(lines[0], 1640, 92);
  drawArc(lines[1], 1760, 58, 600);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
