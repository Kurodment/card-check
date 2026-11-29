// Ses efektleri ve ortam sesi. Hepsi Web Audio ile anlık üretilir; dosya yok.
import { settings } from './settings.js';

const hasWindow = typeof window !== 'undefined';
const AC = hasWindow ? window.AudioContext || window.webkitAudioContext : null;

let ctx = null;
let fxBus = null;
let ambBus = null;
let noise = null;
let amb = null; // ortam sesi düğümleri
let wantAmbience = false;

function init() {
  if (ctx || !AC) return ctx;
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.connect(ctx.destination);
  fxBus = ctx.createGain();
  ambBus = ctx.createGain();
  fxBus.connect(comp);
  ambBus.connect(comp);
  applyVolumes();
  // 2 sn beyaz gürültü
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}

function applyVolumes() {
  if (!ctx) return;
  const t = ctx.currentTime;
  fxBus.gain.setTargetAtTime(settings.get('sfxOn') ? settings.get('sfxVolume') : 0, t, 0.05);
  ambBus.gain.setTargetAtTime(settings.get('ambienceOn') ? settings.get('ambienceVolume') * 0.6 : 0, t, 0.3);
}
settings.onChange((k) => {
  if (!k || /^sfx|^ambience/.test(k)) applyVolumes();
  if (k === 'ambienceOn' && settings.get('ambienceOn') && wantAmbience) startAmbience();
});

// Tarayıcılar ses için bir kullanıcı etkileşimi ister
if (hasWindow) {
  const unlock = () => {
    init();
    ctx?.resume();
    if (wantAmbience) startAmbience();
  };
  window.addEventListener('pointerdown', unlock, { capture: true });
  window.addEventListener('keydown', unlock, { capture: true });
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend();
    else ctx.resume();
  });
}

const ready = () => ctx && ctx.state === 'running' && settings.get('sfxOn') && !sfx.muted;
const rnd = (a, b) => a + Math.random() * (b - a);

function burst({ type = 'bandpass', freq = 2000, freqTo, q = 1, gain = 0.4, attack = 0.003, dur = 0.1, delay = 0, rate = 1 }) {
  const t = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  src.playbackRate.value = rate;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  if (freqTo) f.frequency.exponentialRampToValueAtTime(freqTo, t + dur);
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(fxBus);
  src.start(t, Math.random() * 1.5);
  src.stop(t + dur + 0.05);
}

function tone({ type = 'sine', freq = 440, freqTo, gain = 0.1, attack = 0.01, dur = 0.3, delay = 0 }) {
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (freqTo) o.frequency.exponentialRampToValueAtTime(freqTo, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(fxBus);
  o.start(t);
  o.stop(t + dur + 0.05);
}

// Fişler art arda gelince üst üste binmesin, yığın sesi gibi sıralansın
let chipClock = 0;

export const sfx = {
  /** Geçici susturma (ör. ders hızla ileri sarılırken) */
  muted: false,
  /** Kartın keçe üzerinde kayması */
  slide(soft = false) {
    if (!ready()) return;
    burst({ freq: rnd(2600, 3400), freqTo: rnd(900, 1300), q: 0.9, gain: soft ? 0.18 : 0.32, attack: 0.01, dur: soft ? 0.12 : rnd(0.15, 0.2) });
    burst({ type: 'lowpass', freq: 500, q: 0.7, gain: soft ? 0.08 : 0.14, dur: 0.12, delay: 0.02 });
  },
  /** Kartın çevrilme şıklaması */
  flip() {
    if (!ready()) return;
    burst({ type: 'highpass', freq: rnd(2800, 3600), q: 0.7, gain: 0.35, attack: 0.001, dur: 0.035 });
    burst({ type: 'lowpass', freq: 260, q: 1, gain: 0.25, attack: 0.002, dur: 0.06, delay: 0.012 });
  },
  /** Kil fişin tıkırtısı */
  chip() {
    if (!ready()) return;
    const now = ctx.currentTime;
    chipClock = Math.max(chipClock, now);
    const delay = chipClock - now;
    chipClock += rnd(0.045, 0.075);
    if (delay > 0.8) return; // çok uzun yığınlarda kuyruğu kes
    burst({ freq: rnd(2600, 3800), q: 5, gain: 0.5, attack: 0.001, dur: 0.045, delay });
    tone({ freq: rnd(2100, 2600), gain: 0.05, attack: 0.001, dur: 0.07, delay });
    burst({ freq: rnd(3000, 4200), q: 6, gain: 0.2, attack: 0.001, dur: 0.03, delay: delay + 0.022 });
  },
  /** Krupiyenin dumanı üflemesi */
  exhale() {
    if (!ready()) return;
    burst({ type: 'lowpass', freq: 1100, freqTo: 380, q: 0.6, gain: 0.09, attack: 0.25, dur: 1.3, rate: 0.7 });
    burst({ freq: 2400, freqTo: 1400, q: 0.5, gain: 0.03, attack: 0.3, dur: 1.1 });
  },
  /** Çakmak: taş sesi ve alev */
  lighter() {
    if (!ready()) return;
    burst({ type: 'highpass', freq: 3500, q: 0.8, gain: 0.25, attack: 0.001, dur: 0.04 });
    burst({ freq: 900, freqTo: 600, q: 0.6, gain: 0.08, attack: 0.05, dur: 0.5, delay: 0.08 });
  },
  /** Biradan yudumlar */
  sip() {
    if (!ready()) return;
    for (const delay of [0.15, 0.62, 1.05]) {
      burst({ type: 'lowpass', freq: rnd(320, 420), freqTo: 160, q: 4, gain: 0.16, attack: 0.01, dur: 0.12, delay });
    }
  },
  /** Şişe kapağı: "pıt" diye açılır, gaz fışşş eder */
  pop() {
    if (!ready()) return;
    burst({ type: 'bandpass', freq: 1500, freqTo: 700, q: 2.5, gain: 0.32, attack: 0.001, dur: 0.05 });
    tone({ type: 'triangle', freq: 820, freqTo: 380, gain: 0.12, attack: 0.001, dur: 0.07 });
    burst({ type: 'highpass', freq: 5200, freqTo: 3200, q: 0.7, gain: 0.12, attack: 0.01, dur: 0.75, delay: 0.03 });
  },
  /** Metal kapağın masaya düşüp sekmesi (tekrar sayısı kadar) */
  capTink(n = 0) {
    if (!ready()) return;
    const g = 0.09 / (1 + n);
    tone({ freq: rnd(3100, 3600), gain: g, attack: 0.001, dur: 0.12 });
    tone({ freq: rnd(5200, 5900), gain: g * 0.5, attack: 0.001, dur: 0.08 });
  },
  /** Bardakta buz şıngırtısı */
  ice() {
    if (!ready()) return;
    for (const delay of [0, 0.14, 0.31, 0.52]) {
      tone({ freq: rnd(2300, 3400), gain: 0.03, attack: 0.001, dur: 0.18, delay });
      burst({ type: 'bandpass', freq: rnd(2500, 4000), q: 6, gain: 0.05, attack: 0.001, dur: 0.03, delay });
    }
  },
  /** Metal çakmağın kapağı: açılış "ting"i ya da kapanış "tık"ı */
  zippo(open = true) {
    if (!ready()) return;
    if (open) {
      tone({ freq: rnd(2600, 2900), gain: 0.06, attack: 0.001, dur: 0.4 });
      burst({ type: 'bandpass', freq: 3800, q: 3, gain: 0.12, attack: 0.001, dur: 0.03 });
    } else burst({ type: 'bandpass', freq: 1800, q: 2, gain: 0.2, attack: 0.001, dur: 0.04 });
  },
  /** Küllükte söndürme */
  stub() {
    if (!ready()) return;
    burst({ type: 'lowpass', freq: 900, q: 0.8, gain: 0.1, attack: 0.01, dur: 0.25 });
  },
  /** Bardağın masaya konması */
  glass() {
    if (!ready()) return;
    burst({ type: 'lowpass', freq: 700, q: 1.2, gain: 0.2, attack: 0.002, dur: 0.07 });
    tone({ freq: rnd(1900, 2200), gain: 0.025, attack: 0.002, dur: 0.35 });
  },
  /** Kartların toplanması */
  sweep() {
    if (!ready()) return;
    burst({ freq: 1600, freqTo: 700, q: 0.5, gain: 0.3, attack: 0.05, dur: 0.38 });
    burst({ freq: 3200, freqTo: 1800, q: 0.8, gain: 0.12, attack: 0.03, dur: 0.3, delay: 0.05 });
  },
  /** Doğru cevap: yumuşak, karanlık bir tını */
  good() {
    if (!ready()) return;
    tone({ type: 'triangle', freq: 392, gain: 0.09, attack: 0.01, dur: 0.35 });
    tone({ type: 'triangle', freq: 587.3, gain: 0.07, attack: 0.01, dur: 0.5, delay: 0.09 });
  },
  /** Yanlış cevap: boğuk gümleme */
  bad() {
    if (!ready()) return;
    tone({ freq: 120, freqTo: 55, gain: 0.35, attack: 0.005, dur: 0.32 });
    burst({ type: 'lowpass', freq: 300, q: 0.8, gain: 0.2, dur: 0.18 });
  },
  /** Lamba titremesi: elektrik çıtırtısı ve vızıltı */
  flicker(dur = 0.12) {
    if (!ctx || ctx.state !== 'running' || !settings.get('ambienceOn')) return;
    const n = Math.max(2, Math.round(dur * 40));
    for (let i = 0; i < n; i++) {
      const delay = Math.random() * dur;
      const t = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = noise;
      const f = ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = 2000;
      const g = ctx.createGain();
      g.gain.setValueAtTime(rnd(0.05, 0.18), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.012);
      src.connect(f).connect(g).connect(ambBus);
      src.start(t, Math.random());
      src.stop(t + 0.02);
    }
    if (amb) {
      const t = ctx.currentTime;
      amb.buzz.gain.cancelScheduledValues(t);
      amb.buzz.gain.setValueAtTime(0.06, t);
      amb.buzz.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08);
    }
  },
  /** Bir sayfanın ortam sesine ihtiyacı olduğunu bildir. */
  ambience(on = true) {
    wantAmbience = on;
    if (on) startAmbience();
    else stopAmbience();
  },
  /** Büyük kazanç: fişler masaya yağar */
  chipRain(n = 10) {
    if (!ready()) return;
    for (let i = 0; i < n; i++) sfx.chip();
    burst({ type: 'lowpass', freq: 900, q: 0.6, gain: 0.12, attack: 0.05, dur: 0.6, delay: 0.1 });
  },
  /** El kaybı: masaya inen boğuk bir yumruk */
  lose() {
    if (!ready()) return;
    tone({ freq: 90, freqTo: 42, gain: 0.4, attack: 0.004, dur: 0.45 });
    burst({ type: 'lowpass', freq: 180, q: 0.9, gain: 0.3, dur: 0.25 });
  },
  /**
   * Krupiye sesini odanın yankısından geçirir (kayıtlı sesler için).
   * Ses motoru henüz açılmadıysa dokunmaz; ses normal çalar.
   */
  routeVoice(audio) {
    if (!ctx || ctx.state !== 'running' || !settings.get('voiceRoom') || audio.__routed) return;
    try {
      const src = ctx.createMediaElementSource(audio);
      audio.__routed = true;
      src.connect(ctx.destination);
      src.connect(roomVerb());
      if (!verb.linked) {
        verb.output.connect(ctx.destination);
        verb.linked = true;
      }
    } catch {}
  },
  /** Ayarlar sayfasındaki "Dene" düğmesi için */
  demo() {
    init();
    ctx?.resume().then(() => {
      sfx.slide();
      setTimeout(() => sfx.flip(), 250);
      setTimeout(() => { for (let i = 0; i < 4; i++) sfx.chip(); }, 550);
      setTimeout(() => sfx.good(), 1100);
    });
  },
};

// Küçük, boğuk bir oda yankısı (üretilmiş dürtü yanıtı)
let verb = null;
function roomVerb() {
  if (verb) return verb.input;
  const len = Math.floor(ctx.sampleRate * 0.9);
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
  }
  const conv = ctx.createConvolver();
  conv.buffer = ir;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 2400;
  const wet = ctx.createGain();
  wet.gain.value = 0.16;
  conv.connect(lp).connect(wet);
  verb = { input: conv, output: wet };
  return conv;
}

function startAmbience() {
  if (amb || !ctx || ctx.state !== 'running' || !settings.get('ambienceOn')) return;
  const t = ctx.currentTime;
  const out = ctx.createGain();
  out.gain.setValueAtTime(0.0001, t);
  out.gain.linearRampToValueAtTime(1, t + 2.5);
  out.connect(ambBus);

  // Lamba vızıltısı: 50 Hz ve harmonikleri, yavaşça dalgalanan
  const hum = ctx.createGain();
  hum.gain.value = 0.5;
  const parts = [[50, 0.05], [100, 0.035], [150, 0.015], [200, 0.008]].map(([f, g]) => {
    const o = ctx.createOscillator();
    o.frequency.value = f;
    const og = ctx.createGain();
    og.gain.value = g;
    o.connect(og).connect(hum);
    o.start();
    return o;
  });
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.23;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.15;
  lfo.connect(lfoGain).connect(hum.gain);
  lfo.start();
  hum.connect(out);

  // Titremede açılan vızıltı (testere dalga, bant geçiren)
  const buzzOsc = ctx.createOscillator();
  buzzOsc.type = 'sawtooth';
  buzzOsc.frequency.value = 100;
  const buzzF = ctx.createBiquadFilter();
  buzzF.type = 'bandpass';
  buzzF.frequency.value = 900;
  buzzF.Q.value = 2;
  const buzz = ctx.createGain();
  buzz.gain.value = 0.0001;
  buzzOsc.connect(buzzF).connect(buzz).connect(out);
  buzzOsc.start();

  // Oda uğultusu: alçak geçiren gürültü + uzaktan boğuk kalabalık
  const room = ctx.createBufferSource();
  room.buffer = noise;
  room.loop = true;
  const roomF = ctx.createBiquadFilter();
  roomF.type = 'lowpass';
  roomF.frequency.value = 280;
  const roomG = ctx.createGain();
  roomG.gain.value = 0.22;
  room.connect(roomF).connect(roomG).connect(out);
  const murmur = ctx.createBufferSource();
  murmur.buffer = noise;
  murmur.loop = true;
  murmur.playbackRate.value = 0.6;
  const murF = ctx.createBiquadFilter();
  murF.type = 'bandpass';
  murF.frequency.value = 520;
  murF.Q.value = 1.4;
  const murG = ctx.createGain();
  murG.gain.value = 0.04;
  const murLfo = ctx.createOscillator();
  murLfo.frequency.value = 0.11;
  const murLfoG = ctx.createGain();
  murLfoG.gain.value = 0.03;
  murLfo.connect(murLfoG).connect(murG.gain);
  murmur.connect(murF).connect(murG).connect(out);
  room.start();
  murmur.start();
  murLfo.start();

  amb = { out, nodes: [...parts, lfo, buzzOsc, room, murmur, murLfo], buzz };
}

function stopAmbience() {
  if (!amb) return;
  const { out, nodes } = amb;
  amb = null;
  const t = ctx.currentTime;
  out.gain.setTargetAtTime(0.0001, t, 0.3);
  setTimeout(() => nodes.forEach((n) => n.stop()), 1500);
}
