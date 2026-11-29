import '../style.css';
import './school.css';
import { mountLayout, showBadges } from '../layout.js';
import { checkBadges, train } from '../core/train.js';
import { createTable } from '../three/table.js';
import { settings } from '../core/settings.js';
import { voice, voiceSupported } from '../core/voice.js';
import { Lesson, Abort } from '../school/engine.js';
import { buildStations, layoutStations, progress, STATIONS, makeMedal } from '../school/hub.js';
import { BADGES } from '../core/train.js';

mountLayout();

// Ders modülleri sadece açılınca yüklenir
const MODULES = {
  deste: () => import('../school/modules/deste.js'),
  blackjack: () => import('../school/modules/blackjack.js'),
  sayim: () => import('../school/modules/sayim.js'),
  strateji: () => import('../school/modules/strateji.js'),
  poker: () => import('../school/modules/poker.js'),
  pokerstrateji: () => import('../school/modules/pokerstrateji.js'),
  sapmalar: () => import('../school/modules/sapmalar.js'),
  kasa: () => import('../school/modules/kasa.js'),
  kumarhane: () => import('../school/modules/kumarhane.js'),
  elokuma: () => import('../school/modules/elokuma.js'),
};
const LESSON_VIEW = { pos: [0, 2.6, 3.0], look: [0, 0, 0.15] };
const $ = (id) => document.getElementById(id);

const dom = {
  dialog: $('dialog'),
  who: $('dialog-who'),
  text: $('dialog-text'),
  choices: $('dialog-choices'),
  more: $('dialog-more'),
  note: $('dialog-note'),
};

const T = await createTable($('stage'), { camera: [0, 3.4, 7.8], target: [0, 0.3, 0], vices: false });
const stations = buildStations(T);

// Kazanılan rozetler masanın ön kenarında madalyon olarak durur
let medals = null;
function drawMedals() {
  if (medals) T.scene.remove(medals);
  medals = new T.THREE.Group();
  const earned = BADGES.filter((b) => train.load().badges[b.id]);
  const wide = hubView?.wide ?? true;
  const step = wide ? 0.3 : 0.24;
  earned.forEach((b, i) => {
    const m = makeMedal(T, b.icon);
    m.position.x = (i - (earned.length - 1) / 2) * step;
    m.rotation.y = (Math.random() - 0.5) * 0.4;
    if (!wide) m.scale.setScalar(0.8);
    medals.add(m);
  });
  medals.position.z = wide ? 1.66 : 1.7;
  medals.visible = mode !== 'lesson';
  T.scene.add(medals);
}
if (import.meta.env.DEV) window.__cc = { T, start: (id, step = 0) => startLesson(stations.find((x) => x.id === id), step), get mode() { return mode; } };
let hubView = layoutStations(stations, 16 / 9);
let mode = 'intro'; // intro | hub | lesson
drawMedals();
T.lampIntro();
let lesson = null;
let talk = null; // masadaki serbest konuşma (ders dışı)
function stopTalk() {
  talk?.abort();
  talk = null;
}

T.onResize = (w, h) => {
  const wasWide = hubView.wide;
  hubView = layoutStations(stations, w / h);
  if (mode === 'hub') {
    T.moveCamera(hubView, 0.01);
    if (wasWide !== hubView.wide) {
      hideStationTags();
      drawTags();
      drawMedals();
    }
  }
  if (mode === 'lesson') T.moveCamera(narrowLesson(w / h), 0.01);
};
// Ders kamerası: masanın kullanılan genişliği (x ±2.45) her ekran oranında sığsın.
// Dar ekranda kamera geri çekilir ve biraz daha yukarıdan bakar.
function narrowLesson(aspect) {
  if (aspect >= 1.05) return LESSON_VIEW;
  const halfW = 2.45;
  const tanV = Math.tan(((42 / 2) * Math.PI) / 180);
  const dist = Math.max(4.4, halfW / (tanV * aspect));
  const dir = [0, 0.82, 0.57]; // yukarıdan, hafif önden
  const look = [0, 0, 0.35]; // içerik ekranın üst kısmına, diyalog kutusunun üstüne gelsin
  return { pos: [0, look[1] + dir[1] * dist, look[2] + dir[2] * dist], look };
}

// --- Etiketler -----------------------------------------------------------
const stationTags = new Map();
function drawTags() {
  const done = progress.load();
  for (const s of stations) {
    let t = stationTags.get(s.id);
    if (!t) {
      t = T.tag(s.group, '', { offset: s.tagOffset, cls: 'tag--station', align: s.tagAlign });
      t.el.addEventListener('click', () => openPanel(s));
      stationTags.set(s.id, t);
    }
    const mark = s.num ? `<span class="tag__num">${s.num}</span>` : '';
    const check = done[s.id] ? '<span class="tag__done" title="Tamamlandı">✓</span>' : '';
    const title = !hubView.wide && s.short ? s.short : s.title;
    t.set(`${mark}<span class="tag__title">${title}</span>${check}`);
  }
}
function hideStationTags() {
  for (const t of stationTags.values()) t.remove();
  stationTags.clear();
}

// --- Hover & seçim ----------------------------------------------------------
let hovered = null;
function lift(s, up) {
  const g = s.group;
  const y0 = g.position.y;
  const y1 = up ? 0.07 : 0;
  T.tween(0.18, (p) => (g.position.y = y0 + (y1 - y0) * p));
  stationTags.get(s.id)?.el.classList.toggle('is-hover', up);
}
T.onHover = (obj, data) => {
  if (mode !== 'hub') return;
  const s = data && stations.find((x) => x.id === data.id);
  if (hovered && hovered !== s) lift(hovered, false);
  if (s && s !== hovered) lift(s, true);
  hovered = s ?? null;
};
function onPickHub(obj, data) {
  if (mode !== 'hub' || !data?.id) return;
  openPanel(stations.find((x) => x.id === data.id));
}
T.onPick = onPickHub;

// --- Bilgi paneli ---------------------------------------------------------
const panel = $('panel');
let panelStation = null;
function openPanel(s) {
  panelStation = s;
  const done = progress.load()[s.id];
  $('panel-num').textContent = s.num ? `Durak ${s.num}` : 'Ek';
  $('panel-title').textContent = s.title;
  $('panel-desc').textContent = s.desc;
  $('panel-learn').innerHTML = (s.learn ?? []).map((l) => `<li>${l}</li>`).join('');
  $('panel-meta').textContent = s.mins ? `Yaklaşık ${s.mins} dakika${done ? '. Bu dersi bitirdin.' : '.'}` : '';
  const half = resumeFor(s);
  if (half) $('panel-meta').textContent += ' Bu dersi yarıda bıraktın.';
  $('panel-go').textContent = s.href ? 'Aç' : half ? 'Kaldığın yerden devam et' : done ? 'Tekrar oyna' : 'Başla';
  $('panel-restart').hidden = !half;
  panel.hidden = false;
  $('panel-go').focus({ preventScroll: true });
}
function resumeFor(s) {
  const r = progress.resume();
  return r && r.id === s.id && r.step > 1 ? r.step : 0;
}
function closePanel() {
  panel.hidden = true;
  panelStation = null;
}
$('panel-close').addEventListener('click', closePanel);
$('panel-go').addEventListener('click', () => {
  const s = panelStation;
  if (!s) return;
  closePanel();
  if (s.href) location.href = s.href;
  else startLesson(s, resumeFor(s));
});
$('panel-restart').addEventListener('click', () => {
  const s = panelStation;
  if (!s) return;
  closePanel();
  progress.clearResume();
  startLesson(s);
});

// Klavye ile erişilebilir liste (sayfanın altında)
$('station-list').innerHTML = STATIONS.map(
  (s) => `<li><button type="button" data-station="${s.id}">${s.num ? `<b>${s.num}</b>` : '<b>+</b>'}<span>${s.title}<small>${s.desc}</small></span></button></li>`,
).join('');
$('station-list').addEventListener('click', (e) => {
  const b = e.target.closest('[data-station]');
  if (!b) return;
  const s = stations.find((x) => x.id === b.dataset.station);
  if (mode === 'intro') sit();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  openPanel(s);
});

// --- Ders akışı --------------------------------------------------------------
async function setStationsVisible(on) {
  await Promise.all(
    stations.map((s, i) =>
      T.wait(on ? i * 0.04 : 0).then(() => {
        if (on) s.group.visible = true;
        const a = s.group.scale.x;
        const b = on ? s.baseScale ?? 1 : 0.001;
        return T.tween(0.3, (p) => s.group.scale.setScalar(a + (b - a) * p)).then(() => {
          if (!on) s.group.visible = false;
        });
      }),
    ),
  );
}

async function startLesson(s, resumeStep = 0) {
  stopTalk();
  mode = 'lesson';
  if (hovered) lift(hovered, false);
  hovered = null;
  hideStationTags();
  if (medals) medals.visible = false;
  $('lesson-title').textContent = `${s.num}. ${s.title}`;
  $('lesson-bar').hidden = false;
  document.body.classList.add('is-lesson');
  const aspect = $('stage').clientWidth / $('stage').clientHeight;
  await Promise.all([setStationsVisible(false), T.moveCamera(narrowLesson(aspect), 1.0)]);
  lesson = new Lesson(T, dom);
  lesson.onStep = (n) => progress.saveResume(s.id, n);
  if (resumeStep) lesson.resume(resumeStep);
  let finished = false;
  try {
    const mod = (await MODULES[s.id]()).default;
    await mod.run(lesson, T);
    finished = true;
  } catch (e) {
    if (!(e instanceof Abort)) console.error(e);
  }
  lesson.abort();
  lesson = null;
  if (finished) {
    progress.done(s.id);
    progress.clearResume();
    showBadges(checkBadges());
    drawMedals();
  }
  await backToHub(finished ? s : null);
}

async function backToHub(finished) {
  if (medals) medals.visible = true;
  $('lesson-bar').hidden = true;
  document.body.classList.remove('is-lesson');
  T.onPick = onPickHub;
  await T.clear({ duration: 0.25 });
  mode = 'hub';
  await Promise.all([setStationsVisible(true), T.moveCamera(hubView, 1.0)]);
  drawTags();
  if (finished) {
    const next = STATIONS.find((x) => x.num === finished.num + 1);
    const msg = (talk = new Lesson(T, dom));
    try {
      await msg.say(next ? `Bitti. Sıradaki durak **${next.num}: ${next.title}**. Ya da istediğin yere geç.` : 'Bütün dersleri bitirdin. Şimdi antrenman masasında hızlan.');
    } catch {}
    msg.hide();
  }
}

$('lesson-exit').addEventListener('click', () => lesson?.abort());
// Ses aç/kapat
const voiceBtn = $('voice-toggle');
function drawVoiceBtn() {
  const on = settings.get('voiceOn');
  voiceBtn.innerHTML = `Ses: ${on ? 'açık' : 'kapalı'} <kbd>M</kbd>`;
  voiceBtn.setAttribute('aria-pressed', String(on));
}
function toggleVoice() {
  settings.set('voiceOn', !settings.get('voiceOn'));
  if (!settings.get('voiceOn')) voice.stop();
  drawVoiceBtn();
}
if (voiceSupported) {
  drawVoiceBtn();
  voiceBtn.addEventListener('click', toggleVoice);
  window.addEventListener('keydown', (e) => {
    if ((e.key === 'm' || e.key === 'M') && !e.target.matches('input, select, textarea')) toggleVoice();
  });
} else {
  voiceBtn.hidden = true;
}

window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (lesson) lesson.abort();
  else if (!panel.hidden) closePanel();
});

// --- Giriş -----------------------------------------------------------------
const intro = $('intro');
async function sit() {
  if (mode !== 'intro') return;
  mode = 'hub';
  intro.classList.add('is-gone');
  setTimeout(() => (intro.hidden = true), 600);
  await T.moveCamera(hubView, 1.8);
  drawTags();
  const first = !Object.keys(progress.load()).length;
  const L = (talk = new Lesson(T, dom));
  try {
    if (first) {
      await L.say('Hoş geldin. Masadaki her eşya bir ders. Üzerine tıkla, ne öğreteceğini söyler.');
      await L.say('Hiç kart tutmadıysan **1 numaradan** başla. Biraz biliyorsan istediğin yerden.');
    } else {
      await L.say('Yine geldin. Kaldığın yerden devam et; bitirdiğin dersler ✓ ile işaretli.');
    }
    const r = progress.resume();
    const half = r && r.step > 1 && stations.find((x) => x.id === r.id && x.num);
    if (half) {
      await L.say(`Yarım kalan bir dersin var: **${half.num}: ${half.title}**. Kaldığın yerden devam edebilirsin.`);
      L.hide();
      openPanel(half);
      return;
    }
  } catch {}
  L.hide();
}
$('intro-sit').addEventListener('click', sit);
