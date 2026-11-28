import * as THREE from 'three';

export const DECK_H = 0.085;

/** Iskarta kutusu: içindeki kart yığınının yüksekliği oynanan desteyi gösterir. */
export function makeTray(decks = 6) {
  const tray = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({ color: 0xc8a45c, metalness: 0.8, roughness: 0.35 });
  const w = 0.8, d = 0.95, h = DECK_H * decks + 0.04;
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.02, h, 0.02), brass);
  post.position.set(w / 2 - 0.01, h / 2, d / 2 + 0.006);
  tray.add(post);
  const base = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.03, d + 0.06), brass);
  base.position.y = 0.015;
  base.castShadow = true;
  tray.add(base);
  // Deste çizgileri
  for (let i = 1; i <= decks; i++) {
    const tick = new THREE.Mesh(new THREE.BoxGeometry(i % 2 ? 0.12 : 0.22, 0.008, 0.01), brass);
    tick.position.set(w / 2 - (i % 2 ? 0.06 : 0.11), 0.03 + i * DECK_H, d / 2 + 0.006);
    tray.add(tick);
  }
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext('2d');
  for (let y = 0; y < 256; y += 2) {
    ctx.fillStyle = y % 4 ? '#e9e2d0' : '#d7cdb4';
    ctx.fillRect(0, y, 64, 2);
  }
  const edge = new THREE.CanvasTexture(c);
  edge.colorSpace = THREE.SRGBColorSpace;
  edge.wrapT = THREE.RepeatWrapping;
  const stackMat = new THREE.MeshStandardMaterial({ map: edge, emissiveMap: edge, emissive: 0x6a6458, roughness: 0.8 });
  const stack = new THREE.Mesh(new THREE.BoxGeometry(w - 0.12, 1, d - 0.2), stackMat);
  stack.castShadow = true;
  stack.name = 'stack';
  tray.add(stack);
  tray.userData.setHeight = (decks) => {
    const hh = Math.max(0.001, decks * DECK_H);
    stack.scale.y = hh;
    stack.position.y = 0.03 + hh / 2;
    edge.repeat.set(1, decks * 6);
  };
  tray.userData.setHeight(0);
  return tray;
}
