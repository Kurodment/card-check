// Odanın ayrıntıları: krupiyenin elleri, lamba ışığındaki toz, kül tablası, bira bardağı ve duvar saati.
// Krupiye boş kaldığında arada bir sigarasından bir nefes çeker ya da birasından bir yudum alır.
// Hepsi özgün, basit geometriden; Ayarlar'daki "Oda ayrıntıları" ile kapatılabilir.
import * as THREE from 'three';
import { labelTexture, PIXEL_FONT } from './cardTextures.js';
import { sfx } from '../core/sfx.js';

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
const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** Silindiri a'dan b'ye uzat */
function span(mesh, a, b) {
  tmpA.subVectors(b, a);
  const len = tmpA.length();
  mesh.position.copy(a).addScaledVector(tmpA, 0.5);
  mesh.scale.set(1, len, 1);
  mesh.quaternion.setFromUnitVectors(UP, tmpA.normalize());
}
const ease = (p) => (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2);
const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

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
  let lastReach = 0;
  let habit = null; // şu an sürmekte olan sigara ya da bira hareketi
  /** Kart dağıtırken bir el kartın yönüne uzanır ve geri döner */
  function reach(to, duration, tween) {
    if (!root.visible) return;
    const t = new THREE.Vector3(
      THREE.MathUtils.clamp(to.x * 0.45, -1.3, 1.3),
      0.09,
      THREE.MathUtils.clamp(-1.62 + (to.z + 1.62) * 0.35, -1.62, -0.95),
    );
    let hand = Math.abs(t.x) > 0.35 && Math.sign(t.x) < 0 ? left : right;
    // Eli sigarayla ya da bardakla meşgulse kartı öbür eliyle dağıtır
    if (habit && habit.arm === hand) hand = hand === left ? right : left;
    lastReach = performance.now();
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

  // --- Kül tablası, sigara ve dumanı ----------------------------------------------
  const ash = new THREE.Group();
  const bowl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.16, 0.07, 20, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x2b2a2a, roughness: 0.3, metalness: 0.4, side: THREE.DoubleSide }),
  );
  bowl.position.y = 0.035;
  const ashBottom = new THREE.Mesh(new THREE.CircleGeometry(0.16, 20), new THREE.MeshStandardMaterial({ color: 0x3a3632, roughness: 1 }));
  ashBottom.rotation.x = -Math.PI / 2;
  ashBottom.position.y = 0.01;
  ash.add(bowl, ashBottom);
  ash.position.set(-1.95, 0, -1.6);
  root.add(ash);

  // Sigara: filtre ucu grubun merkezinde, köz +x ucunda
  const cigG = new THREE.Group();
  const cig = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 8), new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.8 }));
  cig.rotation.z = Math.PI / 2;
  cig.position.x = 0.11;
  const filter = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0125, 0.05, 8), new THREE.MeshStandardMaterial({ color: 0xb8733a, roughness: 0.9 }));
  filter.rotation.z = Math.PI / 2;
  filter.position.x = 0.025;
  const ember = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff6a2a, toneMapped: false }));
  ember.position.x = 0.225;
  cigG.add(cig, filter, ember);
  root.add(cigG);
  const cigRest = () => {
    cigG.position.set(ash.position.x - 0.02, 0.075, ash.position.z);
    cigG.rotation.set(0, 0, 0.15);
  };
  cigRest();

  const SMOKE = 18;
  const smoke = new Float32Array(SMOKE * 3);
  const smokeFrom = new Float32Array(SMOKE * 3);
  const smokeAge = new Float32Array(SMOKE).map(() => Math.random());
  const smokeGeo = new THREE.BufferGeometry();
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(smoke, 3));
  const smokePts = new THREE.Points(smokeGeo, new THREE.PointsMaterial({ color: 0x6f6a64, size: 0.04, transparent: true, opacity: 0.09, depthWrite: false }));
  smokePts.frustumCulled = false;
  root.add(smokePts);
  const emberWorld = new THREE.Vector3();
  const findEmber = () => {
    cigG.updateMatrixWorld(true);
    ember.getWorldPosition(emberWorld);
  };
  const birth = (i) => {
    smokeFrom[i * 3] = emberWorld.x;
    smokeFrom[i * 3 + 1] = emberWorld.y;
    smokeFrom[i * 3 + 2] = emberWorld.z;
  };
  findEmber();
  for (let i = 0; i < SMOKE; i++) birth(i);

  // Ağızdan üflenen duman bulutu
  const PUFF = 26;
  const puff = new Float32Array(PUFF * 3);
  const puffVel = new Float32Array(PUFF * 3);
  const puffGeo = new THREE.BufferGeometry();
  puffGeo.setAttribute('position', new THREE.BufferAttribute(puff, 3));
  const puffMat = new THREE.PointsMaterial({ color: 0x8a847c, size: 0.07, transparent: true, opacity: 0, depthWrite: false });
  const puffPts = new THREE.Points(puffGeo, puffMat);
  puffPts.frustumCulled = false;
  root.add(puffPts);
  let puffT = 1;
  const MOUTH = V(0, 1.52, dealerZ + 0.35);
  function exhale() {
    puffT = 0;
    for (let i = 0; i < PUFF; i++) {
      puff[i * 3] = MOUTH.x + (Math.random() - 0.5) * 0.03;
      puff[i * 3 + 1] = MOUTH.y + (Math.random() - 0.5) * 0.03;
      puff[i * 3 + 2] = MOUTH.z + 0.02;
      puffVel[i * 3] = (Math.random() - 0.5) * 0.25;
      puffVel[i * 3 + 1] = -0.08 + Math.random() * 0.1;
      puffVel[i * 3 + 2] = 0.45 + Math.random() * 0.35;
    }
    sfx.exhale();
  }

  // --- Bira bardağı ------------------------------------------------------------------
  const glass = new THREE.Group();
  const GH = 0.26;
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xcfd8d2, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.25, side: THREE.DoubleSide });
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.07, GH, 18, 1, true), glassMat);
  cup.position.y = GH / 2;
  const glassBase = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.015, 18), glassMat);
  glassBase.position.y = 0.0075;
  const beer = new THREE.Mesh(
    new THREE.CylinderGeometry(0.078, 0.066, 1, 18),
    new THREE.MeshStandardMaterial({ color: 0xc98a1a, emissive: 0x3a2204, roughness: 0.25, transparent: true, opacity: 0.88 }),
  );
  const foam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.082, 0.078, 0.035, 18),
    new THREE.MeshStandardMaterial({ color: 0xf1ead8, roughness: 0.95 }),
  );
  glass.add(cup, glassBase, beer, foam);
  let level = 1; // bardaktaki biranın doluluğu (0–1)
  function setLevel(v) {
    level = v;
    const h = 0.02 + (GH - 0.07) * v;
    beer.scale.y = h;
    beer.position.y = 0.015 + h / 2;
    foam.position.y = 0.015 + h + 0.017;
    foam.scale.y = 0.4 + v * 0.6;
  }
  setLevel(1);
  const GLASS_AT = V(1.95, 0, -1.6);
  const glassRest = () => {
    glass.position.copy(GLASS_AT);
    glass.rotation.set(0, 0, 0);
  };
  glassRest();
  root.add(glass);

  // --- Krupiyenin alışkanlıkları: sigara ve bira ------------------------------------
  // Her hareket, kolun sırayla gittiği noktalardır: { to, d, start?, during?(p), end? }
  const HOLD = V(0.05, -0.01, 0); // sigaranın parmaklar arasındaki yeri
  const LIFT = V(0, -0.13, 0.07); // bardağın elde durduğu yer
  let cigHeld = false;
  let glassHeld = false;
  let tilt = 0;
  let drag = 0; // nefes çekerken köz parlar

  function smokeHabit() {
    const grab = V(ash.position.x + 0.08, 0.12, ash.position.z);
    const mouth = MOUTH.clone().sub(HOLD).add(V(0, 0, 0.06));
    return {
      arm: left,
      steps: [
        { to: grab, d: 0.8, end: () => { cigHeld = true; } },
        { to: mouth, d: 0.95 },
        { to: mouth.clone().add(V(0, 0.005, 0)), d: 1.4, during: (p) => (drag = Math.sin(p * Math.PI)) },
        { to: V(-0.42, 0.62, -2.02), d: 0.8, start: exhale },
        { to: V(-0.4, 0.6, -2.0), d: 1.6 },
        { to: grab, d: 0.85, end: () => { cigHeld = false; cigRest(); } },
        { to: left.rest, d: 0.7 },
      ],
    };
  }

  function drinkHabit() {
    if (level < 0.2) setLevel(1); // yeni bira
    const grab = GLASS_AT.clone().sub(LIFT);
    const lips = V(0.1, 1.48, MOUTH.z + 0.12);
    const from = level;
    return {
      arm: right,
      steps: [
        { to: grab, d: 0.8, end: () => { glassHeld = true; } },
        { to: lips, d: 1.0, during: (p) => (tilt = p * 0.95) },
        {
          to: lips.clone().add(V(0, 0.01, -0.02)),
          d: 1.3,
          start: () => sfx.sip(),
          during: (p) => { tilt = 0.95 + p * 0.35; setLevel(from - p * 0.16); },
        },
        { to: grab, d: 0.95, during: (p) => (tilt = 1.3 * (1 - p)), end: () => { glassHeld = false; tilt = 0; glassRest(); sfx.glass(); } },
        { to: right.rest, d: 0.6 },
      ],
    };
  }

  let nextHabit = 7 + Math.random() * 6;
  let lastHabit = '';
  function runHabit(dt, elapsed) {
    if (!habit) {
      if (!api.habits || elapsed < nextHabit) return;
      const calm = performance.now() - lastReach > 5000 && arms.every((a) => a.pos.distanceTo(a.rest) < 0.02);
      if (!calm || reduced()) {
        nextHabit = elapsed + 3;
        return;
      }
      // Çoğunlukla sırayla: bir sigara, bir yudum
      const smokeNext = lastHabit === 'smoke' ? Math.random() < 0.3 : Math.random() < 0.7;
      lastHabit = smokeNext ? 'smoke' : 'drink';
      habit = smokeNext ? smokeHabit() : drinkHabit();
      habit.i = -1;
    }
    const h = habit;
    h.t = (h.t ?? 0) + dt;
    if (h.i < 0 || h.t >= h.d) {
      if (h.i >= 0) {
        const done = h.steps[h.i];
        h.arm.pos.copy(done.to);
        done.during?.(1);
        done.end?.();
      }
      h.i++;
      if (h.i >= h.steps.length) {
        habit = null;
        drag = 0;
        nextHabit = elapsed + 12 + Math.random() * 14;
        return;
      }
      const st = h.steps[h.i];
      h.from = h.arm.pos.clone();
      h.t = 0;
      h.d = st.d;
      st.start?.();
    }
    const st = h.steps[h.i];
    const p = Math.min(1, h.t / h.d);
    h.arm.pos.lerpVectors(h.from, st.to, ease(p));
    st.during?.(p);
  }

  /** Eldeki sigara ve bardak elin peşinden gider */
  function carry() {
    if (cigHeld) {
      cigG.position.copy(left.pos).add(HOLD);
      cigG.rotation.set(0, Math.PI, -0.08);
    }
    if (glassHeld) {
      glass.position.copy(right.pos).add(LIFT);
      glass.rotation.set(-tilt, 0, tilt * 0.25);
    }
  }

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
    runHabit(dt, elapsed);
    carry();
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
    // Duman: közün üstünde yükselip dağılır; her zerre doğduğu yerden yükselir
    findEmber();
    for (let i = 0; i < SMOKE; i++) {
      smokeAge[i] += dt * 0.18;
      if (smokeAge[i] > 1) {
        smokeAge[i] -= 1;
        birth(i);
      }
      const t = smokeAge[i];
      smoke[i * 3] = smokeFrom[i * 3] + Math.sin(t * 9 + i) * 0.16 * t;
      smoke[i * 3 + 1] = smokeFrom[i * 3 + 1] + t * 0.7;
      smoke[i * 3 + 2] = smokeFrom[i * 3 + 2] + Math.cos(t * 7 + i) * 0.16 * t;
    }
    smokeGeo.attributes.position.needsUpdate = true;
    // Üflenen bulut: ileri doğru yayılır, yavaşlar ve kaybolur
    if (puffT < 1) {
      puffT = Math.min(1, puffT + dt / 2.6);
      const slow = 1 - puffT * 0.8;
      for (let i = 0; i < PUFF * 3; i++) puff[i] += puffVel[i] * dt * slow;
      puffGeo.attributes.position.needsUpdate = true;
      puffMat.opacity = 0.22 * (1 - puffT) * Math.min(1, puffT * 8);
      puffMat.size = 0.07 + puffT * 0.12;
    }
    ember.material.color.setRGB(1, 0.35 + Math.sin(elapsed * 2.1) * 0.08 + drag * 0.35, 0.15 + drag * 0.2);
    ember.scale.setScalar(1 + drag * 0.5);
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
  const api = {
    root,
    update,
    reach,
    /** Krupiye arada bir sigara ve bira içsin mi */
    habits: true,
    set visible(on) { root.visible = on; },
  };
  return api;
}
