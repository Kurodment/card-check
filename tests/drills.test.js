import { describe, it, expect } from 'vitest';
import { makeQuestion, dailySet, KINDS } from '../src/core/drills.js';
import { train, dayKey, BADGES } from '../src/core/train.js';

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

describe('antrenman soruları', () => {
  for (const kind of Object.keys(KINDS)) {
    it(`${kind}: 300 soruda her zaman tek doğru ve benzersiz seçenekler`, () => {
      const rnd = seeded(kind.length * 31);
      for (let i = 0; i < 300; i++) {
        const q = makeQuestion(kind, rnd);
        expect(q.prompt.length).toBeGreaterThan(5);
        expect(q.options.filter((o) => o.correct)).toHaveLength(1);
        expect(new Set(q.options.map((o) => o.label)).size).toBe(q.options.length);
        expect(q.options.length).toBeGreaterThanOrEqual(2);
        expect(q.options.find((o) => o.correct).why).toBeTruthy();
      }
    });
  }
  it('zayıf noktalar tekrar sorulur', () => {
    const rnd = seeded(5);
    let repeats = 0;
    for (let i = 0; i < 200; i++) {
      const q = makeQuestion('strateji', rnd, { 's:16v10': 5 });
      if (q.repeat) {
        repeats++;
        expect(q.key).toBe('s:16v10');
      }
    }
    expect(repeats).toBeGreaterThan(40);
  });
  it('sapma zayıf noktası doğru eli üretir', () => {
    const q = makeQuestion('sapma', () => 0.1, { 'd:12v3': 3 });
    expect(q.key).toBe('d:12v3');
  });
  it('günlük set her türü içerir', () => {
    const set = dailySet(12, seeded(9));
    expect(set).toHaveLength(12);
    for (const k of Object.keys(KINDS)) expect(set).toContain(k);
  });
});

describe('günlük seri ve rozetler', () => {
  it('gün anahtarı', () => {
    expect(dayKey(new Date(2026, 10, 28))).toBe('2026-11-28');
  });
  it('rozet listesi benzersiz', () => {
    expect(new Set(BADGES.map((b) => b.id)).size).toBe(BADGES.length);
  });
  it('tarayıcı dışında kayıt fonksiyonları çökmez', () => {
    expect(train.load().history).toEqual([]);
  });
});
