// Texas Hold'em: el değerlendirme, başlangıç elleri, out sayma, olasılık ve masa motoru.
// Tarayıcıya dokunmaz; testlerde ve poker masasında aynı kod çalışır.

export const RANK_VALUE = { 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7, 8: 8, 9: 9, 10: 10, J: 11, Q: 12, K: 13, A: 14 };
const VALUE_NAME = { 14: 'as', 13: 'papaz', 12: 'kız', 11: 'vale', 10: '10', 9: '9', 8: '8', 7: '7', 6: '6', 5: '5', 4: '4', 3: '3', 2: '2' };
const PLURAL = { 14: 'aslar', 13: 'papazlar', 12: 'kızlar', 11: 'valeler' };
const plural = (v) => PLURAL[v] ?? `${v}'lar`;

export const CATEGORIES = [
  'Yüksek kart', 'Bir çift', 'İki çift', 'Üçlü', 'Kent', 'Floş', 'Ful', 'Kare', 'Sıralı floş', 'Royal floş',
];

const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
export const fullDeck = () => SUITS.flatMap((suit) => RANKS.map((rank) => ({ rank, suit })));
const key = (c) => c.rank + c.suit;

/** Art arda 5 değer varsa en yüksek kartı (as-5 kenti için 5) döner. values: azalan, benzersiz. */
function straightHigh(values) {
  const set = new Set(values);
  if (set.has(14)) set.add(1);
  for (let hi = 14; hi >= 5; hi--) {
    let ok = true;
    for (let k = 0; k < 5; k++) if (!set.has(hi - k)) { ok = false; break; }
    if (ok) return hi;
  }
  return 0;
}

/**
 * 5–7 karttan en iyi 5 kartlık el.
 * Dönen: { cat: 0..9, tb: [eşitlik bozucular], score: karşılaştırılabilir sayı, name }
 */
export function evaluate(cards) {
  const vals = cards.map((c) => RANK_VALUE[c.rank]);
  const counts = new Map();
  for (const v of vals) counts.set(v, (counts.get(v) ?? 0) + 1);
  const bySuit = new Map();
  for (const c of cards) {
    if (!bySuit.has(c.suit)) bySuit.set(c.suit, []);
    bySuit.get(c.suit).push(RANK_VALUE[c.rank]);
  }
  const uniq = [...counts.keys()].sort((a, b) => b - a);
  // Gruplar: önce adede, sonra değere göre
  const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);

  let flushVals = null;
  for (const vs of bySuit.values()) if (vs.length >= 5) flushVals = vs.sort((a, b) => b - a);

  let cat;
  let tb;
  const sf = flushVals ? straightHigh([...new Set(flushVals)]) : 0;
  if (sf) {
    cat = sf === 14 ? 9 : 8;
    tb = [sf];
  } else if (groups[0][1] === 4) {
    const q = groups[0][0];
    cat = 7;
    tb = [q, uniq.find((v) => v !== q)];
  } else if (groups[0][1] === 3 && groups.length > 1 && groups[1][1] >= 2) {
    cat = 6;
    tb = [groups[0][0], groups[1][0]];
  } else if (flushVals) {
    cat = 5;
    tb = flushVals.slice(0, 5);
  } else if (straightHigh(uniq)) {
    cat = 4;
    tb = [straightHigh(uniq)];
  } else if (groups[0][1] === 3) {
    const t = groups[0][0];
    cat = 3;
    tb = [t, ...uniq.filter((v) => v !== t).slice(0, 2)];
  } else if (groups[0][1] === 2 && groups[1]?.[1] === 2) {
    const [p1, p2] = [groups[0][0], groups[1][0]];
    cat = 2;
    tb = [p1, p2, uniq.find((v) => v !== p1 && v !== p2)];
  } else if (groups[0][1] === 2) {
    const p = groups[0][0];
    cat = 1;
    tb = [p, ...uniq.filter((v) => v !== p).slice(0, 3)];
  } else {
    cat = 0;
    tb = uniq.slice(0, 5);
  }
  let score = cat;
  for (let i = 0; i < 5; i++) score = score * 15 + (tb[i] ?? 0);
  return { cat, tb, score, name: handName(cat, tb) };
}

function handName(cat, tb) {
  const n = (v) => VALUE_NAME[v];
  switch (cat) {
    case 9: return 'Royal floş';
    case 8: return `Sıralı floş (${n(tb[0])} yüksek)`;
    case 7: return `Kare (${plural(tb[0])})`;
    case 6: return `Ful (${plural(tb[0])} ve ${plural(tb[1])})`;
    case 5: return `Floş (${n(tb[0])} yüksek)`;
    case 4: return `Kent (${n(tb[0])} yüksek)`;
    case 3: return `Üçlü (${plural(tb[0])})`;
    case 2: return `İki çift (${plural(tb[0])} ve ${plural(tb[1])})`;
    case 1: return `Bir çift (${plural(tb[0])})`;
    default: return `Yüksek kart (${n(tb[0])})`;
  }
}

// --- Başlangıç elleri ------------------------------------------------------------
/**
 * Poker stratejisi dersiyle aynı gruplar:
 * 1 çok güçlü (büyük çiftler, as-papaz), 2 güçlü, 3 bazen oynanır (orta çiftler, aynı takım bağlı kartlar,
 * aynı takımdan küçük kartlı as), 4 sadece geç yerde ve ucuza, 5 çekil.
 */
export function startingTier([a, b]) {
  const [hi, lo] = [RANK_VALUE[a.rank], RANK_VALUE[b.rank]].sort((x, y) => y - x);
  const suited = a.suit === b.suit;
  const gap = hi - lo;
  if (hi === lo) {
    if (hi >= 12) return 1;
    if (hi >= 10) return 2;
    if (hi >= 7) return 3;
    return 4;
  }
  if (hi === 14 && lo === 13) return 1;
  if (hi === 14 && lo >= 11) return 2;
  if (hi === 13 && lo === 12 && suited) return 2;
  if (hi === 14 && suited) return 3;
  if (hi >= 12 && lo >= 10) return 3;
  if (suited && gap === 1 && lo >= 5) return 3;
  if (hi === 13 && lo >= 10) return 4;
  if (suited && gap <= 2 && lo >= 4) return 4;
  if (hi === 14 && lo >= 9) return 4;
  return 5;
}
export const TIER_TEXT = {
  1: 'çok güçlü bir başlangıç eli',
  2: 'güçlü bir başlangıç eli',
  3: 'bazen oynanan bir el',
  4: 'zayıf, ancak geç yerde ve ucuza oynanan bir el',
  5: 'zayıf bir el',
};

// --- Out ve olasılık ----------------------------------------------------------------
/**
 * Kent ya da floş umudu için out sayısı (dersteki tanımla): kalan kartlardan hangileri
 * elini kent veya daha iyisine çıkarır. Zaten kent ya da daha iyisi varsa 0.
 */
export function countOuts(hole, board) {
  if (board.length < 3 || board.length > 4) return { outs: 0, draw: null };
  const now = evaluate([...hole, ...board]);
  if (now.cat >= 4) return { outs: 0, draw: null };
  const seen = new Set([...hole, ...board].map(key));
  let outs = 0;
  let flush = 0;
  for (const c of fullDeck()) {
    if (seen.has(key(c))) continue;
    const e = evaluate([...hole, ...board, c]);
    // Sadece masadaki kartlarla oluşan kent/floş sayılmaz (herkesin elinde olur)
    if (e.cat >= 4 && evaluate([...board, c]).cat < 4) {
      outs++;
      if (e.cat === 5 || e.cat >= 8) flush++;
    }
  }
  const draw = !outs ? null : flush >= 8 ? 'floş' : flush ? 'floş ve kent' : 'kent';
  return { outs, draw };
}

/** Dersteki kısa yol: outs × 2 (bir kart kaldıysa) ya da × 4 (iki kart kaldıysa). */
export const ruleOfTwoFour = (outs, cardsToCome) => Math.min(100, outs * (cardsToCome === 2 ? 4 : 2));

/** Ödemenin istediği kazanma şansı (%): ödenecek ÷ (pot + ödenecek). pot = ortadaki her şey. */
export const requiredEquity = (toCall, pot) => (toCall <= 0 ? 0 : Math.round((toCall / (pot + toCall)) * 100));

/**
 * Rakiplerin kartlarını bilmeden, rastgele eller varsayarak kazanma şansı (0..1).
 * Beraberlik yarım sayılır.
 */
export function equity(hole, board, opponents, iterations = 300, rnd = Math.random) {
  if (opponents <= 0) return 1;
  const seen = new Set([...hole, ...board].map(key));
  const rest = fullDeck().filter((c) => !seen.has(key(c)));
  let win = 0;
  for (let it = 0; it < iterations; it++) {
    // Kısmi karıştırma: gereken kadar kart çek
    const need = 5 - board.length + opponents * 2;
    for (let i = 0; i < need; i++) {
      const j = i + Math.floor(rnd() * (rest.length - i));
      [rest[i], rest[j]] = [rest[j], rest[i]];
    }
    const full = [...board, ...rest.slice(0, 5 - board.length)];
    const me = evaluate([...hole, ...full]).score;
    let best = 0;
    let tie = 1;
    let off = 5 - board.length;
    for (let o = 0; o < opponents; o++) {
      const s = evaluate([rest[off], rest[off + 1], ...full]).score;
      off += 2;
      if (s > best) { best = s; tie = 1; } else if (s === best) tie++;
    }
    if (me > best) win += 1;
    else if (me === best) win += 1 / (tie + 1);
  }
  return win / iterations;
}

// --- Pot dağıtımı ---------------------------------------------------------------
/**
 * Yan potlarla birlikte potu böler.
 * players: [{ id, committed, folded, score }] (score sadece çekilmeyenlerde)
 * order: kalan fişin kime gideceği sırası (düğmenin solundan başlayarak oyuncu id'leri)
 * Dönen: { pots: [{ amount, winners: [id] }], payouts: Map(id → kazanç) }
 */
export function settlePots(players, order) {
  const levels = [...new Set(players.map((p) => p.committed).filter((c) => c > 0))].sort((a, b) => a - b);
  const pots = [];
  let prev = 0;
  for (const level of levels) {
    let amount = 0;
    for (const p of players) amount += Math.max(0, Math.min(p.committed, level) - prev);
    const eligible = players.filter((p) => !p.folded && p.committed >= level);
    prev = level;
    if (!amount) continue;
    if (!eligible.length) {
      // Herkes çekilmişse (olmamalı) son potla birleştir
      if (pots.length) pots[pots.length - 1].amount += amount;
      continue;
    }
    const best = Math.max(...eligible.map((p) => p.score ?? 0));
    const winners = eligible.filter((p) => (p.score ?? 0) === best).map((p) => p.id);
    const last = pots[pots.length - 1];
    if (last && last.winners.join() === winners.join()) last.amount += amount;
    else pots.push({ amount, winners });
  }
  const payouts = new Map();
  for (const pot of pots) {
    const share = Math.floor(pot.amount / pot.winners.length);
    let rem = pot.amount - share * pot.winners.length;
    for (const id of pot.winners) payouts.set(id, (payouts.get(id) ?? 0) + share);
    for (const id of order) {
      if (!rem) break;
      if (pot.winners.includes(id)) {
        payouts.set(id, payouts.get(id) + 1);
        rem--;
      }
    }
  }
  return { pots, payouts };
}

// --- Masa motoru -------------------------------------------------------------------
export const STREETS = ['preflop', 'flop', 'turn', 'river'];
export const STREET_NAMES = { preflop: 'kartlar dağıtıldı', flop: 'flop', turn: 'turn', river: 'river' };

/** Oyuncunun masadaki yeri, sırası gelen oyunculara göre (dersteki adlarla). */
export function positionName(seatIndex, buttonIndex, active) {
  const n = active.length;
  const i = active.indexOf(seatIndex);
  const b = active.indexOf(buttonIndex);
  const d = (i - b + n) % n; // 0 = düğme, 1 = küçük kör, 2 = büyük kör
  if (d === 0) return 'düğme';
  if (n === 2) return 'büyük kör';
  if (d === 1) return 'küçük kör';
  if (d === 2) return 'büyük kör';
  const fromEnd = n - d; // 1 = düğmeden hemen önce
  if (fromEnd === 1) return 'geç';
  if (fromEnd === 2 && n >= 5) return 'orta';
  return 'erken';
}
const LATE = new Set(['düğme', 'geç']);

/**
 * Koçun önerisi. Dersteki kurallarla: başlangıç eli + yer (preflop), sonrasında
 * yapılmış el ya da out sayısı ile pot oranı karşılaştırması.
 * Dönen: { action: 'fold'|'check'|'call'|'raise', reason }
 */
export function advise({ hole, board, toCall, pot, position, opponents, raised, eq }) {
  if (!board.length) {
    const tier = startingTier(hole);
    const late = LATE.has(position);
    const what = TIER_TEXT[tier];
    if (tier === 1) return { action: 'raise', reason: `Bu ${what}. Her yerden oynanır; bahsi artır.` };
    if (tier === 2) return raised
      ? { action: 'call', reason: `Bu ${what}. Biri artırdı; öde ve floptan sonra bak.` }
      : { action: 'raise', reason: `Bu ${what}. Kimse artırmadı; sen artır.` };
    if (tier === 3) {
      if (late && !raised) return { action: toCall ? 'call' : 'check', reason: `Bu ${what}. Geç yerdesin ve kimse artırmadı; ucuza oyna.` };
      if (!toCall) return { action: 'check', reason: `Bu ${what}. Para koymadan devam edebilirsin; pas geç.` };
      return { action: 'fold', reason: `Bu ${what}. ${late ? 'Biri artırdı' : `Yerin ${position}`}; ucuza giremiyorsun, çekil.` };
    }
    if (tier === 4 && late && !raised) return { action: toCall ? 'call' : 'check', reason: `Bu ${what}. Düğmeye yakınsın ve kimse artırmadı; ucuza dene.` };
    if (!toCall) return { action: 'check', reason: `Bu ${what}, ama ödemen gereken bir şey yok; pas geç.` };
    return { action: 'fold', reason: `Bu ${what}${tier === 4 ? ` ve yerin ${position}` : ''}. Çekil.` };
  }
  const made = evaluate([...hole, ...board]);
  const boardOnly = board.length >= 5 ? evaluate(board) : null;
  const usesHole = !boardOnly || made.score > boardOnly.score;
  const strong = usesHole && (made.cat >= 2 || (made.cat === 1 && isTopPair(hole, board, made)));
  const left = board.length === 3 ? 2 : board.length === 4 ? 1 : 0;
  const { outs, draw } = left ? countOuts(hole, board) : { outs: 0, draw: null };
  const need = requiredEquity(toCall, pot);
  const pct = Math.round(eq * 100);
  if (!toCall) {
    if (strong) return { action: 'raise', reason: `Elin ${made.name.toLowerCase()}, güçlü. Bahis koy; zayıf eller sana para versin.` };
    if (outs >= 8 && opponents <= 2) return { action: 'raise', reason: `${outs} out'lu ${draw} umudun var. Az rakibe karşı bahis koymak onları çekilmeye zorlayabilir.` };
    return { action: 'check', reason: `Elin ${made.name.toLowerCase()}. Bedava kart görmek için pas geç.` };
  }
  if (strong && eq >= 0.6) return { action: 'raise', reason: `Elin ${made.name.toLowerCase()} ve şansın yaklaşık %${pct}. Artır.` };
  if (outs && made.cat < 2) {
    const mine = ruleOfTwoFour(outs, left);
    const verdict = mine >= need ? 'call' : 'fold';
    return {
      action: verdict,
      reason: `${outs} out var (${draw}). ${left === 2 ? '4' : '2'} kuralıyla şansın ~%${mine}, ödemen %${need} istiyor: ${verdict === 'call' ? 'öde' : 'çekil'}.`,
    };
  }
  if (pct >= need + 5) return { action: 'call', reason: `Kazanma şansın yaklaşık %${pct}, ödemen %${need} istiyor. Öde.` };
  return { action: 'fold', reason: `Kazanma şansın yaklaşık %${pct}, ödemen %${need} istiyor. Şansın yetmiyor; çekil.` };
}

function isTopPair(hole, board, made) {
  const top = Math.max(...board.map((c) => RANK_VALUE[c.rank]));
  return made.tb[0] >= top && hole.some((c) => RANK_VALUE[c.rank] === made.tb[0]);
}

// --- Botlar --------------------------------------------------------------------------
export const PERSONALITIES = {
  siki: { name: 'sıkı', maxTier: 2, lateTier: 3, aggr: 0.7, bluff: 0.04, callMargin: 0.02 },
  gevsek: { name: 'gevşek', maxTier: 4, lateTier: 5, aggr: 0.3, bluff: 0.12, callMargin: -0.08 },
  dengeli: { name: 'dengeli', maxTier: 3, lateTier: 4, aggr: 0.5, bluff: 0.07, callMargin: 0 },
};

/** Botun kararı. Kendi kartlarını ve masayı bilir; rakiplerin kartlarını bilmez. */
export function botDecide(view, pers, rnd = Math.random) {
  const { hole, board, toCall, pot, position, opponents, raised, stack, minRaise, bb, eq } = view;
  const late = LATE.has(position);
  const raiseTo = (mult) => {
    const target = Math.round((toCall + Math.max(minRaise, pot * mult)) / 5) * 5;
    return Math.min(stack, Math.max(target, toCall + minRaise));
  };
  if (!board.length) {
    const tier = startingTier(hole);
    const limit = late && !raised ? pers.lateTier : pers.maxTier;
    if (tier === 1) return rnd() < 0.85 ? { action: 'raise', amount: raiseTo(raised ? 1 : 0.8) } : { action: toCall ? 'call' : 'check' };
    if (tier <= limit) {
      if (!toCall) return rnd() < pers.aggr * 0.5 ? { action: 'raise', amount: raiseTo(0.7) } : { action: 'check' };
      if (toCall > bb * (tier <= 2 ? 12 : 4) && rnd() > pers.aggr) return { action: 'fold' };
      return rnd() < pers.aggr * (tier <= 2 ? 0.6 : 0.2) ? { action: 'raise', amount: raiseTo(0.8) } : { action: 'call' };
    }
    if (!toCall) return { action: 'check' };
    return rnd() < pers.bluff * 0.5 ? { action: 'call' } : { action: 'fold' };
  }
  const need = toCall / (pot + toCall);
  if (!toCall) {
    if (eq > 0.62 && rnd() < pers.aggr + 0.2) return { action: 'raise', amount: raiseTo(0.6) };
    if (opponents <= 2 && rnd() < pers.bluff) return { action: 'raise', amount: raiseTo(0.5) };
    return { action: 'check' };
  }
  if (eq > 0.72 && rnd() < pers.aggr) return { action: 'raise', amount: raiseTo(0.75) };
  if (eq >= need + pers.callMargin) return { action: 'call' };
  if (rnd() < pers.bluff * 0.3) return { action: 'call' };
  return { action: 'fold' };
}

/**
 * Bir el oynatır. Fişlerin hepsi player.stack ve potta; el sonunda toplam korunur.
 * seats: [{ id, name, stack, isHuman, pers }] (yığını 0 olanlar oynamaz)
 * io.decide(seat, view) → Promise<{ action, amount? }>   (amount = bu turda ortaya koyulacak toplam ek para)
 * io.event(type, data) → Promise   (arayüz animasyonları için; isteğe bağlı)
 */
export async function playHand({ seats, button, sb = 5, bb = 10, deck, io, eqIterations = 250, rnd = Math.random }) {
  const ev = (t, d) => io.event?.(t, d);
  const active = seats.map((s, i) => (s.stack > 0 ? i : -1)).filter((i) => i >= 0);
  if (active.length < 2) return null;
  const next = (i, list = active) => list[(list.indexOf(i) + 1) % list.length];
  const btn = active.includes(button) ? button : active[0];
  const st = new Map(active.map((i) => [i, { hole: [], committed: 0, street: 0, folded: false, allIn: false, acted: false }]));
  const board = [];
  const draw = () => deck.pop();

  const put = (i, amount) => {
    const s = seats[i];
    const p = st.get(i);
    const a = Math.min(amount, s.stack);
    s.stack -= a;
    p.committed += a;
    p.street += a;
    if (!s.stack) p.allIn = true;
    return a;
  };
  const pot = () => [...st.values()].reduce((a, p) => a + p.committed, 0);
  const live = () => active.filter((i) => !st.get(i).folded);

  // Körler
  const sbSeat = active.length === 2 ? btn : next(btn);
  const bbSeat = next(sbSeat);
  const sbAmt = put(sbSeat, sb);
  const bbAmt = put(bbSeat, bb);
  await ev('blinds', { sbSeat, bbSeat, sb: sbAmt, bb: bbAmt, button: btn });
  const dealOrder = [];
  for (let k = next(btn), n = 0; n < active.length; k = next(k), n++) dealOrder.push(k);
  for (let r = 0; r < 2; r++) for (const i of dealOrder) st.get(i).hole.push(draw());
  await ev('deal', { hole: new Map([...st].map(([i, p]) => [i, p.hole])) });

  let first = next(bbSeat);
  for (let street = 0; street < 4; street++) {
    if (street > 0) {
      const n = street === 1 ? 3 : 1;
      draw(); // yakılan kart
      const cards = Array.from({ length: n }, draw);
      board.push(...cards);
      await ev('board', { street: STREETS[street], cards, board: [...board] });
      for (const p of st.values()) { p.street = 0; p.acted = false; }
      first = next(btn); // flop'tan sonra düğmenin solundaki ilk oyuncu başlar (çekilmişse döngü atlar)
    }
    let bet = street === 0 ? bb : 0;
    let minRaise = bb;
    let raised = false;
    let i = first;
    let guard = 0;
    // Sırası gelen: çekilmemiş, all-in olmamış, ya henüz konuşmamış ya da bahsin gerisinde
    const pending = () => live().filter((k) => !st.get(k).allIn && (!st.get(k).acted || st.get(k).street < bet));
    while (live().length > 1 && pending().length && guard++ < 200) {
      const p = st.get(i);
      if (p.folded || p.allIn || (p.acted && p.street >= bet)) { i = next(i); continue; }
      // Herkes all-in ise ve bu oyuncu bahsi zaten karşılıyorsa oynatma
      const others = live().filter((k) => k !== i && !st.get(k).allIn);
      if (!others.length && p.street >= bet) { p.acted = true; i = next(i); continue; }
      const seat = seats[i];
      const toCall = Math.min(bet - p.street, seat.stack);
      const view = {
        hole: p.hole, board: [...board], toCall, pot: pot(), bet, minRaise, raised, stack: seat.stack, bb,
        position: positionName(i, btn, active), opponents: live().length - 1, street: STREETS[street],
        committed: p.street,
      };
      if (!seat.isHuman) view.eq = board.length || startingTier(p.hole) <= 4 ? equity(p.hole, board, view.opponents, eqIterations, rnd) : 0.3;
      let d = await io.decide(i, view);
      // Kurallara uydur
      if (d.action === 'check' && toCall > 0) d = { action: 'call' };
      if (d.action === 'call' && toCall === 0) d = { action: 'check' };
      if (d.action === 'raise') {
        const maxAdd = seat.stack;
        let add = Math.min(maxAdd, Math.max(d.amount ?? 0, toCall + minRaise));
        if (add <= toCall) d = { action: 'call' };
        else {
          const newBet = p.street + add;
          const inc = newBet - bet;
          if (inc >= minRaise) { minRaise = inc; }
          put(i, add);
          // Tam bir artırma değilse (kısa all-in) diğerlerinin hakkı yeniden açılmaz ama yine de karşılamaları gerekir
          if (newBet > bet) {
            bet = newBet;
            raised = true;
            for (const k of live()) if (k !== i && inc >= minRaise) st.get(k).acted = false;
          }
          p.acted = true;
          await ev('action', { seat: i, action: seat.stack ? 'raise' : 'allin', amount: add, to: p.street, pot: pot(), street: STREETS[street], view });
          i = next(i);
          continue;
        }
      }
      if (d.action === 'fold') {
        p.folded = true;
        p.acted = true;
        await ev('action', { seat: i, action: 'fold', pot: pot(), street: STREETS[street], view });
      } else if (d.action === 'check') {
        p.acted = true;
        await ev('action', { seat: i, action: 'check', pot: pot(), street: STREETS[street], view });
      } else {
        const a = put(i, toCall);
        p.acted = true;
        await ev('action', { seat: i, action: seat.stack ? 'call' : 'allin', amount: a, pot: pot(), street: STREETS[street], view });
      }
      i = next(i);
    }
    if (live().length < 2) break;
    await ev('streetEnd', { street: STREETS[street], pot: pot() });
  }

  // Eksik ortak kartları aç (herkes all-in kaldıysa)
  const showdown = live().length > 1;
  if (showdown) {
    while (board.length < 5) {
      const n = board.length === 0 ? 3 : 1;
      draw();
      const cards = Array.from({ length: n }, draw);
      board.push(...cards);
      await ev('board', { street: STREETS[board.length === 3 ? 1 : board.length === 4 ? 2 : 3], cards, board: [...board], runout: true });
    }
  }
  const results = active.map((k) => {
    const p = st.get(k);
    const e = showdown && !p.folded ? evaluate([...p.hole, ...board]) : null;
    return { id: k, committed: p.committed, folded: p.folded, score: e ? e.score : p.folded ? 0 : 1, hand: e };
  });
  const order = [];
  for (let k = next(btn), n = 0; n < active.length; k = next(k), n++) order.push(k);
  const { pots, payouts } = settlePots(results, order);
  for (const [k, amount] of payouts) seats[k].stack += amount;
  const out = {
    board, showdown, pots, payouts,
    hands: new Map(results.map((r) => [r.id, { hole: st.get(r.id).hole, folded: r.folded, hand: r.hand, committed: r.committed }])),
  };
  await ev('end', out);
  return out;
}
