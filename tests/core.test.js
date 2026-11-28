import { describe, it, expect } from 'vitest';
import { hiLo, makeDeck, makeShoe } from '../src/core/deck.js';
import { handTotal, isBlackjack, bestAction, deviation, betUnits, explainAction, describeHand } from '../src/core/blackjack.js';
import { HARD, SOFT, PAIRS, UPCARDS } from '../src/core/strategy.js';
import { sentences, utterance, clipKey, normalize } from '../src/core/voice.js';

const C = (s) => ({ rank: s.slice(0, -1), suit: s.slice(-1) });
const H = (s) => s.split(' ').map(C);

describe('deste ve Hi-Lo', () => {
  it('bir destede 52 farklı kart var', () => {
    const d = makeDeck();
    expect(d).toHaveLength(52);
    expect(new Set(d.map((c) => c.rank + c.suit)).size).toBe(52);
  });
  it('bir destenin Hi-Lo toplamı sıfırdır', () => {
    expect(makeDeck().reduce((a, c) => a + hiLo(c.rank), 0)).toBe(0);
  });
  it('Hi-Lo grupları doğru', () => {
    expect(['2', '3', '4', '5', '6'].map(hiLo)).toEqual([1, 1, 1, 1, 1]);
    expect(['7', '8', '9'].map(hiLo)).toEqual([0, 0, 0]);
    expect(['10', 'J', 'Q', 'K', 'A'].map(hiLo)).toEqual([-1, -1, -1, -1, -1]);
  });
  it('6 destelik ayakkabı 312 kart ve karışık', () => {
    const s = makeShoe(6);
    expect(s).toHaveLength(312);
    expect(s.reduce((a, c) => a + hiLo(c.rank), 0)).toBe(0);
  });
});

describe('el toplamı', () => {
  it('as 11 ya da 1 sayılır', () => {
    expect(handTotal(H('A♠ 6♦'))).toEqual({ total: 17, soft: true });
    expect(handTotal(H('A♠ 6♦ 9♣'))).toEqual({ total: 16, soft: false });
    expect(handTotal(H('A♠ A♦'))).toEqual({ total: 12, soft: true });
    expect(handTotal(H('A♠ A♦ 9♣'))).toEqual({ total: 21, soft: true });
  });
  it('resimli kartlar 10 sayılır', () => {
    expect(handTotal(H('K♠ Q♦')).total).toBe(20);
    expect(handTotal(H('J♠ 5♦ 7♣')).total).toBe(22);
  });
  it('blackjack sadece iki kartla 21', () => {
    expect(isBlackjack(H('A♠ K♦'))).toBe(true);
    expect(isBlackjack(H('7♠ 7♦ 7♣'))).toBe(false);
  });
  it('el açıklaması', () => {
    expect(describeHand(H('A♠ K♦'))).toBe('Blackjack');
    expect(describeHand(H('A♠ 6♦'))).toBe('7 ya da 17');
    expect(describeHand(H('K♠ 8♦ 5♣'))).toBe('23 (patladı)');
  });
});

describe('temel strateji', () => {
  it('tablolar her krupiye kartı için bir hamle içerir', () => {
    for (const [, row] of [...HARD, ...SOFT, ...PAIRS]) expect(row).toHaveLength(UPCARDS.length);
  });
  it('bilinen kararlar', () => {
    expect(bestAction(H('10♠ 6♦'), '10')).toBe('H');
    expect(bestAction(H('10♠ 6♦'), '6')).toBe('S');
    expect(bestAction(H('6♠ 5♦'), '6')).toBe('D');
    expect(bestAction(H('8♠ 8♦'), '10')).toBe('P');
    expect(bestAction(H('A♠ A♦'), 'A')).toBe('P');
    expect(bestAction(H('10♠ K♦'), '6')).toBe('S');
    expect(bestAction(H('A♠ 7♦'), '9')).toBe('H');
    expect(bestAction(H('A♠ 7♦'), '7')).toBe('S');
  });
  it('double yapılamıyorsa çek ya da dur', () => {
    expect(bestAction(H('6♠ 5♦'), '6', { canDouble: false })).toBe('H');
    expect(bestAction(H('A♠ 7♦'), '4', { canDouble: false })).toBe('S');
    expect(bestAction(H('4♠ 3♦ 4♣'), '6')).toBe('H');
  });
  it('bölünemiyorsa çift toplam olarak oynanır', () => {
    expect(bestAction(H('8♠ 8♦'), '10', { canSplit: false })).toBe('H');
  });
  it('her el için geçerli bir hamle ve açıklama döner', () => {
    const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
    for (const a of ranks) for (const b of ranks) for (const up of UPCARDS) {
      const h = [{ rank: a, suit: '♠' }, { rank: b, suit: '♥' }];
      const act = bestAction(h, up);
      expect(['H', 'S', 'D', 'P']).toContain(act);
      expect(explainAction(h, up, act).length).toBeGreaterThan(10);
    }
  });
});

describe('sapmalar ve bahis', () => {
  it('16 krupiye 10: gerçek sayım 0 ve üstünde dur', () => {
    expect(deviation(H('10♠ 6♦'), '10', 0)?.action).toBe('S');
    expect(deviation(H('10♠ 6♦'), '10', -1)).toBeNull();
  });
  it('11 krupiye as: +1 ve üstünde double', () => {
    expect(deviation(H('6♠ 5♦'), 'A', 1)?.action).toBe('D');
    expect(deviation(H('6♠ 5♦'), 'A', 0)).toBeNull();
  });
  it('10,10 krupiye 6: +4 ve üstünde böl', () => {
    expect(deviation(H('K♠ Q♦'), '6', 4)?.action).toBe('P');
    expect(deviation(H('K♠ Q♦'), '6', 3)).toBeNull();
  });
  it('12 krupiye 4: sayım eksiye düşünce çek', () => {
    expect(deviation(H('10♠ 2♦'), '4', -1)?.action).toBe('H');
    expect(deviation(H('10♠ 2♦'), '4', 0)).toBeNull();
  });
  it('bahis birimi sayımla artar', () => {
    expect([-2, 1, 2, 3, 4, 5, 9].map(betUnits)).toEqual([1, 1, 2, 4, 6, 8, 8]);
  });
});

describe('ses metinleri', () => {
  it('semboller okunur Türkçeye çevrilir', () => {
    expect(normalize('**A♠** ve 10♥')).toBe('maça as ve kupa 10');
    expect(normalize('sayım +3, oran %18')).toBe('sayım artı 3, oran yüzde 18');
  });
  it('cümlelere bölme ve kayıt anahtarı kararlı', () => {
    const t = 'Bir. İki! Üç?';
    expect(sentences(t)).toEqual(['Bir.', 'İki!', 'Üç?']);
    expect(utterance(t)).toBe('Bir. İki! Üç?');
    expect(clipKey('Bir.')).toBe(clipKey('Bir.'));
    expect(clipKey('Bir.')).not.toBe(clipKey('İki!'));
  });
});
