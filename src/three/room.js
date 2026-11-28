// Odanın ayrıntıları: krupiyenin elleri, lamba ışığındaki toz, kül tablası, bardak ve duvar saati.
// Hepsi özgün, basit geometriden; Ayarlar'daki "Oda ayrıntıları" ile kapatılabilir.
import * as THREE from 'three';
import { labelTexture, PIXEL_FONT } from './cardTextures.js';

const DARK = new THREE.MeshStandardMaterial({ color: 0x0b0a09, roughness: 0.9 });
const SLEEVE = new THREE.MeshStandardMaterial({ color: 0x15110f, roughness: 0.85 });
const SKIN = new THREE.MeshStandardMaterial({ color: 0x5a4434, roughness: 0.7 });
const CUFF = new THREE.MeshStandardMaterial({ color: 0xbfb5a0, roughness: 0.8 });

/** Omuzdan ele uzanan, bilekte manşet olan bir kol */
function makeArm() {
  const g = new THREE.Group();
  const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.075, 1, 10), SLEEVE);
  const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 1, 10), SLEEVE);
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.05, 10), CUFF);
  const hand = new THREE.Group();
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.04, 0.16), SKIN);
  palm.position.z = 0.06;
  const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.03, 0.08), SKIN);
  thumb.position.set(0.075, -0.005, 0.03);
  thumb.rotation.y = -0.5;
  const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.09), SKIN);
  fingers.position.set(0, -0.008, 0.17);
  fingers.rotation.x = 0.25;
  hand.add(palm, thumb, fingers);
  for (const m of [upper, fore, cuff, palm, thumb, fingers]) m.castShadow = true;
  g.add(upper, fore, cuff, hand);
  return { g, upper, fore, cuff, hand };
}
const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
/** Silindiri a'dan b'ye uzat */
function span(mesh, a, b) {
  tmpA.subVectors(b, a);
  const len = tmpA.length();
  mesh.position.copy(a).addScaledVector(tmpA, 0.5);
  mesh.scale.set(1, len, 1);
  mesh.quaternion.setFromUnitVectors(UP, tmpA.normalize());
}

export function addRoom(scene, { dealerZ = -2.75 } = {}) {
  const root = new THREE.Group();
  scene.add(root);

  // --- Krupiyenin kolları -------------------------------------------------------
  const arms = [-1, 1].map((side) => {
    const a = makeArm();
    a.side = side;
    a.shoulder = new THREE.Vector3(side * 0.6, 1.05, dealerZ + 0.12);
    a.rest = new THREE.Vector3(side * 0.42, 0.07, -1.62);
    a.target = a.rest.clone();
    a.pos = a.rest.clone();
    root.add(a.g);
    return a;
  });
  const right = arms[1];
  const left = arms[0];

  function poseArm(a) {
    const s = a.shoulder;
    const h = a.pos;
    // Dirsek: omuz ile el arasında, biraz aşağıda ve dışarıda
    tmpB.lerpVectors(s, h, 0.5);
    tmpB.y -= 0.18 + Math.max(0, 0.5 - s.distanceTo(h) * 0.25);
    tmpB.x += a.side * 0.12;
    span(a.upper, s, tmpB);
    const wrist = h.clone().add(new THREE.Vector3(0, 0.02, -0.12));
    span(a.fore, tmpB, wrist);
    a.cuff.position.copy(wrist);
    a.cuff.quaternion.copy(a.fore.quaternion);
    a.hand.position.copy(h).add(new THREE.Vector3(0, 0, -0.1));
    a.hand.rotation.set(0, Math.atan2(h.x - s.x, h.z - s.z) * 0.6, 0);
  }

  let busy = Promise.resolve();
  /** Kart dağıtırken sağ el kartın yönüne uzanır ve geri döner */
  function reach(to, duration, tween) {
    if (!root.visible) return;
    const t = new THREE.Vector3(
      THREE.MathUtils.clamp(to.x * 0.45, -1.3, 1.3),
      0.09,
      THREE.MathUtils.clamp(-1.62 + (to.z + 1.62) * 0.35, -1.62, -0.95),
    );
    const hand = Math.abs(t.x) > 0.35 && Math.sign(t.x) < 0 ? left : right;
    const from = hand.pos.clone();
    busy = busy.then(() => tween(duration * 0.35, (p) => hand.pos.lerpVectors(from, t, p)))
      .then(() => tween(duration * 0.5, (p) => hand.pos.lerpVectors(t, hand.rest, p)));
  }

  // --- Lamba ışığındaki toz -------------------------------------------------------
  const N = 70;
  const dust = new Float32Array(N * 3);
  const seed = new Float32Array(N);
  const place = (i, y = Math.random() * 2.6 + 0.2) => {
    const r = Math.random() * (0.25 + (3 - y) * 0.32);
    const a = Math.random() * Math.PI * 2;
    dust[i * 3] = Math.cos(a) * r;
    dust[i * 3 + 1] = y;
    dust[i * 3 + 2] = 0.1 + Math.sin(a) * r;
    seed[i] = Math.random() * 10;
  };
  for (let i = 0; i < N; i++) place(i);
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dust, 3));
  const dustMat = new THREE.PointsMaterial({ color: 0xc9a878, size: 0.012, transparent: true, opacity: 0.22, depthWrite: false });
  const dustPts = new THREE.Points(dustGeo, dustMat);
  root.add(dustPts);

  // --- Kül tablası ve sigara dumanı ----------------------------------------------
  const ash = new THREE.Group();
  const bowl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.16, 0.07, 20, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x2b2a2a, roughness: 0.3, metalness: 0.4, side: THREE.DoubleSide }),
  );
  bowl.position.y = 0.035;
  const ashBottom = new THREE.Mesh(new THREE.CircleGeometry(0.16, 20), new THREE.MeshStandardMaterial({ color: 0x3a3632, roughness: 1 }));
  ashBottom.rotation.x = -Math.PI / 2;
  ashBottom.position.y = 0.01;
  const cig = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 8), new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.8 }));
  cig.rotation.z = Math.PI / 2 - 0.15;
  cig.position.set(0.12, 0.075, 0);
  const ember = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff6a2a, toneMapped: false }));
  ember.position.set(0.23, 0.09, 0);
  ash.add(bowl, ashBottom, cig, ember);
  ash.position.set(-2.9, 0, -1.45);
  root.add(ash);
  const SMOKE = 18;
  const smoke = new Float32Array(SMOKE * 3);
  const smokeAge = new Float32Array(SMOKE).map(() => Math.random());
  const smokeGeo = new THREE.BufferGeometry();
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(smoke, 3));
  const smokePts = new THREE.Points(smokeGeo, new THREE.PointsMaterial({ color: 0x6f6a64, size: 0.04, transparent: true, opacity: 0.09, depthWrite: false }));
  root.add(smokePts);
  const emberWorld = new THREE.Vector3(-2.9 + 0.23, 0.09, -1.45);

  // --- Bardak ---------------------------------------------------------------------
  const glass = new THREE.Group();
  const cup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.095, 0.2, 18, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xcfd8d2, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.25, side: THREE.DoubleSide }),
  );
  cup.position.y = 0.1;
  const drink = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.09, 0.08, 18),
    new THREE.MeshStandardMaterial({ color: 0x8a4a12, roughness: 0.2, transparent: true, opacity: 0.85 }),
  );
  drink.position.y = 0.045;
  glass.add(cup, drink);
  glass.position.set(2.95, 0, -1.45);
  root.add(glass);

  // --- Duvar saati (gerçek saati gösterir) ------------------------------------------
  const face = labelTexture((ctx, w, h) => {
    ctx.fillStyle = '#d8cdb2';
    ctx.beginPath(); ctx.arc(w / 2, h / 2, w / 2 - 6, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 12; ctx.strokeStyle = '#2a1c12'; ctx.stroke();
    ctx.fillStyle = '#1b1814';
    ctx.font = `46px ${PIXEL_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 1; i <= 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.fillText(String(i), w / 2 + Math.sin(a) * 92, h / 2 - Math.cos(a) * 92);
    }
  }, 256, 256);
  const clock = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.38, 32), new THREE.MeshStandardMaterial({ map: face, roughness: 0.8 }));
  const handMat = new THREE.MeshBasicMaterial({ color: 0x1b1814 });
  const hourHand = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.18), handMat);
  const minHand = new THREE.Mesh(new THREE.PlaneGeometry(0.02, 0.27), handMat);
  hourHand.geometry.translate(0, 0.08, 0);
  minHand.geometry.translate(0, 0.12, 0);
  hourHand.position.z = minHand.position.z = 0.005;
  clock.add(disc, hourHand, minHand);
  clock.position.set(2.3, 2.45, -5.47);
  root.add(clock);

  let lastClock = -1;
  function update(dt, elapsed) {
    if (!root.visible) return;
    for (const a of arms) {
      // Nefes alır gibi çok hafif bir hareket
      if (a.pos.distanceTo(a.rest) < 0.001) a.pos.y = a.rest.y + Math.sin(elapsed * 1.3 + a.side) * 0.004;
      poseArm(a);
    }
    // Toz: yavaşça süzülür, ışıktan çıkan yeniden doğar
    for (let i = 0; i < N; i++) {
      dust[i * 3] += Math.sin(elapsed * 0.3 + seed[i]) * 0.0006;
      dust[i * 3 + 1] += (Math.sin(elapsed * 0.2 + seed[i] * 3) * 0.5 - 0.15) * dt * 0.06;
      dust[i * 3 + 2] += Math.cos(elapsed * 0.25 + seed[i]) * 0.0006;
      if (dust[i * 3 + 1] < 0.15 || dust[i * 3 + 1] > 2.9) place(i, dust[i * 3 + 1] < 0.15 ? 2.8 : 0.3);
    }
    dustGeo.attributes.position.needsUpdate = true;
    // Duman: korun üstünde yükselip dağılır
    for (let i = 0; i < SMOKE; i++) {
      smokeAge[i] += dt * 0.18;
      if (smokeAge[i] > 1) smokeAge[i] -= 1;
      const t = smokeAge[i];
      smoke[i * 3] = emberWorld.x + Math.sin(t * 9 + i) * 0.16 * t;
      smoke[i * 3 + 1] = emberWorld.y + t * 0.7;
      smoke[i * 3 + 2] = emberWorld.z + Math.cos(t * 7 + i) * 0.16 * t;
    }
    smokeGeo.attributes.position.needsUpdate = true;
    ember.material.color.setRGB(1, 0.35 + Math.sin(elapsed * 2.1) * 0.08, 0.15);
    // Saat: dakikada bir güncelle
    const now = new Date();
    const m = now.getHours() * 60 + now.getMinutes();
    if (m !== lastClock) {
      lastClock = m;
      minHand.rotation.z = -(now.getMinutes() / 60) * Math.PI * 2;
      hourHand.rotation.z = -(((now.getHours() % 12) + now.getMinutes() / 60) / 12) * Math.PI * 2;
    }
  }

  for (const a of arms) poseArm(a);
  return {
    root,
    update,
    reach,
    set visible(on) { root.visible = on; },
  };
}
