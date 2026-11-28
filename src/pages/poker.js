import '../style.css';
import './game.css';
import './poker.css';
import { mountLayout, showBadges } from '../layout.js';
import { checkBadges } from '../core/train.js';
import { createTable } from '../three/table.js';
import { makeDealerButton, makeBetStack } from '../three/props.js';
import { settings, STORAGE } from '../core/settings.js';
import { voice } from '../core/voice.js';
import { sfx } from '../core/sfx.js';
import {
  fullDeck, playHand, botDecide, advise, equity, countOuts, ruleOfTwoFour, requiredEquity, evaluate,
  PERSONALITIES, startingTier, TIER_TEXT,
} from '../core/poker.js';

mountLayout();

const $ = (id) => document.getElementById(id);
const OPT = new Proxy({}, { get: (_, k) => settings.get(k) });
const SB = 5;
const BB = 10;
const money = (n) => Math.round(n).toLocaleString('tr-TR');
const sleep = (s) => new Promise((r) => setTimeout(r, s * 1000));
const SPEED = { yavas: 1.2, normal: 0.7, hizli: 0.3 };
const NAMES = ['Bora', 'Selin', 'Kemal', 'Derya', 'Tarık', 'Nur', 'Cem', 'Ayla', 'Orhan', 'Leyla', 'Sarp', 'İpek'];
const ACTION_TEXT = { fold: 'çekildi', check: 'pas geçti', call: 'ödedi', raise: 'artırdı', allin: 'hepsini koydu' };
const ADVICE_NAME = { fold: 'çekil', check: 'pas geç', call: 'öde', raise: 'artır' };

// --- Oturum ---------------------------------------------------------------
const saved = (() => {
  try { return JSON.parse(localStorage.getItem(STORAGE.poker)) || {}; } catch { return {}; }
})();
const S = { stack: OPT.pokerStart, hands: 0, won: 0, net: 0, dec: 0, good: 0, ...saved };
if (!(S.stack > 0)) S.stack = OPT.pokerStart;
const persist = () => {
  S.stack = seats[0].stack;
  try { localStorage.setItem(STORAGE.poker, JSON.stringify(S)); } catch {}
};

// --- Koltuklar ------------------------------------------------------------
// Masanın etrafındaki yerler (sen en önde). Rakip sayısına göre seçilir.
const SPOTS = {
  you: [0, 1.25],
  left: [-2.45, 0.42],
  upLeft: [-1.5, -0.98],
  up: [0, -1.22],
  upRight: [1.5, -0.98],
  right: [2.45, 0.42],
};
const LAYOUT = {
  3: ['left', 'up', 'right'],
  4: ['left', 'upLeft', 'upRight', 'right'],
  5: ['left', 'upLeft', 'up', 'upRight', 'right'],
};
const persKeys = ['siki', 'gevsek', 'dengeli'];
let nameIdx = Math.floor(Math.random() * NAMES.length);
function newBot(spot) {
  const name = NAMES[nameIdx++ % NAMES.length];
  const pk = persKeys[Math.floor(Math.random() * persKeys.length)];
  return { name, stack: OPT.pokerStart, isHuman: false, pers: PERSONALITIES[pk], spot };
}
const botCount = Math.min(5, Math.max(3, OPT.pokerBots));
// Sıra saat yönünde: sen, sonra soldan sağa
const seats = [
  { name: 'Sen', stack: S.stack, isHuman: true, spot: 'you' },
  ...LAYOUT[botCount].map((spot) => newBot(spot)),
];
let button = Math.floor(Math.random() * seats.length);

// --- Sahne ------------------------------------------------------------------
const T = await createTable($('stage'), {
  camera: [0, 3.7, 4.3],
  target: [0, 0, 0.15],
  print: ["TEXAS HOLD'EM", 'KÖRLER 5 / 10 - LİMİTSİZ'],
  printZ: 0.62,
  sign: 'BLÖF YAPAN KAYBEDER',
});
const { THREE } = T;
function fitCamera(aspect) {
  const tanV = Math.tan((21 * Math.PI) / 180);
  const halfW = 3.05;
  const dist = Math.max(5.6, halfW / (tanV * aspect));
  const dir = aspect < 1.05 ? [0, 0.82, 0.57] : [0, 0.65, 0.76];
  const look = [0, 0, aspect < 1.05 ? 0.35 : 0.15];
  return { pos: [0, look[1] + dir[1] * dist, look[2] + dir[2] * dist], look };
}
T.onResize = (w, h) => T.moveCamera(fitCamera(w / h), 0.01);

const pos = (i) => SPOTS[seats[i].spot];
const CENTER = [0, -0.05];
const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const betSpot = (i) => (seats[i].isHuman ? [0.85, 0.72] : lerp2(pos(i), CENTER, 0.42));
const POT = [-0.85, 0.6];
const boardX = (k) => (k - 2) * 0.72;
const DEALER_FROM = new THREE.Vector3(0, 0.3, -1.9);

// Sahnedeki nesneler (her elde yenilenir)
let holeMeshes = new Map();
let boardMeshes = [];
let betObjs = new Map();
let bets = new Map();
let potObj = null;
let potTotal = 0;
let seatTags = [];
let lastAction = new Map();
let potTag = null;
let dealerBtn = null;

function seatHtml(i, extra = '') {
  const s = seats[i];
  const act = lastAction.get(i) ?? '';
  const tag = s.isHuman ? '' : `<small class="p-seat__pers">${s.pers.name}</small>`;
  return `<b>${s.name}</b> <span class="p-seat__stack">${money(s.stack)}</span>${tag}${act ? `<small class="p-seat__act">${act}</small>` : ''}${extra}`;
}
function drawSeatTags() {
  seatTags.forEach((t) => t.remove());
  seatTags = seats.map((s, i) => {
    const [x, z] = pos(i);
    const human = s.isHuman;
    return T.tag(new THREE.Vector3(x, 0, z), seatHtml(i), {
      cls: `tag--seat${human ? ' is-you' : ''}${s.stack <= 0 ? ' is-out' : ''}`,
      offset: human ? [-1.05, 0.02, 0] : [0, 0.02, z < 0 ? -0.62 : 0.6],
      align: human || z >= 0 ? 'center' : 'bottom',
    });
  });
}
const updateSeat = (i, extra) => seatTags[i]?.set(seatHtml(i, extra));
function setActive(i) {
  seatTags.forEach((t, k) => t.el.classList.toggle('is-active', k === i));
}

function drawBet(i) {
  if (betObjs.has(i)) {
    T.scene.remove(betObjs.get(i));
    betObjs.delete(i);
  }
  const a = bets.get(i) ?? 0;
  if (!a) return;
  const g = T.add(makeBetStack(a, betSpot(i)));
  betObjs.set(i, g);
  sfx.chip();
}
function drawPot() {
  if (potObj) T.scene.remove(potObj);
  potObj = potTotal ? T.add(makeBetStack(potTotal, POT)) : null;
  if (!potTag) potTag = T.tag(new THREE.Vector3(POT[0], 0, POT[1]), '', { cls: 'tag--small', offset: [0, 0.02, 0.32] });
  potTag.set(potTotal ? `POT ${money(potTotal)}` : '');
  potTag.el.hidden = !potTotal;
}
async function gatherBets() {
  const objs = [...betObjs.values()];
  if (!objs.length) return;
  await Promise.all(objs.map((g) => T.move(g, [POT[0], 0, POT[1]], 0.3)));
  for (const g of objs) T.scene.remove(g);
  betObjs.clear();
  for (const a of bets.values()) potTotal += a;
  bets.clear();
  drawPot();
}

// --- Arayüz ------------------------------------------------------------------
const fmt = (t) => t.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
function msg(t, { speak = false } = {}) {
  $('g-msg').innerHTML = fmt(t);
  if (speak && t && OPT.voiceGame) voice.say(t);
}
function coachNote(t) {
  let el = document.querySelector('.p-coach');
  if (!el) {
    el = document.createElement('p');
    el.className = 'p-coach';
    $('g-msg').before(el);
  }
  el.innerHTML = t ? fmt(t) : '';
  el.hidden = !t;
}
function updateHud() {
  $('p-stack').textContent = money(seats[0].stack);
  $('p-pot').textContent = money(potTotal + [...bets.values()].reduce((a, b) => a + b, 0));
  $('p-panel').hidden = !OPT.pokerPanel;
  const acc = S.dec ? Math.round((S.good / S.dec) * 100) : null;
  $('g-stats').innerHTML = [
    ['Fişlerin', money(seats[0].stack)],
    ['Net', `${S.net > 0 ? '+' : ''}${money(S.net)}`],
    ['Oynanan el', S.hands],
    ['Kazanılan el', S.won],
    ['Koça uyum', acc === null ? '—' : `%${acc} (${S.good}/${S.dec})`],
  ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
}
function panel(view, eq) {
  const set = (id, v) => ($(id).textContent = v);
  if (!view) {
    ['h-call', 'h-need', 'h-outs', 'h-eq'].forEach((id) => set(id, '—'));
    $('h-hand').textContent = '';
    return;
  }
  set('h-call', view.toCall ? money(view.toCall) : 'yok');
  set('h-need', view.toCall ? `%${requiredEquity(view.toCall, view.pot)}` : '—');
  const left = view.board.length === 3 ? 2 : view.board.length === 4 ? 1 : 0;
  const { outs, draw } = left ? countOuts(view.hole, view.board) : { outs: 0 };
  set('h-outs', left ? (outs ? `${outs} (~%${ruleOfTwoFour(outs, left)})` : '0') : '—');
  $('h-outs').title = outs ? `${draw} umudu` : '';
  set('h-eq', `%${Math.round(eq * 100)}`);
  $('h-hand').textContent = view.board.length
    ? `Elin: ${evaluate([...view.hole, ...view.board]).name}`
    : `Elin: ${TIER_TEXT[startingTier(view.hole)]}`;
}

let keyMap = {};
function choose(opts) {
  return new Promise((resolve) => {
    const bar = $('g-actions');
    bar.innerHTML = '';
    keyMap = {};
    for (const o of opts) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `g-btn ${o.cls ?? ''}`;
      b.disabled = !!o.disabled;
      const k = o.key === ' ' ? 'boşluk' : o.key?.toUpperCase();
      b.innerHTML = `${o.label}${k ? `<kbd>${k}</kbd>` : ''}`;
      b.addEventListener('click', () => {
        bar.innerHTML = '';
        keyMap = {};
        resolve(o);
      });
      bar.appendChild(b);
      if (o.key && !o.disabled) keyMap[o.key.toLowerCase()] = b;
    }
    bar.querySelector('.g-btn--main, .is-sug, .g-btn:not([disabled])')?.focus({ preventScroll: true });
  });
}
window.addEventListener('keydown', (e) => {
  if (e.target.matches('input, select, textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
  const b = keyMap[e.key.toLowerCase()];
  if (b) {
    e.preventDefault();
    b.click();
  }
});

// --- Kararlar -----------------------------------------------------------------
const round5 = (n) => Math.max(5, Math.round(n / 5) * 5);
async function humanDecide(view) {
  const eq = equity(view.hole, view.board, view.opponents, 600);
  const adv = advise({ ...view, eq });
  panel(view, eq);
  setActive(0);
  const { toCall, stack, minRaise, committed } = view;
  const potAfterCall = view.pot + toCall;
  const raiseOpts = [
    { key: 'r', add: toCall + minRaise, label: 'En az artır' },
    { key: 'y', add: toCall + round5(potAfterCall / 2), label: 'Yarım pot' },
    { key: 'p', add: toCall + round5(potAfterCall), label: 'Pot kadar' },
  ].filter((o, k, arr) => o.add < stack && arr.findIndex((x) => x.add === o.add) === k);
  const preflop = !view.board.length;
  const sugRaise = raiseOpts.find((o) => o.key === (preflop ? 'p' : 'y')) ?? raiseOpts[raiseOpts.length - 1];
  const coach = OPT.pokerCoach;
  const sug = (cond) => (coach && cond ? 'is-sug' : '');
  const opts = [
    { id: 'fold', key: 'f', label: 'Çekil', cls: sug(adv.action === 'fold') },
    { id: toCall ? 'call' : 'check', key: 'c', label: toCall ? `Öde ${money(toCall)}` : 'Pas', cls: sug(adv.action === 'call' || adv.action === 'check') },
    ...raiseOpts.map((o) => ({ id: 'raise', key: o.key, add: o.add, label: `${o.label} (${money(committed + o.add)})`, cls: sug(adv.action === 'raise' && o === sugRaise) })),
    { id: 'raise', key: 'a', add: stack, label: `Hepsi (${money(committed + stack)})`, cls: sug(adv.action === 'raise' && !sugRaise) },
  ];
  msg(toCall ? `Sıra sende. Oyunda kalmak için **${money(toCall)}** ödemen gerek.` : 'Sıra sende. Para koymadan **pas** geçebilirsin.');
  const c = await choose(opts);
  // Koç değerlendirmesi: pas ve öde aynı "devam" sayılır
  const norm = (a) => (a === 'check' || a === 'call' ? 'devam' : a);
  const ok = norm(c.id) === norm(adv.action);
  S.dec++;
  if (ok) S.good++;
  if (coach) {
    if (ok) {
      sfx.good();
      coachNote(`Koç: doğru hamle. ${adv.reason}`);
    } else {
      sfx.bad();
      const text = `Koç: burada doğrusu **${ADVICE_NAME[adv.action]}**. ${adv.reason}`;
      coachNote(text);
      if (OPT.voiceGame) voice.say(text);
    }
  }
  setActive(-1);
  return c.id === 'raise' ? { action: 'raise', amount: c.add } : { action: c.id };
}

async function botTurn(i, view) {
  setActive(i);
  updateSeat(i, '<small class="p-seat__act">düşünüyor…</small>');
  await sleep(SPEED[OPT.pokerSpeed] ?? 0.7);
  const d = botDecide(view, seats[i].pers);
  setActive(-1);
  return d;
}

// --- Olaylar --------------------------------------------------------------------
async function onEvent(type, d) {
  if (type === 'blinds') {
    bets = new Map([[d.sbSeat, d.sb], [d.bbSeat, d.bb]]);
    lastAction = new Map([[d.sbSeat, `küçük kör ${d.sb}`], [d.bbSeat, `büyük kör ${d.bb}`]]);
    seats.forEach((_, i) => updateSeat(i));
    const [bx, bz] = lerp2(pos(d.button), CENTER, 0.22);
    if (!dealerBtn) dealerBtn = T.add(makeDealerButton([bx + 0.42, bz]));
    else await T.move(dealerBtn, [bx + 0.42, 0.026, bz], 0.35);
    drawBet(d.sbSeat);
    drawBet(d.bbSeat);
    msg(`Yeni el. **${seats[d.button].name}** düğmede. ${seats[d.sbSeat].name} küçük körü (${SB}), ${seats[d.bbSeat].name} büyük körü (${BB}) koydu.`);
    updateHud();
  } else if (type === 'deal') {
    const order = [...d.hole.keys()];
    for (let r = 0; r < 2; r++) {
      for (const i of order) {
        const [x, z] = pos(i);
        const human = seats[i].isHuman;
        const dx = human ? (r ? 0.36 : -0.36) : (r ? 0.17 : -0.17);
        const m = await T.deal(d.hole.get(i)[r], { to: [x + dx, undefined, z], faceUp: human, duration: 0.28, from: DEALER_FROM });
        if (!holeMeshes.has(i)) holeMeshes.set(i, []);
        holeMeshes.get(i).push(m);
      }
    }
  } else if (type === 'action') {
    const { seat: i, action, amount = 0 } = d;
    if (amount) bets.set(i, (bets.get(i) ?? 0) + amount);
    const to = bets.get(i) ?? 0;
    lastAction.set(i, action === 'raise' ? `artırdı: ${money(to)}` : action === 'call' ? `ödedi: ${money(amount)}` : action === 'allin' ? `hepsi: ${money(to)}` : ACTION_TEXT[action]);
    updateSeat(i);
    if (amount) drawBet(i);
    if (action === 'fold') {
      const ms = holeMeshes.get(i) ?? [];
      await Promise.all(ms.map((m) => T.move(m, [m.position.x * 0.6, undefined, -1.7], 0.3)));
      ms.forEach((m) => T.remove(m));
      holeMeshes.delete(i);
      seatTags[i]?.el.classList.add('is-folded');
    }
    if (!seats[i].isHuman) msg(`**${seats[i].name}** ${lastAction.get(i)}.`);
    updateHud();
  } else if (type === 'board') {
    await gatherBets();
    const start = d.board.length - d.cards.length;
    for (let k = 0; k < d.cards.length; k++) {
      boardMeshes.push(await T.deal(d.cards[k], { to: [boardX(start + k), undefined, -0.08], duration: 0.3, from: DEALER_FROM }));
    }
    const names = { flop: 'Flop', turn: 'Turn', river: 'River' };
    msg(`${names[d.street]} açıldı.`);
    if (d.runout) await sleep(0.6);
    // Yeni turda eski hamle yazıları silinsin (çekilenler kalsın)
    for (const [k, v] of lastAction) if (v !== ACTION_TEXT.fold && !v.startsWith('hepsi')) lastAction.delete(k);
    seats.forEach((_, k) => updateSeat(k));
    updateHud();
  } else if (type === 'streetEnd') {
    await gatherBets();
    updateHud();
  } else if (type === 'end') {
    await gatherBets();
    if (d.showdown) {
      for (const [i, h] of d.hands) {
        if (h.folded || seats[i].isHuman) continue;
        for (const m of holeMeshes.get(i) ?? []) T.flip(m);
      }
      await sleep(0.5);
      for (const [i, h] of d.hands) {
        if (h.folded || !h.hand) continue;
        lastAction.set(i, h.hand.name);
        updateSeat(i);
      }
    }
    // Kazananların kartlarını vurgula, potu kazanana kaydır
    const winners = [...d.payouts.keys()];
    for (const i of winners) for (const m of holeMeshes.get(i) ?? []) T.highlight(m);
    if (potObj && winners.length) {
      const [x, z] = lerp2(pos(winners[0]), CENTER, 0.3);
      await T.move(potObj, [x, 0, z], 0.45);
    }
    potTotal = 0;
    const iWon = (d.payouts.get(0) ?? 0) > 0;
    const humanIn = d.hands.has(0) && !d.hands.get(0).folded;
    if (iWon) sfx.chipRain(Math.min(14, 4 + Math.round(d.payouts.get(0) / 50)));
    else if (humanIn && d.showdown) sfx.lose();
    const bigHand = winners.some((i) => (d.hands.get(i)?.hand?.cat ?? 0) >= 6);
    if (d.showdown && (bigHand || (iWon && d.payouts.get(0) >= 300))) T.punch(bigHand ? 1 : 0.6);
    const lines = winners.map((i) => {
      const h = d.hands.get(i);
      const how = d.showdown && h.hand ? ` (${h.hand.name.toLowerCase()})` : '';
      return `**${seats[i].name}** ${money(d.payouts.get(i))} kazandı${how}`;
    });
    msg(`${lines.join(', ')}.${d.showdown ? '' : ' Herkes çekildi.'}`);
    seats.forEach((_, i) => updateSeat(i));
    updateHud();
  }
}

// --- El döngüsü ---------------------------------------------------------------
async function resetTable() {
  await T.clear({ duration: 0.25 });
  holeMeshes = new Map();
  boardMeshes = [];
  betObjs = new Map();
  bets = new Map();
  potObj = null;
  potTotal = 0;
  potTag = null;
  dealerBtn = null;
  lastAction = new Map();
  drawSeatTags();
  drawPot();
  coachNote('');
  panel(null);
}

async function oneHand() {
  // Fişi biten rakibin yerine yeni biri oturur
  seats.forEach((s, i) => {
    if (!s.isHuman && s.stack <= 0) seats[i] = newBot(s.spot);
  });
  await resetTable();
  const before = seats[0].stack;
  const deck = fullDeck();
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const out = await playHand({
    seats, button, sb: SB, bb: BB, deck,
    io: {
      decide: (i, view) => (seats[i].isHuman ? humanDecide(view) : botTurn(i, view)),
      event: onEvent,
    },
  });
  button = (button + 1) % seats.length;
  S.hands++;
  const diff = seats[0].stack - before;
  S.net += diff;
  if ((out?.payouts.get(0) ?? 0) > 0) S.won++;
  persist();
  showBadges(checkBadges());
  updateHud();
}

async function loop() {
  drawSeatTags();
  drawPot();
  updateHud();
  msg(`Masada ${botCount} rakip var. Körler ${SB} / ${BB}. Başlamak için **Dağıt**.`);
  for (;;) {
    if (seats[0].stack <= 0) {
      msg('Fişlerin bitti. Masaya yeniden otur ve tekrar dene.', { speak: true });
      await choose([{ id: 'again', key: ' ', label: 'Yeniden otur', cls: 'g-btn--main' }]);
      seats[0].stack = OPT.pokerStart;
      persist();
      updateHud();
      seats.forEach((_, i) => updateSeat(i));
    }
    await choose([{ id: 'deal', key: ' ', label: S.hands ? 'Yeni el' : 'Dağıt', cls: 'g-btn--main' }]);
    await oneHand();
  }
}

// --- Ayar düğmeleri ---------------------------------------------------------------
for (const [id, key] of [['o-coach', 'pokerCoach'], ['o-panel', 'pokerPanel']]) {
  const el = $(id);
  el.checked = !!OPT[key];
  el.addEventListener('change', () => {
    settings.set(key, el.checked);
    updateHud();
  });
}
$('g-reset').addEventListener('click', () => {
  Object.assign(S, { hands: 0, won: 0, net: 0, dec: 0, good: 0 });
  seats[0].stack = OPT.pokerStart;
  persist();
  updateHud();
  seats.forEach((_, i) => updateSeat(i));
});

if (import.meta.env.DEV) window.__poker = { T, seats, S, get button() { return button; } };
loop();
