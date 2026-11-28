// Antrenman geçmişi, zayıf noktalar, günlük seri ve rozetler (localStorage).
import { STORAGE } from './settings.js';

const KEY = STORAGE.train;
const hasLS = typeof localStorage !== 'undefined';
const read = (k) => {
  if (!hasLS) return {};
  try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; }
};

/** Yerel saate göre gün anahtarı: 2026-11-28 */
export function dayKey(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
const dayDiff = (a, b) => Math.round((new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`)) / 86400000);

export const train = {
  load() {
    const s = read(KEY);
    return { history: [], weak: {}, daily: { last: null, streak: 0, best: 0 }, badges: {}, ...s };
  },
  save(s) {
    if (hasLS) try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
    return s;
  },
  /** Bir sorunun sonucu: yanlışsa zayıf noktaya ekle, doğruysa azalt */
  answer(key, ok) {
    const s = this.load();
    const w = s.weak[key] ?? 0;
    const next = ok ? Math.max(0, w - 1) : Math.min(5, w + 2);
    if (next) s.weak[key] = next;
    else delete s.weak[key];
    return this.save(s);
  },
  /** Bir antrenman turunun sonucu */
  session(mode, { right, total, ms = null }) {
    const s = this.load();
    s.history.push({ mode, day: dayKey(), right, total, ms, t: Date.now() });
    if (s.history.length > 400) s.history = s.history.slice(-400);
    if (mode === 'gunluk') {
      const today = dayKey();
      const d = s.daily;
      if (d.last !== today) {
        d.streak = d.last && dayDiff(d.last, today) === 1 ? d.streak + 1 : 1;
        d.last = today;
        d.best = Math.max(d.best, d.streak);
      }
    }
    return this.save(s);
  },
  /** Bugün günlük antrenman yapıldı mı, seri hâlâ sürüyor mu */
  dailyState() {
    const { daily } = this.load();
    const today = dayKey();
    const doneToday = daily.last === today;
    const alive = doneToday || (daily.last && dayDiff(daily.last, today) === 1);
    return { doneToday, streak: alive ? daily.streak : 0, best: daily.best };
  },
};

// --- Rozetler -------------------------------------------------------------------
// Her rozet: id, ad, ne için, kontrol (bütün kayıtlara bakar)
export const BADGES = [
  { id: 'ilk-ders', name: 'İlk adım', desc: 'Bir dersi bitir.', icon: '1', check: (x) => Object.keys(x.progress).length >= 1 },
  { id: 'butun-dersler', name: 'Okulu bitirdin', desc: 'Masadaki 10 dersin hepsini bitir.', icon: '10', check: (x) => Object.keys(x.progress).length >= 10 },
  { id: 'deste-30', name: 'Deste 30', desc: '52 kartlık desteyi 30 saniyenin altında hatasız say.', icon: '30', check: (x) => x.records.deckBest > 0 && x.records.deckBest < 30 },
  { id: 'hizli-500', name: 'Yarım saniye', desc: 'Hızlı kartta hatasız bir turu ortalama 500 ms altında bitir.', icon: '½', check: (x) => x.records.quickBest > 0 && x.records.quickBest < 500 },
  { id: 'seri-10', name: 'Bölme ustası', desc: 'Gerçek sayımda üst üste 10 doğru.', icon: '÷', check: (x) => (x.records.tcBest ?? 0) >= 10 },
  { id: 'gunluk-3', name: 'Üç gün', desc: 'Günlük antrenmanı 3 gün üst üste yap.', icon: '3', check: (x) => x.train.daily.best >= 3 },
  { id: 'gunluk-7', name: 'Bir hafta', desc: 'Günlük antrenmanı 7 gün üst üste yap.', icon: '7', check: (x) => x.train.daily.best >= 7 },
  { id: 'sapma-10', name: 'Sapma ustası', desc: 'Sapma antrenmanında 10 sorunun 10\'unu bil.', icon: '±', check: (x) => x.train.history.some((h) => h.mode === 'sapma' && h.total >= 10 && h.right === h.total) },
  { id: 'out-10', name: 'Out avcısı', desc: 'Out saymada 10 sorunun 10\'unu bil.', icon: '9', check: (x) => x.train.history.some((h) => h.mode === 'out' && h.total >= 10 && h.right === h.total) },
  { id: 'blackjack-100', name: 'Masanın adamı', desc: 'Blackjack masasında 100 el oyna, kararların %95\'i doğru olsun.', icon: '21', check: (x) => (x.game.hands ?? 0) >= 100 && x.game.dec > 0 && x.game.good / x.game.dec >= 0.95 },
  { id: 'poker-50', name: 'Kart okuyucu', desc: 'Poker masasında 50 el oyna, koçla %80 uyum yakala.', icon: '♠', check: (x) => (x.poker.hands ?? 0) >= 50 && x.poker.dec > 0 && x.poker.good / x.poker.dec >= 0.8 },
];

/** Bütün kayıtları tek nesnede topla */
export function snapshot() {
  return {
    progress: read(STORAGE.progress),
    records: read(STORAGE.records),
    game: read(STORAGE.game),
    poker: read(STORAGE.poker),
    train: train.load(),
  };
}

/** Yeni kazanılan rozetleri kaydeder ve döner */
export function checkBadges() {
  const x = snapshot();
  const s = x.train;
  const fresh = [];
  for (const b of BADGES) {
    if (s.badges[b.id]) continue;
    let ok = false;
    try { ok = b.check(x); } catch {}
    if (ok) {
      s.badges[b.id] = dayKey();
      fresh.push(b);
    }
  }
  if (fresh.length) train.save(s);
  return fresh;
}
