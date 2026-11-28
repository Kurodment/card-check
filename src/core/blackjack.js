import { UPCARDS, HARD, SOFT, PAIRS } from './strategy.js';

export const cardValue = (rank) => (rank === 'A' ? 11 : ['J', 'Q', 'K'].includes(rank) ? 10 : Number(rank));

/** El toplamı. soft = en az bir as hâlâ 11 sayılıyor. */
export function handTotal(cards) {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    total += cardValue(c.rank);
    if (c.rank === 'A') aces++;
  }
  while (total > 21 && aces) {
    total -= 10;
    aces--;
  }
  return { total, soft: aces > 0 };
}

export const isBlackjack = (cards) => cards.length === 2 && handTotal(cards).total === 21;

export function describeHand(cards) {
  const { total, soft } = handTotal(cards);
  if (isBlackjack(cards)) return 'Blackjack';
  if (total > 21) return `${total} (patladı)`;
  return soft && total < 21 ? `${total - 10} ya da ${total}` : String(total);
}

const tenish = (r) => (['10', 'J', 'Q', 'K'].includes(r) ? '10' : r);

/** Temel strateji kodu (H, S, D, Ds, P, R) */
export function bestAction(cards, upRank, { canSplit = true, canDouble = true } = {}) {
  const raw = rawAction(cards, upRank, canSplit);
  if (!canDouble && raw === 'D') return 'H';
  if (!canDouble && raw === 'Ds') return 'S';
  if (raw === 'Ds') return 'D';
  if (raw === 'R') return 'H'; // bu masada teslim yok
  return raw;
}

function rawAction(cards, upRank, canSplit) {
  const col = UPCARDS.indexOf(tenish(upRank));
  if (canSplit && cards.length === 2 && tenish(cards[0].rank) === tenish(cards[1].rank)) {
    const r = tenish(cards[0].rank);
    const row = PAIRS.find(([h]) => h === `${r},${r}`);
    if (row) return row[1][col];
  }
  const { total, soft } = handTotal(cards);
  if (soft && total <= 20) {
    if (total === 12) return 'H';
    const row = SOFT.find(([h]) => h === `A,${total - 11}`);
    if (row) {
      const a = row[1][col];
      if (cards.length > 2 && a === 'Ds') return 'S';
      if (cards.length > 2 && a === 'D') return 'H';
      return a;
    }
  }
  if (soft && total >= 21) return 'S';
  const key = total <= 8 ? '8−' : total >= 17 ? '17+' : String(total);
  const a = HARD.find(([h]) => h === key)[1][col];
  if (cards.length > 2 && a === 'D') return 'H';
  return a;
}

/**
 * Hi-Lo sapmaları (Illustrious 18'in bu masada geçerli olanları).
 * Gerçek sayıma göre temel stratejiden farklı bir hamle gerekiyorsa {action, note} döner.
 */
export function deviation(cards, upRank, tc, { canSplit = true, canDouble = true } = {}) {
  const up = tenish(upRank);
  const { total, soft } = handTotal(cards);
  const two = cards.length === 2;
  const pair = two && canSplit && tenish(cards[0].rank) === tenish(cards[1].rank);
  const pairTens = pair && tenish(cards[0].rank) === '10';
  const rules = [
    [pairTens && up === '5' && tc >= 5, 'P', '10,10 krupiye 5: gerçek sayım +5 ve üstünde böl'],
    [pairTens && up === '6' && tc >= 4, 'P', '10,10 krupiye 6: gerçek sayım +4 ve üstünde böl'],
  ];
  if (!soft && !pair) {
    rules.push(
      [total === 16 && up === '10' && tc >= 0, 'S', '16 krupiye 10: gerçek sayım 0 ve üstünde dur'],
      [total === 15 && up === '10' && tc >= 4, 'S', '15 krupiye 10: +4 ve üstünde dur'],
      [total === 16 && up === '9' && tc >= 5, 'S', '16 krupiye 9: +5 ve üstünde dur'],
      [total === 12 && up === '3' && tc >= 2, 'S', '12 krupiye 3: +2 ve üstünde dur'],
      [total === 12 && up === '2' && tc >= 3, 'S', '12 krupiye 2: +3 ve üstünde dur'],
      [total === 12 && up === '4' && tc < 0, 'H', '12 krupiye 4: sayım eksiye düşünce çek'],
      [total === 12 && up === '5' && tc < -2, 'H', '12 krupiye 5: −2 altında çek'],
      [total === 12 && up === '6' && tc < -1, 'H', '12 krupiye 6: −1 altında çek'],
      [total === 13 && up === '2' && tc < -1, 'H', '13 krupiye 2: −1 altında çek'],
      [total === 13 && up === '3' && tc < -2, 'H', '13 krupiye 3: −2 altında çek'],
      [two && canDouble && total === 11 && up === 'A' && tc >= 1, 'D', '11 krupiye as: +1 ve üstünde double'],
      [two && canDouble && total === 10 && up === '10' && tc >= 4, 'D', '10 krupiye 10: +4 ve üstünde double'],
      [two && canDouble && total === 10 && up === 'A' && tc >= 4, 'D', '10 krupiye as: +4 ve üstünde double'],
      [two && canDouble && total === 9 && up === '2' && tc >= 1, 'D', '9 krupiye 2: +1 ve üstünde double'],
      [two && canDouble && total === 9 && up === '7' && tc >= 3, 'D', '9 krupiye 7: +3 ve üstünde double'],
    );
  }
  const hit = rules.find(([cond]) => cond);
  return hit ? { action: hit[1], note: hit[2] } : null;
}

/** Gerçek sayıma göre önerilen bahis birimi (1–8 aralığı) */
export const betUnits = (tc) => (tc <= 1 ? 1 : tc === 2 ? 2 : tc === 3 ? 4 : tc === 4 ? 6 : 8);
