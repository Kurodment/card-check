import * as THREE from 'three';
import {
  CARD_W, CARD_H, PIXEL_FONT, frontTexture, backTexture, feltTexture, woodTexture, wallTexture,
  feltPrintTexture, signTexture, setAnisotropy,
} from './cardTextures.js';
import { makeChip, makeShoeModel } from './props.js';
import { addRoom } from './room.js';
import { addVices } from './vices.js';
import { settings, ANIM_SCALE, PIXEL_LINES } from '../core/settings.js';
import { sfx } from '../core/sfx.js';

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const pixelPref = {
  get: () => settings.get('pixel'),
  set: (on) => settings.set('pixel', on),
};

const ease = {
  outCubic: (p) => 1 - Math.pow(1 - p, 3),
  inOutCubic: (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2),
  inCubic: (p) => p * p * p,
  linear: (p) => p,
};

const cardGeo = new THREE.PlaneGeometry(CARD_W, CARD_H);

export function makeCardMesh(card, faceUp = true) {
  const outer = new THREE.Group();
  const pivot = new THREE.Group();
  pivot.rotation.x = -Math.PI / 2;
  pivot.rotation.y = faceUp ? 0 : Math.PI;
  outer.add(pivot);
  const front = new THREE.Mesh(
    cardGeo,
    new THREE.MeshStandardMaterial({ map: frontTexture(card), roughness: 0.75, alphaTest: 0.5 }),
  );
  const back = new THREE.Mesh(
    cardGeo,
    new THREE.MeshStandardMaterial({ map: backTexture(), roughness: 0.7, alphaTest: 0.5 }),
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

const POST_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const POST_FRAG = /* glsl */ `
uniform sampler2D tDiffuse;
uniform vec2 res;
uniform float time;
uniform float fx;
uniform float grain;
uniform float drunk;
uniform float haze;
uniform float clockT;
varying vec2 vUv;
float rand(vec2 c) { return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453); }
float bayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
void main() {
  // Sarhoşluk: görüntü dalgalanır ve hafifçe çift görünür
  vec2 uv = vUv;
  uv += vec2(sin(uv.y * 5.0 + clockT * 1.1), cos(uv.x * 4.0 + clockT * 0.9)) * 0.007 * drunk;
  vec3 base = texture2D(tDiffuse, uv).rgb;
  vec2 ghostOff = vec2(sin(clockT * 0.7), cos(clockT * 0.53)) * 0.014 * drunk;
  base = mix(base, texture2D(tDiffuse, uv + ghostOff).rgb, 0.4 * min(drunk, 1.0));
  gl_FragColor = vec4(base, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  vec3 c = gl_FragColor.rgb;
  vec2 px = floor(vUv * res);
  float levels = 22.0;
  c += (bayer4(px) - 0.5) / levels * fx;
  c = mix(c, floor(c * levels + 0.5) / levels, fx);
  c += (rand(px + time * 91.7) - 0.5) * 0.06 * grain;
  c *= 1.0 - 0.07 * grain * fx * step(0.5, fract(px.y * 0.5));
  // Duman: siyahlar griye açılır, üst taraf daha puslu
  c = c * (1.0 - 0.3 * haze) + vec3(0.15, 0.14, 0.13) * haze * (0.45 + 0.55 * vUv.y);
  float d = length((vUv - 0.5) * vec2(1.0, 0.8));
  c *= mix(1.0, smoothstep(0.82 - 0.12 * min(drunk, 1.0), 0.2, d) * 0.92 + 0.08, 0.9);
  gl_FragColor = vec4(c, 1.0);
}`;

/** İçki/sigara kullanınca ekranın köşesinde kısa bir bilgi notu */
let noteEl = null;
let noteTimer = 0;
function showViceNote(title, text) {
  if (!noteEl) {
    noteEl = document.createElement('aside');
    noteEl.className = 'vice-note';
    noteEl.setAttribute('role', 'status');
    document.body.appendChild(noteEl);
  }
  noteEl.innerHTML = `<b>${title}</b>${text}`;
  noteEl.classList.add('is-on');
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => noteEl.classList.remove('is-on'), 7500);
}

/**
 * Karanlık kulüp odası ve masa. Kart dağıtma, seçme (raycast), 3D'ye bağlı etiketler,
 * kamera hareketi ve piksel/grain son işleme sağlar.
 */
export async function createTable(container, opts = {}) {
  const {
    camera: camPos = [0, 2.7, 3.4],
    target = [0, 0, 0.2],
    fov = 42,
    print = null,
    printZ = -1.0,
    shoe: showShoe = false,
    sign = 'KASA HEP KAZANIR',
    vices: vicesAt = [2.45, 0, 0.95],
  } = opts;

  await Promise.all([
    document.fonts.load(`120px ${PIXEL_FONT}`),
    document.fonts.ready,
  ]).catch(() => {});

  const pixelOn = pixelPref.get();
  const renderer = new THREE.WebGLRenderer({ antialias: false });
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  setAnisotropy(renderer.capabilities.getMaxAnisotropy());
  container.appendChild(renderer.domElement);
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.touchAction = 'manipulation';

  const scene = new THREE.Scene();
  const DARK = 0x060505;
  scene.background = new THREE.Color(DARK);
  scene.fog = new THREE.Fog(DARK, 5, 13);

  const camera = new THREE.PerspectiveCamera(fov, 1, 0.05, 40);
  camera.position.set(...camPos);
  const lookAt = new THREE.Vector3(...target);
  camera.lookAt(lookAt);

  // --- Masa --------------------------------------------------------------
  const TW = 6.4, TD = 3.6;
  const feltTex = feltTexture();
  feltTex.repeat.set(3, 2);
  const felt = new THREE.Mesh(
    new THREE.PlaneGeometry(TW, TD),
    new THREE.MeshStandardMaterial({ map: feltTex, roughness: 1 }),
  );
  felt.rotation.x = -Math.PI / 2;
  felt.receiveShadow = true;
  scene.add(felt);

  const woodTex = woodTexture();
  const wood = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.6 });
  const rail = (w, d, x, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, d), wood);
    m.position.set(x, 0.05, z);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  };
  rail(TW + 0.5, 0.25, 0, TD / 2 + 0.125);
  rail(TW + 0.5, 0.25, 0, -TD / 2 - 0.125);
  rail(0.25, TD, TW / 2 + 0.125, 0);
  rail(0.25, TD, -TW / 2 - 0.125, 0);
  const body = new THREE.Mesh(new THREE.BoxGeometry(TW + 0.4, 0.9, TD + 0.4), wood);
  body.position.y = -0.46;
  scene.add(body);

  if (print) {
    const decal = new THREE.Mesh(
      new THREE.PlaneGeometry(6, 3),
      new THREE.MeshStandardMaterial({ map: feltPrintTexture(print), transparent: true, roughness: 1, depthWrite: false }),
    );
    decal.rotation.x = -Math.PI / 2;
    decal.position.set(0, 0.001, printZ);
    decal.receiveShadow = true;
    scene.add(decal);
  }

  // --- Oda -----------------------------------------------------------------
  const wallTex = wallTexture();
  wallTex.repeat.set(8, 4);
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 1 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), wallMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.92;
  floor.receiveShadow = true;
  scene.add(floor);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(30, 10), wallMat);
  wall.position.set(0, 3, -5.5);
  scene.add(wall);

  let signMesh = null;
  if (sign) {
    signMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 0.62),
      new THREE.MeshBasicMaterial({ map: signTexture(sign), transparent: true, toneMapped: false, fog: false }),
    );
    signMesh.position.set(-2.6, 2.7, -5.45);
    scene.add(signMesh);
    const glow = new THREE.PointLight(0xff3020, 3, 5, 2);
    glow.position.set(-2.6, 2.6, -5);
    scene.add(glow);
    signMesh.userData.glow = glow;
  }

  // Karşıdaki siluet (yüzü yok, sadece karanlıkta bir gövde)
  const silhouette = new THREE.Group();
  const shadowMat = new THREE.MeshStandardMaterial({ color: 0x0b0a09, roughness: 0.9 });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.62, 0.9, 6, 16), shadowMat);
  torso.position.y = 0.55;
  torso.scale.z = 0.6;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 16), shadowMat);
  head.position.y = 1.65;
  silhouette.add(torso, head);
  silhouette.position.set(0, 0, -2.75);
  scene.add(silhouette);
  // Krupiyenin kolları, toz, kül tablası, bardak, saat
  const room = addRoom(scene, { dealerZ: -2.75 });
  room.visible = settings.get('room');
  room.habits = settings.get('habits');
  settings.onChange((k) => {
    if (!k || k === 'room') room.visible = settings.get('room');
    if (!k || k === 'habits') room.habits = settings.get('habits');
    if (!k || k === 'vices') {
      vices.visible = vicesOn && settings.get('vices');
      viceUi?.sync();
    }
    if (!k || k === 'viceItems') {
      vices.setShown(settings.get('viceItems') || {});
      viceUi?.sync();
    }
    if (!k) vices.layout = settings.get('viceLayout');
  });
  // Oyuncunun köşesi: bira, viski, sigara, puro (vices: false olan sayfada hiç çıkmaz)
  const vicesOn = vicesAt !== false;
  let viceEdit = false;
  const vices = addVices({ scene, camera, at: vicesOn ? vicesAt : undefined });
  const viceUi = vicesOn ? buildViceUi() : null;
  vices.visible = vicesOn && settings.get('vices');
  vices.setShown(settings.get('viceItems') || {});
  if (settings.get('viceLayout')) vices.layout = settings.get('viceLayout');
  vices.onFact = showViceNote;
  if (import.meta.env?.DEV) window.__vices = vices; // geliştirirken denemek için
  const rim = new THREE.PointLight(0x7a1a14, 6, 4, 2);
  rim.position.set(0.4, 2.0, -3.6);
  scene.add(rim);

  // --- Işıklar -----------------------------------------------------------
  scene.add(new THREE.HemisphereLight(0x3b3a40, 0x050404, 0.35));
  const lamp = new THREE.Group();
  lamp.position.set(0, 3.1, 0.1);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 6), new THREE.MeshBasicMaterial({ color: 0x050505 }));
  cord.position.y = 3;
  const shade = new THREE.Mesh(
    new THREE.ConeGeometry(0.45, 0.32, 24, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x1f2a22, roughness: 0.5, metalness: 0.6, side: THREE.DoubleSide }),
  );
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), bulbMat);
  bulb.position.y = -0.12;
  lamp.add(cord, shade, bulb);
  scene.add(lamp);
  const spot = new THREE.SpotLight(0xffd7a0, 30, 0, 0.95, 0.55, 2);
  spot.castShadow = true;
  spot.shadow.mapSize.set(1024, 1024);
  spot.shadow.bias = -0.0005;
  spot.shadow.radius = 3;
  spot.target.position.set(0, 0, 0.2);
  scene.add(spot, spot.target);
  const BASE_SPOT = 30;

  // Kart kutusu (shoe)
  const shoeOrigin = showShoe ? new THREE.Vector3(2.55, 0.1, -0.85) : new THREE.Vector3(0, 0.7, -1.9);
  if (showShoe) {
    const shoe = makeShoeModel();
    shoe.position.set(2.75, 0, -1.25);
    shoe.rotation.y = -0.5;
    scene.add(shoe);
  }

  // --- Son işleme (piksel + grain + vinyet) -------------------------------
  const rt = new THREE.WebGLRenderTarget(2, 2, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    type: THREE.HalfFloatType,
    samples: pixelOn ? 0 : 4,
  });
  const post = new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: rt.texture },
      res: { value: new THREE.Vector2(1, 1) },
      time: { value: 0 },
      fx: { value: pixelOn ? 1 : 0 },
      grain: { value: settings.get('grain') ? 1 : 0 },
      drunk: { value: 0 },
      haze: { value: 0 },
      clockT: { value: 0 },
    },
    vertexShader: POST_VERT,
    fragmentShader: POST_FRAG,
    depthTest: false,
    depthWrite: false,
  });
  const postScene = new THREE.Scene();
  postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post));
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  // --- Tween ---------------------------------------------------------------
  const tweens = [];
  let instant = false; // kaldığı yerden devam ederken animasyonları atla
  const tween = (duration, onUpdate, fn = ease.outCubic) =>
    new Promise((resolve) => {
      if (duration <= 0 || instant) { onUpdate(1); resolve(); return; }
      tweens.push({ t: 0, d: duration, onUpdate, fn, resolve });
    });

  // --- Kartlar ve sahne nesneleri ------------------------------------------
  const cards = new Set();
  const extras = new Set();
  let speedScale = ANIM_SCALE[settings.get('animSpeed')] ?? 1;

  async function deal(card, { to, faceUp = true, duration = 0.5, yaw = 0, from = shoeOrigin } = {}) {
    const mesh = makeCardMesh(card, false);
    const { pivot } = mesh.userData;
    const start = from.clone();
    const end = new THREE.Vector3(to[0], to[1] ?? 0.004 + cards.size * 0.0015, to[2]);
    mesh.position.copy(start);
    mesh.rotation.y = showShoe ? -0.5 : 0;
    const yaw0 = mesh.rotation.y;
    scene.add(mesh);
    cards.add(mesh);
    const d = (reducedMotion() ? 0.05 : duration) * speedScale;
    const lift = Math.min(0.45, start.distanceTo(end) * 0.12);
    sfx.slide();
    if (d > 0.02 && !instant) room.reach(end, d, tween);
    if (faceUp) setTimeout(() => sfx.flip(), d * 650);
    await tween(d, (p) => {
      mesh.position.lerpVectors(start, end, p);
      mesh.position.y += Math.sin(p * Math.PI) * lift;
      mesh.rotation.y = THREE.MathUtils.lerp(yaw0, yaw, p);
      if (faceUp) pivot.rotation.y = THREE.MathUtils.lerp(Math.PI, 0, Math.min(1, p * 1.25));
    });
    return mesh;
  }

  function flip(mesh, duration = 0.35) {
    const { pivot } = mesh.userData;
    const a = pivot.rotation.y;
    const b = a > 1 ? 0 : Math.PI;
    const y0 = mesh.position.y;
    sfx.flip();
    return tween(reducedMotion() ? 0 : duration, (p) => {
      pivot.rotation.y = THREE.MathUtils.lerp(a, b, p);
      mesh.position.y = y0 + Math.sin(p * Math.PI) * 0.15;
    });
  }

  function move(obj, to, duration = 0.4) {
    if (obj.userData?.card) sfx.slide(true);
    const s = obj.position.clone();
    const e = new THREE.Vector3(to[0], to[1] ?? s.y, to[2]);
    return tween(reducedMotion() ? 0 : duration, (p) => {
      obj.position.lerpVectors(s, e, p);
      obj.position.y += Math.sin(p * Math.PI) * 0.12;
    }, ease.inOutCubic);
  }

  function disposeCard(m) {
    scene.remove(m);
    m.userData.front.material.dispose();
    m.userData.back.material.dispose();
  }

  /** Masadaki kartları (ve eklenen nesneleri) krupiyeye doğru süpür. */
  async function clear({ duration = 0.4, to = [0, 0.02, -1.9] } = {}) {
    const list = [...cards];
    const ex = [...extras];
    cards.clear();
    extras.clear();
    clearTags();
    const dest = new THREE.Vector3(...to);
    const d = reducedMotion() ? 0 : duration * speedScale;
    if (list.length) sfx.sweep();
    await Promise.all(
      list.map((m, i) =>
        new Promise((r) => setTimeout(r, d ? i * 15 : 0)).then(() => {
          const s = m.position.clone();
          return tween(d, (p) => m.position.lerpVectors(s, dest, p), ease.inCubic);
        }),
      ),
    );
    list.forEach(disposeCard);
    ex.forEach((o) => scene.remove(o));
  }

  function remove(mesh) {
    cards.delete(mesh);
    disposeCard(mesh);
  }

  function highlight(mesh, on = true) {
    const m = mesh.userData.front?.material;
    if (!m) return;
    m.emissive = new THREE.Color(on ? 0x6a4a10 : 0x000000);
    m.needsUpdate = true;
  }

  function add(obj) {
    scene.add(obj);
    extras.add(obj);
    return obj;
  }

  // Fiş (y = yığındaki taban yüksekliği)
  const chip = (color = 'red', pos = [0, 0, 0]) => {
    sfx.chip();
    return makeChip(color, pos);
  };

  // --- 3D'ye bağlı HTML etiketler ------------------------------------------
  const tagLayer = document.createElement('div');
  tagLayer.className = 'tags';
  container.appendChild(tagLayer);
  const tags = new Set();
  const tmp = new THREE.Vector3();
  function tag(targetObj, html, { cls = '', offset = [0, 0.02, 0.56], align = 'center' } = {}) {
    const el = document.createElement('div');
    el.className = `tag ${cls}`;
    el.innerHTML = html;
    tagLayer.appendChild(el);
    const t = {
      el,
      target: targetObj,
      offset: new THREE.Vector3(...offset),
      shift: align === 'bottom' ? 'translate(-50%, -100%)' : 'translate(-50%, -50%)',
      set(h) { el.innerHTML = h; },
      remove() { el.remove(); tags.delete(t); },
    };
    tags.add(t);
    return t;
  }
  function clearTags() {
    for (const t of [...tags]) t.remove();
  }
  function updateTags() {
    const w = container.clientWidth, h = container.clientHeight;
    for (const t of tags) {
      if (t.target.isObject3D) t.target.getWorldPosition(tmp);
      else tmp.copy(t.target);
      tmp.add(t.offset).project(camera);
      t.el.style.visibility = tmp.z > 1 ? 'hidden' : '';
      t.el.style.transform = `translate(${((tmp.x + 1) / 2) * w}px, ${((1 - tmp.y) / 2) * h}px) ${t.shift}`;
    }
  }

  // --- Masandakiler paneli: hangi içki ve sigaralar masada, yerleri nerede ----------
  function buildViceUi() {
    const ITEMS = [['bira', 'Bira'], ['viski', 'Viski'], ['sigara', 'Sigara'], ['puro', 'Puro']];
    const wrap = document.createElement('div');
    wrap.className = 'vice-ui';
    wrap.innerHTML = `
      <button type="button" class="vice-ui__open" aria-expanded="false" aria-controls="vice-ui-panel">İçki · sigara</button>
      <div class="vice-ui__panel" id="vice-ui-panel" hidden>
        <p class="vice-ui__title">Masandakiler</p>
        <div class="vice-ui__chips">${ITEMS.map(([k, n]) => `<button type="button" data-item="${k}" aria-pressed="true">${n}</button>`).join('')}</div>
        <button type="button" class="vice-ui__move" aria-pressed="false">Yerlerini değiştir</button>
        <p class="vice-ui__hint" hidden>Eşyayı tutup masada sürükle. Bitince yine bu düğmeye bas.</p>
        <button type="button" class="vice-ui__reset">Varsayılan yerler</button>
      </div>`;
    document.body.appendChild(wrap);
    const open = wrap.querySelector('.vice-ui__open');
    const panel = wrap.querySelector('.vice-ui__panel');
    const move = wrap.querySelector('.vice-ui__move');
    const hint = wrap.querySelector('.vice-ui__hint');
    const setEdit = (on) => {
      viceEdit = on;
      move.setAttribute('aria-pressed', String(on));
      hint.hidden = !on;
      canvas.classList.toggle('is-arranging', on);
      if (!on) canvas.style.cursor = '';
    };
    open.addEventListener('click', () => {
      const show = panel.hidden;
      panel.hidden = !show;
      open.setAttribute('aria-expanded', String(show));
      if (!show) setEdit(false);
    });
    wrap.querySelectorAll('[data-item]').forEach((b) =>
      b.addEventListener('click', () => {
        const cur = { bira: true, viski: true, sigara: true, puro: true, ...settings.get('viceItems') };
        cur[b.dataset.item] = !cur[b.dataset.item];
        settings.set('viceItems', cur);
      }),
    );
    move.addEventListener('click', () => setEdit(!viceEdit));
    wrap.querySelector('.vice-ui__reset').addEventListener('click', () => {
      settings.set('viceLayout', null);
      vices.layout = null;
    });
    addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && viceEdit) setEdit(false);
    });
    const sync = () => {
      const on = settings.get('vices');
      wrap.hidden = !on;
      if (!on) setEdit(false);
      const cur = { bira: true, viski: true, sigara: true, puro: true, ...settings.get('viceItems') };
      wrap.querySelectorAll('[data-item]').forEach((b) => b.setAttribute('aria-pressed', String(!!cur[b.dataset.item])));
    };
    sync();
    return { sync };
  }
  // Taşıma: eşyayı masa düzleminde sürükle
  const tablePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const dragPoint = new THREE.Vector3();
  let dragging = null;
  const dragOffset = new THREE.Vector3();

  // --- Seçme (raycast) ------------------------------------------------------
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const pickables = new Map();
  let pickHandler = null;
  let hoverHandler = null;
  let cardPick = false;
  let hovered = null;
  function aim(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
  }
  let viceTag = null;
  function hitTest(e) {
    aim(e);
    const targets = [...pickables.keys(), ...(cardPick ? cards : [])];
    for (const h of ray.intersectObjects(targets, true)) {
      let o = h.object;
      while (o && !pickables.has(o) && !(cardPick && cards.has(o))) o = o.parent;
      if (o) return o;
    }
    return null;
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (!viceEdit) return;
    aim(e);
    const k = vices.pick(ray);
    if (!k) return;
    dragging = k;
    // Tutulan nokta ile eşyanın tabanı arasındaki fark korunur, eşya imlecin altına zıplamaz
    vices.moverObject(k).getWorldPosition(dragOffset);
    if (ray.ray.intersectPlane(tablePlane, dragPoint)) dragOffset.sub(dragPoint).setY(0);
    else dragOffset.set(0, 0, 0);
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = 'grabbing';
    e.preventDefault();
  });
  const endDrag = () => {
    if (!dragging) return;
    dragging = null;
    settings.set('viceLayout', vices.layout);
    canvas.style.cursor = 'grab';
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('pointermove', (e) => {
    aim(e);
    if (viceEdit) {
      if (viceTag) { viceTag.remove(); viceTag = null; }
      if (dragging) {
        if (ray.ray.intersectPlane(tablePlane, dragPoint)) {
          vices.moveTo(dragging, dragPoint.add(dragOffset));
        }
        return;
      }
      canvas.style.cursor = vices.pick(ray) ? 'grab' : '';
      return;
    }
    const v = vices.hit(ray);
    if (v) {
      if (viceTag?.id !== v) {
        viceTag?.remove();
        viceTag = tag(vices.objectOf(v), vices.items[v].name, { cls: 'tag--small', offset: vices.tagOffset(v) });
        viceTag.id = v;
      }
      canvas.style.cursor = 'pointer';
      return;
    }
    if (viceTag) { viceTag.remove(); viceTag = null; }
    const o = hitTest(e);
    if (o !== hovered) {
      hovered = o;
      hoverHandler?.(o, o ? pickables.get(o) ?? o.userData.card : null);
    }
    canvas.style.cursor = o && pickHandler ? 'pointer' : '';
  });
  canvas.addEventListener('pointerleave', () => {
    if (hovered) { hovered = null; hoverHandler?.(null, null); }
  });
  canvas.addEventListener('click', (e) => {
    if (viceEdit) return; // taşıma modunda tıklama hiçbir şeyi kullanmaz
    aim(e);
    const v = vices.hit(ray);
    if (v) {
      if (viceTag) { viceTag.remove(); viceTag = null; }
      vices.use(v);
      return;
    }
    const o = hitTest(e);
    if (o && pickHandler) pickHandler(o, pickables.get(o) ?? o.userData.card);
  });

  // --- Kamera ----------------------------------------------------------------
  function moveCamera({ pos, look }, duration = 0.9) {
    const p0 = camera.position.clone();
    const l0 = lookAt.clone();
    const p1 = new THREE.Vector3(...pos);
    const l1 = new THREE.Vector3(...look);
    return tween(reducedMotion() ? 0 : duration, (p) => {
      camera.position.lerpVectors(p0, p1, p);
      lookAt.lerpVectors(l0, l1, p);
      camera.lookAt(lookAt);
    }, ease.inOutCubic);
  }

  // --- Boyut -------------------------------------------------------------
  let onResize = () => {};
  const resize = () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    const px = pixelOn ? Math.max(1.5, h / (PIXEL_LINES[settings.get('pixelSize')] ?? 340)) : 1;
    const dpr = pixelOn ? 1 : Math.min(window.devicePixelRatio, 2);
    rt.setSize(Math.floor((w * dpr) / px), Math.floor((h * dpr) / px));
    if (!pixelOn) renderer.setPixelRatio(dpr), renderer.setSize(w, h, false);
    post.uniforms.res.value.set(rt.width, rt.height);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    onResize(w, h, camera);
  };
  new ResizeObserver(resize).observe(container);
  sfx.ambience(true);
  resize();

  let visible = true;
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(container);

  // --- Döngü -------------------------------------------------------------
  const updaters = new Set();
  const clock = new THREE.Clock();
  let elapsed = 0;
  let flickerT = 0;
  let lampLevel = 1; // girişte lamba sıfırdan yanar
  const calm = reducedMotion() || !settings.get('flicker');
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    elapsed += dt;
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
    for (const u of updaters) u(dt, elapsed);
    room.update(dt, elapsed);
    vices.update(dt, elapsed);

    // Lamba: hafif sallanma ve ara sıra titreme
    if (!calm) {
      lamp.rotation.z = Math.sin(elapsed * 0.7) * 0.025;
      lamp.position.x = Math.sin(elapsed * 0.7) * 0.05;
      if (flickerT > 0) flickerT -= dt;
      else if (Math.random() < 0.004) {
        flickerT = 0.05 + Math.random() * 0.18;
        sfx.flicker(flickerT);
      }
      const k = (flickerT > 0 ? 0.25 + Math.random() * 0.3 : 1) * lampLevel;
      spot.intensity = BASE_SPOT * k;
      bulbMat.color.setScalar(k).multiply(new THREE.Color(0xffd9a0));
      if (signMesh) {
        const on = Math.sin(elapsed * 13) > -0.97 || Math.random() > 0.5;
        signMesh.material.opacity = on ? 1 : 0.25;
        signMesh.userData.glow.intensity = on ? 3 : 0.6;
      }
    }
    if (calm) {
      spot.intensity = BASE_SPOT * lampLevel;
      bulbMat.color.setScalar(lampLevel).multiply(new THREE.Color(0xffd9a0));
    }
    spot.position.set(lamp.position.x, lamp.position.y - 0.15, lamp.position.z);
    // Kamera lambanın üstüne çıkarsa (dar ekranda dersler) gövde görüşü kapatmasın; ışık yanmaya devam eder
    lamp.visible = camera.position.y < lamp.position.y - 0.1;
    // Sis masadan itibaren başlasın: kamera uzaklaşınca (dar ekran) masa siste kaybolmasın
    const camDist = camera.position.distanceTo(lookAt);
    scene.fog.near = Math.max(5, camDist + 0.6);
    scene.fog.far = scene.fog.near + 8;

    if (!visible) return;
    updateTags();
    post.uniforms.time.value = Math.floor(elapsed * 12) / 12;
    post.uniforms.clockT.value = elapsed;
    post.uniforms.drunk.value = Math.min(1.4, vices.effects.buzz);
    post.uniforms.haze.value = vices.effects.haze;
    renderer.setRenderTarget(rt);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(postScene, postCam);
  });

  /** Lamba karanlıktan, birkaç kez titreyerek yanar (giriş ekranı için) */
  async function lampIntro(duration = 1.8) {
    if (reducedMotion()) return;
    lampLevel = 0;
    const steps = [[0.15, 0.5], [0.1, 0], [0.12, 0.7], [0.08, 0.1], [0.25, 0.85]];
    for (const [t, v] of steps) {
      lampLevel = v;
      if (v > 0.3) sfx.flicker(t);
      await new Promise((r) => setTimeout(r, t * 1000));
    }
    await tween(duration * 0.4, (p) => (lampLevel = 0.85 + 0.15 * p));
    lampLevel = 1;
  }
  /** Önemli anlarda kısa bir vurgu: kamera hafifçe yaklaşır, lamba parlar */
  function punch(strength = 1) {
    if (reducedMotion() || !settings.get('cinematic')) return;
    const base = camera.fov;
    tween(0.7, (p) => {
      const k = Math.sin(p * Math.PI);
      camera.fov = base * (1 - 0.06 * strength * k);
      camera.updateProjectionMatrix();
      lampLevel = 1 + 0.35 * strength * k;
    }).then(() => {
      camera.fov = base;
      camera.updateProjectionMatrix();
      lampLevel = 1;
    });
  }

  return {
    THREE,
    scene,
    lampIntro,
    punch,
    room,
    camera,
    renderer,
    lookAt,
    deal,
    flip,
    move,
    clear,
    remove,
    highlight,
    add,
    chip,
    tag,
    clearTags,
    tween,
    ease,
    moveCamera,
    makeCard: makeCardMesh,
    get cards() { return cards; },
    get cardCount() { return cards.size; },
    set speed(s) { speedScale = s; },
    set instant(on) { instant = on; },
    set onPick(fn) { pickHandler = fn; },
    set onHover(fn) { hoverHandler = fn; },
    set pickCards(on) { cardPick = on; },
    /** Programatik seçim (test ve klavye erişimi için) */
    pick(obj) { pickHandler?.(obj, pickables.get(obj) ?? obj.userData.card); },
    pickable(obj, data) { pickables.set(obj, data); },
    unpickable(obj) { pickables.delete(obj); },
    onUpdate: (fn) => updaters.add(fn),
    set onResize(fn) { onResize = fn; resize(); },
    wait: (s) => new Promise((r) => setTimeout(r, instant ? 0 : (reducedMotion() ? Math.min(s, 0.2) : s) * 1000)),
  };
}
