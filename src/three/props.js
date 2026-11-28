import * as THREE from 'three';
import { labelTexture, PIXEL_FONT } from './cardTextures.js';

// --- Fişler ------------------------------------------------------------------
export const CHIP_COLORS = {
  red: ['#8e1c1c', '#e9dfc6'],
  black: ['#1b1916', '#d9cfb8'],
  green: ['#245c34', '#e9dfc6'],
  blue: ['#1f3d6b', '#e9dfc6'],
  bone: ['#d6cbb0', '#8e1c1c'],
};
export const CHIP_R = 0.17;
export const CHIP_H = 0.042;

const chipCache = new Map();
function chipMaterials(color) {
  if (chipCache.has(color)) return chipCache.get(color);
  const [base, accent] = CHIP_COLORS[color] ?? CHIP_COLORS.red;
  // Üst yüz: kenar boyunca 6 uç, iç halka, ortada dolgu
  const top = labelTexture((ctx, w, h) => {
    const cx = w / 2, cy = h / 2, r = w / 2;
    ctx.fillStyle = base;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = accent;
    for (let i = 0; i < 6; i++) {
      const a0 = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, a0 - 0.16, a0 + 0.16);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = base;
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = w * 0.025;
    ctx.setLineDash([w * 0.05, w * 0.035]);
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.6, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.48, 0, Math.PI * 2); ctx.fill();
  }, 256, 256);
  // Kenar: renkli şeritler
  const side = labelTexture((ctx, w, h) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = accent;
    for (let i = 0; i < 6; i++) ctx.fillRect((i / 6) * w + w / 24, 0, w / 24, h);
  }, 256, 16);
  const mats = [
    new THREE.MeshStandardMaterial({ map: side, roughness: 0.55 }),
    new THREE.MeshStandardMaterial({ map: top, roughness: 0.5 }),
    new THREE.MeshStandardMaterial({ map: top, roughness: 0.5 }),
  ];
  chipCache.set(color, mats);
  return mats;
}
const chipGeo = new THREE.CylinderGeometry(CHIP_R, CHIP_R, CHIP_H, 32);

/** Tek fiş; [x, y, z] tabanın konumu. Yığınlar için y = i * CHIP_H */
export function makeChip(color = 'red', [x, y, z] = [0, 0, 0]) {
  const m = new THREE.Mesh(chipGeo, chipMaterials(color));
  m.castShadow = m.receiveShadow = true;
  m.position.set(x, y + CHIP_H / 2 + 0.001, z);
  m.rotation.y = Math.random() * Math.PI * 2;
  return m;
}

/** Hafif dağınık bir fiş yığını */
export function makeChipStack(color, n, [x, z]) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const c = makeChip(color, [(Math.random() - 0.5) * 0.012, i * CHIP_H, (Math.random() - 0.5) * 0.012]);
    g.add(c);
  }
  g.position.set(x, 0, z);
  return g;
}

// --- Kart kutusu (shoe) ---------------------------------------------------------
let edgeTex = null;
function cardEdgeTexture() {
  if (edgeTex) return edgeTex;
  edgeTex = labelTexture((ctx, w, h) => {
    for (let x = 0; x < w; x += 2) {
      ctx.fillStyle = x % 4 ? '#e4dcc8' : '#cfc4aa';
      ctx.fillRect(x, 0, 2, h);
    }
  }, 128, 16);
  return edgeTex;
}

/**
 * Kart kutusu. Yerel eksen: ön yüz +z yönünde, kartlar önden çıkar.
 * Ön tarafta eğimli bir ağız, içinde kart yığınının kenarı görünür.
 */
export function makeShoeModel() {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x24170f, roughness: 0.45, metalness: 0.05 });
  const trim = new THREE.MeshStandardMaterial({ color: 0xa8894a, roughness: 0.35, metalness: 0.7 });
  const W = 0.5, H = 0.3, D = 0.85;
  // Gövde
  const body = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), wood);
  body.position.set(0, H / 2, -0.06);
  // Ön ağız: alçak, eğimli rampa
  const lip = new THREE.Mesh(new THREE.BoxGeometry(W, 0.06, 0.24), wood);
  lip.position.set(0, 0.03, D / 2 + 0.05);
  // Kart yığınının görünen kenarı (gövdenin ön yüzünde)
  const stack = new THREE.Mesh(
    new THREE.BoxGeometry(W - 0.1, H - 0.1, 0.01),
    new THREE.MeshStandardMaterial({ map: cardEdgeTexture(), roughness: 0.8 }),
  );
  stack.position.set(0, 0.06 + (H - 0.1) / 2, D / 2 - 0.06 + 0.006);
  stack.rotation.x = -0.25;
  // Pirinç çıta
  const band = new THREE.Mesh(new THREE.BoxGeometry(W + 0.01, 0.03, 0.03), trim);
  band.position.set(0, H - 0.015, D / 2 - 0.06);
  for (const m of [body, lip, band]) {
    m.castShadow = true;
    m.receiveShadow = true;
  }
  g.add(body, lip, stack, band);
  return g;
}

/** Masa üstünde duran tabela/etiket kartı için küçük yardımcı */
export function textPlate(text, w = 0.6, h = 0.2) {
  const tex = labelTexture((ctx, cw, ch) => {
    ctx.fillStyle = '#1a1612';
    ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = '#d9cfb8';
    ctx.font = `${ch * 0.7}px ${PIXEL_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cw / 2, ch / 2);
  }, 512, Math.round((512 * h) / w));
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.002;
  return m;
}

/** Dağıtıcı düğmesi: üstünde D yazan beyaz pul. Düğme her elde bir kişi sola kayar. */
export function makeDealerButton([x, z] = [0, 0]) {
  const tex = labelTexture((ctx, w, h) => {
    ctx.fillStyle = '#f2eee2';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111';
    ctx.font = `bold 150px ${PIXEL_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('D', w / 2, h / 2 + 8);
  }, 256, 256);
  const side = new THREE.MeshStandardMaterial({ color: 0xe8e2d2, roughness: 0.5 });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 32), [side, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }), side]);
  m.position.set(x, 0.026, z);
  m.castShadow = true;
  return m;
}

/** Bir miktarı fiş yığını olarak gösterir: siyah 100, yeşil 25, kırmızı 5. En fazla 14 fiş. */
export function makeBetStack(amount, [x, z]) {
  const g = new THREE.Group();
  let left = amount;
  const chips = [];
  for (const [v, color] of [[100, 'black'], [25, 'green'], [5, 'red']]) {
    while (left >= v && chips.length < 14) {
      chips.push(color);
      left -= v;
    }
  }
  if (!chips.length) chips.push('red');
  chips.forEach((c, i) => g.add(makeChip(c, [(Math.random() - 0.5) * 0.01, i * CHIP_H, (Math.random() - 0.5) * 0.01])));
  g.position.set(x, 0, z);
  return g;
}
