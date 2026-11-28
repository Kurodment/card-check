// Derslerin baştan sona hatasız koştuğunu ve "kaldığın yerden devam" ileri sarmasını sınar.
import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';

// Ders motoru tarayıcıya dokunan modülleri içe aktarır; burada sahte sürümleri yeterli.
vi.mock('../src/three/table.js', () => ({ reducedMotion: () => true }));
vi.mock('../src/core/sfx.js', () => ({ sfx: { muted: false, good() {}, bad() {} } }));
vi.mock('../src/core/voice.js', () => ({ voice: { say: () => Promise.resolve(false), stop() {}, enabled: false } }));

const { Lesson } = await import('../src/school/engine.js');
const { STATIONS } = await import('../src/school/hub.js');
const MODULES = {
  deste: (await import('../src/school/modules/deste.js')).default,
  blackjack: (await import('../src/school/modules/blackjack.js')).default,
  sayim: (await import('../src/school/modules/sayim.js')).default,
  strateji: (await import('../src/school/modules/strateji.js')).default,
  poker: (await import('../src/school/modules/poker.js')).default,
  pokerstrateji: (await import('../src/school/modules/pokerstrateji.js')).default,
  sapmalar: (await import('../src/school/modules/sapmalar.js')).default,
  kasa: (await import('../src/school/modules/kasa.js')).default,
  kumarhane: (await import('../src/school/modules/kumarhane.js')).default,
  elokuma: (await import('../src/school/modules/elokuma.js')).default,
};

function fakeTable() {
  const cards = new Set();
  const mesh = (card) => ({ userData: { card }, position: new THREE.Vector3() });
  const tag = { set() {}, remove() {}, el: { classList: { toggle() {}, add() {} } } };
  return {
    THREE, cards, scene: { add() {}, remove() {} }, instant: false,
    deal: async (card) => { const m = mesh(card); cards.add(m); return m; },
    clear: async () => cards.clear(),
    remove: (m) => cards.delete(m),
    tag: () => tag, clearTags() {}, highlight() {}, add: (o) => o, chip: () => ({}),
    flip: async () => {}, move: async () => {}, moveCamera: async () => {}, wait: async () => {},
  };
}
const fakeDom = () => {
  const el = () => ({ hidden: true, textContent: '', innerHTML: '', addEventListener() {}, removeEventListener() {} });
  return { dialog: el(), who: el(), text: el(), choices: el(), more: el(), note: el() };
};

describe('dersler', () => {
  it('her ders durağının bir modülü var', () => {
    for (const s of STATIONS.filter((x) => x.num)) expect(MODULES[s.id], s.id).toBeTruthy();
  });

  for (const [id, mod] of Object.entries(MODULES)) {
    it(`${id}: ileri sarmayla baştan sona hatasız biter`, async () => {
      const T = fakeTable();
      const L = new Lesson(T, fakeDom());
      const steps = [];
      L.onStep = (n) => steps.push(n);
      L.resume(1e9); // bütün adımları atla: hiçbir adım ekrana gelmez
      await mod.run(L, T);
      expect(L.step).toBeGreaterThan(5);
      expect(steps).toEqual([]);
      L.abort();
      expect(T.instant).toBe(false);
    });
  }

  it('ileri sarma bittiğinde kaldığı adımı bildirir', async () => {
    const T = fakeTable();
    const L = new Lesson(T, fakeDom());
    let at = 0;
    L.onStep = (n) => {
      at = n;
      L.abort(); // ilk gösterilen adımda dur
    };
    L.resume(4);
    expect(T.instant).toBe(true);
    await MODULES.deste.run(L, T).catch(() => {});
    expect(at).toBe(4);
    expect(T.instant).toBe(false);
  });
});
