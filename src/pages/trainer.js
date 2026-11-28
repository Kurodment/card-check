import '../style.css';
import './trainer.css';
import { mountLayout } from '../layout.js';
import { createTable } from '../three/table.js';
import { makeTray } from '../three/tray.js';
import { makeShoe, makeDeck, shuffle, randomCard, hiLo, fmtCount, domCard, stats } from '../core/deck.js';
import { makeQuestion, dailySet } from '../core/drills.js';
import { train, checkBadges } from '../core/train.js';
import { showBadges } from '../layout.js';
import { sfx } from '../core/sfx.js';

mountLayout();

const $ = (id) => document.getElementById(id);
const hud = $('stage-hud');
const fmtSec = (s) => `${s.toFixed(1).replace('.', ',')} sn`;

const table = await createTable($('stage'), {
  camera: [0, 3.9, 3.6],
  target: [0, 0, 0.3],
  shoe: true,
  print: ['ANTRENMAN MASASI', 'ÖNCE DOĞRU, SONRA HIZLI'],
  printZ: -1.15,
  sign: 'SAY. SUS. KAZAN.',
});
const { THREE, scene } = table;
table.speed = 1; // antrenmanda hız kullanıcının seçtiği kart/sn değerinden gelir

// Kart yerleri: 2 sıra × 6
const COLS = 6;
const slot = (i) => [(i % COLS - (COLS - 1) / 2) * 0.74, undefined, -0.15 + Math.floor(i / COLS) * 1.02];

// ---------------------------------------------------------------------------
// Iskarta kutusu (gerçek sayım modu için)
const tray = makeTray(6);
tray.scale.setScalar(1.8);
tray.position.set(-0.2, 0, 0.2);
tray.rotation.y = 0.55;
tray.visible = false;
scene.add(tray);

// Kamera: gerçek sayım modunda ıskarta kutusunu yandan gör
const TOP_VIEW = { pos: [0, 3.9, 3.6], look: [0, 0, 0.3] };
const CLOSE_VIEW = { pos: [0, 2.3, 2.1], look: [0, 0, 0.3] };
const SIDE_VIEW = { pos: [1.2, 1.9, 3.7], look: [-0.2, 0.4, 0.2] };
function moveCamera(view) {
  const p0 = table.camera.position.clone();
  const l0 = table.lookAt.clone();
  const p1 = new THREE.Vector3(...view.pos);
  const l1 = new THREE.Vector3(...view.look);
  table.tween(0.8, (p) => {
    table.camera.position.lerpVectors(p0, p1, p);
    table.lookAt.lerpVectors(l0, l1, p);
    table.camera.lookAt(table.lookAt);
  }, table.ease.inOutCubic);
}

// ---------------------------------------------------------------------------
// Mod yönetimi
let session = 0;
const panels = document.querySelectorAll('[data-panel]');
const tabs = document.querySelectorAll('[data-mode]');
let mode = 'sayim';

async function setMode(next) {
  mode = next;
  session++;
  tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.mode === next)));
  const quizMode = next in QUIZ;
  panels.forEach((p) => (p.hidden = p.dataset.panel !== (quizMode ? 'soru' : next)));
  hud.textContent = '';
  tray.visible = next === 'gercek';
  moveCamera(next === 'gercek' ? SIDE_VIEW : next === 'hizli' ? CLOSE_VIEW : TOP_VIEW);
  await table.clear({ duration: 0.25 });
  if (next === 'gercek') newTrueCount();
  if (next === 'hizli') resetQuick();
  if (next === 'sayim') resetCount();
  if (quizMode) resetQuiz();
  history.replaceState(null, '', `#${next}`);
}
tabs.forEach((t) => t.addEventListener('click', () => setMode(t.dataset.mode)));

function renderRecords() {
  const s = stats.load();
  const rows = [
    ['En iyi tam deste', s.deckBest ? fmtSec(s.deckBest) : '—'],
    ['Deste sayımı doğruluk', s.countTotal ? `${s.countRight}/${s.countTotal}` : '—'],
    ['Gerçek sayım seri', s.tcBest ? `${s.tcBest} doğru` : '—'],
    ['Hızlı kart en iyi', s.quickBest ? `${s.quickBest} ms` : '—'],
  ];
  $('records').innerHTML = rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
}
renderRecords();

// ---------------------------------------------------------------------------
// 1. Deste sayımı
const sSpeed = $('s-speed');
sSpeed.addEventListener('input', () => ($('s-speed-out').textContent = sSpeed.value.replace('.', ',')));
let dealt = [];
let startedAt = 0;
let elapsed = 0;

function resetCount() {
  $('s-answer').hidden = true;
  $('s-result').innerHTML = '';
  $('s-start').disabled = false;
  dealt = [];
}

$('s-start').addEventListener('click', async () => {
  const my = ++session;
  resetCount();
  $('s-start').disabled = true;
  await table.clear({ duration: 0.2 });
  const n = Number($('s-count').value);
  const speed = Number(sSpeed.value);
  const pairs = $('s-pairs').checked;
  const cards = n === 52 ? shuffle(makeDeck()) : makeShoe(6).slice(0, n);
  const step = pairs ? 2 : 1;
  const interval = (1 / speed) * step;
  const dealDur = Math.min(0.42, interval * 0.7);
  startedAt = performance.now();

  for (let i = 0; i < cards.length; i += step) {
    if (my !== session) return;
    if (table.cardCount + step > COLS * 2) await table.clear({ duration: Math.min(0.25, interval * 0.5) });
    const t0 = performance.now();
    const group = cards.slice(i, i + step);
    const base = table.cardCount;
    await Promise.all(group.map((c, k) => table.deal(c, { to: slot(base + k), duration: dealDur, yaw: (Math.random() - 0.5) * 0.06 })));
    dealt.push(...group);
    hud.textContent = `${dealt.length} / ${cards.length}`;
    const rest = interval - (performance.now() - t0) / 1000;
    if (rest > 0) await table.wait(rest);
  }
  if (my !== session) return;
  elapsed = (performance.now() - startedAt) / 1000;
  hud.textContent = `${cards.length} kart • ${fmtSec(elapsed)}`;
  $('s-answer').hidden = false;
  $('s-input').value = '';
  $('s-input').focus();
});

$('s-answer').addEventListener('submit', (e) => {
  e.preventDefault();
  const guess = Number($('s-input').value);
  const right = dealt.reduce((a, c) => a + hiLo(c.rank), 0);
  const ok = guess === right;
  const s = stats.load();
  const patch = { countTotal: (s.countTotal || 0) + 1, countRight: (s.countRight || 0) + (ok ? 1 : 0) };
  let record = '';
  if (ok && dealt.length === 52 && (!s.deckBest || elapsed < s.deckBest)) {
    patch.deckBest = Number(elapsed.toFixed(1));
    record = '<p class="result__record">Yeni tam deste rekoru.</p>';
  }
  stats.save(patch);
  renderRecords();
  train.session('sayim', { right: ok ? 1 : 0, total: 1, ms: Math.round((elapsed * 1000) / dealt.length) });
  showBadges(checkBadges());

  let rc = 0;
  const trail = dealt
    .map((c) => {
      rc += hiLo(c.rank);
      return `<li>${domCard(c)}<span>${fmtCount(rc)}</span></li>`;
    })
    .join('');
  $('s-result').innerHTML = `
    <p class="result__head" data-state="${ok ? 'ok' : 'bad'}">${ok ? 'Doğru' : 'Yanlış'}: akan sayım ${fmtCount(right)}${ok ? '' : `, sen ${fmtCount(guess)} dedin`}.</p>
    ${record}
    <p>Her kartın altında o ana kadarki sayım var. Hatanın nerede başladığını bul.</p>
    <ol class="trail">${trail}</ol>`;
  $('s-answer').hidden = true;
  $('s-start').disabled = false;
  $('s-start').textContent = 'Tekrar dağıt';
});

// ---------------------------------------------------------------------------
// 2. Gerçek sayım
let tc = { rc: 0, left: 6 };
let tcStreak = 0;

function newTrueCount() {
  const played = 0.5 * (1 + Math.floor(Math.random() * 11)); // 0,5 – 5,5
  const left = 6 - played;
  const target = -3 + Math.random() * 9; // −3 … +6
  const rc = Math.round(target * left);
  tc = { rc, left, played };
  $('g-rc').textContent = fmtCount(rc);
  $('g-help-text').textContent = `Iskartada ${String(played).replace('.', ',')} deste var, ${String(left).replace('.', ',')} deste kaldı.`;
  $('g-result').innerHTML = '';
  $('g-input').value = '';
  const from = tray.userData.current ?? 0;
  tray.userData.current = played;
  table.tween(0.6, (p) => tray.userData.setHeight(from + (played - from) * p), table.ease.inOutCubic);
}

$('g-help').addEventListener('change', (e) => ($('g-help-text').hidden = !e.target.checked));
$('g-next').addEventListener('click', newTrueCount);
$('g-answer').addEventListener('submit', (e) => {
  e.preventDefault();
  const guess = Number($('g-input').value);
  const exact = tc.rc / tc.left;
  const floor = Math.floor(exact);
  const trunc = Math.trunc(exact);
  const ok = guess === floor || guess === trunc;
  tcStreak = ok ? tcStreak + 1 : 0;
  const s = stats.load();
  if (tcStreak > (s.tcBest || 0)) stats.save({ tcBest: tcStreak });
  renderRecords();
  train.session('gercek', { right: ok ? 1 : 0, total: 1 });
  showBadges(checkBadges());
  const n = (x) => String(x).replace('.', ',');
  $('g-result').innerHTML = `
    <p class="result__head" data-state="${ok ? 'ok' : 'bad'}">${ok ? 'Doğru' : 'Yanlış'}: gerçek sayım ${fmtCount(floor)}.</p>
    <p>${n(tc.played)} deste oynandı, ${n(tc.left)} deste kaldı. ${fmtCount(tc.rc)} ÷ ${n(tc.left)} = ${n(exact.toFixed(2))}, aşağı yuvarlayınca ${fmtCount(floor)}.${
      floor !== trunc ? ` Sıfıra doğru yuvarlarsan ${fmtCount(trunc)}; ikisini de kabul ediyorum.` : ''
    }</p>
    <p>Seri: ${tcStreak}</p>`;
  if (ok) setTimeout(() => mode === 'gercek' && newTrueCount(), 1600);
});

// ---------------------------------------------------------------------------
// 3. Hızlı kart
const QUICK_N = 30;
const hButtons = document.querySelectorAll('.h-buttons [data-v]');
let quick = null;

function resetQuick() {
  quick = null;
  hButtons.forEach((b) => (b.disabled = true));
  $('h-start').disabled = false;
}

async function quickNext() {
  const q = quick;
  if (!q) return;
  if (q.i >= QUICK_N) return quickEnd();
  q.card = randomCard();
  q.ready = false;
  await table.deal(q.card, { to: [0, undefined, 0.35], duration: 0.22, yaw: (Math.random() - 0.5) * 0.3, from: new THREE.Vector3(0, 0.8, -1.4) });
  if (q !== quick) return;
  q.ready = true;
  q.t0 = performance.now();
  hud.textContent = `${q.i + 1} / ${QUICK_N}`;
}

function quickAnswer(v) {
  const q = quick;
  if (!q || !q.ready) return;
  q.ready = false;
  const ok = v === hiLo(q.card.rank);
  q.times.push(performance.now() - q.t0);
  if (ok) q.right++;
  else q.misses.push(q.card);
  q.i++;
  hud.dataset.flash = ok ? 'ok' : 'bad';
  setTimeout(() => delete hud.dataset.flash, 250);
  if (table.cardCount > 12) table.clear({ duration: 0.2 });
  quickNext();
}

async function quickEnd() {
  const q = quick;
  quick = null;
  hButtons.forEach((b) => (b.disabled = true));
  $('h-start').disabled = false;
  $('h-start').textContent = 'Tekrar başla';
  const avg = Math.round(q.times.reduce((a, b) => a + b, 0) / q.times.length);
  const s = stats.load();
  let record = '';
  if (q.right === QUICK_N && (!s.quickBest || avg < s.quickBest)) {
    stats.save({ quickBest: avg });
    record = '<p class="result__record">Yeni rekor (hatasız tur).</p>';
  }
  renderRecords();
  train.session('hizli', { right: q.right, total: QUICK_N, ms: avg });
  showBadges(checkBadges());
  hud.textContent = `${q.right} / ${QUICK_N} doğru`;
  $('h-result').innerHTML = `
    <p class="result__head" data-state="${q.right === QUICK_N ? 'ok' : 'bad'}">${q.right} / ${QUICK_N} doğru, ortalama ${avg} ms.</p>
    ${record}
    ${q.misses.length ? `<p>Kaçırdıkların:</p><div class="misses">${q.misses.map((c) => `${domCard(c)}<span class="val">${fmtCount(hiLo(c.rank))}</span>`).join('')}</div>` : '<p>Hatasız. Hedef: ortalama 500 ms altı.</p>'}
    ${q.right === QUICK_N ? '' : '<p>Rekor yalnızca hatasız turlarda kaydedilir.</p>'}`;
  await table.wait(0.6);
}

$('h-start').addEventListener('click', async () => {
  session++;
  await table.clear({ duration: 0.2 });
  quick = { i: 0, right: 0, times: [], misses: [] };
  $('h-start').disabled = true;
  $('h-result').innerHTML = '';
  hButtons.forEach((b) => (b.disabled = false));
  hButtons[1].focus();
  quickNext();
});
hButtons.forEach((b) => b.addEventListener('click', () => quickAnswer(Number(b.dataset.v))));
window.addEventListener('keydown', (e) => {
  if (mode !== 'hizli' || !quick || e.target.matches('input, select, textarea')) return;
  const map = { ArrowLeft: -1, ArrowDown: 0, ArrowRight: 1 };
  if (e.key in map) {
    e.preventDefault();
    quickAnswer(map[e.key]);
  }
});

// ---------------------------------------------------------------------------
// 4. Soru modları: günlük, sapma, deste tahmini, poker oranları
const QUIZ = {
  gunluk: {
    title: 'Günlük antrenman',
    desc: '12 karışık soru, yaklaşık 5 dakika: kart değeri, yığın sayımı, gerçek sayım, temel strateji, sapma, deste tahmini ve poker oranları. Her gün yaparsan serin büyür. Yanlış yaptığın sorular sonraki turlarda daha sık gelir.',
    kinds: () => dailySet(12),
  },
  sapma: {
    title: 'Sapma kararı',
    desc: 'El, krupiyenin kartı ve gerçek sayım. Sapmanın eşiği geldiyse uygula, gelmediyse temel stratejiyle oyna. 10 soru.',
    kinds: () => Array(10).fill('sapma'),
  },
  deste: {
    title: 'Deste tahmini',
    desc: 'Gerçek sayımın ilk adımı: ıskarta tablasına bakıp kaç deste kaldığını tahmin etmek. 10 soru.',
    kinds: () => Array(10).fill('deste'),
  },
  poker: {
    title: 'Poker oranları',
    desc: 'Flop’ta out say, sonra pot oranını hesapla. Poker stratejisi ve El okuma derslerinin pratiği. 10 soru.',
    kinds: () => ['out', 'oran', 'out', 'oran', 'out', 'oran', 'out', 'out', 'oran', 'out'],
  },
};
let quiz = null;
let qKeys = {};

function resetQuiz() {
  const cfg = QUIZ[mode];
  quiz = null;
  $('q-title').textContent = cfg.title;
  $('q-desc').textContent = cfg.desc;
  $('q-box').hidden = true;
  $('q-result').innerHTML = '';
  $('q-start').hidden = false;
  $('q-start').textContent = 'Başla';
  const st = $('q-streak');
  st.hidden = mode !== 'gunluk';
  if (mode === 'gunluk') {
    const d = train.dailyState();
    st.innerHTML = d.doneToday
      ? `Bugünkü antrenmanı yaptın. Seri: <b>${d.streak} gün</b>. İstersen tekrar çöz.`
      : d.streak
        ? `Seri: <b>${d.streak} gün</b>. Bugün de yaparsan ${d.streak + 1} olur.`
        : 'Bugün başla, seri tutmaya başla.';
  }
}

/** Sorunun masadaki görüntüsü */
async function showVisual(v) {
  await table.clear({ duration: 0.15 });
  const at = (x, z) => [x, undefined, z];
  if (v.tray !== undefined) {
    tray.visible = true;
    const from = tray.userData.current ?? 0;
    tray.userData.current = v.tray;
    table.tween(0.5, (p) => tray.userData.setHeight(from + (v.tray - from) * p), table.ease.inOutCubic);
    moveCamera(SIDE_VIEW);
  } else {
    tray.visible = false;
    moveCamera(TOP_VIEW);
  }
  if (v.cards) {
    const n = v.cards.length;
    for (let i = 0; i < n; i++) await table.deal(v.cards[i], { to: at((i - (n - 1) / 2) * 0.74, 0.25), duration: 0.18 });
  }
  if (v.player) {
    await table.deal(v.player[0], { to: at(-0.2, 0.75), duration: 0.2 });
    await table.deal(v.dealer, { to: at(-0.2, -0.45), duration: 0.2 });
    await table.deal(v.player[1], { to: at(0.22, 0.75), duration: 0.2 });
    await table.deal({ rank: '2', suit: '♣' }, { to: at(0.22, -0.45), duration: 0.2, faceUp: false });
  }
  if (v.tc !== undefined) table.tag(new THREE.Vector3(0.02, 0, 0.15), `GERÇEK SAYIM <b>${fmtCount(v.tc)}</b>`, { cls: 'tag--count tag--inline' });
  if (v.board) {
    for (let i = 0; i < v.board.length; i++) await table.deal(v.board[i], { to: at((i - 2) * 0.74, -0.2), duration: 0.18 });
    for (let i = 0; i < v.hole.length; i++) await table.deal(v.hole[i], { to: at((i - 0.5) * 0.7, 0.85), duration: 0.18 });
  }
}

const bold = (t) => t.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const waitClick = (el) => new Promise((resolve) => el.addEventListener('click', resolve, { once: true }));

async function runQuiz() {
  const my = ++session;
  const kinds = QUIZ[mode].kinds();
  quiz = { right: 0, total: kinds.length, times: [], misses: [] };
  $('q-start').hidden = true;
  $('q-box').hidden = false;
  $('q-result').innerHTML = '';
  for (let i = 0; i < kinds.length; i++) {
    if (my !== session) return;
    const q = makeQuestion(kinds[i], Math.random, train.load().weak);
    $('q-progress').textContent = `Soru ${i + 1} / ${kinds.length}${q.repeat ? ' • daha önce zorlandığın bir durum' : ''}`;
    $('q-prompt').innerHTML = bold(q.prompt);
    $('q-why').textContent = '';
    $('q-next').hidden = true;
    const box = $('q-options');
    box.innerHTML = '';
    await showVisual(q.visual);
    if (my !== session) return;
    const t0 = performance.now();
    const chosen = await new Promise((resolve) => {
      qKeys = {};
      q.options.forEach((o, k) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn q-opt';
        b.innerHTML = `<kbd>${k + 1}</kbd>${o.label}`;
        b.addEventListener('click', () => resolve(o));
        box.appendChild(b);
        qKeys[String(k + 1)] = b;
      });
      box.firstChild?.focus({ preventScroll: true });
    });
    qKeys = {};
    if (my !== session) return;
    quiz.times.push(performance.now() - t0);
    const right = q.options.find((o) => o.correct);
    const ok = chosen === right;
    train.answer(q.key, ok);
    [...box.children].forEach((b, k) => {
      b.disabled = true;
      if (q.options[k] === right) b.classList.add('is-right');
      else if (q.options[k] === chosen) b.classList.add('is-wrong');
    });
    if (ok) {
      quiz.right++;
      sfx.good();
    } else {
      sfx.bad();
      quiz.misses.push(q.prompt.replace(/\*\*/g, ''));
    }
    $('q-why').innerHTML = `${ok ? 'Doğru.' : `Doğrusu: <b>${right.label}</b>.`} ${bold(right.why ?? '')}`;
    $('q-next').hidden = false;
    $('q-next').focus({ preventScroll: true });
    await waitClick($('q-next'));
  }
  if (my !== session) return;
  const avg = Math.round(quiz.times.reduce((a, b) => a + b, 0) / quiz.times.length / 100) / 10;
  train.session(mode, { right: quiz.right, total: quiz.total, ms: Math.round(avg * 1000) });
  showBadges(checkBadges());
  const d = train.dailyState();
  $('q-box').hidden = true;
  $('q-start').hidden = false;
  $('q-start').textContent = 'Tekrar başla';
  await table.clear({ duration: 0.25 });
  tray.visible = false;
  moveCamera(TOP_VIEW);
  hud.textContent = `${quiz.right} / ${quiz.total}`;
  const good = quiz.right >= quiz.total * 0.7;
  $('q-result').innerHTML = `
    <p class="result__head" data-state="${good ? 'ok' : 'bad'}">${quiz.right} / ${quiz.total} doğru, soru başına ${String(avg).replace('.', ',')} sn.</p>
    ${mode === 'gunluk' ? `<p>Günlük seri: <b>${d.streak} gün</b> (en iyi ${d.best}).</p>` : ''}
    ${quiz.misses.length ? `<p>Zorlandıkların sonraki turlarda daha sık gelecek:</p><ul class="q-misses">${quiz.misses.map((m) => `<li>${m}</li>`).join('')}</ul>` : '<p>Hatasız. Bir sonraki tur aynı türden yeni sorular getirir.</p>'}`;
  if (mode === 'gunluk') $('q-streak').innerHTML = `Bugünkü antrenmanı yaptın. Seri: <b>${d.streak} gün</b>.`;
}
$('q-start').addEventListener('click', runQuiz);
window.addEventListener('keydown', (e) => {
  if (!(mode in QUIZ) || e.target.matches('input, select, textarea')) return;
  if (qKeys[e.key]) {
    e.preventDefault();
    qKeys[e.key].click();
  } else if (e.key === 'Enter' && !$('q-next').hidden && document.activeElement !== $('q-next')) {
    e.preventDefault();
    $('q-next').click();
  }
});

// Başlangıç modu URL'den
const MODES = ['gunluk', 'sayim', 'gercek', 'hizli', 'sapma', 'deste', 'poker'];
const initial = location.hash.slice(1);
setMode(MODES.includes(initial) ? initial : 'sayim');
window.addEventListener('hashchange', () => {
  const m = location.hash.slice(1);
  if (m !== mode && MODES.includes(m)) setMode(m);
});
