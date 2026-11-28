export const SUITS = ['♠', '♥', '♦', '♣'];
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

export const isRed = (suit) => suit === '♥' || suit === '♦';

/** Hi-Lo değeri: 2–6 → +1, 7–9 → 0, 10/J/Q/K/A → −1 */
export function hiLo(rank) {
  if (['2', '3', '4', '5', '6'].includes(rank)) return 1;
  if (['7', '8', '9'].includes(rank)) return 0;
  return -1;
}

export function makeDeck() {
  const deck = [];
  for (const suit of SUITS) for (const rank of RANKS) deck.push({ rank, suit });
  return deck;
}

function randInt(max) {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] % max;
}

export function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function makeShoe(decks = 6) {
  const shoe = [];
  for (let d = 0; d < decks; d++) shoe.push(...makeDeck());
  return shuffle(shoe);
}

export const randomCard = () => ({ rank: RANKS[randInt(13)], suit: SUITS[randInt(4)] });

export const fmtCount = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');

/** Küçük bir DOM kartı (ders sayfasındaki örnekler için). */
export function domCard(card, extra = '') {
  const red = isRed(card.suit) ? ' is-red' : '';
  return `<span class="pcard${red} ${extra}" aria-label="${card.rank}${card.suit}"><span class="pcard__r">${card.rank}</span><span class="pcard__s">${card.suit}</span></span>`;
}

export const stats = {
  key: 'cardcheck.stats.v1',
  load() {
    try { return JSON.parse(localStorage.getItem(this.key)) || {}; } catch { return {}; }
  },
  save(patch) {
    const next = { ...this.load(), ...patch };
    try { localStorage.setItem(this.key, JSON.stringify(next)); } catch {}
    return next;
  },
};
