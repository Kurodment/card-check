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

/** Önerilen hamlenin, hiç bilmeyen birinin anlayacağı dilde nedeni. */
export function explainAction(cards, upRank, action) {
  const up = tenish(upRank);
  const upVal = up === 'A' ? 11 : Number(up);
  const weak = upVal >= 2 && upVal <= 6;
  const { total, soft } = handTotal(cards);
  const pair = cards.length === 2 && tenish(cards[0].rank) === tenish(cards[1].rank);
  const r = pair ? tenish(cards[0].rank) : null;

  if (action === 'P') {
    if (r === 'A') return 'İki as birlikte sadece 2 ya da 12 eder. Bölersen her el 11\'den başlar; bir 10 gelirse 21 olur.';
    if (r === '8') return '8 ve 8 = 16, blackjack\'in en kötü elidir. Bölünce iki ayrı el 8\'den başlar, ikisi de 16\'dan iyidir.';
    return weak
      ? 'Krupiye zayıf kart gösteriyor, patlama ihtimali yüksek. Bu durumda iki ayrı el oynayıp ortaya daha çok para koymak kârlıdır.'
      : 'Bu çifti tek el olarak oynamak zayıf kalır; iki ayrı el olarak oynamak uzun vadede daha az kaybettirir.';
  }
  if (action === 'D') {
    return soft
      ? 'Yumuşak elde bir kart daha almak seni patlatmaz ve krupiye zayıf. Tam bahsi büyütme anı: double tek kart alıp bahsi ikiye katlar.'
      : `${total} ile bir kart çekince 10 değerli bir kart (destedeki en sık değer) seni çok güçlü bir ele taşır. Krupiyenin kartı seninkinden zayıf, bu yüzden bahsi ikiye katlamaya değer.`;
  }
  if (action === 'S') {
    if (r === '10') return '20 çok güçlü bir el. Bölüp iki belirsiz ele çevirmeye değmez.';
    if (soft) return `Yumuşak ${total} zaten iyi bir el. Krupiyenin bunu geçmesi zor.`;
    if (total >= 17) return `${total} ile kart çekersen patlama ihtimalin çok yüksek. Dur ve krupiyenin oynamasını bekle.`;
    if (weak) return `Krupiye zayıf kart (${up}) gösteriyor. Kuralı gereği 17'ye kadar çekmek zorunda ve sık sık patlar. Sen ${total} ile risk alma, onun hata yapmasını bekle.`;
    return `${total} ile durmak burada en az kaybettiren seçenek.`;
  }
  // H
  if (total <= 11) return `${total} veya altındayken kart çekmek seni asla patlatmaz; bedava bir şans.`;
  if (soft) return `Yumuşak elde kart çekmek seni patlatmaz: toplam 21'i geçerse as 11 yerine 1 sayılır.`;
  if (total === 12 && (up === '2' || up === '3')) return '12\'de krupiye 2 ya da 3 gösteriyorsa patlama ihtimali yeterince yüksek değil. Kart çekmek biraz daha kârlı.';
  return `Krupiye güçlü kart (${up === 'A' ? 'as' : up}) gösteriyor; büyük ihtimalle 17–21 arası bir el yapacak. ${total} ile durursan çoğu zaman kaybedersin, bu yüzden risk alıp kart çekmek gerekir.`;
}
