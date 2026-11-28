import * as THREE from 'three';
import { isRed } from '../core/deck.js';

export const CARD_W = 0.63;
export const CARD_H = 0.88;

const W = 512;
const H = Math.round((W * CARD_H) / CARD_W);
// Küçük ekranlarda (telefon) kart dokuları daha düşük çözünürlükte: 52 kart için bellek ~%44 azalır.
// Çizim kodu her zaman 512 birimlik koordinatlarla çalışır; tuval ölçeklenir.
const CARD_K = typeof window !== 'undefined' && Math.min(window.screen?.width ?? 1e4, window.screen?.height ?? 1e4) < 700 ? 0.75 : 1;
function cardCanvas() {
  const c = canvas(Math.round(W * CARD_K), Math.round(H * CARD_K));
  c.getContext('2d').scale(CARD_K, CARD_K);
  return c;
}
const RED = '#c8102e';
const INK = '#111111';
const STOCK = '#fbfaf6';
const BACK = '#b3122b';
export const PIXEL_FONT = '"VT323", "Courier New", monospace';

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

// --- Kumarhane kartı ------------------------------------------------------------
// Standart poker boyu (63 × 88 mm), beyaz kart kâğıdı, klasik köşe yazısı,
// geleneksel sembol dizilimi ve çift başlı resimli kartlar.
const RADIUS = 26; // ~3 mm köşe yuvarlaması
const INDEX_FONT = '"Times New Roman", "Liberation Serif", Georgia, serif';
const COURT = { red: '#c8102e', blue: '#1d3c8f', yellow: '#f0b51e', skin: '#f6dcb6', ink: '#111111' };

function cardShape(ctx) {
  ctx.beginPath();
  ctx.roundRect(2, 2, W - 4, H - 4, RADIUS);
}

/** Kart kâğıdının kumlanması: bir kez üretilen küçük, tekrarlanan bir desen (her kartta piksel piksel hesap yapılmaz) */
let paperPattern = null;
function paper(ctx) {
  if (!paperPattern) {
    const c = canvas(128, 128);
    const p = c.getContext('2d');
    const img = p.createImageData(128, 128);
    for (let i = 0; i < img.data.length; i += 4) {
      const dark = Math.random() < 0.5;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = dark ? 0 : 255;
      img.data[i + 3] = Math.random() * 7;
    }
    p.putImageData(img, 0, 0);
    paperPattern = c;
  }
  return ctx.createPattern(paperPattern, 'repeat');
}

/** Temiz beyaz kart kâğıdı, çok hafif doku ve ince kenar */
function base(ctx) {
  ctx.clearRect(0, 0, W, H);
  cardShape(ctx);
  ctx.fillStyle = STOCK;
  ctx.fill();
  ctx.fillStyle = paper(ctx);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(0,0,0,.28)';
  cardShape(ctx);
  ctx.stroke();
}

/** Sembolü vektör olarak çizer; (x, y) merkez, s yükseklik. */
function suitPath(ctx, suit, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.beginPath();
  if (suit === '♥') {
    ctx.moveTo(0, 0.5);
    ctx.bezierCurveTo(-0.14, 0.32, -0.5, 0.1, -0.5, -0.17);
    ctx.bezierCurveTo(-0.5, -0.38, -0.34, -0.5, -0.24, -0.5);
    ctx.bezierCurveTo(-0.1, -0.5, -0.02, -0.42, 0, -0.3);
    ctx.bezierCurveTo(0.02, -0.42, 0.1, -0.5, 0.24, -0.5);
    ctx.bezierCurveTo(0.34, -0.5, 0.5, -0.38, 0.5, -0.17);
    ctx.bezierCurveTo(0.5, 0.1, 0.14, 0.32, 0, 0.5);
  } else if (suit === '♦') {
    ctx.moveTo(0, -0.5);
    ctx.quadraticCurveTo(0.15, -0.2, 0.38, 0);
    ctx.quadraticCurveTo(0.15, 0.2, 0, 0.5);
    ctx.quadraticCurveTo(-0.15, 0.2, -0.38, 0);
    ctx.quadraticCurveTo(-0.15, -0.2, 0, -0.5);
  } else if (suit === '♠') {
    ctx.moveTo(0, -0.5);
    ctx.bezierCurveTo(0.14, -0.3, 0.5, -0.1, 0.5, 0.13);
    ctx.bezierCurveTo(0.5, 0.31, 0.36, 0.4, 0.25, 0.4);
    ctx.bezierCurveTo(0.14, 0.4, 0.06, 0.33, 0.03, 0.25);
    ctx.quadraticCurveTo(0.06, 0.44, 0.2, 0.5);
    ctx.lineTo(-0.2, 0.5);
    ctx.quadraticCurveTo(-0.06, 0.44, -0.03, 0.25);
    ctx.bezierCurveTo(-0.06, 0.33, -0.14, 0.4, -0.25, 0.4);
    ctx.bezierCurveTo(-0.36, 0.4, -0.5, 0.31, -0.5, 0.13);
    ctx.bezierCurveTo(-0.5, -0.1, -0.14, -0.3, 0, -0.5);
  } else {
    ctx.arc(0, -0.25, 0.22, 0, Math.PI * 2);
    ctx.moveTo(-0.03, 0.07);
    ctx.arc(-0.25, 0.07, 0.22, 0, Math.PI * 2);
    ctx.moveTo(0.47, 0.07);
    ctx.arc(0.25, 0.07, 0.22, 0, Math.PI * 2);
    ctx.moveTo(-0.12, -0.08);
    ctx.lineTo(0.12, -0.08);
    ctx.lineTo(0.12, 0.12);
    ctx.lineTo(-0.12, 0.12);
    ctx.closePath();
    ctx.moveTo(0.035, 0.1);
    ctx.quadraticCurveTo(0.06, 0.43, 0.2, 0.5);
    ctx.lineTo(-0.2, 0.5);
    ctx.quadraticCurveTo(-0.06, 0.43, -0.035, 0.1);
    ctx.closePath();
  }
  ctx.restore();
}
function pip(ctx, suit, x, y, s, flip = false) {
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.rotate(Math.PI);
  suitPath(ctx, suit, 0, 0, s);
  ctx.fill('nonzero');
  ctx.restore();
}

// Gerçek kartlardaki dizilim: iki sütun (x 0/1), orta sütun (x .5); y 0 üst sıra, 1 alt sıra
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

/** Köşe yazısı: değer ve altında küçük sembol */
function corner(ctx, rank, suit) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const ten = rank === '10';
  ctx.font = `bold ${ten ? 92 : 108}px ${INDEX_FONT}`;
  ctx.save();
  ctx.translate(54, 0);
  if (ten) ctx.scale(0.7, 1);
  ctx.fillText(rank, 0, 100);
  ctx.restore();
  pip(ctx, suit, 54, 140, 52);
}

/** Resimli kartın yarım figürü (üst yarı); alt yarı bunun 180° dönmüşüdür. */
function courtHalf(ctx, rank, suit, color, w, h) {
  const { red, blue, yellow, skin, ink } = COURT;
  const cx = w / 2;
  const main = suit === '♥' || suit === '♦' ? red : blue;
  const alt = main === red ? blue : red;
  ctx.lineWidth = 3;
  ctx.strokeStyle = ink;
  ctx.lineJoin = 'round';
  const shape = (fill, draw) => {
    ctx.beginPath();
    draw();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.stroke();
  };

  // Gövde / kaftan
  shape(main, () => {
    ctx.moveTo(cx - 150, h);
    ctx.lineTo(cx - 140, h * 0.62);
    ctx.quadraticCurveTo(cx - 110, h * 0.5, cx - 46, h * 0.47);
    ctx.lineTo(cx + 46, h * 0.47);
    ctx.quadraticCurveTo(cx + 110, h * 0.5, cx + 140, h * 0.62);
    ctx.lineTo(cx + 150, h);
    ctx.closePath();
  });
  // Yaka ve göğüs şeritleri
  shape(yellow, () => {
    ctx.moveTo(cx - 50, h * 0.47);
    ctx.lineTo(cx + 50, h * 0.47);
    ctx.lineTo(cx + 24, h * 0.66);
    ctx.lineTo(cx - 24, h * 0.66);
    ctx.closePath();
  });
  shape(alt, () => {
    ctx.moveTo(cx - 24, h * 0.66);
    ctx.lineTo(cx + 24, h * 0.66);
    ctx.lineTo(cx + 34, h);
    ctx.lineTo(cx - 34, h);
    ctx.closePath();
  });
  for (let i = 0; i < 4; i++) {
    const y = h * (0.72 + i * 0.07);
    ctx.beginPath();
    ctx.moveTo(cx - 28 - i * 2, y);
    ctx.lineTo(cx + 28 + i * 2, y);
    ctx.stroke();
  }
  shape(yellow, () => {
    ctx.moveTo(cx - 140, h * 0.62);
    ctx.lineTo(cx - 128, h * 0.74);
    ctx.lineTo(cx - 70, h * 0.6);
    ctx.lineTo(cx - 46, h * 0.47);
    ctx.quadraticCurveTo(cx - 110, h * 0.5, cx - 140, h * 0.62);
  });
  shape(yellow, () => {
    ctx.moveTo(cx + 140, h * 0.62);
    ctx.lineTo(cx + 128, h * 0.74);
    ctx.lineTo(cx + 70, h * 0.6);
    ctx.lineTo(cx + 46, h * 0.47);
    ctx.quadraticCurveTo(cx + 110, h * 0.5, cx + 140, h * 0.62);
  });
  // Kaftan desen noktaları
  ctx.fillStyle = yellow;
  for (const [dx, dy] of [[-100, 0.8], [-80, 0.92], [-118, 0.9], [100, 0.8], [80, 0.92], [118, 0.9]]) {
    ctx.beginPath();
    ctx.arc(cx + dx, h * dy, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Elindeki nesne
  ctx.lineWidth = 5;
  if (rank === 'K') {
    // kılıç
    ctx.strokeStyle = ink;
    ctx.beginPath();
    ctx.moveTo(cx + 96, h * 0.98);
    ctx.lineTo(cx + 118, h * 0.12);
    ctx.stroke();
    ctx.lineWidth = 3;
    shape('#d9d9d9', () => {
      ctx.moveTo(cx + 112, h * 0.14);
      ctx.lineTo(cx + 118, h * 0.06);
      ctx.lineTo(cx + 124, h * 0.14);
      ctx.lineTo(cx + 104, h * 0.86);
      ctx.lineTo(cx + 96, h * 0.86);
      ctx.closePath();
    });
    shape(yellow, () => ctx.rect(cx + 78, h * 0.85, 46, 10));
  } else if (rank === 'Q') {
    // çiçek
    ctx.strokeStyle = '#2f6b2f';
    ctx.beginPath();
    ctx.moveTo(cx - 70, h * 0.78);
    ctx.quadraticCurveTo(cx - 98, h * 0.55, cx - 104, h * 0.4);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = ink;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      shape(red, () => ctx.arc(cx - 104 + Math.cos(a) * 12, h * 0.36 + Math.sin(a) * 12, 10, 0, Math.PI * 2));
    }
    shape(yellow, () => ctx.arc(cx - 104, h * 0.36, 8, 0, Math.PI * 2));
  } else {
    // vale: uzun asa / yaprak
    ctx.strokeStyle = ink;
    ctx.beginPath();
    ctx.moveTo(cx - 96, h * 0.98);
    ctx.lineTo(cx - 112, h * 0.18);
    ctx.stroke();
    ctx.lineWidth = 3;
    shape(yellow, () => {
      ctx.moveTo(cx - 112, h * 0.04);
      ctx.quadraticCurveTo(cx - 140, h * 0.16, cx - 112, h * 0.26);
      ctx.quadraticCurveTo(cx - 84, h * 0.16, cx - 112, h * 0.04);
    });
  }
  ctx.lineWidth = 3;
  ctx.strokeStyle = ink;

  // Boyun ve baş
  shape(skin, () => ctx.rect(cx - 16, h * 0.4, 32, h * 0.08));
  const hy = h * 0.31;
  // saç (arkada)
  if (rank === 'Q') {
    shape(yellow, () => {
      ctx.moveTo(cx - 48, h * 0.18);
      ctx.quadraticCurveTo(cx - 70, h * 0.36, cx - 54, h * 0.5);
      ctx.lineTo(cx + 54, h * 0.5);
      ctx.quadraticCurveTo(cx + 70, h * 0.36, cx + 48, h * 0.18);
      ctx.closePath();
    });
  } else if (rank === 'J') {
    shape(yellow, () => {
      ctx.moveTo(cx - 44, h * 0.2);
      ctx.quadraticCurveTo(cx - 58, h * 0.34, cx - 46, h * 0.42);
      ctx.lineTo(cx + 46, h * 0.42);
      ctx.quadraticCurveTo(cx + 58, h * 0.34, cx + 44, h * 0.2);
      ctx.closePath();
    });
  }
  shape(skin, () => ctx.ellipse(cx, hy, 38, 46, 0, 0, Math.PI * 2));
  // yüz
  ctx.fillStyle = ink;
  for (const dx of [-14, 14]) {
    ctx.beginPath();
    ctx.ellipse(cx + dx, hy - 6, 5, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(cx - 24, hy - 16);
  ctx.lineTo(cx - 6, hy - 14);
  ctx.moveTo(cx + 24, hy - 16);
  ctx.lineTo(cx + 6, hy - 14);
  ctx.moveTo(cx, hy - 6);
  ctx.lineTo(cx - 5, hy + 10);
  ctx.lineTo(cx + 2, hy + 12);
  ctx.stroke();
  ctx.strokeStyle = red;
  ctx.beginPath();
  ctx.moveTo(cx - 10, hy + 24);
  ctx.quadraticCurveTo(cx, hy + 29, cx + 10, hy + 24);
  ctx.stroke();
  ctx.strokeStyle = ink;
  if (rank === 'K') {
    // bıyık ve sakal
    shape(yellow, () => {
      ctx.moveTo(cx - 36, hy + 6);
      ctx.quadraticCurveTo(cx - 34, hy + 62, cx, hy + 66);
      ctx.quadraticCurveTo(cx + 34, hy + 62, cx + 36, hy + 6);
      ctx.quadraticCurveTo(cx + 20, hy + 30, cx + 10, hy + 22);
      ctx.lineTo(cx - 10, hy + 22);
      ctx.quadraticCurveTo(cx - 20, hy + 30, cx - 36, hy + 6);
    });
    ctx.beginPath();
    for (const dx of [-16, 0, 16]) {
      ctx.moveTo(cx + dx, hy + 36);
      ctx.lineTo(cx + dx * 0.7, hy + 58);
    }
    ctx.stroke();
  }

  // Taç ya da şapka
  if (rank === 'J') {
    shape(alt, () => {
      ctx.moveTo(cx - 50, h * 0.22);
      ctx.quadraticCurveTo(cx - 40, h * 0.06, cx, h * 0.05);
      ctx.quadraticCurveTo(cx + 46, h * 0.06, cx + 54, h * 0.22);
      ctx.closePath();
    });
    shape(yellow, () => ctx.rect(cx - 52, h * 0.2, 106, 12));
    shape(main, () => {
      ctx.moveTo(cx + 30, h * 0.1);
      ctx.quadraticCurveTo(cx + 90, h * 0.0, cx + 96, h * 0.16);
      ctx.quadraticCurveTo(cx + 70, h * 0.1, cx + 36, h * 0.16);
      ctx.closePath();
    });
  } else {
    const top = h * 0.03;
    const bot = h * 0.21;
    shape(yellow, () => {
      ctx.moveTo(cx - 44, bot);
      ctx.lineTo(cx - 48, top + 20);
      ctx.lineTo(cx - 26, top + 40);
      ctx.lineTo(cx - 14, top);
      ctx.lineTo(cx, top + 34);
      ctx.lineTo(cx + 14, top);
      ctx.lineTo(cx + 26, top + 40);
      ctx.lineTo(cx + 48, top + 20);
      ctx.lineTo(cx + 44, bot);
      ctx.closePath();
    });
    shape(main, () => ctx.rect(cx - 44, bot - 14, 88, 14));
    for (const dx of [-24, 0, 24]) shape(dx ? alt : main, () => ctx.arc(cx + dx, bot - 7, 5, 0, Math.PI * 2));
    for (const dx of [-14, 14]) shape(red, () => ctx.arc(cx + dx, top, 5, 0, Math.PI * 2));
  }

  // Figürün yanında küçük sembol (gerçek kartlarda olduğu gibi)
  ctx.fillStyle = color;
  pip(ctx, suit, rank === 'K' ? 54 : w - 54, 46, 52);
}

function courtCard(ctx, rank, suit, color) {
  const fx = 100, fy = 74, fw = W - fx * 2, fh = H - fy * 2;
  const half = canvas(fw, Math.ceil(fh / 2));
  courtHalf(half.getContext('2d'), rank, suit, color, fw, half.height);
  ctx.save();
  ctx.beginPath();
  ctx.rect(fx, fy, fw, fh);
  ctx.clip();
  ctx.drawImage(half, fx, fy);
  ctx.translate(W, H);
  ctx.rotate(Math.PI);
  ctx.drawImage(half, fx, fy);
  ctx.restore();
  // ortadaki çapraz ayırma çizgisi
  ctx.strokeStyle = COURT.ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(fx, H / 2 + 22);
  ctx.lineTo(fx + fw, H / 2 - 22);
  ctx.stroke();
  // çerçeve: dışta suit rengi, içte siyah ince çizgi
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.strokeRect(fx, fy, fw, fh);
  ctx.strokeStyle = COURT.ink;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(fx + 5, fy + 5, fw - 10, fh - 10);
}

/** Maça ası: büyük, süslü sembol */
function aceOfSpades(ctx) {
  const cx = W / 2, cy = H / 2;
  ctx.fillStyle = COURT.ink;
  pip(ctx, '♠', cx, cy, 300);
  ctx.strokeStyle = COURT.ink;
  ctx.lineWidth = 3;
  ctx.save();
  ctx.translate(cx, cy);
  for (const r of [196, 206]) {
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.86, r, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // simetrik kıvrımlar
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sx * 60, sy * 200);
    ctx.bezierCurveTo(sx * 120, sy * 220, sx * 170, sy * 170, sx * 150, sy * 120);
    ctx.bezierCurveTo(sx * 140, sy * 100, sx * 115, sy * 110, sx * 122, sy * 130);
    ctx.stroke();
  }
  ctx.restore();
  // içte beyaz ince kontur
  ctx.strokeStyle = STOCK;
  ctx.lineWidth = 4;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(0.86, 0.86);
  suitPath(ctx, '♠', 0, 0, 300);
  ctx.restore();
  ctx.stroke();
}

export function frontTexture(card) {
  const key = card.rank + card.suit;
  if (cache.has(key)) return cache.get(key);
  const c = cardCanvas();
  const ctx = c.getContext('2d');
  base(ctx);
  const color = isRed(card.suit) ? RED : INK;
  ctx.fillStyle = color;

  corner(ctx, card.rank, card.suit);
  ctx.save();
  ctx.translate(W, H);
  ctx.rotate(Math.PI);
  corner(ctx, card.rank, card.suit);
  ctx.restore();

  ctx.fillStyle = color;
  const n = Number(card.rank);
  if (card.rank === 'A') {
    if (card.suit === '♠') aceOfSpades(ctx);
    else pip(ctx, card.suit, W / 2, H / 2, 150);
  } else if (n >= 2 && n <= 10) {
    const x0 = W * 0.3, x1 = W * 0.7, y0 = H * 0.18, y1 = H * 0.82;
    const s = 96;
    for (const [px, py] of PIPS[n]) {
      pip(ctx, card.suit, x0 + (x1 - x0) * px, y0 + (y1 - y0) * py, s, py > 0.5);
    }
  } else {
    courtCard(ctx, card.rank, card.suit, color);
  }

  const tex = toTexture(c);
  cache.set(key, tex);
  return tex;
}

/** Kumarhane arka yüzü: beyaz kenar, ince süslü kırmızı desen, ortada madalyon */
export function backTexture() {
  if (cache.has('back')) return cache.get('back');
  const c = cardCanvas();
  const ctx = c.getContext('2d');
  base(ctx);
  const m = 24;
  const fx = m, fy = m, fw = W - m * 2, fh = H - m * 2;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(fx, fy, fw, fh, 8);
  ctx.fillStyle = BACK;
  ctx.fill();
  ctx.clip();
  // ince çapraz kafes
  ctx.strokeStyle = 'rgba(255,255,255,.55)';
  ctx.lineWidth = 1.5;
  const s = 22;
  for (let i = -H; i < W + H; i += s) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + H, H); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i, H); ctx.lineTo(i + H, 0); ctx.stroke();
  }
  // kafes içinde küçük rozetler
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  for (let y = fy; y < fy + fh + s; y += s) {
    for (let x = fx; x < fx + fw + s; x += s) {
      const ox = ((Math.round((y - fy) / s) % 2) * s) / 2;
      ctx.beginPath();
      ctx.arc(x + ox, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // iç çift çerçeve
  ctx.strokeStyle = STOCK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(fx + 12, fy + 12, fw - 24, fh - 24, 6);
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(fx + 20, fy + 20, fw - 40, fh - 40, 4);
  ctx.stroke();

  // köşe süsleri
  ctx.lineWidth = 3;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    ctx.save();
    ctx.translate(W / 2 + sx * (fw / 2 - 62), H / 2 + sy * (fh / 2 - 62));
    ctx.scale(sx, sy);
    ctx.fillStyle = BACK;
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = STOCK;
    suitPath(ctx, '♦', 0, 0, 24);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-20, 22); ctx.quadraticCurveTo(-30, 40, -10, 48);
    ctx.moveTo(22, -20); ctx.quadraticCurveTo(40, -30, 48, -10);
    ctx.stroke();
    ctx.restore();
  }

  // ortada madalyon
  const cx = W / 2, cy = H / 2;
  ctx.fillStyle = BACK;
  ctx.strokeStyle = STOCK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 108, 136, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 96, 124, 0, 0, Math.PI * 2);
  ctx.stroke();
  // yapraklar
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * 64, cy + Math.sin(a) * 82);
    ctx.rotate(a + Math.PI / 2);
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.ellipse(cx, cy, 38, 48, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = BACK;
  for (const [x, y, flip] of [[cx, cy - 18, false], [cx, cy + 18, true]]) pip(ctx, '♠', x, y, 30, flip);

  const tex = toTexture(c);
  cache.set('back', tex);
  return tex;
}

function noisy(size, color, amount, blotches = 0, dark = 0.22) {
  const c = canvas(size, size);
  const ctx = c.getContext('2d');
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, size, size);
  // Lekeler kenardan taşarsa karşı kenardan devam eder: doku tekrar ederken dikiş görünmez
  for (let i = 0; i < blotches; i++) {
    const x0 = Math.random() * size, y0 = Math.random() * size, r = 10 + Math.random() * size * 0.15;
    for (const dx of [-size, 0, size]) {
      for (const dy of [-size, 0, size]) {
        const x = x0 + dx, y = y0 + dy;
        if (x + r < 0 || x - r > size || y + r < 0 || y - r > size) continue;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(0,0,0,${dark})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }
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

export const feltTexture = () => noisy(512, '#24402f', 22, 20, 0.12);
export const woodTexture = () => noisy(256, '#3a2416', 26, 6);
export const wallTexture = () => noisy(256, '#2a2622', 30, 14);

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
