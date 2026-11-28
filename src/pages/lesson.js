import '../style.css';
import './lesson.css';
import { mountLayout } from '../layout.js';
import { randomCard, hiLo, fmtCount, domCard } from '../core/deck.js';
import { UPCARDS, HARD, SOFT, PAIRS, ACTIONS, DEVIATIONS, BET_RAMP } from '../core/strategy.js';

mountLayout();

const $ = (id) => document.getElementById(id);
const valClass = (v) => (v > 0 ? 'val--plus' : v < 0 ? 'val--minus' : 'val--zero');

// İçindekiler: okunan bölümü işaretle
{
  const links = [...document.querySelectorAll('.toc a')];
  const spy = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) links.forEach((l) => l.classList.toggle('is-active', l.hash === `#${e.target.id}`));
      }
    },
    { rootMargin: '-30% 0px -60% 0px' },
  );
  document.querySelectorAll('.lesson__body section').forEach((s) => spy.observe(s));
}

// --- 2. Kart değeri alıştırması -------------------------------------------
{
  const cardEl = $('vd-card');
  const status = $('vd-status');
  const drill = $('value-drill');
  let card;
  let streak = 0;
  let best = 0;
  const next = () => {
    card = randomCard();
    cardEl.innerHTML = domCard(card, 'pcard--lg');
  };
  const answer = (v) => {
    const right = hiLo(card.rank);
    if (v === right) {
      streak++;
      best = Math.max(best, streak);
      status.textContent = `Doğru. Seri: ${streak} (en iyi ${best})`;
      status.dataset.state = 'ok';
    } else {
      status.textContent = `${card.rank}${card.suit} = ${fmtCount(right)}. Seri sıfırlandı (en iyi ${best}).`;
      status.dataset.state = 'bad';
      streak = 0;
    }
    next();
  };
  drill.querySelectorAll('[data-v]').forEach((b) =>
    b.addEventListener('click', () => answer(Number(b.dataset.v))),
  );
  let inView = false;
  new IntersectionObserver(([e]) => (inView = e.isIntersecting)).observe(drill);
  window.addEventListener('keydown', (e) => {
    if (!inView || e.target.matches('input, select, textarea')) return;
    const map = { ArrowLeft: -1, ArrowDown: 0, ArrowRight: 1 };
    if (e.key in map) {
      e.preventDefault();
      answer(map[e.key]);
    }
  });
  next();
}

// --- 3. Akan sayım örneği ---------------------------------------------------
function sequenceHtml(cards, showTotals) {
  let rc = 0;
  return cards
    .map((c) => {
      const v = hiLo(c.rank);
      rc += v;
      return `<figure class="seq">
        ${domCard(c)}
        <figcaption><span class="val ${valClass(v)}">${fmtCount(v)}</span>${
          showTotals ? `<span class="seq__rc">${fmtCount(rc)}</span>` : ''
        }</figcaption>
      </figure>`;
    })
    .join('');
}

const parse = (s) => s.split(' ').map((c) => ({ rank: c.slice(0, -1), suit: c.slice(-1) }));
$('rc-example').innerHTML =
  sequenceHtml(parse('5♠ K♥ 3♦ 9♣ 2♥ 6♠ A♦ 4♣'), true) +
  '<p class="example__note">Üstteki sayı kartın değeri, alttaki o ana kadarki akan sayım.</p>';

{
  let cards = [];
  const input = $('rc-input');
  const status = $('rc-status');
  const fresh = () => {
    cards = Array.from({ length: 8 + Math.floor(Math.random() * 5) }, randomCard);
    $('rc-cards').innerHTML = cards.map((c) => domCard(c)).join('');
    input.value = '';
    status.textContent = '';
  };
  $('rc-new').addEventListener('click', fresh);
  const check = () => {
    if (input.value === '') {
      status.textContent = 'Önce bir sayı yaz.';
      return;
    }
    const right = cards.reduce((a, c) => a + hiLo(c.rank), 0);
    const ok = Number(input.value) === right;
    status.dataset.state = ok ? 'ok' : 'bad';
    status.textContent = ok ? `Doğru: ${fmtCount(right)}.` : `Doğrusu ${fmtCount(right)}. Kartların altındaki değerlere bak.`;
    $('rc-cards').innerHTML = sequenceHtml(cards, true);
  };
  $('rc-check').addEventListener('click', check);
  input.addEventListener('keydown', (e) => e.key === 'Enter' && check());
  fresh();
}

// --- 4. Gerçek sayım hesaplayıcı ------------------------------------------
{
  const rc = $('tc-rc');
  const decks = $('tc-decks');
  const update = () => {
    const d = Number(decks.value);
    $('tc-decks-out').textContent = String(d).replace('.', ',');
    const tc = Number(rc.value || 0) / d;
    const floored = Math.floor(tc);
    $('tc-out').textContent = `${fmtCount(floored)}`;
    $('tc-out').title = `Tam değer ${tc.toFixed(2).replace('.', ',')}`;
  };
  rc.addEventListener('input', update);
  decks.addEventListener('input', update);
  update();
}

// --- 5. Bahis tablosu -------------------------------------------------------
$('ramp-body').innerHTML = BET_RAMP.map(
  (r) => `<tr><td>${r.tc}</td><td>${r.units}</td><td><span class="chips" aria-hidden="true">${'<i></i>'.repeat(r.units)}</span></td></tr>`,
).join('');

// --- 6. Strateji tablosu ----------------------------------------------------
{
  const tables = { hard: HARD, soft: SOFT, pairs: PAIRS };
  const chart = $('chart');
  const render = (key) => {
    const rows = tables[key];
    chart.innerHTML = `<table class="strat">
      <thead><tr><th scope="col">Elin</th>${UPCARDS.map((u) => `<th scope="col">${u}</th>`).join('')}</tr></thead>
      <tbody>${rows
        .map(
          ([hand, acts]) =>
            `<tr><th scope="row">${hand}</th>${acts
              .map((a) => `<td class="a-${a}" title="${ACTIONS[a].label}">${ACTIONS[a].short}</td>`)
              .join('')}</tr>`,
        )
        .join('')}</tbody></table>`;
  };
  const tabs = document.querySelectorAll('[data-tab]');
  tabs.forEach((t) =>
    t.addEventListener('click', () => {
      tabs.forEach((x) => x.setAttribute('aria-selected', String(x === t)));
      render(t.dataset.tab);
    }),
  );
  render('hard');
  $('legend').innerHTML = Object.entries(ACTIONS)
    .map(([k, a]) => `<li><span class="a-${k}">${a.short}</span>${a.label}</li>`)
    .join('');
}

// --- 7. Sapmalar ----------------------------------------------------------
$('dev-body').innerHTML = DEVIATIONS.map(
  (d) =>
    `<tr><td>${d.hand}</td><td>${d.up}</td><td class="val ${valClass(d.index)}">${fmtCount(d.index)}</td><td>${d.play}</td><td>${
      d.note ?? d.base
    }</td></tr>`,
).join('');
