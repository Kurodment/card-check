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
export function bestAction(cards, upRank) {
  const col = UPCARDS.indexOf(tenish(upRank));
  if (cards.length === 2 && tenish(cards[0].rank) === tenish(cards[1].rank)) {
    const r = tenish(cards[0].rank);
    const row = PAIRS.find(([h]) => h === `${r},${r}`);
    if (row) return row[1][col];
  }
  const { total, soft } = handTotal(cards);
  if (soft && total <= 20) {
    if (total === 12) return 'P';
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
