// Sesli anlatım.
// Her metin cümlelere bölünür. Önceden kaydedilmiş (ElevenLabs) bir cümle varsa o dosya çalınır,
// yoksa tarayıcının konuşma motoru (Web Speech API) okur.
import { settings } from './settings.js';
import { sfx } from './sfx.js';

const hasWindow = typeof window !== 'undefined';
const synth = hasWindow ? window.speechSynthesis : null;
export const voiceSupported = !!synth || (hasWindow && typeof Audio !== 'undefined');

const SUITS = { '♠': 'maça', '♥': 'kupa', '♦': 'karo', '♣': 'sinek' };
const RANKS = { A: 'as', J: 'vale', Q: 'kız', K: 'papaz' };

/** Ekrandaki metni sembolsüz, okunabilir Türkçe metne çevirir (kayıtlar ve anahtarlar bunu kullanır). */
export function normalize(text) {
  let t = String(text)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\*\*/g, '');
  t = t.replace(/(10|[2-9AJQK])([♠♥♦♣])/g, (_, r, s) => `${SUITS[s]} ${RANKS[r] ?? r}`);
  t = t.replace(/[♠♥♦♣]/g, (s) => SUITS[s]);
  return t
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
    .replace(/\s+([,.!?])/g, '$1')
    .replace(/^,\s*/, '')
    .trim();
}

// Tarayıcı sesi İngilizce kelimeleri yanlış okur; sadece onun için okunuş düzeltmesi.
const SAY_AS = [
  [/Blackjack/gi, 'blekcek'],
  [/Hi-Lo/g, 'hay lo'],
  [/Texas Hold'em/g, 'teksas holdem'],
  [/\brunning count\b/gi, 'raning kaunt'],
  [/\bstand\b/g, 'stend'],
  [/\bpush\b/g, 'puş'],
  [/\bcheck\b/g, 'çek'],
  [/\bcall\b/g, 'kol'],
  [/\braise\b/g, 'reyz'],
  [/\bturn\b/g, 'törn'],
  [/\briver\b/g, 'rivır'],
  [/\bJack\b/g, 'cek'],
  [/\bQueen\b/g, 'kuin'],
  [/\bdouble\b/gi, 'dabıl'],
];
const phonetic = (t) => SAY_AS.reduce((s, [re, say]) => s.replace(re, say), t);

/** Normalleştirilmiş metni cümlelere böler. Kayıt anahtarları bu cümlelerdir. */
export function sentences(text) {
  const t = normalize(text);
  return (t.match(/[^.!?…]+[.!?…]*/g) ?? [])
    .map((s) => s.trim())
    .filter((s) => /[\p{L}\d]/u.test(s));
}

/** Bir konuşma kutusunun tamamı (kayıtlar kutu kutu tek parça üretilir). */
export function utterance(text) {
  return sentences(text).join(' ');
}

/** Cümlenin kayıt anahtarı (FNV-1a, 32 bit) */
export function clipKey(sentence) {
  let h = 0x811c9dc5;
  for (const ch of sentence) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

// --- Kayıtlar ------------------------------------------------------------------
let manifest = null;
const manifestReady = hasWindow
  ? fetch('./voice/manifest.json')
      .then((r) => (r.ok ? r.json() : {}))
      .then((m) => (manifest = m))
      .catch(() => (manifest = {}))
  : Promise.resolve({});
const hasClip = (key) => !!manifest?.clips?.[key];

// --- Tarayıcı sesi ---------------------------------------------------------------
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

// --- Oynatma -----------------------------------------------------------------------
let token = 0;
let audio = null;
let queueTail = Promise.resolve();

function playClip(key, my) {
  return new Promise((resolve) => {
    if (my !== token) return resolve(false);
    audio = new Audio(`./voice/${key}.mp3`);
    audio.volume = settings.get('voiceVolume');
    audio.playbackRate = settings.get('voiceRate');
    audio.preservesPitch = true;
    sfx.routeVoice(audio);
    audio.onended = () => resolve(true);
    audio.onerror = () => resolve(false);
    audio.play().catch(() => resolve(false));
  });
}

function speakSynth(text, my) {
  return new Promise((resolve) => {
    if (!synth || my !== token) return resolve(false);
    // Tarayıcılar, kullanıcı sayfayla etkileşmeden konuşmayı engelliyor
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return resolve(false);
    const v = pickVoice();
    const u = new SpeechSynthesisUtterance(phonetic(text));
    u.lang = v?.lang ?? 'tr-TR';
    if (v) u.voice = v;
    u.rate = settings.get('voiceRate');
    u.volume = settings.get('voiceVolume');
    u.onend = () => resolve(true);
    u.onerror = () => resolve(false);
    synth.speak(u);
  });
}

async function playAll(list, my) {
  await manifestReady;
  // Önce kutunun tamamı tek kayıt olarak var mı bak: ton baştan sona aynı kalır
  const whole = clipKey(list.join(' '));
  if (list.length > 1 && hasClip(whole)) {
    await playClip(whole, my);
    return my === token;
  }
  for (const s of list) {
    if (my !== token) return false;
    const key = clipKey(s);
    if (hasClip(key)) await playClip(key, my);
    else if (settings.get('voiceFallback')) await speakSynth(s, my);
  }
  return my === token;
}

function halt() {
  synth?.cancel();
  if (audio) {
    audio.pause();
    audio = null;
  }
}

export const voice = {
  get enabled() {
    return voiceSupported && settings.get('voiceOn');
  },
  /**
   * Metni okur. Varsayılan olarak önceki okumayı keser; queue:true ise sıraya ekler.
   * Bittiğinde true, kesilirse false ile çözülen bir Promise döner.
   */
  say(text, { force = false, queue = false } = {}) {
    if (!voiceSupported || (!force && !settings.get('voiceOn'))) return Promise.resolve(false);
    const list = sentences(text);
    if (!list.length) return Promise.resolve(false);
    if (!queue) {
      token++;
      halt();
      queueTail = Promise.resolve();
    }
    const my = token;
    const run = queueTail.then(() => playAll(list, my));
    queueTail = run;
    return run;
  },
  stop() {
    token++;
    halt();
    queueTail = Promise.resolve();
  },
};

if (hasWindow) window.addEventListener('pagehide', () => voice.stop());
