import * as THREE from 'three';
import {
  CARD_W, CARD_H, frontTexture, backTexture, feltTexture, feltPrintTexture, setAnisotropy,
} from './cardTextures.js';

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const ease = {
  outCubic: (p) => 1 - Math.pow(1 - p, 3),
  inOutCubic: (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2),
  inCubic: (p) => p * p * p,
};

const cardGeo = new THREE.PlaneGeometry(CARD_W, CARD_H);

function makeCardMesh(card) {
  const outer = new THREE.Group();
  const pivot = new THREE.Group();
  pivot.rotation.x = -Math.PI / 2;
  outer.add(pivot);
  const front = new THREE.Mesh(
    cardGeo,
    new THREE.MeshStandardMaterial({ map: frontTexture(card), roughness: 0.55, alphaTest: 0.5 }),
  );
  const back = new THREE.Mesh(
    cardGeo,
    new THREE.MeshStandardMaterial({ map: backTexture(), roughness: 0.5, alphaTest: 0.5 }),
  );
  back.rotation.y = Math.PI;
  back.position.z = -0.001;
  for (const m of [front, back]) {
    m.castShadow = true;
    m.receiveShadow = true;
    pivot.add(m);
  }
  outer.userData = { card, pivot, front, back };
  return outer;
}

/**
 * 3D blackjack masası. Kart dağıtma, toplama ve basit tween'ler sağlar.
 * @param {HTMLElement} container
 */
export async function createTable(container, opts = {}) {
  const {
    camera: camPos = [0, 6.2, 5.4],
    target = [0, 0, 0.6],
    fov = 36,
    print = ['KART SAYMA OKULU', 'HI-LO • HER KART BİR İPUCU'],
    shoe: showShoe = true,
    background = 0x0a2a25,
    printZ = -1.9,
  } = opts;

  await document.fonts.ready.catch(() => {});

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  setAnisotropy(renderer.capabilities.getMaxAnisotropy());
  container.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('aria-hidden', 'true');

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(background);
  scene.fog = new THREE.Fog(background, 9, 20);

  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 60);
  camera.position.set(...camPos);
  const lookAt = new THREE.Vector3(...target);
  camera.lookAt(lookAt);

  // Keçe
  const felt = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 30),
    new THREE.MeshStandardMaterial({ map: feltTexture(), roughness: 1, color: 0xffffff }),
  );
  felt.rotation.x = -Math.PI / 2;
  felt.receiveShadow = true;
  scene.add(felt);

  if (print) {
    const decal = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 4),
      new THREE.MeshStandardMaterial({ map: feltPrintTexture(print), transparent: true, roughness: 1, depthWrite: false }),
    );
    decal.rotation.x = -Math.PI / 2;
    decal.position.set(0, 0.001, printZ);
    decal.receiveShadow = true;
    scene.add(decal);
  }

  // Işıklar
  scene.add(new THREE.HemisphereLight(0xfff1d6, 0x0a2a25, 0.75));
  const spot = new THREE.SpotLight(0xffe2b0, 90, 30, 0.62, 0.7, 1.6);
  spot.position.set(1.2, 9, 3);
  spot.target.position.set(0, 0, 0.4);
  spot.castShadow = true;
  spot.shadow.mapSize.set(2048, 2048);
  spot.shadow.bias = -0.0004;
  spot.shadow.radius = 4;
  scene.add(spot, spot.target);

  // Kart kutusu (shoe)
  const shoeOrigin = new THREE.Vector3(2.85, 0.38, -1.2);
  if (showShoe) {
    const shoe = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 0.36, 1.2),
      new THREE.MeshStandardMaterial({ color: 0x3a2417, roughness: 0.45, metalness: 0.1 }),
    );
    body.position.y = 0.18;
    body.castShadow = true;
    const lip = new THREE.Mesh(
      new THREE.BoxGeometry(0.82, 0.05, 0.2),
      new THREE.MeshStandardMaterial({ color: 0xc8a45c, roughness: 0.3, metalness: 0.8 }),
    );
    lip.position.set(0, 0.36, 0.52);
    shoe.add(body, lip);
    shoe.position.set(3.1, 0, -1.7);
    shoe.rotation.y = -0.5;
    scene.add(shoe);
  }

  // Tween sistemi
  const tweens = [];
  const tween = (duration, onUpdate, fn = ease.outCubic) =>
    new Promise((resolve) => {
      if (duration <= 0) { onUpdate(1); resolve(); return; }
      tweens.push({ t: 0, d: duration, onUpdate, fn, resolve });
    });

  const cards = new Set();
  let speedScale = 1;

  async function deal(card, { to, faceUp = true, duration = 0.55, yaw = 0, from = shoeOrigin } = {}) {
    const mesh = makeCardMesh(card);
    const { pivot } = mesh.userData;
    const start = from.clone();
    const end = new THREE.Vector3(to[0], to[1] ?? 0.004 + cards.size * 0.0015, to[2]);
    mesh.position.copy(start);
    mesh.rotation.y = -0.5;
    pivot.rotation.y = Math.PI; // yüzü kapalı başla
    scene.add(mesh);
    cards.add(mesh);
    const d = (reducedMotion() ? 0.05 : duration) * speedScale;
    const lift = Math.min(0.5, start.distanceTo(end) * 0.12);
    await tween(d, (p) => {
      mesh.position.lerpVectors(start, end, p);
      mesh.position.y += Math.sin(p * Math.PI) * lift;
      mesh.rotation.y = THREE.MathUtils.lerp(-0.5, yaw, p);
      if (faceUp) pivot.rotation.y = THREE.MathUtils.lerp(Math.PI, 0, Math.min(1, p * 1.25));
    });
    return mesh;
  }

  function flip(mesh, duration = 0.3) {
    const { pivot } = mesh.userData;
    const a = pivot.rotation.y;
    const b = a > 1 ? 0 : Math.PI;
    return tween(reducedMotion() ? 0 : duration, (p) => {
      pivot.rotation.y = THREE.MathUtils.lerp(a, b, p);
      mesh.position.y = 0.01 + Math.sin(p * Math.PI) * 0.15;
    });
  }

  /** Masadaki kartları ıskartaya süpür ve sahneden kaldır. */
  async function clear({ duration = 0.45, to = [-3.6, 0.02, -1.8] } = {}) {
    const list = [...cards];
    cards.clear();
    if (!list.length) return;
    const dest = new THREE.Vector3(...to);
    const d = reducedMotion() ? 0 : duration * speedScale;
    await Promise.all(
      list.map((m, i) =>
        new Promise((r) => setTimeout(r, d ? i * 18 : 0)).then(() => {
          const s = m.position.clone();
          return tween(d, (p) => m.position.lerpVectors(s, dest, p), ease.inCubic);
        }),
      ),
    );
    for (const m of list) {
      scene.remove(m);
      m.userData.front.material.dispose();
      m.userData.back.material.dispose();
    }
  }

  function remove(mesh) {
    cards.delete(mesh);
    scene.remove(mesh);
    mesh.userData.front.material.dispose();
    mesh.userData.back.material.dispose();
  }

  // Boyutlandırma
  let onResize = () => {};
  const resize = () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    onResize(w, h, camera);
  };
  new ResizeObserver(resize).observe(container);
  resize();

  // Görünür değilse çizimi durdur
  let visible = true;
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(container);

  const updaters = new Set();
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    for (let i = tweens.length - 1; i >= 0; i--) {
      const t = tweens[i];
      t.t += dt;
      const p = Math.min(1, t.t / t.d);
      t.onUpdate(t.fn(p));
      if (p >= 1) {
        tweens.splice(i, 1);
        t.resolve();
      }
    }
    for (const u of updaters) u(dt);
    if (visible) renderer.render(scene, camera);
  });

  return {
    THREE,
    scene,
    camera,
    renderer,
    lookAt,
    deal,
    flip,
    clear,
    remove,
    tween,
    ease,
    get cardCount() { return cards.size; },
    set speed(s) { speedScale = s; },
    onUpdate: (fn) => updaters.add(fn),
    set onResize(fn) { onResize = fn; resize(); },
    wait: (s) => new Promise((r) => setTimeout(r, s * 1000)),
  };
}
