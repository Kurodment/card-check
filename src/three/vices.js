// Oyuncunun köşesi: bira, viski, sigara ve puro. Tıklanınca birinci şahıstan kullanılır.
// İçki görüntüyü bir süre sallar ve çift gösterir, duman odayı bulandırır.
// Her kullanımdan sonra kumarhanelerle ilgili kısa bir gerçek gösterilir. Hepsi özgün, basit geometri.
import * as THREE from 'three';
import { sfx } from '../core/sfx.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });
const ease = (p) => (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2);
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
};

function bottle() {
  const g = new THREE.Group();
  const glass = std(0x5a2c0c, { roughness: 0.2, metalness: 0.1, emissive: 0x2a1405 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.052, 0.19, 14), glass);
  body.position.y = 0.095;
  const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.05, 0.06, 14), glass);
  shoulder.position.y = 0.22;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.022, 0.08, 12), glass);
  neck.position.y = 0.29;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.012, 12), std(0xb59a4a, { metalness: 0.6, roughness: 0.4 }));
  cap.position.y = 0.335;
  const label = new THREE.Mesh(new THREE.CylinderGeometry(0.0515, 0.0525, 0.07, 14, 1, true), std(0xd8c9a0));
  label.position.y = 0.1;
  g.add(body, shoulder, neck, cap, label);
  g.userData.lip = 0.34;
  return g;
}

function tumbler() {
  const g = new THREE.Group();
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xd8e2dc, roughness: 0.05, transparent: true, opacity: 0.28, side: THREE.DoubleSide });
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.062, 0.1, 16, 1, true), glassMat);
  cup.position.y = 0.05;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.018, 16), glassMat);
  base.position.y = 0.009;
  const drink = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.06, 1, 16), std(0xa8560f, { roughness: 0.15, transparent: true, opacity: 0.85, emissive: 0x2a1200 }));
  const ice = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.035, 0.04), std(0xe8f0f0, { roughness: 0.1, transparent: true, opacity: 0.6 }));
  ice.rotation.set(0.3, 0.5, 0.2);
  g.add(cup, base, drink, ice);
  g.userData.setLevel = (v) => {
    const h = 0.012 + 0.05 * v;
    drink.scale.y = h;
    drink.position.y = 0.018 + h / 2;
    ice.position.set(0.012, 0.018 + h - 0.005, 0);
  };
  g.userData.setLevel(1);
  g.userData.lip = 0.1;
  return g;
}

function cigarette() {
  const g = new THREE.Group();
  const paper = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.11, 8), std(0xeee8da));
  paper.position.y = 0.055;
  const filt = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.03, 8), std(0xb8733a));
  filt.position.y = 0.015;
  const ember = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff5a1e, toneMapped: false }));
  ember.position.y = 0.11;
  g.add(paper, filt, ember);
  g.userData.ember = ember;
  return g;
}

function pack() {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.13, 0.03), std(0x6b1414));
  box.position.y = 0.065;
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.03, 0.032), std(0xd9ccaa));
  band.position.y = 0.08;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.035, 0.032), std(0x7a1818));
  lid.position.y = 0.118;
  const lighter = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.07, 0.015), std(0x2b4a5a, { metalness: 0.4, roughness: 0.35 }));
  lighter.position.set(0.075, 0.035, 0.02);
  g.add(box, band, lid, lighter);
  g.rotation.x = -Math.PI / 2 + 0.0001; // masaya yatık
  g.position.y = 0.016;
  return g;
}

function cigar() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.016, 0.2, 10), std(0x5a3418, { roughness: 0.9 }));
  body.position.y = 0.1;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0175, 0.0175, 0.022, 10), std(0xb8902c, { metalness: 0.5, roughness: 0.4 }));
  band.position.y = 0.035;
  const ash = new THREE.Mesh(new THREE.CylinderGeometry(0.0168, 0.0168, 0.012, 10), std(0x8a8580, { roughness: 1 }));
  ash.position.y = 0.2;
  const ember = new THREE.Mesh(new THREE.CylinderGeometry(0.0172, 0.0172, 0.004, 10), new THREE.MeshBasicMaterial({ color: 0xff4a14, toneMapped: false }));
  ember.position.y = 0.193;
  g.add(body, band, ash, ember);
  g.userData.ember = ember;
  return g;
}

/**
 * @param {{ scene: THREE.Scene, camera: THREE.Camera, at?: number[] }} o
 */
export function addVices({ scene, camera, at = [2.55, 0, 1.3] }) {
  const root = new THREE.Group();
  root.position.set(...at);
  scene.add(root);
  // Köşeyi lambanın dışında da seçilebilir kılan sıcak, loş bir ışık
  const glowLight = new THREE.PointLight(0xffb066, 2.2, 1.6, 1.6);
  glowLight.position.set(0, 0.55, 0.15);
  root.add(glowLight);

  // Masadaki yerleri (köşenin içinde)
  const beer = bottle();
  beer.position.set(-0.32, 0, -0.08);
  const whisky = tumbler();
  whisky.position.set(-0.05, 0, -0.16);
  const smokes = pack();
  smokes.position.set(0.25, 0.016, -0.05);
  smokes.rotation.z = 0.4;
  const stogie = cigar();
  const cigarRest = () => {
    stogie.position.set(0.02, 0.018, 0.12);
    stogie.rotation.set(0, 0.6, Math.PI / 2);
  };
  cigarRest();
  root.add(beer, whisky, smokes, stogie);
  // Küçük nesnelere kolay tıklansın diye görünmez, daha büyük tıklama alanları
  const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });
  const hitBox = (obj, w, h, d, y) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hitMat);
    m.position.y = y;
    obj.add(m);
  };
  hitBox(beer, 0.16, 0.38, 0.16, 0.19);
  hitBox(whisky, 0.18, 0.16, 0.18, 0.08);
  hitBox(smokes, 0.18, 0.2, 0.12, 0.07);
  hitBox(stogie, 0.1, 0.26, 0.1, 0.1);
  const cig = cigarette();
  cig.visible = false;
  root.add(cig);

  const objects = { bira: beer, viski: whisky, sigara: smokes, puro: stogie };
  const ids = new Map(Object.entries(objects).map(([k, o]) => [o, k]));
  const home = new Map([...ids.keys()].map((o) => [o, { pos: o.position.clone(), quat: o.quaternion.clone() }]));

  // Duman (ağızdan üflenen) ve yanan puronun ince dumanı
  const PUFF = 40;
  const puff = new Float32Array(PUFF * 3);
  const vel = new Float32Array(PUFF * 3);
  const puffGeo = new THREE.BufferGeometry();
  puffGeo.setAttribute('position', new THREE.BufferAttribute(puff, 3));
  const puffMat = new THREE.PointsMaterial({ color: 0x9a948b, size: 0.05, map: soft(), transparent: true, opacity: 0, depthWrite: false });
  const puffPts = new THREE.Points(puffGeo, puffMat);
  puffPts.frustumCulled = false;
  scene.add(puffPts);
  let puffT = 1;
  let puffLen = 3;

  const TRAIL = 14;
  const trail = new Float32Array(TRAIL * 3);
  const trailFrom = new Float32Array(TRAIL * 3);
  const trailAge = new Float32Array(TRAIL).map(() => Math.random());
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trail, 3));
  const trailMat = new THREE.PointsMaterial({ color: 0x77716a, size: 0.025, map: soft(), transparent: true, opacity: 0, depthWrite: false });
  const trailPts = new THREE.Points(trailGeo, trailMat);
  trailPts.frustumCulled = false;
  scene.add(trailPts);
  let cigarLit = 0; // puro yandıktan sonra bir süre tüter
  const emberPos = new THREE.Vector3();

  // Kamera eksenleri
  const fwd = new THREE.Vector3();
  const upV = new THREE.Vector3();
  const rightV = new THREE.Vector3();
  function camPoint(f, d, r) {
    camera.getWorldDirection(fwd);
    upV.set(0, 1, 0).applyQuaternion(camera.quaternion);
    rightV.set(1, 0, 0).applyQuaternion(camera.quaternion);
    return camera.position.clone().addScaledVector(fwd, f).addScaledVector(upV, -d).addScaledVector(rightV, r);
  }

  function exhale(strength) {
    puffT = 0;
    puffLen = 2.4 + strength * 2;
    const o = camPoint(0.4, 0.06, 0);
    camera.getWorldDirection(fwd);
    for (let i = 0; i < PUFF; i++) {
      puff[i * 3] = o.x + (Math.random() - 0.5) * 0.04;
      puff[i * 3 + 1] = o.y + (Math.random() - 0.5) * 0.04;
      puff[i * 3 + 2] = o.z + (Math.random() - 0.5) * 0.04;
      const s = 0.5 + Math.random() * 0.6;
      vel[i * 3] = fwd.x * s + (Math.random() - 0.5) * 0.35;
      vel[i * 3 + 1] = fwd.y * s + 0.08 + Math.random() * 0.15;
      vel[i * 3 + 2] = fwd.z * s + (Math.random() - 0.5) * 0.35;
    }
    puffMat.size = 0.05 + strength * 0.03;
    sfx.exhale();
  }

  // Bir eylem: nesneyi masadan kameranın önüne getirip kullan, sonra geri koy
  const state = { buzz: 0, haze: 0 };
  let busy = false;
  let anim = null; // { obj, steps, i, t }
  const sips = { bira: 0, viski: 0 };
  const factIdx = { bira: 0, viski: 0, sigara: 0, puro: 0 };
  let onFact = null;

  const tmpQ = new THREE.Quaternion();
  const tilt = (a) => tmpQ.setFromAxisAngle(V(1, 0, 0), a);
  function heldPose(obj, f, d, r, angle) {
    // Dünyadaki konumu root'un yerel koordinatlarına çevir
    const p = camPoint(f, d, r);
    root.worldToLocal(p);
    const q = camera.quaternion.clone().multiply(tilt(angle));
    return { pos: p, quat: q };
  }

  function play(id) {
    const obj = objects[id];
    const h = home.get(obj);
    const drinkable = id === 'bira' || id === 'viski';
    const steps = [];
    const lipOff = obj.userData.lip ?? 0.1;
    if (drinkable) {
      steps.push(
        { d: 0.7, to: () => heldPose(obj, 0.75, 0.14, 0.16, 0) },
        { d: 0.6, to: () => heldPose(obj, 0.36 + lipOff, 0.15, 0.1, 0.85), start: () => sfx.sip() },
        { d: 1.1, to: () => heldPose(obj, 0.34 + lipOff, 0.14, 0.09, 1.05) },
        { d: 0.6, to: () => heldPose(obj, 0.75, 0.14, 0.16, 0) },
        { d: 0.7, to: () => h, end: () => sfx.glass() },
      );
    } else {
      const held = id === 'sigara' ? cig : obj;
      steps.push(
        {
          d: 0.6,
          obj: held,
          start: () => {
            if (id === 'sigara') {
              cig.visible = true;
              cig.position.copy(smokes.position).add(V(0, 0.04, 0));
              cig.quaternion.identity();
            }
            sfx.lighter?.();
          },
          to: () => heldPose(held, 0.55, 0.12, 0.1, -Math.PI / 2),
        },
        { d: 0.6, obj: held, to: () => heldPose(held, 0.28, 0.09, 0.02, -Math.PI / 2) },
        { d: 1.3, obj: held, to: () => heldPose(held, 0.28, 0.085, 0.02, -Math.PI / 2), during: (p) => (glow = Math.sin(p * Math.PI)) },
        { d: 0.8, obj: held, to: () => heldPose(held, 0.6, 0.15, 0.2, -Math.PI / 2), start: () => exhale(id === 'puro' ? 1 : 0.4) },
        {
          d: 0.7,
          obj: held,
          to: () => (id === 'sigara' ? { pos: smokes.position.clone().add(V(0, 0.04, 0)), quat: new THREE.Quaternion() } : h),
          end: () => {
            if (id === 'sigara') cig.visible = false;
            else cigarLit = 40;
          },
        },
      );
    }
    return { obj, steps, i: -1, t: 0, d: 0 };
  }

  let glow = 0;
  function use(id) {
    if (busy || !root.visible) return false;
    busy = true;
    anim = play(id);
    anim.id = id;
    return true;
  }

  function finish(id) {
    busy = false;
    const it = ITEMS[id];
    if (it.buzz) {
      state.buzz = Math.min(1.6, state.buzz + it.buzz);
      sips[id]++;
      if (id === 'viski') whisky.userData.setLevel(Math.max(0, 1 - sips.viski / 3));
      if (sips[id] >= (id === 'bira' ? 4 : 3)) {
        sips[id] = 0; // yenisi gelir
        if (id === 'viski') whisky.userData.setLevel(1);
      }
    }
    if (it.haze) state.haze = Math.min(1, state.haze + it.haze);
    const fact = it.facts[factIdx[id] % it.facts.length];
    factIdx[id]++;
    onFact?.(it.name, fact);
  }

  function step(dt) {
    const a = anim;
    if (!a) return;
    a.t += dt;
    if (a.i < 0 || a.t >= a.d) {
      if (a.i >= 0) {
        const s = a.steps[a.i];
        s.during?.(1);
        s.end?.();
      }
      a.i++;
      if (a.i >= a.steps.length) {
        const o = a.obj;
        const h = home.get(o);
        o.position.copy(h.pos);
        o.quaternion.copy(h.quat);
        glow = 0;
        anim = null;
        finish(a.id);
        return;
      }
      const s = a.steps[a.i];
      const o = s.obj ?? a.obj;
      a.cur = o;
      a.fromPos = o.position.clone();
      a.fromQuat = o.quaternion.clone();
      a.t = 0;
      a.d = s.d;
      s.start?.();
    }
    const s = a.steps[a.i];
    const p = ease(Math.min(1, a.t / a.d));
    const target = s.to();
    a.cur.position.lerpVectors(a.fromPos, target.pos, p);
    a.cur.quaternion.slerpQuaternions(a.fromQuat, target.quat, p);
    s.during?.(Math.min(1, a.t / a.d));
  }

  function update(dt, elapsed) {
    if (!root.visible) {
      state.buzz = state.haze = 0;
      return;
    }
    step(dt);
    state.buzz = Math.max(0, state.buzz - dt * 0.012);
    state.haze = Math.max(0, state.haze - dt * 0.018);

    // Köz parlaklığı
    const flick = 0.85 + Math.sin(elapsed * 9) * 0.08;
    cig.userData.ember.material.color.setRGB(1, 0.3 + glow * 0.35, 0.1 + glow * 0.15);
    cig.userData.ember.scale.setScalar(1 + glow * 0.6);
    const cigarHot = cigarLit > 0 || (anim && anim.id === 'puro');
    stogie.userData.ember.visible = !!cigarHot;
    stogie.userData.ember.material.color.setRGB(flick + glow * 0.15, 0.25 + glow * 0.3, 0.08);

    // Üflenen bulut
    if (puffT < 1) {
      puffT = Math.min(1, puffT + dt / puffLen);
      const slow = 1 - puffT * 0.85;
      for (let i = 0; i < PUFF * 3; i++) puff[i] += vel[i] * dt * slow;
      for (let i = 0; i < PUFF; i++) puff[i * 3 + 1] += dt * 0.06;
      puffGeo.attributes.position.needsUpdate = true;
      puffMat.opacity = 0.32 * (1 - puffT) * Math.min(1, puffT * 10);
      puffMat.size += dt * 0.04;
    } else puffMat.opacity = 0;

    // Masadaki yanan purodan yükselen ince duman
    if (cigarLit > 0) cigarLit = Math.max(0, cigarLit - dt);
    const smoking = cigarLit > 0 || (anim && (anim.id === 'puro' || anim.id === 'sigara'));
    if (smoking) {
      const src = anim?.id === 'sigara' ? cig.userData.ember : stogie.userData.ember;
      src.getWorldPosition(emberPos);
      for (let i = 0; i < TRAIL; i++) {
        trailAge[i] += dt * 0.22;
        if (trailAge[i] > 1) {
          trailAge[i] -= 1;
          trailFrom[i * 3] = emberPos.x;
          trailFrom[i * 3 + 1] = emberPos.y;
          trailFrom[i * 3 + 2] = emberPos.z;
        }
        const t = trailAge[i];
        trail[i * 3] = trailFrom[i * 3] + Math.sin(t * 8 + i) * 0.1 * t;
        trail[i * 3 + 1] = trailFrom[i * 3 + 1] + t * 0.6;
        trail[i * 3 + 2] = trailFrom[i * 3 + 2] + Math.cos(t * 6 + i) * 0.1 * t;
      }
      trailGeo.attributes.position.needsUpdate = true;
      trailMat.opacity = Math.min(0.16, trailMat.opacity + dt * 0.1);
    } else trailMat.opacity = Math.max(0, trailMat.opacity - dt * 0.1);
  }

  /** Işın bir nesneye değiyorsa onun adını döndür */
  function hit(ray) {
    if (!root.visible || busy) return null;
    for (const h of ray.intersectObjects([...ids.keys()], true)) {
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
    objectOf: (id) => objects[id],
    set onFact(fn) { onFact = fn; },
    set visible(on) {
      root.visible = on;
      if (!on) {
        puffMat.opacity = 0;
        trailMat.opacity = 0;
      }
    },
    get effects() {
      return reduced() ? { buzz: 0, haze: state.haze } : state;
    },
  };
}
