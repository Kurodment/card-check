import { labelTexture, PIXEL_FONT } from '../three/cardTextures.js';
import { C } from './engine.js';
import { makeShoeModel, makeChipStack, makeDealerButton } from '../three/props.js';
import { makeTray } from '../three/tray.js';

export const STATIONS = [
  {
    id: 'deste',
    num: 1,
    title: 'Kartları tanı',
    desc: 'Hiç iskambil tutmadıysan buradan başla.',
    learn: ['Takımlar ve renkler', 'Sayı kartları, resimli kartlar ve as', 'Kartın köşesini okumak'],
    mins: 5,
  },
  {
    id: 'blackjack',
    num: 2,
    title: 'Blackjack kuralları',
    desc: '21\'in mantığı ve masadaki hamlelerin.',
    learn: ['Kart değerleri ve yumuşak eller', 'Kart çek, dur, double, split', 'Krupiyenin sabit kuralı', 'Kendi oynadığın 3 el'],
    mins: 8,
  },
  {
    id: 'sayim',
    num: 3,
    title: 'Kart sayma',
    desc: 'Hi-Lo ile destenin ne zaman senden yana olduğunu anla.',
    learn: ['+1, 0, −1 grupları', 'Akan sayım', 'Sayıma göre bahis', 'Gerçek sayım'],
    mins: 8,
  },
  {
    id: 'strateji',
    num: 4,
    title: 'Temel strateji',
    desc: 'Her eli matematiğe göre doğru oyna.',
    learn: ['Krupiyenin zayıf ve güçlü kartları', 'Beş altın kural', '8 ellik karar alıştırması'],
    mins: 6,
  },
  {
    id: 'poker',
    num: 5,
    title: 'Poker temelleri',
    desc: 'Texas Hold\'em\'in akışı ve el sıralaması.',
    learn: ['Kapalı ve ortak kartlar', 'Bahis turları', 'Yüksek karttan royal floşa 10 el'],
    mins: 6,
  },
  {
    id: 'pokerstrateji',
    num: 6,
    title: 'Poker stratejisi',
    desc: 'Hangi eli oynarsın, ne zaman ödersin, ne zaman blöf yaparsın.',
    learn: ['Başlangıç elleri', 'Pozisyon ve düğme', 'Out ve pot oranı hesabı', 'Blöfün doğru zamanı'],
    mins: 8,
  },
  {
    id: 'sapmalar',
    num: 7,
    title: 'Sapmalar',
    desc: 'Sayım yükselince temel stratejiden ne zaman ayrılırsın.',
    learn: ['Sigorta ne zaman alınır', '16 ve 15 krupiye 10', '10’ları bölmek ve 12’ler', '6 soruluk alıştırma'],
    mins: 7,
  },
  {
    id: 'kasa',
    num: 8,
    title: 'Kasa ve risk',
    desc: 'Avantajın neden uzun vadede görünür, birim nasıl seçilir.',
    learn: ['Dalgalanma ve el sayısı', 'Sayıma göre avantaj', 'Birim = kasanın binde biri', 'Kaybı kovalamamak'],
    mins: 6,
  },
  {
    id: 'kumarhane',
    num: 9,
    title: 'Masada sayma',
    desc: 'Gerçek bir masada hızlı ve dikkat çekmeden saymak.',
    learn: ['Yasal durum', 'Çift iptali', 'Arkadan sayma', 'Doğal görünmek'],
    mins: 7,
  },
  {
    id: 'elokuma',
    num: 10,
    title: 'El okuma ve olasılık',
    desc: 'Rakibin olası ellerini daralt, out tablosunu ezberle.',
    learn: ['Aralık düşüncesi', 'Yaygın out sayıları', 'Şüpheli out’lar', 'İleride kazanılacak para'],
    mins: 7,
  },
  { id: 'masa', short: 'Blackjack', title: 'Sayarak oyna', desc: 'Gerçek bir blackjack masası: 6 deste, bahis, koç ve sayım paneli. Derslerde öğrendiğini burada uygula.', href: './blackjack.html' },
  { id: 'pokermasa', short: 'Poker', title: 'Pokerde oyna', desc: 'Texas Hold’em masasında botlara karşı oyna. Koç her kararda başlangıç elini, yerini ve pot oranını hesaplar.', href: './poker.html' },
  { id: 'antrenman', short: 'Antrenman', title: 'Antrenman masası', desc: 'Sayım hızını ölç: deste sayımı, gerçek sayım, hızlı kart.', href: './antrenman.html' },
  { id: 'kitap', title: 'El kitabı', desc: 'Hi-Lo\'nun yazılı hali: strateji tablosu, sapmalar, bahis aralığı.', href: './hi-lo.html' },
];

const PROGRESS_KEY = 'cardcheck.progress.v1';
const RESUME_KEY = 'cardcheck.resume.v1';
export const progress = {
  load() {
    try { return JSON.parse(localStorage.getItem(PROGRESS_KEY)) || {}; } catch { return {}; }
  },
  done(id) {
    const p = { ...this.load(), [id]: true };
    try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(p)); } catch {}
    return p;
  },
  /** Yarım kalan ders: { id, step } */
  resume() {
    try { return JSON.parse(localStorage.getItem(RESUME_KEY)) || null; } catch { return null; }
  },
  saveResume(id, step) {
    try { localStorage.setItem(RESUME_KEY, JSON.stringify({ id, step })); } catch {}
  },
  clearResume() {
    try { localStorage.removeItem(RESUME_KEY); } catch {}
  },
};

function box(T, [w, h, d], color, topMap) {
  const { THREE } = T;
  const side = new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
  const mats = [side, side, topMap ? new THREE.MeshStandardMaterial({ map: topMap, roughness: 0.8 }) : side, side, side, side];
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
  m.position.y = h / 2;
  m.castShadow = m.receiveShadow = true;
  return m;
}

function card(T, str, faceUp, [x, y, z], yaw = 0) {
  const m = T.makeCard(C(str), faceUp);
  m.position.set(x, y, z);
  m.rotation.y = yaw;
  return m;
}

/** Rozet madalyonu: altın bir pul, üstünde rozetin işareti */
export function makeMedal(T, icon) {
  const { THREE } = T;
  const tex = labelTexture((ctx, w, h) => {
    const g = ctx.createRadialGradient(w * 0.35, h * 0.3, 4, w / 2, h / 2, w / 2);
    g.addColorStop(0, '#f3d27a');
    g.addColorStop(1, '#8a5e1c');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,35,5,.6)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w / 2 - 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#2a1a06';
    ctx.font = `${icon.length > 1 ? 100 : 130}px ${PIXEL_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(icon, w / 2, h / 2 + 6);
  }, 256, 256);
  const side = new THREE.MeshStandardMaterial({ color: 0x9a6a22, metalness: 0.8, roughness: 0.35 });
  const top = new THREE.MeshStandardMaterial({ map: tex, metalness: 0.5, roughness: 0.4 });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.025, 28), [side, top, side]);
  m.position.y = 0.013;
  m.castShadow = true;
  return m;
}

/** Küçük tebeşir tahtası */
function slate(T, text, [x, z], size) {
  const tex = labelTexture((ctx, w, h) => {
    ctx.fillStyle = '#1a1d1a';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#5a3a22';
    ctx.lineWidth = 24;
    ctx.strokeRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(230,225,210,.9)';
    ctx.font = `${Math.round(h * 0.6)}px ${PIXEL_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 8);
  }, 256, 256);
  const m = box(T, [size, 0.03, size], 0x2a1c12, tex);
  m.position.x = x;
  m.position.z = z;
  m.rotation.y = -0.15;
  return m;
}

const BUILDERS = {
  deste(T, g) {
    const deck = T.makeCard(C('A♠'), false);
    deck.position.y = 0.11;
    g.add(box(T, [0.6, 0.1, 0.85], 0xd6ccb4), deck);
    g.add(card(T, 'K♥', true, [0.3, 0.004, 0.25], -0.5), card(T, 'A♠', true, [0.42, 0.006, 0.1], -0.25));
  },
  blackjack(T, g) {
    g.add(card(T, 'A♠', true, [-0.12, 0.004, 0], 0.12), card(T, 'K♥', true, [0.14, 0.006, 0.05], -0.1));
    g.add(makeChipStack('red', 4, [0.62, 0.38]));
  },
  sayim(T, g) {
    const tex = labelTexture((ctx, w, h) => {
      ctx.fillStyle = '#1a1d1a';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#5a3a22';
      ctx.lineWidth = 30;
      ctx.strokeRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(230,225,210,.85)';
      ctx.font = `120px ${PIXEL_FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('+1  0  −1', w / 2, 170);
      ctx.lineWidth = 8;
      ctx.strokeStyle = 'rgba(230,225,210,.7)';
      for (let k = 0; k < 2; k++) {
        const x0 = 110 + k * 170;
        for (let i = 0; i < 4; i++) {
          ctx.beginPath(); ctx.moveTo(x0 + i * 26, 250); ctx.lineTo(x0 + i * 26 + 4, 370); ctx.stroke();
        }
        ctx.beginPath(); ctx.moveTo(x0 - 15, 340); ctx.lineTo(x0 + 100, 270); ctx.stroke();
      }
    }, 512, 400);
    const slate = box(T, [0.85, 0.04, 0.66], 0x2a1c12, tex);
    slate.rotation.y = 0.12;
    g.add(slate);
  },
  strateji(T, g) {
    const { THREE } = T;
    const cols = ['#d9c98f', '#4f7d5d', '#365c82', '#8e2a2a'];
    const tex = labelTexture((ctx, w, h) => {
      ctx.fillStyle = '#d8ceb6';
      ctx.fillRect(0, 0, w, h);
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 10; c++) {
          ctx.fillStyle = cols[(r * 3 + c * (r % 3 + 1)) % 4];
          ctx.fillRect(40 + c * 44, 50 + r * 40, 40, 36);
        }
      }
      ctx.fillStyle = 'rgba(90,60,30,.15)';
      ctx.fillRect(0, h / 2 - 2, w, 4);
    }, 512, 440);
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.69), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
    sheet.rotation.x = -Math.PI / 2;
    sheet.rotation.z = 0.15;
    sheet.position.y = 0.006;
    sheet.receiveShadow = true;
    g.add(sheet);
  },
  poker(T, g) {
    ['black', 'green', 'blue'].forEach((c, k) => g.add(makeChipStack(c, 2 + k * 2, [(k - 1) * 0.28, 0.4])));
    g.add(card(T, '7♠', false, [-0.17, 0.004, -0.3], 0.18), card(T, '7♥', false, [0.17, 0.006, -0.28], -0.12));
  },
  pokerstrateji(T, g) {
    g.add(card(T, 'A♥', true, [-0.16, 0.004, -0.05], 0.15), card(T, '5♥', true, [0.16, 0.006, -0.02], -0.1));
    g.add(makeChipStack('black', 5, [-0.15, 0.42]), makeChipStack('red', 2, [0.15, 0.45]));
  },
  sapmalar(T, g) {
    g.add(card(T, 'A♦', true, [-0.15, 0.004, 0], 0.1));
    g.add(slate(T, '+3', [0.3, 0.02], 0.45));
  },
  kasa(T, g) {
    [2, 4, 7].forEach((n, k) => g.add(makeChipStack('black', n, [(k - 1) * 0.3, 0.1 + k * 0.05])));
  },
  kumarhane(T, g) {
    const tray = makeTray(2);
    tray.scale.setScalar(0.65);
    tray.rotation.y = 0.4;
    g.add(tray, card(T, '5♠', true, [0.35, 0.004, 0.2], -0.3));
  },
  elokuma(T, g) {
    g.add(card(T, 'Q♠', false, [-0.18, 0.004, 0], 0.15), card(T, 'Q♥', false, [0.12, 0.006, 0.03], -0.1));
    g.add(slate(T, '?', [0.4, 0.25], 0.3));
  },
  pokermasa(T, g) {
    g.add(makeDealerButton([-0.2, 0.25]));
    g.add(card(T, 'K♠', false, [0.05, 0.004, -0.12], 0.25), card(T, 'K♥', false, [0.22, 0.006, -0.08], -0.1));
    g.add(makeChipStack('blue', 3, [0.3, 0.38]));
  },
  antrenman(T, g) {
    const { THREE } = T;
    const face = labelTexture((ctx, w, h) => {
      ctx.fillStyle = '#e6dcc4';
      ctx.beginPath(); ctx.arc(w / 2, h / 2, w / 2 - 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#1b1814';
      ctx.lineWidth = 6;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(w / 2 + Math.sin(a) * 200, h / 2 - Math.cos(a) * 200);
        ctx.lineTo(w / 2 + Math.sin(a) * 230, h / 2 - Math.cos(a) * 230);
        ctx.stroke();
      }
      ctx.strokeStyle = '#9e1b1b';
      ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(w / 2, h / 2); ctx.lineTo(w / 2 + 120, h / 2 - 140); ctx.stroke();
    }, 512, 512);
    const metal = new THREE.MeshStandardMaterial({ color: 0x8a8070, metalness: 0.7, roughness: 0.4 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.07, 32), [metal, new THREE.MeshStandardMaterial({ map: face, roughness: 0.6 }), metal]);
    body.position.y = 0.035;
    body.castShadow = true;
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.08, 12), metal);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(0, 0.035, -0.28);
    g.add(body, knob);
  },
  masa(T, g) {
    const shoe = makeShoeModel();
    shoe.scale.setScalar(0.8);
    shoe.position.set(-0.15, 0, 0);
    g.add(shoe, makeChipStack('black', 3, [0.38, 0.32]), makeChipStack('red', 4, [0.42, -0.05]));
    g.rotation.y = -0.35;
  },
  kitap(T, g) {
    const cover = labelTexture((ctx, w, h) => {
      ctx.fillStyle = '#4a1212';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#a8894a';
      ctx.lineWidth = 8;
      ctx.strokeRect(30, 30, w - 60, h - 60);
      ctx.fillStyle = '#c8a860';
      ctx.font = `110px ${PIXEL_FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('EL', w / 2, h / 2 - 30);
      ctx.fillText('KİTABI', w / 2, h / 2 + 70);
    }, 400, 520);
    const book = box(T, [0.55, 0.1, 0.72], 0x3a0f0f, cover);
    book.rotation.y = -0.2;
    g.add(book);
  },
};

/** Masaya istasyon nesnelerini yerleştir. */
export function buildStations(T) {
  const { THREE } = T;
  return STATIONS.map((s) => {
    const g = new THREE.Group();
    BUILDERS[s.id](T, g);
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    // Etiket nesnenin arka-üst kenarına otursun ki nesneyi örtmesin
    const box = new THREE.Box3().setFromObject(g);
    // Arka sıradakilerin etiketi arkasında (üstte), ön sıradakilerin önünde (altta) dursun
    const back = { offset: [0, box.max.y + 0.06, box.min.z - 0.06], align: 'bottom' };
    const front = { offset: [0, 0.02, box.max.z + 0.12], align: 'center' };
    T.scene.add(g);
    T.pickable(g, s);
    return { ...s, group: g, back, front, tagOffset: (s.num ? back : front).offset, tagAlign: (s.num ? back : front).align };
  });
}

/** Ekran oranına göre istasyon yerleşimi */
export function layoutStations(stations, aspect) {
  const wide = aspect >= 1.05;
  const lessons = stations.filter((s) => s.num);
  const links = stations.filter((s) => !s.num);
  const place = (s, x, z, scale, tag) => {
    s.group.position.set(x, 0, z);
    s.baseScale = scale;
    if (s.group.scale.x > 0.01) s.group.scale.setScalar(scale);
    s.tagOffset = tag.offset.map((v) => v * scale);
    s.tagAlign = tag.align;
  };
  if (wide) {
    // İki sıra: arkada 1–5 (etiket arkada), önde 6–10 (etiket önde); ekler en önde
    lessons.forEach((s, i) => {
      const row = i < 5 ? 0 : 1;
      const k = (i % 5) - 2;
      place(s, k * 1.3, row ? -0.02 + Math.abs(k) * 0.05 : -1.12 + Math.abs(k) * 0.08, 0.9, row ? s.front : s.back);
    });
    const at = { masa: [-0.65, 1.22], pokermasa: [0.7, 1.25], antrenman: [-1.95, 1.3], kitap: [1.95, 1.28] };
    for (const s of links) place(s, at[s.id][0], at[s.id][1], 0.8, s.front);
  } else {
    // Dar ekran (telefon): dersler 2 sütun × 5 satır, ekler en altta tek sıra
    lessons.forEach((s, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      place(s, (col - 0.5) * 1.05, -1.6 + row * 0.6, 0.5, s.front);
    });
    const order = ['antrenman', 'masa', 'pokermasa', 'kitap'];
    for (const s of links) place(s, (order.indexOf(s.id) - 1.5) * 0.64, 1.4, 0.5, s.front);
  }
  // Kamera, masadaki her şey ekrana sığacak kadar geri çekilir
  const tanV = Math.tan((21 * Math.PI) / 180);
  const fit = (dir, look, halfW, min) => {
    const len = Math.hypot(...dir);
    const dist = Math.max(min, halfW / (tanV * aspect));
    return { wide, pos: [0, look[1] + (dir[1] / len) * dist, look[2] + (dir[2] / len) * dist], look };
  };
  return wide ? fit([0, 3.6, 3.4], [0, 0, 0.1], 3.6, 5.3) : fit([0, 6.0, 3.6], [0, 0, 0.0], 1.4, 7.4);
}
