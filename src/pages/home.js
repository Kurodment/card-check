import '../style.css';
import './home.css';
import { mountLayout } from '../layout.js';
import { createTable, reducedMotion } from '../three/table.js';
import { makeShoe, hiLo, fmtCount, domCard } from '../core/deck.js';

mountLayout();

// Grup kartlarını çiz
for (const el of document.querySelectorAll('[data-cards]')) {
  el.innerHTML = el.dataset.cards
    .split(' ')
    .map((c) => domCard({ rank: c.slice(0, -1), suit: c.slice(-1) }))
    .join('');
}

const stage = document.getElementById('hero-stage');
const $count = document.getElementById('hud-count');
const $last = document.getElementById('hud-last');
const $decks = document.getElementById('hud-decks');
const $true = document.getElementById('hud-true');
const $pause = document.getElementById('hud-pause');

const DECKS = 6;

const table = await createTable(stage, { camera: [0.5, 5.0, 4.6], target: [0.6, 0, 0.55] });

let centerX = 0;
let cols = 5;
table.onResize = (w, h) => {
  const wide = w / h > 1.25;
  centerX = wide ? 1.55 : 0;
  cols = wide ? 5 : 4;
};

let shoe = makeShoe(DECKS);
let running = 0;
let paused = reducedMotion();
$pause.textContent = paused ? 'Oynat' : 'Duraklat';

$pause.addEventListener('click', () => {
  paused = !paused;
  $pause.textContent = paused ? 'Oynat' : 'Duraklat';
  if (!paused) loop();
});

function slot(i) {
  const col = i % cols;
  const row = Math.floor(i / cols);
  const gap = 0.78;
  return [centerX + (col - (cols - 1) / 2) * gap, undefined, 0.2 + row * 1.0];
}

function updateHud(card) {
  const v = hiLo(card.rank);
  running += v;
  const decksLeft = Math.max(0.5, shoe.length / 52);
  $count.textContent = fmtCount(running);
  $count.dataset.sign = Math.sign(running);
  $last.textContent = `${card.rank}${card.suit} (${fmtCount(v)})`;
  $decks.textContent = (shoe.length / 52).toFixed(1);
  $true.textContent = fmtCount(Math.trunc(running / decksLeft));
}

function draw() {
  if (shoe.length < 52) {
    shoe = makeShoe(DECKS);
    running = 0;
  }
  return shoe.pop();
}

let looping = false;
async function loop() {
  if (looping) return;
  looping = true;
  while (!paused) {
    if (table.cardCount >= cols * 2) {
      await table.wait(1.2);
      await table.clear();
      await table.wait(0.3);
    }
    const card = draw();
    await table.deal(card, { to: slot(table.cardCount), yaw: (Math.random() - 0.5) * 0.08 });
    updateHud(card);
    await table.wait(0.45);
  }
  looping = false;
}

if (paused) {
  // Hareket azaltılmışsa statik bir el göster
  for (let i = 0; i < cols * 2; i++) {
    const card = draw();
    await table.deal(card, { to: slot(i), duration: 0 });
    updateHud(card);
  }
} else {
  loop();
}
