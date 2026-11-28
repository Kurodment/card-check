// Sesli anlatım: tarayıcının konuşma motoru (Web Speech API) ile Türkçe okuma.
import { settings } from './settings.js';

const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
export const voiceSupported = !!synth;

const SUITS = { '♠': 'maça', '♥': 'kupa', '♦': 'karo', '♣': 'sinek' };
const RANKS = { A: 'as', J: 'vale', Q: 'kız', K: 'papaz' };

// İngilizce terimlerin Türkçe ses motorunda doğru okunması için
const SAY_AS = [
  [/Blackjack/gi, 'blekcek'],
  [/Hi-Lo/g, 'hay lo'],
  [/Texas Hold'em/g, 'teksas holdem'],
  [/\brunning count\b/gi, 'raning kaunt'],
  [/\bhit\b/g, 'hit'],
  [/\bstand\b/g, 'stend'],
  [/\bpush\b/g, 'puş'],
  [/\bcheck\b/g, 'çek'],
  [/\bcall\b/g, 'kol'],
  [/\braise\b/g, 'reyz'],
  [/\bfold\b/g, 'fold'],
  [/\bbet\b/g, 'bet'],
  [/\bturn\b/g, 'törn'],
  [/\briver\b/g, 'rivır'],
  [/\bJack\b/g, 'cek'],
  [/\bQueen\b/g, 'kuin'],
  [/\bKing\b/g, 'king'],
  [/\bJoker\b/g, 'joker'],
  [/\bdouble\b/gi, 'dabıl'],
  [/\bsplit\b/gi, 'split'],
];

/** Ekrandaki metni ses motoru için okunabilir hale getirir. */
export function toSpeech(text) {
  let t = String(text)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\*\*/g, '');
  // Kart gösterimi: "7♥" → "kupa 7", "K♠" → "maça papaz"
  t = t.replace(/(10|[2-9AJQK])([♠♥♦♣])/g, (_, r, s) => `${SUITS[s]} ${RANKS[r] ?? r}`);
  t = t.replace(/[♠♥♦♣]/g, (s) => SUITS[s]);
  for (const [re, say] of SAY_AS) t = t.replace(re, say);
  t = t
    .replace(/%\s?(\d)/g, 'yüzde $1')
    .replace(/(\d+)\s?×\s?(\d+)/g, '$1 çarpı $2')
    .replace(/(\d+)\s?÷\s?(\d+)/g, '$1 bölü $2')
    .replace(/(\d)\s?:\s?(\d)/g, '$1 e $2')
    .replace(/([\s(]|^)\+(\d)/g, '$1artı $2')
    .replace(/([\s(]|^)[−-](\d)/g, '$1eksi $2')
    .replace(/(\d)\s?–\s?(\d)/g, '$1 ile $2')
    .replace(/(\d)\s=\s/g, '$1 eşittir ')
    .replace(/\s=\s/g, ', yani ')
    .replace(/ \+ /g, ' artı ')
    .replace(/ [−-] /g, ' eksi ')
    .replace(/→|▶|✓/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
  return t;
}

let voicesCache = [];
function loadVoices() {
  if (!synth) return [];
  voicesCache = synth.getVoices();
  return voicesCache;
}
if (synth) {
  loadVoices();
  synth.addEventListener?.('voiceschanged', loadVoices);
}

/** Türkçe sesler; doğal (online/neural) olanlar önce. */
export function turkishVoices() {
  const list = (voicesCache.length ? voicesCache : loadVoices()).filter((v) => v.lang?.toLowerCase().startsWith('tr'));
  const score = (v) => (/natural|online|neural/i.test(v.name) ? 0 : /google/i.test(v.name) ? 1 : 2);
  return list.sort((a, b) => score(a) - score(b));
}

export function onVoicesReady(fn) {
  if (!synth) return;
  if (synth.getVoices().length) fn();
  synth.addEventListener?.('voiceschanged', fn);
}

function pickVoice() {
  const name = settings.get('voiceName');
  const tr = turkishVoices();
  return (name && tr.find((v) => v.name === name)) || tr[0] || null;
}

// Chrome uzun metinlerde ~15 sn sonra susabiliyor; cümle cümle sıraya koyuyoruz.
function chunks(text) {
  const parts = text.match(/[^.!?…]+[.!?…]*/g) ?? [text];
  const out = [];
  for (const p of parts) {
    const s = p.trim();
    if (!s) continue;
    if (out.length && (out[out.length - 1] + ' ' + s).length < 160) out[out.length - 1] += ' ' + s;
    else out.push(s);
  }
  return out;
}

let token = 0;

export const voice = {
  get enabled() {
    return voiceSupported && settings.get('voiceOn');
  },
  /** Metni okur. Önceki okumayı keser. Bittiğinde (ya da kesildiğinde) çözülen bir Promise döner. */
  say(text, { force = false, queue = false } = {}) {
    if (!voiceSupported || (!force && !settings.get('voiceOn'))) return Promise.resolve(false);
    if (!queue || !synth.speaking) {
      token++;
      synth.cancel();
    }
    const my = token;
    const spoken = toSpeech(text);
    if (!spoken) return Promise.resolve(false);
    const v = pickVoice();
    const list = chunks(spoken);
    return new Promise((resolve) => {
      let i = 0;
      const next = () => {
        if (my !== token) return resolve(false);
        if (i >= list.length) return resolve(true);
        const u = new SpeechSynthesisUtterance(list[i++]);
        u.lang = v?.lang ?? 'tr-TR';
        if (v) u.voice = v;
        u.rate = settings.get('voiceRate');
        u.volume = settings.get('voiceVolume');
        u.onend = next;
        u.onerror = () => resolve(false);
        synth.speak(u);
      };
      next();
    });
  },
  stop() {
    token++;
    synth?.cancel();
  },
};

// Sayfadan çıkınca konuşma da kesilsin.
if (typeof window !== 'undefined') window.addEventListener('pagehide', () => voice.stop());
