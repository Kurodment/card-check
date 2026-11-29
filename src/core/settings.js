// Tüm sitenin ayarları tek yerde. Sayfalar okur, Ayarlar sayfası yazar.
const KEY = 'cardcheck.settings.v1';

export const DEFAULTS = {
  // Görüntü
  pixel: true,
  pixelSize: 'orta', // dusuk | orta | yuksek
  grain: true,
  flicker: true,
  animSpeed: 'normal', // yavas | normal | hizli
  // Ses efektleri
  sfxOn: true,
  sfxVolume: 0.7,
  ambienceOn: true,
  ambienceVolume: 0.5,
  // Sesli anlatım
  voiceOn: true,
  voiceName: '', // boş = otomatik (en iyi Türkçe ses)
  voiceRate: 1,
  voiceVolume: 1,
  voiceAuto: false, // konuşma bitince otomatik devam
  voiceGame: true, // blackjack masasında koçu seslendir
  voiceFallback: true, // kaydı olmayan cümlelerde tarayıcı sesi
  // Dersler
  typeSpeed: 'normal', // yavas | normal | hizli | aninda
  textSize: 'normal', // normal | buyuk
  // Blackjack masası
  showCount: true,
  coach: true,
  devs: false,
  quizEvery: 0, // 0 = kapalı
  decks: 6,
  penetration: 75,
  startBank: 1000,
  room: true,
  habits: true,
  vices: true,
  viceItems: { bira: true, viski: true, sigara: true, puro: true }, // masadaki içki ve sigaralar
  viceLayout: null, // eşyaların masadaki yerleri (null = varsayılan)
  cinematic: true,
  voiceRoom: true,
  pokerBots: 4,
  pokerStart: 1000,
  pokerCoach: true,
  pokerPanel: true,
  pokerSpeed: 'normal',
};

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY)) || {};
    // Eski piksel ayarını taşı
    if (raw.pixel === undefined && localStorage.getItem('cardcheck.pixel') === 'off') raw.pixel = false;
    return { ...DEFAULTS, ...raw };
  } catch {
    return { ...DEFAULTS };
  }
}

let cache = load();
const listeners = new Set();

export const settings = {
  get: (k) => cache[k],
  all: () => ({ ...cache }),
  set(k, v) {
    cache = { ...cache, [k]: v };
    try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch {}
    listeners.forEach((fn) => fn(k, v));
  },
  reset() {
    cache = { ...DEFAULTS };
    try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch {}
    listeners.forEach((fn) => fn(null));
  },
  onChange: (fn) => listeners.add(fn),
};

export const ANIM_SCALE = { yavas: 1.5, normal: 1, hizli: 0.6 };
export const PIXEL_LINES = { dusuk: 260, orta: 340, yuksek: 480 };
export const TYPE_STEP = { yavas: 1, normal: 2, hizli: 4, aninda: Infinity };

/** Sitede saklanan diğer veriler (Ayarlar sayfasından silinebilir) */
export const STORAGE = {
  progress: 'cardcheck.progress.v1',
  records: 'cardcheck.stats.v1',
  game: 'cardcheck.game.v1',
  poker: 'cardcheck.poker.v1',
  resume: 'cardcheck.resume.v1',
  train: 'cardcheck.train.v1',
};
