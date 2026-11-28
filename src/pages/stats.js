import '../style.css';
import './stats.css';
import { mountLayout } from '../layout.js';
import { STATIONS } from '../school/stations.js';
import { BADGES, snapshot, checkBadges, train } from '../core/train.js';
import { KINDS } from '../core/drills.js';

mountLayout();
checkBadges();

const $ = (id) => document.getElementById(id);
const x = snapshot();
const money = (n) => Math.round(n ?? 0).toLocaleString('tr-TR');
const pct = (a, b) => (b ? `%${Math.round((a / b) * 100)}` : '—');
const dateTr = (d) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' }) : '');

// --- Özet -------------------------------------------------------------------
const lessons = STATIONS.filter((s) => s.num);
const done = lessons.filter((s) => x.progress[s.id]).length;
const daily = train.dailyState();
const earned = BADGES.filter((b) => x.train.badges[b.id]).length;
$('summary').innerHTML = [
  ['Günlük seri', `${daily.streak} gün`, daily.doneToday ? 'bugün yapıldı' : 'bugün henüz yok'],
  ['Bitirilen ders', `${done} / ${lessons.length}`, ''],
  ['Antrenman turu', String(x.train.history.length), ''],
  ['Rozet', `${earned} / ${BADGES.length}`, ''],
].map(([k, v, note]) => `<div><dt>${k}</dt><dd>${v}${note ? `<small>${note}</small>` : ''}</dd></div>`).join('');

// --- Dersler -----------------------------------------------------------------
$('lessons').innerHTML = lessons
  .sort((a, b) => a.num - b.num)
  .map((s) => `<li class="${x.progress[s.id] ? 'is-done' : ''}"><b>${s.num}</b><span>${s.title}</span><em>${x.progress[s.id] ? 'bitti' : 'henüz değil'}</em></li>`)
  .join('');

// --- Rozetler -----------------------------------------------------------------
$('badges').innerHTML = BADGES.map((b) => {
  const at = x.train.badges[b.id];
  return `<li class="${at ? 'is-earned' : ''}"><span class="badge-medal" aria-hidden="true">${b.icon}</span><div><b>${b.name}</b><p>${b.desc}</p><small>${at ? `${dateTr(at)} tarihinde kazandın` : 'Henüz kazanılmadı'}</small></div></li>`;
}).join('');

// --- Grafikler -----------------------------------------------------------------
const MODES = {
  gunluk: 'Günlük antrenman', sayim: 'Deste sayımı', gercek: 'Gerçek sayım', hizli: 'Hızlı kart',
  sapma: 'Sapma kararı', deste: 'Deste tahmini', poker: 'Poker oranları',
};
const css = getComputedStyle(document.documentElement);
const color = (v, fallback) => css.getPropertyValue(v).trim() || fallback;

function drawChart(canvas, values) {
  // Düşük çözünürlüklü çizim, CSS ile büyütülür: sitenin pikselli tarzı
  const W = 160;
  const H = 60;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = color('--soot-2', '#141110');
  ctx.fillRect(0, 0, W, H);
  // Yatay kılavuz: %50 ve %100
  ctx.fillStyle = color('--line', '#3a3330');
  for (const p of [0.5, 1]) ctx.fillRect(0, Math.round(H - 4 - p * (H - 8)), W, 1);
  const n = values.length;
  const xAt = (i) => (n === 1 ? W / 2 : 4 + (i * (W - 8)) / (n - 1));
  const yAt = (v) => Math.round(H - 4 - v * (H - 8));
  ctx.strokeStyle = color('--sodium', '#e0a64a');
  ctx.lineWidth = 1;
  ctx.beginPath();
  values.forEach((v, i) => (i ? ctx.lineTo(xAt(i), yAt(v)) : ctx.moveTo(xAt(i), yAt(v))));
  ctx.stroke();
  ctx.fillStyle = color('--bone', '#e6dcc4');
  values.forEach((v, i) => ctx.fillRect(Math.round(xAt(i)) - 1, yAt(v) - 1, 3, 3));
}

const byMode = {};
for (const h of x.train.history) (byMode[h.mode] ??= []).push(h);
const modes = Object.keys(MODES).filter((m) => byMode[m]?.length);
if (!modes.length) {
  $('charts').innerHTML = '<p class="empty">Henüz antrenman yok. <a href="./antrenman.html#gunluk">Antrenman masasında</a> bir tur yap; burada grafiğin çıkar.</p>';
} else {
  $('charts').innerHTML = modes.map((m) => {
    const list = byMode[m].slice(-20);
    const right = list.reduce((a, h) => a + h.right, 0);
    const total = list.reduce((a, h) => a + h.total, 0);
    const last = list[list.length - 1];
    return `<figure class="chart"><figcaption><b>${MODES[m]}</b><span>${list.length} tur • son 20 turda ${pct(right, total)}</span></figcaption>
      <canvas data-mode="${m}" role="img" aria-label="${MODES[m]}: son ${list.length} turun doğruluk grafiği, son tur ${pct(last.right, last.total)}"></canvas></figure>`;
  }).join('');
  for (const c of document.querySelectorAll('canvas[data-mode]')) {
    drawChart(c, byMode[c.dataset.mode].slice(-20).map((h) => (h.total ? h.right / h.total : 0)));
  }
}

// --- Zayıf noktalar ---------------------------------------------------------------
function describeWeak(k) {
  if (k.startsWith('s:')) {
    const [, hand, up] = k.match(/^s:(.+)v(.+)$/) ?? [];
    const h = hand?.includes('-') ? `${hand.replace('-', ',')} çifti` : hand?.startsWith('A') ? `yumuşak ${hand.slice(1)}` : hand;
    return `${h}, krupiye ${up} <small>${KINDS.strateji}</small>`;
  }
  if (k.startsWith('d:')) {
    const [, hand, up] = k.match(/^d:(.+)v(.+)$/) ?? [];
    return `${hand}, krupiye ${up} <small>${KINDS.sapma}</small>`;
  }
  if (k.startsWith('v:')) return `${k.slice(2)} kartının değeri <small>${KINDS.deger}</small>`;
  if (k.startsWith('o:')) return `${k.slice(2)} umudunda out <small>${KINDS.out}</small>`;
  const names = { g: KINDS.grup, tc: KINDS.gercek, deste: KINDS.deste, oran: KINDS.oran };
  return names[k] ?? k;
}
const weak = Object.entries(x.train.weak).sort((a, b) => b[1] - a[1]).slice(0, 8);
$('weak').innerHTML = weak.length
  ? weak.map(([k, w]) => `<li><span>${describeWeak(k)}</span><i style="--w:${w}" aria-label="ağırlık ${w} / 5"></i></li>`).join('')
  : '<li class="empty">Şu an zorlandığın bir durum yok.</li>';

// --- Masalar ve rekorlar -----------------------------------------------------------
const r = x.records;
const sec = (s) => (s ? `${String(s).replace('.', ',')} sn` : '—');
const block = (title, rows) => `<div class="tbl"><h3>${title}</h3><dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></div>`;
$('tables').innerHTML = [
  block('Blackjack masası', [
    ['Oynanan el', x.game.hands ?? 0],
    ['Net', `${(x.game.net ?? 0) > 0 ? '+' : ''}${money(x.game.net)}`],
    ['Doğru karar', pct(x.game.good, x.game.dec)],
  ]),
  block('Poker masası', [
    ['Oynanan el', x.poker.hands ?? 0],
    ['Kazanılan el', x.poker.won ?? 0],
    ['Net', `${(x.poker.net ?? 0) > 0 ? '+' : ''}${money(x.poker.net)}`],
    ['Koça uyum', pct(x.poker.good, x.poker.dec)],
  ]),
  block('Antrenman rekorları', [
    ['Tam deste', sec(r.deckBest)],
    ['Hızlı kart', r.quickBest ? `${r.quickBest} ms` : '—'],
    ['Gerçek sayım serisi', r.tcBest ? `${r.tcBest} doğru` : '—'],
    ['En uzun günlük seri', `${daily.best} gün`],
  ]),
].join('');

document.querySelector('.progress').removeAttribute('data-loading');
