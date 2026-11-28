// Seslendirilecek metinleri toplar: npm run voice:check
// Dersleri sahte bir 3D masada defalarca çalıştırıp krupiyenin söylediği her şeyi kaydeder.
//
// İki tür kayıt üretilir:
//  - utterance: ekrandaki bir konuşma kutusunun tamamı, tek parça. Ton kutunun içinde sabit kalır;
//    önceki ve sonraki kutunun metni de bağlam olarak verilir ki kutular arası ton da bozulmasın.
//  - sentence: tek cümle. Rastgele ellerden gelen, her seferinde farklı birleşen metinler için yedek.
// Sıra önceliktir: kredi biterse önce dersler, sonra oyun masası seslendirilir.
import * as THREE from 'three';
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { sentences, clipKey, utterance } from '../src/core/voice.js';
import { STATIONS } from '../src/school/hub.js';
import { RANKS } from '../src/core/deck.js';
import { bestAction, explainAction, deviation } from '../src/core/blackjack.js';
import deste from '../src/school/modules/deste.js';
import blackjack from '../src/school/modules/blackjack.js';
import sayim from '../src/school/modules/sayim.js';
import strateji from '../src/school/modules/strateji.js';
import poker from '../src/school/modules/poker.js';
import pokerstrateji from '../src/school/modules/pokerstrateji.js';
import sapmalar from '../src/school/modules/sapmalar.js';
import kasa from '../src/school/modules/kasa.js';
import kumarhane from '../src/school/modules/kumarhane.js';
import elokuma from '../src/school/modules/elokuma.js';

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
      const c = opts.find((x) => x.correct);
      // Yanlış cevapların açıklamaları bazen, doğru cevabın övgüsü her zaman söylenir
      opts.forEach((x) => x !== c && x.why && Math.random() < 0.5 && texts.push(x.why));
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
      all.filter((m) => !test(m.userData.card)).forEach((m) => wrong && Math.random() < 0.3 && texts.push(wrong(m.userData.card)));
      return all.find((m) => test(m.userData.card)) ?? mesh({ rank: 'A', suit: '♠' });
    },
  };
  return { T, L };
}

const utterances = new Map(); // key → { text, prev, next, group }
const sentenceList = new Map(); // key → { text, group }
const addUtt = (text, group, prev = null, next = null) => {
  const u = utterance(text);
  if (!u) return;
  const key = clipKey(u);
  if (!utterances.has(key)) utterances.set(key, { text: u, prev, next, group });
};
const addSentences = (text, group) => {
  for (const s of sentences(text)) {
    const key = clipKey(s);
    if (!utterances.has(key) && !sentenceList.has(key)) sentenceList.set(key, { text: s, group });
  }
};

// Masadaki konuşmalar (school.js): giriş ve ders bitişleri
const hub = [];
const schoolSrc = readFileSync(new URL('../src/pages/school.js', import.meta.url), 'utf8');
for (const m of schoolSrc.matchAll(/say\(\s*'((?:[^'\\]|\\.)*)'/g)) hub.push(m[1].replace(/\\'/g, "'"));
for (const s of STATIONS.filter((x) => x.num)) {
  hub.push(`Bitti. Sıradaki durak **${s.num}: ${s.title}**. Ya da istediğin yere geç.`);
  hub.push(`Yarım kalan bir dersin var: **${s.num}: ${s.title}**. Kaldığın yerden devam edebilirsin.`);
}
hub.push('Bütün dersleri bitirdin. Şimdi antrenman masasında hızlan.');
hub.forEach((t) => addUtt(t, 'hub'));

// Dersler, durak sırasıyla
for (const mod of [deste, blackjack, sayim, strateji, poker, pokerstrateji, sapmalar, kasa, kumarhane, elokuma]) {
  const seen = new Map(); // konuşma kutusu → kaç koşuda görüldü
  const ctx = new Map(); // konuşma kutusu → { prev, next } (ilk görüldüğü koşudan)
  const sentSeen = new Map();
  const runs = [];
  for (let i = 0; i < RUNS; i++) {
    const texts = [];
    const { T, L } = mock(texts);
    await mod.run(L, T);
    const seq = texts.map(utterance).filter(Boolean);
    runs.push(seq);
    seq.forEach((u, j) => {
      if (!ctx.has(u)) ctx.set(u, { prev: seq[j - 1] ?? null, next: seq[j + 1] ?? null });
    });
    for (const u of new Set(seq)) seen.set(u, (seen.get(u) ?? 0) + 1);
    for (const s of new Set(seq.flatMap(sentences))) sentSeen.set(s, (sentSeen.get(s) ?? 0) + 1);
  }
  const order = [...new Set(runs.flat())];
  for (const u of order) if (seen.get(u) >= MIN_SEEN) addUtt(u, mod.id, ctx.get(u).prev, ctx.get(u).next);
  // Nadir kutuların içindeki tekrar eden cümleler yedek olarak
  for (const u of order) {
    if (seen.get(u) >= MIN_SEEN) continue;
    for (const s of sentences(u)) if (sentSeen.get(s) >= MIN_SEEN) addSentences(s, mod.id);
  }
}

// Blackjack masası: sabit mesajlar ve koçun bütün olası açıklamaları (cümle cümle)
const game = [];
const gameSrc = readFileSync(new URL('../src/pages/game.js', import.meta.url), 'utf8');
for (const m of gameSrc.matchAll(/msg\(\s*'((?:[^'\\]|\\.)*)'/g)) game.push(m[1].replace(/\\'/g, "'"));
// Poker masasında sesli okunan sabit mesajlar
const pokerSrc = readFileSync(new URL('../src/pages/poker.js', import.meta.url), 'utf8');
for (const m of pokerSrc.matchAll(/msg\(\s*'((?:[^'\\]|\\.)*)'\s*,\s*\{\s*speak: true/g)) game.push(m[1].replace(/\\'/g, "'"));
['kart çek', 'dur', 'double', 'böl'].forEach((n) => game.push(`Koç: burada doğrusu **${n}**.`));
game.push('Doğru hamle.');
const ups = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'A'];
const C = (r) => ({ rank: r, suit: '♠' });
const hands = [];
for (let a = 0; a < 13; a++) for (let b = a; b < 13; b++) hands.push([C(RANKS[a]), C(RANKS[b])]);
for (const r of ['2', '3', '4', '5', '6', '7', '8', '9']) for (const s of ['2', '3', '4', '5', '6', '7']) hands.push([C(r), C(s), C('3')]);
for (const r of ['2', '3', '4', '5']) hands.push([C('A'), C(r), C('2')]);
for (const h of hands) {
  for (const up of ups) {
    for (const opts of [{}, { canSplit: false }, { canDouble: false, canSplit: false }]) {
      game.push(explainAction(h, up, bestAction(h, up, opts)));
      for (let tc = -3; tc <= 6; tc++) {
        const d = deviation(h, up, tc, opts);
        if (d) game.push(`Sayıma göre sapma: ${d.note}.`);
      }
    }
  }
}
game.forEach((t) => addSentences(t, 'game'));

const GROUPS = ['hub', 'deste', 'blackjack', 'sayim', 'strateji', 'poker', 'pokerstrateji', 'game', 'sapmalar', 'kasa', 'kumarhane', 'elokuma'];
const list = [
  ...[...utterances].map(([key, v]) => ({ key, kind: 'utterance', ...v })),
  ...[...sentenceList].map(([key, v]) => ({ key, kind: 'sentence', ...v })),
].sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group));

const manifestPath = new URL('../public/voice/manifest.json', import.meta.url);
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : { clips: {} };
writeFileSync(new URL('./voice-lines.json', import.meta.url), JSON.stringify(list, null, 1));

const VOICE = process.env.CC_VOICE_ID ?? manifest.voice;
const chars = (l) => l.reduce((a, x) => a + x.text.length, 0);
console.log(`Toplam: ${list.length} kayıt (${chars(list)} karakter)`);
for (const g of GROUPS) {
  const l = list.filter((x) => x.group === g);
  const miss = l.filter((x) => !manifest.clips?.[x.key] || manifest.voices?.[x.key] !== VOICE);
  console.log(`  ${g.padEnd(14)} ${String(l.length).padStart(4)} kayıt, ${String(chars(l)).padStart(6)} karakter, eksik ${chars(miss)}`);
}
