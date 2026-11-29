// Oyuncunun köşesi: bira, viski, sigara, puro ve çakmak. Tıklanınca birinci şahıstan kullanılır.
// Ölçüler kartlara göre gerçekçi (kart 0,63 birim = 6,3 cm, yani 1 birim ≈ 10 cm).
// İçki görüntüyü bir süre sallar, duman odayı bulandırır. Her kullanımdan sonra
// kumarhanelerle ilgili kısa bir gerçek gösterilir. Hepsi özgün, basit geometri.
import * as THREE from 'three';
import { sfx } from '../core/sfx.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const Y = V(0, 1, 0);
const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });
const ease = (p) => (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2);
const rand = (a, b) => a + Math.random() * (b - a);
const lathe = (pts, seg = 22) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
const cyl = (r, h, mat, seg = 12, y = h / 2) => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat);
  m.position.y = y;
  return m;
};
/** Gerçek boyutun biraz altı: masadaki kadraja sığsın ama kartların yanında doğal dursun */
const K = 0.85;

/** Kenarları yumuşak, yuvarlak bir duman zerresi dokusu */
let softTex = null;
function soft() {
  if (softTex) return softTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.45, 'rgba(255,255,255,0.45)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  softTex = new THREE.CanvasTexture(c);
  return softTex;
}
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  return t;
}
const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const ITEMS = {
  bira: {
    name: 'Bira',
    buzz: 0.22,
    facts: [
      'Kumarhaneler içkiyi neden bedava dağıtır? Bir iki bira bile dikkati ve hafızayı bulandırır; sayımı kaçıran oyuncudan kasa kazanır.',
      'Alkol risk algısını düşürür: kaybettikçe bahsi büyütmek, sarhoş oyuncunun en sık hatasıdır.',
      'Kart sayan profesyoneller masada içmez; içiyormuş gibi görünmek için bardağı elinde tutup hiç içmeyenler bile vardır.',
    ],
  },
  viski: {
    name: 'Viski',
    buzz: 0.4,
    facts: [
      'Sert içki gerçek sayımı hesaplamayı zorlaştırır: bölme işlemi ilk kaybolan beceridir.',
      'Kumarhanelerde saat ve pencere yoktur; içki de zamanı unutturur. Masaya oturmadan ne kadar kalacağına karar ver.',
      'Sarhoşken temel stratejiden sapmak kolaylaşır; küçük hatalar uzun vadede büyük kayıp demektir.',
    ],
  },
  sigara: {
    name: 'Sigara',
    haze: 0.35,
    facts: [
      'Dumanlı, loş salonlarda saatler geçer. Yorgunluk, sayım hatalarının bir numaralı sebebidir: mola ver.',
      '"Bir sigara içip geleyim" demek masadan kalkmak için iyi bir bahanedir: sayım kötüleşince masadan ayrılmak da bir stratejidir.',
      'Sigara molası verdiğinde sayımın sıfırlanmaz ama deste karışmış olabilir. Döndüğünde yeni desteye dikkat et.',
    ],
  },
  puro: {
    name: 'Puro',
    haze: 0.6,
    facts: [
      'Puro yavaş içilir. Acele etmeyen oyuncu da daha az hata yapar: kararını vermeden önce krupiyenin kartına bir kez daha bak.',
      'Büyük kazançtan sonra puro yakmak klişedir. Asıl kazanan, kazancını kasaya geri vermeden kalkandır.',
      'Göze batmak sayıcının düşmanıdır. Masada sakin, sıkıcı bir oyuncu gibi görünmek en iyi kamuflajdır.',
    ],
  },
  cakmak: { name: 'Çakmak', facts: [] },
};

// --- Modeller (yerel birim: 1 = 10 cm, kök grup K ile küçülür) -----------------------

const capMat = std(0xc9a54a, { metalness: 0.75, roughness: 0.35 });
const capTopMat = std(0x8a1c16, { metalness: 0.3, roughness: 0.5 });
/** Tırtıklı metal şişe kapağı */
function crownCap() {
  const g = new THREE.Group();
  const geo = new THREE.CylinderGeometry(0.132, 0.148, 0.065, 42, 1);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) >= 0) continue;
    const a = Math.atan2(p.getZ(i), p.getX(i));
    const k = Math.cos(a * 21) > 0 ? 1.07 : 0.97;
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  geo.computeVertexNormals();
  const skirt = new THREE.Mesh(geo, capMat);
  const top = new THREE.Mesh(new THREE.CircleGeometry(0.11, 20), capTopMat);
  top.rotation.x = -Math.PI / 2;
  top.position.y = 0.0335;
  g.add(skirt, top);
  return g;
}

const BOTTLE_LIP = 2.02;
function bottle() {
  const g = new THREE.Group();
  const glass = new THREE.MeshStandardMaterial({
    color: 0x4a2208, roughness: 0.1, metalness: 0.1, emissive: 0x2a1004, transparent: true, opacity: 0.6,
  });
  const body = new THREE.Mesh(lathe([
    [0, 0], [0.27, 0], [0.3, 0.04], [0.3, 1.05], [0.288, 1.18], [0.21, 1.36], [0.14, 1.52],
    [0.118, 1.68], [0.118, 1.92], [0.136, 1.95], [0.136, 2.0], [0.108, BOTTLE_LIP],
  ]), glass);
  // İçindeki bira (opak, cam onun üstünden görünür) ve köpük çizgisi
  const beerMat = std(0x9a5a10, { roughness: 0.3, emissive: 0x2a1402 });
  const beer = cyl(0.27, 1, beerMat, 20);
  const foam = cyl(0.272, 0.035, std(0xefe3c4, { roughness: 1 }), 20);
  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(0.304, 0.304, 0.52, 24, 1, true),
    std(0xffffff, {
      map: canvasTex(256, 64, (c, w, h) => {
        c.fillStyle = '#e3d3a6';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#7a1a14';
        c.fillRect(0, 18, w, 28);
        c.fillStyle = '#e8c45a';
        c.font = 'bold 20px monospace';
        c.textAlign = 'center';
        for (const x of [64, 192]) c.fillText('SON EL', x, 39);
        c.fillStyle = '#3a2a18';
        c.font = '10px monospace';
        for (const x of [64, 192]) c.fillText('LAGER · 33cl', x, 59);
      }),
    }),
  );
  label.position.y = 0.55;
  const foil = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.13, 0.22, 16, 1, true), std(0xc8a040, { metalness: 0.6, roughness: 0.35 }));
  foil.position.y = 1.8;
  g.add(beer, foam, body, label, foil);
  g.userData.setLevel = (v) => {
    // Gövde dolu kısım 0,04–1,25 arası; boyun dolu sayılmaz
    const h = Math.max(0.001, 1.21 * v);
    beer.scale.y = h;
    beer.position.y = 0.04 + h / 2;
    foam.position.y = 0.04 + h;
    foam.visible = v > 0.02;
  };
  g.userData.setLevel(1);
  return g;
}

const TUMBLER_RIM = 0.82;
function tumbler() {
  const g = new THREE.Group();
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xdfe8e4, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false,
  });
  // Kalın, ağır dipli kısa bardak
  const cup = new THREE.Mesh(lathe([
    [0, 0], [0.35, 0], [0.37, 0.02], [0.4, TUMBLER_RIM], [0.375, TUMBLER_RIM], [0.35, 0.16], [0, 0.16],
  ], 28), glassMat);
  cup.renderOrder = 2;
  const drink = new THREE.Mesh(new THREE.CylinderGeometry(0.368, 0.352, 1, 24), std(0xb0600f, { roughness: 0.1, emissive: 0x3a1600, transparent: true, opacity: 0.9 }));
  const iceMat = std(0xeef6f6, { roughness: 0.05, transparent: true, opacity: 0.55, emissive: 0x334044 });
  const ice = [0, 1].map((i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.22), iceMat);
    m.rotation.set(0.3 + i, 0.5 + i * 1.3, 0.2);
    m.userData.x = i ? -0.1 : 0.12;
    m.userData.z = i ? 0.08 : -0.06;
    return m;
  });
  g.add(drink, ...ice, cup);
  let lv = 1;
  g.userData.setLevel = (v) => {
    lv = v;
    const h = Math.max(0.001, 0.5 * v);
    drink.scale.y = h;
    drink.position.y = 0.16 + h / 2;
    drink.visible = v > 0.01;
    ice.forEach((m, i) => m.position.set(m.userData.x, 0.16 + Math.max(0.1, h - 0.04 - i * 0.03), m.userData.z));
  };
  g.userData.level = () => lv;
  g.userData.ice = ice;
  g.userData.setLevel(1);
  return g;
}

/** Sigara: filtre ucu grubun merkezinde (y=0), yanan uç +y'de */
const CIG_FILTER = 0.24;
const CIG_PAPER = 0.6;
function cigarette() {
  const g = new THREE.Group();
  const filt = cyl(0.042, CIG_FILTER, std(0xc4823e, { roughness: 0.9 }));
  const ring = cyl(0.0425, 0.012, std(0xd8b04a, { metalness: 0.6, roughness: 0.4 }), 12, CIG_FILTER);
  const paper = cyl(0.04, 1, std(0xf2eee4, { roughness: 0.85 }));
  const ash = cyl(0.038, 1, std(0x8c8782, { roughness: 1 }));
  const ember = cyl(0.041, 0.025, new THREE.MeshBasicMaterial({ color: 0xff5a1e, toneMapped: false }));
  g.add(filt, ring, paper, ash, ember);
  const u = { len: 1, ash: 0, lit: false, ember };
  u.tip = () => CIG_FILTER + CIG_PAPER * u.len + (u.lit ? u.ash : 0);
  u.sync = () => {
    const pl = CIG_PAPER * u.len;
    paper.scale.y = pl;
    paper.position.y = CIG_FILTER + pl / 2;
    ember.visible = u.lit;
    ember.position.y = CIG_FILTER + pl;
    ash.visible = u.lit && u.ash > 0.005;
    ash.scale.y = Math.max(0.001, u.ash);
    ash.position.y = CIG_FILTER + pl + u.ash / 2;
  };
  u.sync();
  g.userData = u;
  return g;
}
/** Küllükteki izmarit: filtre ve buruşmuş kısa bir kâğıt */
function butt() {
  const g = new THREE.Group();
  g.add(cyl(0.042, CIG_FILTER, std(0xb8783a, { roughness: 1 })));
  const p = cyl(0.038, 0.07, std(0x6e6862, { roughness: 1 }), 8, CIG_FILTER + 0.035);
  p.scale.x = 1.15;
  g.add(p);
  return g;
}

/** Sigara paketi (ayakta modellenir, masada yatırılır). Kapak arka üst kenardan menteşeli. */
const PACK = { w: 0.55, h: 0.88, d: 0.22, lid: 0.2 };
function pack() {
  const g = new THREE.Group();
  const red = std(0x7a1616, { roughness: 0.55 });
  const front = std(0xffffff, {
    roughness: 0.55,
    map: canvasTex(44, 56, (c, w, h) => {
      c.fillStyle = '#7a1616';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#efe6d2';
      c.beginPath();
      c.moveTo(0, 30);
      c.lineTo(w / 2, 20);
      c.lineTo(w, 30);
      c.lineTo(w, 40);
      c.lineTo(w / 2, 30);
      c.lineTo(0, 40);
      c.fill();
      c.fillStyle = '#e0b84e';
      c.font = 'bold 13px monospace';
      c.textAlign = 'center';
      c.fillText('21', w / 2, 16);
      c.fillStyle = '#efe6d2';
      c.font = '6px monospace';
      c.fillText('FİLTRELİ', w / 2, 51);
    }),
  });
  const bodyH = PACK.h - PACK.lid;
  const body = new THREE.Mesh(new THREE.BoxGeometry(PACK.w, bodyH, PACK.d), [red, red, red, red, front, red]);
  body.position.y = bodyH / 2;
  // İçerisi: gümüş folyo ve birkaç filtre ucu
  const foil = new THREE.Mesh(new THREE.BoxGeometry(PACK.w - 0.04, 0.05, PACK.d - 0.03), std(0xc8c8c0, { metalness: 0.8, roughness: 0.3 }));
  foil.position.y = bodyH + 0.0;
  const tips = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const t = cyl(0.042, 0.08, std(0xc4823e, { roughness: 0.9 }), 8, bodyH + 0.03);
    t.position.x = -0.18 + i * 0.09;
    t.position.z = i % 2 ? 0.03 : -0.03;
    tips.add(t);
  }
  const hinge = new THREE.Group();
  hinge.position.set(0, bodyH, -PACK.d / 2);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(PACK.w + 0.006, PACK.lid, PACK.d + 0.006), red);
  lid.position.set(0, PACK.lid / 2, PACK.d / 2);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(PACK.w + 0.01, 0.025, PACK.d + 0.01), std(0xd8b04a, { metalness: 0.5, roughness: 0.4 }));
  trim.position.set(0, 0.02, PACK.d / 2);
  hinge.add(lid, trim);
  g.add(body, foil, tips, hinge);
  g.userData.lid = hinge;
  return g;
}

/** Metal kapaklı çakmak; alev ucu FLAME_TIP yüksekliğinde */
const FLAME_TIP = 0.72;
function lighter() {
  const g = new THREE.Group();
  const chrome = std(0xb9bcc0, { metalness: 0.85, roughness: 0.28 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.13), chrome);
  body.position.y = 0.18;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.362, 0.03, 0.132), std(0x2b4a5a, { metalness: 0.5, roughness: 0.4 }));
  stripe.position.y = 0.28;
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.15, 0.1), std(0x8a8d90, { metalness: 0.8, roughness: 0.45 }));
  chimney.position.y = 0.435;
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 10), std(0x5a5a5a, { metalness: 0.7, roughness: 0.6 }));
  wheel.rotation.x = Math.PI / 2;
  wheel.position.set(0.1, 0.5, 0);
  const hinge = new THREE.Group();
  hinge.position.set(0.18, 0.36, 0);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.15, 0.13), chrome);
  lid.position.set(-0.18, 0.075, 0);
  hinge.add(lid);
  // Alev: dışta turuncu, içte mavimsi beyaz
  const flame = new THREE.Group();
  flame.position.y = 0.52;
  const outer = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.2, 10), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.85, toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  outer.position.y = 0.1;
  const inner = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.09, 8), new THREE.MeshBasicMaterial({ color: 0xbcd8ff, transparent: true, opacity: 0.9, toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  inner.position.y = 0.045;
  flame.add(outer, inner);
  flame.visible = false;
  g.add(body, stripe, chimney, wheel, hinge, flame);
  g.userData.lid = hinge;
  g.userData.flame = flame;
  return g;
}

/** Puro: ağız ucu y=0, yanan uç +y'de */
const CIGAR_L = 1.4;
function cigar() {
  const g = new THREE.Group();
  const leaf = std(0x5c391c, { roughness: 0.95 });
  const body = new THREE.Mesh(lathe([[0, 0], [0.05, 0.008], [0.078, 0.04], [0.09, 0.11], [0.093, 0.5], [0.093, 1]], 14), leaf);
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(0.097, 0.097, 0.11, 16, 1, true),
    std(0xffffff, {
      metalness: 0.4,
      roughness: 0.4,
      map: canvasTex(64, 16, (c, w, h) => {
        c.fillStyle = '#b8902c';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#7a1a14';
        c.fillRect(0, 4, w, 8);
        c.fillStyle = '#e8c45a';
        for (let x = 4; x < w; x += 16) c.fillRect(x, 6, 6, 4);
      }),
    }),
  );
  band.position.y = 0.24;
  const ash = cyl(0.09, 1, std(0x9a958e, { roughness: 1 }), 12);
  const ember = cyl(0.094, 0.02, new THREE.MeshBasicMaterial({ color: 0xff4a14, toneMapped: false }), 14);
  g.add(body, band, ash, ember);
  const u = { len: 1, ash: 0, lit: 0, ember };
  u.tip = () => CIGAR_L * u.len + (u.lit > 0 ? u.ash : 0);
  u.sync = () => {
    const l = CIGAR_L * u.len;
    body.scale.y = l;
    ember.visible = u.lit > 0;
    ember.position.y = l;
    ash.visible = u.lit > 0 && u.ash > 0.005;
    ash.scale.y = Math.max(0.001, u.ash);
    ash.position.y = l + u.ash / 2;
  };
  u.sync();
  g.userData = u;
  return g;
}

/** Füme camdan küllük */
const ASH_RIM = 0.19;
function ashtray() {
  const g = new THREE.Group();
  const bowl = new THREE.Mesh(lathe([
    [0, 0], [0.48, 0], [0.55, 0.03], [0.58, 0.15], [0.56, ASH_RIM], [0.5, ASH_RIM], [0.44, 0.07], [0, 0.07],
  ], 28), std(0x4a3e36, { roughness: 0.15, metalness: 0.35, transparent: true, opacity: 0.88 }));
  const dust = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), std(0x55504a, { roughness: 1 }));
  dust.rotation.x = -Math.PI / 2;
  dust.position.y = 0.072;
  // Kenardaki iki sigara yuvası
  for (const a of [0.5, Math.PI + 0.5]) {
    const n = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.1), std(0x2a2420, { roughness: 0.4 }));
    n.position.set(Math.cos(a) * 0.53, ASH_RIM - 0.01, Math.sin(a) * 0.53);
    n.rotation.y = -a;
    g.add(n);
  }
  g.add(bowl, dust);
  return g;
}

/** Yumuşak noktalardan, yaşı olan basit bir parçacık havuzu */
function particles(scene, n, color, size) {
  const pos = new Float32Array(n * 3);
  const vel = new Float32Array(n * 3);
  const age = new Float32Array(n).fill(1);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color, size, map: soft(), transparent: true, opacity: 0, depthWrite: false });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  scene.add(pts);
  let next = 0;
  return {
    mat,
    spawn(p, v) {
      const i = next;
      next = (next + 1) % n;
      pos.set([p.x, p.y, p.z], i * 3);
      vel.set([v.x, v.y, v.z], i * 3);
      age[i] = 0;
    },
    /** life: ömür (sn), lift: yukarı sürüklenme, drag: yavaşlama */
    update(dt, { life = 1, lift = 0, drag = 0, gravity = 0, maxOpacity = 0.3 }) {
      let alive = 0;
      for (let i = 0; i < n; i++) {
        if (age[i] >= 1) {
          pos[i * 3 + 1] = -99;
          continue;
        }
        alive++;
        age[i] += dt / life;
        const k = Math.max(0, 1 - drag * dt);
        vel[i * 3] *= k;
        vel[i * 3 + 2] *= k;
        vel[i * 3 + 1] = vel[i * 3 + 1] * k + (lift - gravity) * dt;
        pos[i * 3] += vel[i * 3] * dt;
        pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
        pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      }
      geo.attributes.position.needsUpdate = true;
      mat.opacity = alive ? maxOpacity : 0;
      return alive;
    },
    clear() {
      age.fill(1);
      mat.opacity = 0;
    },
  };
}

/**
 * @param {{ scene: THREE.Scene, camera: THREE.Camera, at?: number[] }} o
 */
export function addVices({ scene, camera, at = [2.45, 0, 0.95] }) {
  const root = new THREE.Group();
  root.position.set(...at);
  root.scale.setScalar(K);
  scene.add(root);
  // Köşeyi lambanın dışında da görünür kılan sıcak, loş bir ışık
  const glowLight = new THREE.PointLight(0xffb066, 2.6, 4.2, 1.5);
  glowLight.position.set(-0.2, 2.6, 1.2);
  root.add(glowLight);
  // Çakmak yanınca yüzü ve masayı turuncuya boyayan ışık
  const flameLight = new THREE.PointLight(0xff9a3a, 0, 3, 1.6);
  root.add(flameLight);
  // Elde tutulan nesneler karanlıkta kalmasın: kameranın hemen önünde, yalnızca eylem sırasında yanan yumuşak ışık
  const faceLight = new THREE.PointLight(0xffc890, 0, 2.2, 1.4);
  scene.add(faceLight);

  // --- Masadaki yerleşim (kökün yerel koordinatlarında) ---
  const beer = bottle();
  beer.position.set(-0.8, 0, -1.15);
  beer.rotation.y = 0.5;
  let cap = crownCap();
  cap.position.y = BOTTLE_LIP + 0.01;
  beer.add(cap);
  const whisky = tumbler();
  whisky.position.set(-0.45, 0, -0.55);
  const tray = ashtray();
  const ASH = V(0.25, 0, 0.45); // küllüğün yeri (taşınabilir)
  tray.position.copy(ASH);
  const smokes = pack();
  smokes.position.set(-0.95, PACK.d / 2, 0.55);
  smokes.rotation.set(-Math.PI / 2, 0, 0.35);
  const zippo = lighter();
  zippo.position.set(-0.35, 0, 1.0);
  zippo.rotation.y = -0.4;
  const stogie = cigar();
  const cig = cigarette();
  cig.visible = false;
  root.add(beer, whisky, tray, smokes, zippo, stogie, cig);

  // Küllükteki yuvalar: sigara ve puro kenara yaslanır, yanan uç küllüğün üstünde
  function ashRest(kind) {
    const a = kind === 'cig' ? 0.5 : Math.PI + 0.5;
    const dir = V(Math.cos(a), 0, Math.sin(a));
    const reach = kind === 'cig' ? 0.8 : 1.0;
    const pos = ASH.clone().addScaledVector(dir, reach);
    pos.y = ASH_RIM + (kind === 'cig' ? 0.07 : 0.11);
    const axis = dir.clone().negate().setY(-0.1).normalize();
    return { pos, quat: new THREE.Quaternion().setFromUnitVectors(Y, axis) };
  }
  const homes = new Map();
  const setHome = (o, pose = { pos: o.position.clone(), quat: o.quaternion.clone() }) => homes.set(o, pose);
  [beer, whisky, smokes, zippo].forEach((o) => setHome(o));
  setHome(stogie, ashRest('cigar'));
  stogie.position.copy(homes.get(stogie).pos);
  stogie.quaternion.copy(homes.get(stogie).quat);

  // Küçük nesnelere kolay tıklansın diye görünmez, daha büyük tıklama alanları
  const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });
  const hitBox = (obj, w, h, d, y) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hitMat);
    m.position.y = y;
    obj.add(m);
  };
  hitBox(beer, 0.8, 2.15, 0.8, 1.05);
  hitBox(whisky, 0.95, 0.95, 0.95, 0.45);
  hitBox(smokes, 0.75, 1.0, 0.45, 0.45);
  hitBox(zippo, 0.55, 0.7, 0.35, 0.3);
  hitBox(stogie, 0.35, 1.55, 0.35, 0.7);
  hitBox(cig, 0.25, 0.95, 0.25, 0.45);

  const objects = { bira: beer, viski: whisky, sigara: smokes, puro: stogie, cakmak: zippo };
  const ids = new Map(Object.entries(objects).map(([k, o]) => [o, k]));
  ids.set(cig, 'sigara');
  const TAG_Y = { bira: 2.3, viski: 1.05, sigara: 0.5, puro: 0.45, cakmak: 0.8 };

  // --- Duman, köpük, kıvılcım ---
  const puff = particles(scene, 60, 0x9a948b, 0.06);
  let puffOpacity = 0;
  const trailCig = particles(scene, 18, 0x7f7972, 0.028);
  const trailCigar = particles(scene, 22, 0x77716a, 0.036);
  const fizz = particles(scene, 40, 0xf4efe2, 0.03);
  let fizzT = 0;
  const tmp = new THREE.Vector3();
  const tmp2 = new THREE.Vector3();

  // Kamera eksenleri
  const fwd = new THREE.Vector3();
  const upV = new THREE.Vector3();
  const rightV = new THREE.Vector3();
  function axes() {
    camera.getWorldDirection(fwd);
    upV.set(0, 1, 0).applyQuaternion(camera.quaternion);
    rightV.set(1, 0, 0).applyQuaternion(camera.quaternion);
  }
  function camPoint(f, d, r) {
    axes();
    return camera.position.clone().addScaledVector(fwd, f).addScaledVector(upV, -d).addScaledVector(rightV, r);
  }

  /** Ağızdan masaya doğru üflenen bulut */
  function exhale(strength) {
    const o = camPoint(0.4, 0.07, 0);
    const n = Math.round(22 + strength * 34);
    for (let i = 0; i < n; i++) {
      const s = 0.45 + Math.random() * 0.6;
      tmp.copy(o).add(V(rand(-0.02, 0.02), rand(-0.02, 0.02), rand(-0.02, 0.02)));
      tmp2.copy(fwd).multiplyScalar(s).add(V(rand(-0.17, 0.17), 0.06 + Math.random() * 0.14, rand(-0.17, 0.17)));
      puff.spawn(tmp, tmp2);
    }
    puff.mat.size = 0.05 + strength * 0.035;
    puffOpacity = 0.3 + strength * 0.08;
    sfx.exhale();
  }

  // --- Pozlar ---------------------------------------------------------------
  const qa = new THREE.Quaternion();
  const qb = new THREE.Quaternion();
  /**
   * Kameraya göre bir duruş: f ileri, d aşağı, r sağ (dünya birimi).
   * tilt: kameranın x ekseninde eğim (+ üst ucu bize doğru), yaw: kameranın y ekseninde,
   * spin: nesnenin kendi ekseni etrafında, pivot: nesnenin o noktaya oturan yüksekliği.
   */
  function pose(f, d, r, { tilt = 0, yaw = 0, spin = 0, pivot = 0 } = {}) {
    const q = camera.quaternion.clone()
      .multiply(qa.setFromAxisAngle(Y, yaw))
      .multiply(qb.setFromAxisAngle(V(1, 0, 0), tilt))
      .multiply(qa.setFromAxisAngle(Y, spin));
    const p = camPoint(f, d, r).sub(V(0, pivot * K, 0).applyQuaternion(q));
    root.worldToLocal(p);
    return { pos: p, quat: q };
  }
  const cam = (...a) => () => pose(...a);
  const home = (o) => () => homes.get(o);
  const still = (o) => {
    const p = { pos: o.position.clone(), quat: o.quaternion.clone() };
    return () => p;
  };
  /** Paketin içinden çıkan sigara (paketin yerel ekseninde) */
  const inPack = (y) => () => {
    const p = smokes.localToWorld(V(0.13, y, 0));
    root.worldToLocal(p);
    return { pos: p, quat: smokes.quaternion.clone() };
  };
  /** Çakmağı, alevin ucu verilen nesnenin yanan ucunun hemen altında kalacak şekilde tut */
  const flameAt = (obj) => () => {
    axes();
    const q = camera.quaternion.clone();
    const tip = obj.localToWorld(V(0, obj.userData.tip(), 0));
    tip.addScaledVector(upV, -0.012);
    tip.sub(V(0, FLAME_TIP * K, 0).applyQuaternion(q));
    root.worldToLocal(tip);
    return { pos: tip, quat: q };
  };

  // Ağızdaki duruşlar ve dinlenme duruşları
  const MOUTH_CIG = cam(0.42, 0.08, 0.06, { tilt: -1.5, yaw: -0.42 });
  const MOUTH_CIGAR = cam(0.42, 0.09, 0.0, { tilt: -1.45, yaw: 0.45 });
  const SIDE_CIG = cam(1.6, 0.85, 0.75, { tilt: -1.45, yaw: -0.7, pivot: 0.35 });
  const SIDE_CIGAR = cam(1.9, 0.9, 0.85, { tilt: -1.4, yaw: -0.8, pivot: 0.6 });

  // --- Eylem motoru: her adımda bir ya da birkaç nesne hedef duruşa kayar ---
  const state = { buzz: 0, haze: 0 };
  let anim = null;
  const sips = { bira: 0, viski: 0 };
  let beerOpen = false;
  const factIdx = { bira: 0, viski: 0, sigara: 0, puro: 0 };
  let onFact = null;
  let flame = 0; // çakmak alevi (0–1)
  let glowCig = 0;
  let glowCigar = 0;
  let cigInTray = false;
  const caps = []; // masaya düşen kapaklar
  const butts = []; // küllükteki izmaritler

  function applyTw(a, raw) {
    const p = ease(raw);
    for (const w of a.tw) {
      const t = w.to(raw);
      w.o.position.lerpVectors(w.from.pos, t.pos, p);
      w.o.quaternion.slerpQuaternions(w.from.quat, t.quat, p);
    }
  }
  function step(dt) {
    const a = anim;
    if (!a) return;
    a.t += dt;
    while (a.i < 0 || a.t >= a.d) {
      if (a.i >= 0) {
        const s = a.steps[a.i];
        applyTw(a, 1);
        s.during?.(1);
        s.end?.();
        a.t = Math.max(0, a.t - a.d);
      } else a.t = 0;
      a.i++;
      if (a.i >= a.steps.length) {
        anim = null;
        finish(a.id);
        return;
      }
      const s = a.steps[a.i];
      a.d = s.d;
      s.start?.();
      a.tw = (s.tw || []).map(([o, to]) => ({ o, to, from: { pos: o.position.clone(), quat: o.quaternion.clone() } }));
    }
    const raw = Math.min(1, a.t / a.d);
    applyTw(a, raw);
    a.steps[a.i].during?.(raw);
  }

  // --- Bira ---
  function popCap() {
    root.attach(cap);
    // Kapak yukarı fırlar, dönerek masaya, şişenin önüne düşer
    const land = homes.get(beer).pos.clone().add(V(rand(-0.75, -0.2), 0, rand(0.35, 0.7)));
    const T = 0.85;
    const g = 16;
    const v = V((land.x - cap.position.x) / T, (0.033 - cap.position.y + 0.5 * g * T * T) / T, (land.z - cap.position.z) / T);
    const w = V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize();
    caps.push({ m: cap, v, w, spin: 16, g, n: 0, rest: false });
    if (caps.length > 3) root.remove(caps.shift().m);
    cap = null;
    beerOpen = true;
    fizzT = 0.9;
    sfx.pop();
  }
  function newBottle() {
    beer.userData.setLevel(1);
    cap = crownCap();
    cap.position.y = BOTTLE_LIP + 0.01;
    beer.add(cap);
    beerOpen = false;
  }
  function beerSteps() {
    const LIFT = (raw = 0, shake = 0) => pose(3.0, 0.5, 0.55, { pivot: 1.0, tilt: 0.1 + Math.sin(raw * 50) * shake, yaw: 0.3 });
    const s = [{ d: 0.65, tw: [[beer, () => LIFT()]] }];
    if (!beerOpen) {
      // Kısa bir kıpırtı, sonra "pıt"
      s.push({ d: 0.4, tw: [[beer, (raw) => LIFT(raw, 0.035 * raw)]] });
      s.push({ d: 0.65, start: popCap, tw: [[beer, (raw) => LIFT(raw, 0.02 * (1 - raw))]] });
    }
    let lv0 = 1;
    const mouth = (tilt) => cam(0.55, 0.42, 0.06, { pivot: BOTTLE_LIP, tilt });
    s.push({ d: 0.55, tw: [[beer, mouth(1.75)]], start: () => (lv0 = 1 - sips.bira / 4) });
    s.push({ d: 1.25, tw: [[beer, mouth(1.98)]], start: () => sfx.sip(), during: (p) => beer.userData.setLevel(lv0 - 0.25 * p) });
    s.push({ d: 0.5, tw: [[beer, () => LIFT()]] });
    s.push({ d: 0.6, tw: [[beer, home(beer)]], end: () => sfx.glass() });
    if (sips.bira === 3) {
      // Boş şişe kenara, yenisi gelir
      s.push({ d: 0.5, tw: [[beer, () => ({ pos: homes.get(beer).pos.clone().add(V(2.2, 0, 0.4)), quat: homes.get(beer).quat })]] });
      s.push({ d: 0, start: newBottle });
      s.push({ d: 0.6, tw: [[beer, home(beer)]], end: () => sfx.glass() });
    }
    return s;
  }

  // --- Viski ---
  function whiskySteps() {
    const LIFT = cam(2.6, 0.42, 0.45, { pivot: 0.4 });
    const ice = whisky.userData.ice;
    let lv0 = 1;
    const s = [
      { d: 0.6, tw: [[whisky, LIFT]] },
      {
        // Bardağı çevir, buzlar şıngırdasın
        d: 1.1,
        start: () => sfx.ice(),
        tw: [[whisky, (raw) => {
          const a = raw * Math.PI * 4;
          return pose(2.6, 0.42 + Math.sin(a) * 0.05, 0.45 + Math.cos(a) * 0.05 - 0.05, { pivot: 0.4, tilt: Math.sin(a) * 0.06 });
        }]],
        during: (p) => ice.forEach((m, i) => (m.rotation.y += (i ? -0.08 : 0.1) * Math.sin(p * Math.PI))),
      },
      { d: 0.55, tw: [[whisky, cam(0.5, 0.42, 0.04, { pivot: TUMBLER_RIM, tilt: 1.15 })]], start: () => (lv0 = whisky.userData.level()) },
      {
        d: 1.1,
        tw: [[whisky, cam(0.5, 0.4, 0.04, { pivot: TUMBLER_RIM, tilt: 1.4 })]],
        start: () => sfx.sip(),
        during: (p) => whisky.userData.setLevel(Math.max(0, lv0 - p / 3)),
      },
      { d: 0.5, tw: [[whisky, LIFT]] },
      { d: 0.6, tw: [[whisky, home(whisky)]], end: () => sfx.glass() },
    ];
    if (sips.viski === 2) {
      // Garson bardağı tazeler
      s.push({ d: 1.3, start: () => sfx.ice(), during: (p) => whisky.userData.setLevel(ease(p)) });
    }
    return s;
  }

  // --- Çakmakla yakma (sigara ve puro ortak) ---
  function lightSteps(target, holdPose, onLit) {
    let lit = false;
    const lid = zippo.userData.lid;
    return [
      { d: 0.5, tw: [[zippo, flameAt(target)], [target, holdPose]] },
      { d: 0.22, start: () => sfx.zippo(true), during: (p) => (lid.rotation.z = -2.4 * ease(p)), tw: [[zippo, flameAt(target)], [target, holdPose]] },
      {
        d: 1.0,
        start: () => {
          sfx.lighter();
          flame = 1;
        },
        during: (p) => {
          if (p > 0.5 && !lit) {
            lit = true;
            onLit();
          }
        },
        tw: [[zippo, flameAt(target)], [target, holdPose]],
      },
      {
        d: 0.22,
        start: () => {
          flame = 0;
          sfx.zippo(false);
        },
        during: (p) => (lid.rotation.z = -2.4 * (1 - ease(p))),
        tw: [[zippo, flameAt(target)], [target, holdPose]],
      },
      { d: 0.5, tw: [[zippo, home(zippo)], [target, holdPose]] },
    ];
  }

  // --- Sigara ---
  const cu = cig.userData;
  function stubSteps() {
    // Yanan ucu küllüğün dibine bastırıp hafifçe çevir
    const spot = ASH.clone().add(V(rand(-0.15, 0.15), 0.075, rand(-0.15, 0.15)));
    const axis = V(0.35, -1, 0.2).normalize();
    const press = (lift, twist) => () => ({
      pos: spot.clone().addScaledVector(axis, -cu.tip()).add(V(0, lift, 0)),
      quat: new THREE.Quaternion().setFromUnitVectors(Y, axis).multiply(qa.setFromAxisAngle(Y, twist)),
    });
    return [
      { d: 0.35, tw: [[cig, press(0.12, 0)]] },
      { d: 0.4, start: () => sfx.stub(), tw: [[cig, press(-0.02, 1.2)]], end: () => buryCig(spot) },
    ];
  }
  /** Sigarayı küllükte izmarite çevir */
  function buryCig(at) {
    const b = butt();
    const p = at ?? ASH.clone().add(V(rand(-0.22, 0.22), 0, rand(-0.22, 0.22)));
    b.position.set(p.x, 0.115, p.z);
    b.quaternion.setFromUnitVectors(Y, V(Math.cos(rand(0, 6.3)), 0.12, Math.sin(rand(0, 6.3))).normalize());
    root.add(b);
    butts.push(b);
    if (butts.length > 4) root.remove(butts.shift());
    cig.visible = false;
    cu.lit = false;
    cu.len = 1;
    cu.ash = 0;
    cu.sync();
    cigInTray = false;
  }
  function cigSteps() {
    const s = [];
    if (!cigInTray) {
      const lid = smokes.userData.lid;
      const PACK_UP = cam(2.2, 0.42, 0.4, { pivot: 0.44, tilt: 0.2, yaw: 0.25 });
      s.push(
        { d: 0.6, tw: [[smokes, PACK_UP]] },
        { d: 0.3, start: () => sfx.flip(), during: (p) => (lid.rotation.x = -2.0 * ease(p)), tw: [[smokes, PACK_UP]] },
        {
          d: 0.45,
          start: () => {
            cu.len = 1;
            cu.ash = 0;
            cu.lit = false;
            cu.sync();
            const p = inPack(0)();
            cig.position.copy(p.pos);
            cig.quaternion.copy(p.quat);
            cig.visible = true;
          },
          tw: [[smokes, PACK_UP], [cig, inPack(0.45)]],
        },
        { d: 0.6, tw: [[cig, MOUTH_CIG], [smokes, PACK_UP]] },
        { d: 0.5, during: (p) => (lid.rotation.x = -2.0 * (1 - ease(p))), tw: [[smokes, home(smokes)], [cig, MOUTH_CIG]], end: () => sfx.slide(true) },
        ...lightSteps(cig, MOUTH_CIG, () => {
          cu.lit = true;
          cu.sync();
          glowCig = 1;
        }),
      );
    } else {
      // Küllükten al: önce külünü silkele
      const rest = ashRest('cig');
      const tap = (dy) => () => ({ pos: rest.pos.clone().add(V(0, dy, 0)), quat: rest.quat });
      s.push(
        { d: 0.18, tw: [[cig, tap(0.12)]] },
        { d: 0.12, tw: [[cig, tap(0.02)]], end: () => { cu.ash = 0; cu.sync(); sfx.stub(); } },
        { d: 0.6, tw: [[cig, MOUTH_CIG]] },
      );
    }
    s.push(
      {
        d: 1.3,
        tw: [[cig, MOUTH_CIG]],
        during: (p) => (glowCig = Math.sin(p * Math.PI)),
        end: () => {
          cu.len = Math.max(0.15, cu.len - 0.17);
          cu.ash = Math.min(0.12, cu.ash + 0.05);
          cu.sync();
        },
      },
      { d: 0.8, tw: [[cig, SIDE_CIG]], start: () => exhale(0.45) },
    );
    if (cu.len - 0.17 < 0.42) s.push(...stubSteps());
    else s.push({ d: 0.6, tw: [[cig, () => ashRest('cig')]], end: () => { cigInTray = true; sfx.stub(); } });
    return s;
  }

  // --- Puro ---
  const pu = stogie.userData;
  function cigarSteps() {
    const s = [];
    if (pu.lit <= 0) {
      // Puro yatay tutulur, çakmak altında kendi ekseninde döndürülerek ısıtılır
      const TOAST = (raw = 0) => pose(1.7, 0.16, -0.1, { tilt: -Math.PI / 2, yaw: -1.25, pivot: 0.7, spin: raw * Math.PI * 2 });
      s.push({ d: 0.7, tw: [[stogie, () => TOAST()]] });
      const light = lightSteps(stogie, () => TOAST(), () => {
        pu.lit = 90;
        pu.sync();
        glowCigar = 1;
      });
      light[2].d = 1.8; // puro daha uzun ısıtılır
      light[2].tw[1][1] = (raw) => TOAST(raw);
      light[3].tw[1][1] = () => TOAST(1);
      light[4].tw[1][1] = () => TOAST(1);
      s.push(...light);
    }
    s.push(
      { d: 0.6, tw: [[stogie, MOUTH_CIGAR]] },
      // İki kısa çekim, sonra uzun bir nefes
      { d: 0.55, tw: [[stogie, MOUTH_CIGAR]], during: (p) => (glowCigar = Math.sin(p * Math.PI)) },
      { d: 0.55, tw: [[stogie, MOUTH_CIGAR]], during: (p) => (glowCigar = Math.sin(p * Math.PI)), start: () => exhale(0.12) },
      {
        d: 1.0,
        tw: [[stogie, MOUTH_CIGAR]],
        during: (p) => (glowCigar = Math.sin(p * Math.PI)),
        end: () => {
          pu.len = Math.max(0.3, pu.len - 0.06);
          pu.ash = Math.min(0.22, pu.ash + 0.05);
          pu.lit = 90;
          pu.sync();
        },
      },
      { d: 0.9, tw: [[stogie, SIDE_CIGAR]], start: () => exhale(1) },
      { d: 0.7, tw: [[stogie, home(stogie)]], end: () => sfx.slide(true) },
    );
    if (pu.len - 0.06 < 0.45) {
      // Bitti: küllükte söndür, yerine yenisi
      s.push(
        { d: 0.4, start: () => sfx.stub(), end: () => { pu.lit = 0; pu.len = 1; pu.ash = 0; pu.sync(); } },
      );
    }
    return s;
  }

  // --- Çakmakla oynamak ---
  function zippoSteps() {
    const lid = zippo.userData.lid;
    const UP = cam(1.6, 0.3, 0.3, { pivot: 0.3, yaw: -0.35 });
    return [
      { d: 0.5, tw: [[zippo, UP]] },
      { d: 0.22, start: () => sfx.zippo(true), during: (p) => (lid.rotation.z = -2.4 * ease(p)), tw: [[zippo, UP]] },
      { d: 1.4, start: () => { sfx.lighter(); flame = 1; }, tw: [[zippo, UP]] },
      { d: 0.22, start: () => { flame = 0; sfx.zippo(false); }, during: (p) => (lid.rotation.z = -2.4 * (1 - ease(p))), tw: [[zippo, UP]] },
      { d: 0.5, tw: [[zippo, home(zippo)]], end: () => sfx.glass() },
    ];
  }

  function use(id) {
    if (anim || !root.visible) return false;
    const steps = { bira: beerSteps, viski: whiskySteps, sigara: cigSteps, puro: cigarSteps, cakmak: zippoSteps }[id]?.();
    if (!steps) return false;
    anim = { id, steps, i: -1, t: 0, d: 0, tw: [] };
    return true;
  }

  function finish(id) {
    const it = ITEMS[id];
    if (it.buzz) {
      state.buzz = Math.min(1.6, state.buzz + it.buzz);
      sips[id] = (sips[id] + 1) % (id === 'bira' ? 4 : 3);
    }
    if (it.haze) state.haze = Math.min(1, state.haze + it.haze);
    if (!it.facts.length) return;
    const fact = it.facts[factIdx[id] % it.facts.length];
    factIdx[id]++;
    onFact?.(it.name, fact);
  }

  // --- Kare döngüsü ---
  const lip = new THREE.Vector3();
  function update(dt, elapsed) {
    if (!root.visible) {
      state.buzz = state.haze = 0;
      return;
    }
    step(dt);
    faceLight.intensity += ((anim ? 1.4 : 0) - faceLight.intensity) * Math.min(1, dt * 4);
    if (faceLight.intensity > 0.01) faceLight.position.copy(camPoint(0.2, -0.25, 0.3));
    state.buzz = Math.max(0, state.buzz - dt * 0.012);
    state.haze = Math.max(0, state.haze - dt * 0.018);

    // Düşen kapaklar: zıplar, döner, sonra yatar
    for (const c of caps) {
      if (c.rest) continue;
      c.v.y -= c.g * dt;
      c.m.position.addScaledVector(c.v, dt);
      c.m.rotateOnAxis(c.w, c.spin * dt);
      if (c.m.position.y <= 0.033) {
        c.m.position.y = 0.033;
        if (c.n < 2 && Math.abs(c.v.y) > 1.2) {
          sfx.capTink(c.n);
          c.n++;
          c.v.y = -c.v.y * 0.35;
          c.v.x *= 0.5;
          c.v.z *= 0.5;
          c.spin *= 0.5;
        } else {
          sfx.capTink(2);
          c.rest = true;
          c.m.quaternion.setFromAxisAngle(V(1, 0, 0), Math.PI).premultiply(qa.setFromAxisAngle(Y, rand(0, 6.3)));
        }
      }
    }

    // Açılan şişeden köpük ve gaz
    if (fizzT > 0) {
      fizzT -= dt;
      beer.localToWorld(lip.set(0, BOTTLE_LIP, 0));
      for (let i = 0; i < 2; i++) {
        tmp2.set(rand(-0.15, 0.15), rand(0.3, 0.8), rand(-0.15, 0.15));
        fizz.spawn(lip, tmp2);
      }
    }
    fizz.update(dt, { life: 0.7, lift: 0.2, drag: 2, maxOpacity: 0.5 });

    // Çakmak alevi ve ışığı
    const fl = zippo.userData.flame;
    fl.visible = flame > 0;
    if (flame > 0) {
      const f = 0.85 + Math.sin(elapsed * 31) * 0.08 + Math.sin(elapsed * 17) * 0.07;
      fl.scale.set(1 + Math.sin(elapsed * 23) * 0.06, f, 1);
      fl.getWorldPosition(tmp);
      root.worldToLocal(tmp);
      flameLight.position.copy(tmp);
      flameLight.intensity = 2.4 * f;
    } else flameLight.intensity = 0;

    // Közler
    const flick = 0.85 + Math.sin(elapsed * 9) * 0.08;
    if (!anim || anim.id !== 'sigara') glowCig = 0;
    if (!anim || anim.id !== 'puro') glowCigar = 0;
    cu.ember.material.color.setRGB(flick + glowCig * 0.15, 0.28 + glowCig * 0.4, 0.08 + glowCig * 0.15);
    cu.ember.scale.set(1 + glowCig * 0.15, 1 + glowCig * 1.5, 1 + glowCig * 0.15);
    pu.ember.material.color.setRGB(flick + glowCigar * 0.15, 0.24 + glowCigar * 0.35, 0.06 + glowCigar * 0.12);
    pu.ember.scale.set(1, 1 + glowCigar * 1.5, 1);

    // Küllükte bekleyen sigara yavaş yavaş yanar; biterse kendiliğinden söner
    if (cigInTray && !anim) {
      cu.len -= dt * 0.004;
      cu.ash = Math.min(0.3, cu.ash + dt * 0.003);
      cu.sync();
      if (cu.len < 0.3) {
        buryCig(ashRest('cig').pos.clone().lerp(ASH, 0.6));
        sfx.stub();
      }
    }
    if (pu.lit > 0 && (!anim || anim.id !== 'puro')) {
      pu.lit = Math.max(0, pu.lit - dt);
      pu.ash = Math.min(0.35, pu.ash + dt * 0.0015);
      if (pu.lit === 0) pu.ash = 0;
      pu.sync();
    }

    // Yanan uçlardan yükselen ince duman
    const trail = (sys, on, obj, life, rate) => {
      if (on) {
        sys.acc = (sys.acc ?? 0) + dt * rate;
        obj.localToWorld(tmp.set(0, obj.userData.tip() - 0.01, 0));
        while (sys.acc > 1) {
          sys.acc -= 1;
          sys.spawn(tmp, tmp2.set(rand(-0.03, 0.03), rand(0.2, 0.3), rand(-0.03, 0.03)));
        }
      }
      sys.update(dt, { life, lift: 0.05, drag: 0.4, maxOpacity: 0.16 });
    };
    trail(trailCig, cig.visible && cu.lit && smokes.visible, cig, 2.6, 7);
    trail(trailCigar, pu.lit > 0 && stogie.visible, stogie, 3.2, 7);
    // Wobble: duman hafifçe kıvrılsın
    if (puffOpacity > 0) {
      puffOpacity = Math.max(0, puffOpacity - dt * 0.09);
      puff.mat.size += dt * 0.035;
    }
    if (!puff.update(dt, { life: 3.2, lift: 0.07, drag: 1.1, maxOpacity: puffOpacity })) puffOpacity = 0;
  }

  // --- Seçim ve yerleşim (Masandakiler paneli) ---
  const shown = { bira: true, viski: true, sigara: true, puro: true };
  function applyShown() {
    beer.visible = shown.bira;
    caps.forEach((c) => (c.m.visible = shown.bira));
    whisky.visible = shown.viski;
    smokes.visible = shown.sigara;
    cig.visible = shown.sigara && cigInTray;
    stogie.visible = shown.puro;
    tray.visible = shown.sigara || shown.puro;
    butts.forEach((b) => (b.visible = tray.visible));
    zippo.visible = shown.sigara || shown.puro;
  }
  const movers = { bira: beer, viski: whisky, sigara: smokes, cakmak: zippo, kulluk: tray };
  const moverOf = new Map(Object.entries(movers).map(([k, o]) => [o, k]));
  moverOf.set(stogie, 'kulluk');
  moverOf.set(cig, 'kulluk');
  const defaults = Object.fromEntries(Object.entries(movers).map(([k, o]) => [k, [o.position.x, o.position.z]]));
  /** Masanın içinde kalsın (dünya koordinatı, kenarlardan biraz içeride) */
  const clampWorld = (p) => {
    p.x = Math.max(-2.95, Math.min(2.95, p.x));
    p.z = Math.max(-1.5, Math.min(1.55, p.z));
    return p;
  };
  function place(key, x, z) {
    const o = movers[key];
    const w = clampWorld(root.localToWorld(V(x, 0, z)));
    const l = root.worldToLocal(w);
    const dx = l.x - o.position.x;
    const dz = l.z - o.position.z;
    o.position.x = l.x;
    o.position.z = l.z;
    if (key === 'kulluk') {
      ASH.set(l.x, 0, l.z);
      setHome(stogie, ashRest('cigar'));
      if (!anim || anim.id !== 'puro') {
        stogie.position.copy(homes.get(stogie).pos);
        stogie.quaternion.copy(homes.get(stogie).quat);
      }
      if (cigInTray) {
        const r = ashRest('cig');
        cig.position.copy(r.pos);
        cig.quaternion.copy(r.quat);
      }
      butts.forEach((b) => {
        b.position.x += dx;
        b.position.z += dz;
      });
    } else homes.get(o).pos.copy(o.position);
  }

  /** Işın bir nesneye değiyorsa onun adını döndür */
  function hit(ray) {
    if (!root.visible || anim) return null;
    const targets = [...ids.keys()].filter((o) => o.visible);
    for (const h of ray.intersectObjects(targets, true)) {
      let o = h.object;
      while (o && !ids.has(o)) o = o.parent;
      if (o) return ids.get(o);
    }
    return null;
  }

  return {
    root,
    update,
    hit,
    use,
    state,
    items: ITEMS,
    /** Hangi eşyalar masada: { bira, viski, sigara, puro } */
    setShown(o) {
      Object.assign(shown, o);
      applyShown();
    },
    /** Taşıma modunda ışının değdiği taşınabilir eşya */
    pick(ray) {
      if (!root.visible || anim) return null;
      const targets = [...moverOf.keys()].filter((o) => o.visible);
      for (const h of ray.intersectObjects(targets, true)) {
        let o = h.object;
        while (o && !moverOf.has(o)) o = o.parent;
        if (o) return moverOf.get(o);
      }
      return null;
    },
    moverObject: (key) => movers[key],
    /** Eşyayı masadaki bir dünya noktasına taşı */
    moveTo(key, world) {
      if (anim) return;
      const l = root.worldToLocal(world.clone());
      place(key, l.x, l.z);
    },
    get layout() {
      return Object.fromEntries(Object.entries(movers).map(([k, o]) => [k, [+o.position.x.toFixed(3), +o.position.z.toFixed(3)]]));
    },
    set layout(l) {
      if (anim) return;
      for (const k of Object.keys(movers)) {
        const v = l?.[k] ?? defaults[k];
        if (Array.isArray(v)) place(k, v[0], v[1]);
      }
    },
    objectOf: (id) => (id === 'sigara' && cigInTray ? cig : objects[id]),
    /** Üstüne gelince çıkan adın dünya koordinatlarındaki yüksekliği */
    tagOffset: (id) => [0, (id === 'sigara' && cigInTray ? 0.45 : TAG_Y[id] ?? 0.5) * K, 0],
    set onFact(fn) { onFact = fn; },
    set visible(on) {
      root.visible = on;
      if (!on) {
        [puff, trailCig, trailCigar, fizz].forEach((p) => p.clear());
        puffOpacity = 0;
        flameLight.intensity = 0;
      }
    },
    get effects() {
      return reduced() ? { buzz: 0, haze: state.haze } : state;
    },
  };
}
