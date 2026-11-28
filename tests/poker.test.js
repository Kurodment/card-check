import { describe, it, expect } from 'vitest';
import {
  evaluate, startingTier, countOuts, ruleOfTwoFour, requiredEquity, equity, settlePots,
  playHand, botDecide, advise, PERSONALITIES, fullDeck, positionName,
} from '../src/core/poker.js';

const C = (s) => ({ rank: s.slice(0, -1), suit: s.slice(-1) });
const H = (s) => s.split(' ').map(C);
const ev = (s) => evaluate(H(s));

// Tekrarlanabilir rastgelelik
function seeded(seed) {
  let x = seed >>> 0;
  return () => {
    x = (x + 0x6d2b79f5) >>> 0;
    let t = x;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('el değerlendirme', () => {
  it('10 kategori doğru tanınır', () => {
    expect(ev('K♠ 10♦ 7♣ 4♥ 2♠ 3♦ 8♣').cat).toBe(0);
    expect(ev('J♥ J♣ 9♠ 5♦ 3♣ 2♦ 7♣').cat).toBe(1);
    expect(ev('8♠ 8♦ 4♣ 4♥ K♦ 2♣ 6♠').cat).toBe(2);
    expect(ev('7♣ 7♥ 7♠ Q♦ 2♣ 4♦ 9♠').cat).toBe(3);
    expect(ev('5♦ 6♣ 7♥ 8♠ 9♦ K♣ 2♥').cat).toBe(4);
    expect(ev('A♥ J♥ 8♥ 6♥ 2♥ K♣ K♦').cat).toBe(5);
    expect(ev('10♠ 10♥ 10♣ 3♦ 3♠ 2♣ 7♦').cat).toBe(6);
    expect(ev('9♠ 9♥ 9♦ 9♣ 5♠ 2♦ 3♣').cat).toBe(7);
    expect(ev('5♣ 6♣ 7♣ 8♣ 9♣ A♦ A♥').cat).toBe(8);
    expect(ev('10♠ J♠ Q♠ K♠ A♠ 2♦ 3♥').cat).toBe(9);
  });
  it('as-5 kenti (wheel) 5 yüksek sayılır ve 6 yüksek kentten zayıftır', () => {
    const wheel = ev('A♠ 2♦ 3♣ 4♥ 5♠ K♦ 9♣');
    expect(wheel.cat).toBe(4);
    expect(wheel.tb[0]).toBe(5);
    expect(ev('2♦ 3♣ 4♥ 5♠ 6♦ K♦ 9♣').score).toBeGreaterThan(wheel.score);
  });
  it('sıralama: her kategori bir öncekini yener', () => {
    const hands = [
      'K♠ 10♦ 7♣ 4♥ 2♠', 'J♥ J♣ 9♠ 5♦ 3♣', '8♠ 8♦ 4♣ 4♥ K♦', '7♣ 7♥ 7♠ Q♦ 2♣', '5♦ 6♣ 7♥ 8♠ 9♦',
      'A♥ J♥ 8♥ 6♥ 2♥', '10♠ 10♥ 10♣ 3♦ 3♠', '9♠ 9♥ 9♦ 9♣ 5♠', '5♣ 6♣ 7♣ 8♣ 9♣', '10♠ J♠ Q♠ K♠ A♠',
    ].map(ev);
    for (let i = 1; i < hands.length; i++) expect(hands[i].score).toBeGreaterThan(hands[i - 1].score);
  });
  it('aynı türde yan kartlar karar verir', () => {
    expect(ev('K♠ K♥ 9♣ 5♦ 2♠').score).toBeGreaterThan(ev('J♦ J♣ A♥ 8♠ 4♣').score);
    expect(ev('A♠ A♥ K♣ 5♦ 2♠').score).toBeGreaterThan(ev('A♦ A♣ Q♥ 8♠ 4♣').score);
    expect(ev('8♠ 8♦ 4♣ 4♥ K♦').score).toBeGreaterThan(ev('8♥ 8♣ 4♠ 4♦ Q♦').score);
    expect(ev('A♥ K♥ 8♥ 6♥ 2♥').score).toBe(ev('A♦ K♦ 8♦ 6♦ 2♦').score);
  });
  it('7 karttan en iyi 5 seçilir', () => {
    // Ful: iki üçlüden büyük olan üçlü
    const e = ev('9♠ 9♥ 9♦ 4♣ 4♠ 4♦ A♥');
    expect(e.cat).toBe(6);
    expect(e.tb).toEqual([9, 4]);
    // Üç çiftten en iyi ikisi + en iyi yan kart
    expect(ev('K♠ K♥ 7♦ 7♣ 3♠ 3♥ 2♦').tb).toEqual([13, 7, 3]);
  });
  it('Türkçe el adları', () => {
    expect(ev('K♠ K♥ 9♣ 5♦ 2♠').name).toBe('Bir çift (papazlar)');
    expect(ev('10♠ J♠ Q♠ K♠ A♠').name).toBe('Royal floş');
  });
  it('rastgele 7 kartlık 2000 el çöksüz değerlendirilir', () => {
    const rnd = seeded(1);
    for (let n = 0; n < 2000; n++) {
      const d = fullDeck();
      for (let i = 0; i < 7; i++) {
        const j = i + Math.floor(rnd() * (52 - i));
        [d[i], d[j]] = [d[j], d[i]];
      }
      const e = evaluate(d.slice(0, 7));
      expect(e.cat).toBeGreaterThanOrEqual(0);
      expect(e.cat).toBeLessThanOrEqual(9);
    }
  });
});

describe('dersle aynı kurallar', () => {
  it('başlangıç eli grupları', () => {
    expect(startingTier(H('A♠ A♦'))).toBe(1);
    expect(startingTier(H('A♣ K♣'))).toBe(1);
    expect(startingTier(H('8♥ 9♥'))).toBe(3);
    expect(startingTier(H('7♣ 2♦'))).toBe(5);
    expect(startingTier(H('K♠ 4♥'))).toBe(5);
  });
  it('floş umudu 9 out, 2 kuralıyla %18', () => {
    const { outs, draw } = countOuts(H('A♥ 5♥'), H('K♥ 9♥ 2♣ 7♠'));
    expect(outs).toBe(9);
    expect(draw).toBe('floş');
    expect(ruleOfTwoFour(9, 1)).toBe(18);
    expect(ruleOfTwoFour(9, 2)).toBe(36);
  });
  it('açık uçlu kent 8 out', () => {
    expect(countOuts(H('8♠ 9♦'), H('10♣ J♥ 2♠')).outs).toBe(8);
  });
  it('pot oranı: 100 pota 20 bahis → %14; 100 → %33', () => {
    expect(requiredEquity(20, 120)).toBe(14);
    expect(requiredEquity(100, 200)).toBe(33);
  });
  it('koç dersteki örnekte ödemeyi önerir', () => {
    const a = advise({ hole: H('A♥ 5♥'), board: H('K♥ 9♥ 2♣ 7♠'), toCall: 20, pot: 120, position: 'düğme', opponents: 1, raised: true, eq: 0.2 });
    expect(a.action).toBe('call');
    const b = advise({ hole: H('A♥ 5♥'), board: H('K♥ 9♥ 2♣ 7♠'), toCall: 100, pot: 200, position: 'düğme', opponents: 1, raised: true, eq: 0.2 });
    expect(b.action).toBe('fold');
  });
  it('koç kalp 8-9 için erken yerde çekil, düğmede oyna der', () => {
    expect(advise({ hole: H('8♥ 9♥'), board: [], toCall: 10, pot: 15, position: 'erken', opponents: 5, raised: false }).action).toBe('fold');
    expect(advise({ hole: H('8♥ 9♥'), board: [], toCall: 10, pot: 15, position: 'düğme', opponents: 5, raised: false }).action).toBe('call');
  });
  it('yer adları (6 kişilik masa)', () => {
    const act = [0, 1, 2, 3, 4, 5];
    expect([0, 1, 2, 3, 4, 5].map((i) => positionName(i, 0, act))).toEqual(['düğme', 'küçük kör', 'büyük kör', 'erken', 'orta', 'geç']);
  });
  it('olasılık: as çifti tek rakibe karşı ~%85', () => {
    const e = equity(H('A♠ A♦'), [], 1, 2000, seeded(3));
    expect(e).toBeGreaterThan(0.8);
    expect(e).toBeLessThan(0.9);
  });
});

describe('pot dağıtımı', () => {
  it('yan pot: kısa yığın sadece kendi payını kazanabilir', () => {
    const { payouts } = settlePots([
      { id: 0, committed: 50, folded: false, score: 100 },
      { id: 1, committed: 200, folded: false, score: 50 },
      { id: 2, committed: 200, folded: false, score: 10 },
    ], [0, 1, 2]);
    expect(payouts.get(0)).toBe(150);
    expect(payouts.get(1)).toBe(300);
    expect(payouts.get(2) ?? 0).toBe(0);
  });
  it('beraberlikte bölünür, artan fiş düğmenin solundakine', () => {
    const { payouts } = settlePots([
      { id: 0, committed: 15, folded: false, score: 7 },
      { id: 1, committed: 15, folded: false, score: 7 },
      { id: 2, committed: 15, folded: true, score: 0 },
    ], [1, 2, 0]);
    expect(payouts.get(0) + payouts.get(1)).toBe(45);
    expect(payouts.get(1)).toBe(23);
  });
});

describe('masa: botlarla otomatik oyun', () => {
  it('50 el boyunca hata yok ve toplam fiş her elde korunur', async () => {
    const rnd = seeded(42);
    const pers = [null, PERSONALITIES.siki, PERSONALITIES.gevsek, PERSONALITIES.dengeli, PERSONALITIES.gevsek, PERSONALITIES.siki];
    const seats = pers.map((p, i) => ({ id: i, name: `O${i}`, stack: 1000, isHuman: i === 0, pers: p }));
    const total = () => seats.reduce((a, s) => a + s.stack, 0);
    let button = 0;
    let played = 0;
    let showdowns = 0;
    for (let h = 0; h < 50; h++) {
      // Biten yığını yenile (yeni oyuncu masaya oturur)
      for (const s of seats) if (s.stack === 0) s.stack = 1000;
      const before = total();
      const deck = fullDeck();
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }
      const io = {
        decide: async (i, view) => {
          if (seats[i].isHuman) {
            const a = advise({ ...view, eq: equity(view.hole, view.board, view.opponents, 120, rnd) });
            return a.action === 'raise' ? { action: 'raise', amount: view.toCall + view.minRaise * 2 } : a;
          }
          return botDecide(view, seats[i].pers, rnd);
        },
      };
      const out = await playHand({ seats, button, deck, io, eqIterations: 60, rnd });
      expect(out).toBeTruthy();
      expect(total()).toBe(before);
      expect(seats.every((s) => s.stack >= 0 && Number.isInteger(s.stack))).toBe(true);
      expect(out.board.length === 5 || !out.showdown).toBe(true);
      if (out.showdown) showdowns++;
      played++;
      button = (button + 1) % seats.length;
    }
    expect(played).toBe(50);
    expect(showdowns).toBeGreaterThan(3);
  });
});

describe('masa: all-in ve yan potlar', () => {
  it('farklı yığınlarla her elde all-in: toplam korunur', async () => {
    const rnd = seeded(7);
    const seats = [300, 1000, 150, 2000, 600].map((stack, i) => ({ id: i, stack, isHuman: i % 2 === 0, pers: PERSONALITIES.gevsek }));
    const total = () => seats.reduce((a, s) => a + s.stack, 0);
    let button = 0;
    for (let h = 0; h < 40; h++) {
      for (const s of seats) if (s.stack === 0) s.stack = 100 + Math.floor(rnd() * 900);
      const before = total();
      const deck = fullDeck().sort(() => rnd() - 0.5);
      const io = {
        decide: async (i, view) => (seats[i].isHuman ? { action: 'raise', amount: view.stack } : botDecide(view, seats[i].pers, rnd)),
      };
      const out = await playHand({ seats, button, deck, io, eqIterations: 30, rnd });
      expect(total()).toBe(before);
      const paid = [...out.payouts.values()].reduce((a, b) => a + b, 0);
      const committed = [...out.hands.values()].reduce((a, h) => a + h.committed, 0);
      expect(paid).toBe(committed);
      button = (button + 1) % seats.length;
    }
  });
});
