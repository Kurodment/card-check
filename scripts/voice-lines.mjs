// Seslendirilecek cümleleri toplar: npm run voice:lines
// Dersleri sahte bir 3D masada defalarca çalıştırıp krupiyenin söylediği her şeyi kaydeder.
// Rastgele ellerden gelen tek seferlik cümleler elenir; tekrar eden cümleler kalır.
import * as THREE from 'three';
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { sentences, clipKey } from '../src/core/voice.js';
import { STATIONS } from '../src/school/hub.js';
import { RANKS, SUITS } from '../src/core/deck.js';
import { bestAction, explainAction, deviation } from '../src/core/blackjack.js';
import deste from '../src/school/modules/deste.js';
import blackjack from '../src/school/modules/blackjack.js';
import sayim from '../src/school/modules/sayim.js';
import strateji from '../src/school/modules/strateji.js';
import poker from '../src/school/modules/poker.js';
import pokerstrateji from '../src/school/modules/pokerstrateji.js';

const RUNS = 25;
const MIN_SEEN = 3;

function mock(texts) {
  const cards = new Set();
  const mesh = (card) => ({ userData: { card }, position: new THREE.Vector3() });
  const tag = { set() {}, remove() {}, el: { classList: { toggle() {}, add() {} } } };
  const T = {
    THREE, cards, scene: { remove() {} },
    deal: async (card) => { const m = mesh(card); cards.add(m); return m; },
    clear: async () => cards.clear(),
    remove: (m) => cards.delete(m),
    tag: () => tag, clearTags() {}, highlight() {}, add: (o) => o, chip: () => ({}),
    flip: async () => {}, move: async () => {}, moveCamera: async () => {}, wait: async () => {},
  };
  const L = {
    say: async (t) => texts.push(t),
    show: async (t) => texts.push(t),
    wait: async () => {}, hide() {}, check() {},
    async ask(q, opts, o = {}) {
      texts.push(q);
      opts.forEach((x) => x.why && texts.push(x.why));
      const c = opts.find((x) => x.correct);
      if (!o.quiet) texts.push(c.why ? `${o.praise ?? 'Doğru.'} ${c.why}` : o.praise ?? 'Doğru.');
      return Math.random() < 0.7;
    },
    async choose(q, labels) {
      texts.push(q);
      return Math.floor(Math.random() * labels.length);
    },
    async pick(q, test, wrong) {
      texts.push(q);
      const all = [...cards];
      all.filter((m) => !test(m.userData.card)).forEach((m) => texts.push(wrong(m.userData.card)));
      return all.find((m) => test(m.userData.card)) ?? mesh({ rank: 'A', suit: '♠' });
    },
  };
  return { T, L };
}

const counts = new Map();
const addRun = (texts) => {
  const seen = new Set(texts.flatMap(sentences));
  for (const s of seen) counts.set(s, (counts.get(s) ?? 0) + 1);
};

for (const mod of [deste, blackjack, sayim, strateji, poker, pokerstrateji]) {
  for (let i = 0; i < RUNS; i++) {
    const texts = [];
    const { T, L } = mock(texts);
    await mod.run(L, T);
    addRun(texts);
  }
}

// Masadaki konuşmalar (school.js)
const always = [];
const schoolSrc = readFileSync(new URL('../src/pages/school.js', import.meta.url), 'utf8');
for (const m of schoolSrc.matchAll(/say\(\s*'((?:[^'\\]|\\.)*)'/g)) always.push(m[1].replace(/\\'/g, "'"));
for (const s of STATIONS.filter((x) => x.num)) {
  always.push(`Yarım kalan bir dersin var: **${s.num}: ${s.title}**. Kaldığın yerden devam edebilirsin.`);
  always.push(`Bitti. Sıradaki durak **${s.num}: ${s.title}**. Ya da istediğin yere geç.`);
}
always.push('Bütün dersleri bitirdin. Şimdi antrenman masasında hızlan.');

// Blackjack masası: sabit mesajlar ve koçun bütün olası açıklamaları
const gameSrc = readFileSync(new URL('../src/pages/game.js', import.meta.url), 'utf8');
for (const m of gameSrc.matchAll(/msg\(\s*'((?:[^'\\]|\\.)*)'/g)) always.push(m[1].replace(/\\'/g, "'"));
['kart çek', 'dur', 'double', 'böl'].forEach((n) => always.push(`Koç: burada doğrusu **${n}**.`));
always.push('Doğru hamle.');
const ups = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'A'];
const C = (r) => ({ rank: r, suit: '♠' });
const hands = [];
for (let a = 0; a < 13; a++) for (let b = a; b < 13; b++) hands.push([C(RANKS[a]), C(RANKS[b])]);
for (const r of ['2', '3', '4', '5', '6', '7', '8', '9']) for (const s of ['2', '3', '4', '5', '6', '7']) hands.push([C(r), C(s), C('3')]);
for (const r of ['2', '3', '4', '5']) hands.push([C('A'), C(r), C('2')]);
for (const h of hands) {
  for (const up of ups) {
    for (const opts of [{}, { canSplit: false }, { canDouble: false, canSplit: false }]) {
      const rec = bestAction(h, up, opts);
      always.push(explainAction(h, up, rec));
      for (let tc = -3; tc <= 6; tc++) {
        const d = deviation(h, up, tc, opts);
        if (d) always.push(`Sayıma göre sapma: ${d.note}.`);
      }
    }
  }
}
void SUITS;

const keep = new Map();
for (const [s, n] of counts) if (n >= MIN_SEEN) keep.set(clipKey(s), s);
for (const s of always.flatMap(sentences)) keep.set(clipKey(s), s);

const manifestPath = new URL('../public/voice/manifest.json', import.meta.url);
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : { clips: {} };
const missing = [...keep].filter(([k]) => !manifest.clips?.[k]);
const chars = (list) => list.reduce((a, [, s]) => a + s.length, 0);

writeFileSync(new URL('./voice-lines.json', import.meta.url), JSON.stringify(Object.fromEntries(keep), null, 1));
console.log(`Toplam cümle: ${keep.size} (${chars([...keep])} karakter)`);
console.log(`Kaydı olmayan: ${missing.length} (${chars(missing)} karakter)`);
