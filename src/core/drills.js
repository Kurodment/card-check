// Antrenman soruları. Her üretici bir soru nesnesi döner:
//   { kind, key, prompt, visual, options: [{ label, correct, why }] }
// key: zayıf nokta takibi için (aynı türden hatalı sorular daha sık sorulur).
// visual: masada gösterilecekler { player, dealer, cards, board, hole, tc, tray }
import { RANKS, SUITS, hiLo, fmtCount } from './deck.js';
import { bestAction, deviation, describeHand, handTotal, explainAction } from './blackjack.js';
import { countOuts, ruleOfTwoFour, requiredEquity, fullDeck } from './poker.js';
import { DEVIATIONS } from './strategy.js';

const pick = (arr, rnd) => arr[Math.floor(rnd() * arr.length)];
const card = (rnd) => ({ rank: pick(RANKS, rnd), suit: pick(SUITS, rnd) });
const C = (s) => ({ rank: s.slice(0, -1), suit: s.slice(-1) });
const H = (s) => s.split(' ').map(C);
const shuffleIn = (arr, rnd) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
/** Doğru cevap ve çeldiricilerden benzersiz, sıralı seçenekler */
function numberOptions(right, near, fmt, rnd, why) {
  const set = new Set([right]);
  for (const n of shuffleIn(near, rnd)) {
    if (set.size >= 4) break;
    set.add(n);
  }
  return [...set].sort((a, b) => a - b).map((n) => ({ label: fmt(n), correct: n === right, why: n === right ? why : null }));
}
const LABEL = { H: 'Kart çek', S: 'Dur', D: 'Double', P: 'Böl' };
const isTen = (r) => ['10', 'J', 'Q', 'K'].includes(r);

export const KINDS = {
  deger: 'Kart değeri',
  grup: 'Yığın sayımı',
  gercek: 'Gerçek sayım',
  strateji: 'Temel strateji',
  sapma: 'Sapma',
  deste: 'Deste tahmini',
  out: 'Out sayma',
  oran: 'Pot oranı',
};

const GEN = {
  deger(rnd, weakKey) {
    const c = weakKey ? { rank: weakKey.slice(2), suit: pick(SUITS, rnd) } : card(rnd);
    const v = hiLo(c.rank);
    const group = v > 0 ? '2–6 küçük kartlar +1' : v < 0 ? '10, resimli kartlar ve as −1' : '7, 8, 9 nötr: 0';
    return {
      kind: 'deger', key: `v:${c.rank}`, prompt: 'Bu kartın Hi-Lo değeri?', visual: { cards: [c] },
      options: [-1, 0, 1].map((n) => ({ label: fmtCount(n), correct: n === v, why: n === v ? `${group}.` : null })),
    };
  },
  grup(rnd) {
    const cs = Array.from({ length: 5 }, () => card(rnd));
    const v = cs.reduce((a, c) => a + hiLo(c.rank), 0);
    return {
      kind: 'grup', key: 'g', prompt: 'Bu beş kartın toplam sayımı?', visual: { cards: cs },
      options: numberOptions(v, [v - 2, v - 1, v + 1, v + 2], fmtCount, rnd, 'Birbirini götüren büyük-küçük çiftleri at, kalanları topla.'),
    };
  },
  gercek(rnd) {
    const left = 0.5 * (1 + Math.floor(rnd() * 11));
    const target = Math.floor(rnd() * 9) - 3;
    const rc = Math.round(target * left + (rnd() - 0.5) * left);
    const exact = rc / left;
    const tc = Math.floor(exact);
    const n = (x) => String(x).replace('.', ',');
    return {
      kind: 'gercek', key: 'tc', prompt: `Akan sayım **${fmtCount(rc)}**, kalan deste **${n(left)}**. Gerçek sayım?`, visual: { tray: 6 - left },
      options: numberOptions(tc, [tc - 2, tc - 1, tc + 1, tc + 2, Math.trunc(exact) === tc ? tc + 3 : Math.trunc(exact)], fmtCount, rnd,
        `${fmtCount(rc)} ÷ ${n(left)} = ${n(exact.toFixed(2))}, aşağı yuvarla: ${fmtCount(tc)}.`),
    };
  },
  strateji(rnd, weakKey) {
    let player;
    let up;
    if (weakKey) {
      // "s:16v10" gibi bir anahtardan benzer bir el üret
      const [, hand, u] = weakKey.match(/^s:(.+)v(.+)$/) ?? [];
      up = u;
      player = handFromKey(hand, rnd);
    }
    if (!player) {
      player = [card(rnd), card(rnd)];
      up = pick(['2', '3', '4', '5', '6', '7', '8', '9', '10', 'A'], rnd);
      if (handTotal(player).total === 21) player[1] = { rank: '6', suit: '♦' };
    }
    const right = bestAction(player, up);
    const pair = player[0].rank === player[1].rank || (isTen(player[0].rank) && isTen(player[1].rank));
    const keys = ['H', 'S', 'D', ...(pair ? ['P'] : [])];
    return {
      kind: 'strateji', key: `s:${strategyKey(player)}v${up}`,
      prompt: `Elin **${describeHand(player)}**, krupiye **${up}**. Ne yaparsın?`, visual: { player, dealer: { rank: up === '10' ? pick(['10', 'J', 'Q', 'K'], rnd) : up, suit: pick(SUITS, rnd) } },
      options: keys.map((k) => ({ label: LABEL[k], correct: k === right, why: k === right ? explainAction(player, up, right) : null })),
    };
  },
  sapma(rnd, weakKey) {
    const list = DEVIATIONS.filter((d) => d.hand !== 'Sigorta');
    const d = (weakKey && list.find((x) => `d:${x.hand}v${x.up}` === weakKey)) || pick(list, rnd);
    const player = handFromKey(d.hand.replace(',', '-'), rnd, true);
    const up = d.up;
    // Eşiğin hemen altı ya da üstü
    const above = rnd() < 0.5;
    const tc = above ? d.index + Math.floor(rnd() * 2) : d.index - 1 - Math.floor(rnd() * 2);
    const base = bestAction(player, up);
    const dev = deviation(player, up, tc);
    const right = dev ? dev.action : base;
    const pair = player[0].rank === player[1].rank || (isTen(player[0].rank) && isTen(player[1].rank));
    const keys = [...new Set(['H', 'S', 'D', ...(pair ? ['P'] : []), right])];
    const why = dev ? `Gerçek sayım ${fmtCount(tc)}: ${dev.note}.` : `Gerçek sayım ${fmtCount(tc)}, eşiğe ulaşmadı; temel strateji: ${LABEL[base].toLowerCase()}.`;
    return {
      kind: 'sapma', key: `d:${d.hand}v${d.up}`,
      prompt: `Elin **${describeHand(player)}**, krupiye **${up}**, gerçek sayım **${fmtCount(tc)}**. Ne yaparsın?`,
      visual: { player, dealer: { rank: up === '10' ? 'K' : up, suit: pick(SUITS, rnd) }, tc },
      options: keys.map((k) => ({ label: LABEL[k], correct: k === right, why: k === right ? why : null })),
    };
  },
  deste(rnd) {
    const played = 0.5 * (1 + Math.floor(rnd() * 10));
    const left = 6 - played;
    const n = (x) => String(x).replace('.', ',');
    return {
      kind: 'deste', key: 'deste', prompt: 'Altı desteli ayakkabı. Iskarta tablasına bak: **kaç deste kaldı?**', visual: { tray: played },
      options: numberOptions(left, [left - 1, left - 0.5, left + 0.5, left + 1].filter((x) => x > 0 && x < 6), (x) => `${n(x)} deste`, rnd,
        `Tablada ${n(played)} deste var; 6 − ${n(played)} = ${n(left)} kaldı. Tablanın yanındaki çizgiler yarım desteyi gösterir.`),
    };
  },
  out(rnd) {
    // Kent ya da floş umudu olan rastgele bir flop bul
    for (let tries = 0; tries < 400; tries++) {
      const d = shuffleIn(fullDeck(), rnd);
      const hole = d.slice(0, 2);
      const board = d.slice(2, 5);
      const { outs, draw } = countOuts(hole, board);
      if (!outs) continue;
      return {
        kind: 'out', key: `o:${draw}`, prompt: 'Flop açıldı. **Kaç out\'un var?** (kent ya da floş için)', visual: { hole, board },
        options: numberOptions(outs, [outs - 4, outs - 1, outs + 1, outs + 4, 9, 8, 4].filter((x) => x > 0 && x !== outs), (x) => `${x} out`, rnd,
          `${draw} umudu: ${outs} out. Flop'ta 4 kuralıyla şansın ~%${ruleOfTwoFour(outs, 2)}.`),
      };
    }
    return GEN.oran(rnd);
  },
  oran(rnd) {
    const pot = 20 * (2 + Math.floor(rnd() * 14));
    const bet = 10 * (1 + Math.floor(rnd() * Math.max(1, pot / 10)));
    const need = requiredEquity(bet, pot + bet);
    return {
      kind: 'oran', key: 'oran', prompt: `Potta **${pot}** var, rakip **${bet}** bahis koydu. Ödemen için en az kaç yüzde şans gerekir?`, visual: {},
      options: numberOptions(need, [need - 10, need - 5, need + 5, need + 10, Math.round((bet / pot) * 100)].filter((x) => x > 0 && x < 100), (x) => `%${x}`, rnd,
        `Ödeyeceğin ÷ (pot + rakibin bahsi + senin ödemen) = ${bet} ÷ ${pot + 2 * bet} ≈ %${need}.`),
    };
  },
};

/** Temel strateji anahtarı: sert/yumuşak toplam ya da çift */
function strategyKey(cs) {
  if (cs.length === 2 && (cs[0].rank === cs[1].rank || (isTen(cs[0].rank) && isTen(cs[1].rank)))) return `${isTen(cs[0].rank) ? '10' : cs[0].rank}-${isTen(cs[1].rank) ? '10' : cs[1].rank}`;
  const { total, soft } = handTotal(cs);
  return `${soft ? 'A' : ''}${total}`;
}
/** Anahtardan ("16", "A7", "8-8", "10-10") iki kartlık bir el üretir */
function handFromKey(key, rnd, hardOnly = false) {
  if (!key) return null;
  const suit = () => pick(SUITS, rnd);
  const rankOf = (v) => (v === 10 ? pick(['10', 'J', 'Q', 'K'], rnd) : v === 11 ? 'A' : String(v));
  if (key.includes('-')) {
    const r = key.split('-')[0];
    const v = r === 'A' ? 11 : Number(r);
    return [{ rank: rankOf(v), suit: suit() }, { rank: rankOf(v), suit: suit() }];
  }
  if (key.startsWith('A') && !hardOnly) {
    const rest = Number(key.slice(1)) - 11;
    if (rest < 2 || rest > 9) return null;
    return [{ rank: 'A', suit: suit() }, { rank: String(rest), suit: suit() }];
  }
  const total = Number(key);
  if (!total || total < 5 || total > 20) return null;
  // İki farklı kart, çift olmasın
  for (let a = 10; a >= 2; a--) {
    const b = total - a;
    if (b >= 2 && b <= 10 && b !== a) return shuffleIn([{ rank: rankOf(a), suit: suit() }, { rank: rankOf(b), suit: suit() }], rnd);
  }
  return null;
}

/**
 * Bir soru üretir. weak: { key: ağırlık } — hatalı sorulardan biri %35 ihtimalle tekrar gelir.
 */
export function makeQuestion(kind, rnd = Math.random, weak = {}) {
  const prefix = { deger: 'v:', strateji: 's:', sapma: 'd:' }[kind];
  let weakKey = null;
  if (prefix && rnd() < 0.35) {
    const keys = Object.entries(weak).filter(([k, w]) => k.startsWith(prefix) && w > 0);
    if (keys.length) {
      const total = keys.reduce((a, [, w]) => a + w, 0);
      let r = rnd() * total;
      for (const [k, w] of keys) {
        r -= w;
        if (r <= 0) { weakKey = k; break; }
      }
    }
  }
  const q = GEN[kind](rnd, weakKey);
  q.repeat = !!weakKey;
  return q;
}

/** Günlük karışık set: her türden en az bir soru, toplam n */
export function dailySet(n = 12, rnd = Math.random) {
  const kinds = Object.keys(KINDS);
  const list = [...kinds];
  while (list.length < n) list.push(pick(['deger', 'grup', 'gercek', 'strateji', 'sapma', 'strateji', 'out', 'oran'], rnd));
  return shuffleIn(list.slice(0, n), rnd);
}

export { H as handFromString };
