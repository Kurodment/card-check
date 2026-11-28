import '../style.css';
import './game.css';
import { mountLayout, showBadges } from '../layout.js';
import { checkBadges } from '../core/train.js';
import { createTable } from '../three/table.js';
import { makeTray } from '../three/tray.js';
import { makeShoe, hiLo, fmtCount } from '../core/deck.js';
import { handTotal, isBlackjack, describeHand, bestAction, deviation, betUnits, explainAction } from '../core/blackjack.js';
import { settings } from '../core/settings.js';
import { voice } from '../core/voice.js';
import { sfx } from '../core/sfx.js';

mountLayout();

const $ = (id) => document.getElementById(id);
const OPT = new Proxy({}, { get: (_, k) => settings.get(k) });
let shoeSize = 0;
const UNIT = 10;
const BETS = [10, 20, 40, 60, 80];
const SAVE = 'cardcheck.game.v1';
const ACTION_NAMES = { H: 'kart çek', S: 'dur', D: 'double', P: 'böl' };

const saved = (() => {
  try { return JSON.parse(localStorage.getItem(SAVE)) || {}; } catch { return {}; }
})();
const S = {
  bank: settings.get('startBank'), bet: UNIT, hands: 0, net: 0, dec: 0, good: 0,
  ...saved,
};
const persist = () => { try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch {} };
const money = (n) => Math.round(n).toLocaleString('tr-TR');
const isTen = (r) => ['10', 'J', 'Q', 'K'].includes(r);
const sameRank = (a, b) => a.rank === b.rank || (isTen(a.rank) && isTen(b.rank));

// --- Sahne ---------------------------------------------------------------
const T = await createTable($('stage'), {
  camera: [0, 3.5, 3.9],
  target: [0, 0, 0.35],
  shoe: true,
  print: ['BLACKJACK 3:2 ÖDER', "KRUPİYE SOFT 17'DE DURUR - SİGORTA 2:1"],
  printZ: -0.98,
});
const { THREE } = T;
let tray = null;
function buildTray(decks) {
  if (tray) T.scene.remove(tray);
  tray = makeTray(decks);
  tray.scale.setScalar(1.1);
  tray.position.set(-2.55, 0, -1.0);
  tray.rotation.y = 0.5;
  T.scene.add(tray);
}
T.onResize = (w, h) => {
  const narrow = w / h < 1.05;
  T.moveCamera(narrow ? { pos: [0, 6.2, 3.9], look: [0, 0, 0.35] } : { pos: [0, 3.5, 3.9], look: [0, 0, 0.35] }, 0.01);
};

// --- Ayakkabı ve sayım ----------------------------------------------------
let shoe = [];
let rc = 0;
const decksLeft = () => Math.max(0.5, Math.round((shoe.length / 52) * 2) / 2);
const tc = () => Math.floor(rc / decksLeft());

function shuffleShoe() {
  const decks = OPT.decks;
  if (!tray || tray.userData.decks !== decks) {
    buildTray(decks);
    tray.userData.decks = decks;
  }
  shoe = makeShoe(decks);
  shoeSize = shoe.length;
  rc = 0;
  tray.userData.setHeight(0);
  updateHud();
}
function see(card) {
  rc += hiLo(card.rank);
  updateHud();
}

// --- Arayüz --------------------------------------------------------------
function updateHud() {
  $('g-bank').textContent = money(S.bank);
  $('g-bet').textContent = money(S.bet);
  const show = OPT.showCount;
  $('g-count').classList.toggle('is-hidden', !show);
  $('c-rc').textContent = show ? fmtCount(rc) : '?';
  $('c-tc').textContent = show ? fmtCount(tc()) : '?';
  $('c-decks').textContent = String(decksLeft()).replace('.', ',');
  $('c-bet').textContent = show ? money(UNIT * betUnits(tc())) : '?';
  const acc = S.dec ? Math.round((S.good / S.dec) * 100) : null;
  $('g-stats').innerHTML = [
    ['Kasa', money(S.bank)],
    ['Net', `${S.net > 0 ? '+' : ''}${money(S.net)}`],
    ['Oynanan el', S.hands],
    ['Doğru karar', acc === null ? '—' : `%${acc} (${S.good}/${S.dec})`],
  ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
}

const fmt = (t) => t.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const msg = (t) => {
  $('g-msg').innerHTML = fmt(t);
  if (t && OPT.voiceGame) voice.say(t);
};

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
        resolve(o.id);
      });
      bar.appendChild(b);
      if (o.key && !o.disabled) keyMap[o.key.toLowerCase()] = b;
    }
    bar.querySelector('.g-btn--main, .g-btn:not([disabled])')?.focus({ preventScroll: true });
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

function askCount() {
  return new Promise((resolve) => {
    const bar = $('g-actions');
    keyMap = {};
    bar.innerHTML = `<form class="g-ask"><label for="g-rc">Akan sayım kaç?</label><input id="g-rc" type="number" step="1" inputmode="numeric" required /><button class="g-btn g-btn--main">Kontrol et</button></form>`;
    const form = bar.querySelector('form');
    form.querySelector('input').focus({ preventScroll: true });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = Number(form.querySelector('input').value);
      bar.innerHTML = '';
      resolve(v);
    });
  });
}

// --- Eller ---------------------------------------------------------------
const PLAYER_Z = 0.95;
const DEALER_Z = -0.85;
const CHIP_Z = 1.6;
const CHIPS = [[100, 'black'], [50, 'blue'], [20, 'green'], [10, 'red'], [5, 'bone']];

function newHand(bet) {
  const anchor = new THREE.Object3D();
  anchor.position.set(0, 0, PLAYER_Z);
  T.add(anchor);
  const h = { cards: [], meshes: [], bet, x: 0, chips: [], anchor, doubled: false, splitAces: false };
  h.tag = T.tag(anchor, '', { offset: [0, 0, -0.6], cls: 'tag--hand' });
  return h;
}
const cardPos = (h, i) => [h.x - 0.2 + i * 0.3, undefined, PLAYER_Z - i * 0.03];

function placeChips(h) {
  h.chips.forEach((c) => T.scene.remove(c));
  h.chips = [];
  let left = h.bet;
  let n = 0;
  for (const [v, color] of CHIPS) {
    while (left >= v && n < 14) {
      h.chips.push(T.add(T.chip(color, [h.x, n * 0.042, CHIP_Z])));
      left -= v;
      n++;
    }
  }
}
function labelHand(h, active = false, extra = '') {
  h.tag.set(`${active ? '▶ ' : ''}${describeHand(h.cards)}${extra}`);
  h.tag.el.classList.toggle('is-active', active);
}

async function layout(hands) {
  const n = hands.length;
  const moves = [];
  hands.forEach((h, k) => {
    h.x = (k - (n - 1) / 2) * 1.5;
    h.anchor.position.x = h.x;
    h.meshes.forEach((m, i) => moves.push(T.move(m, cardPos(h, i), 0.3)));
    h.chips.forEach((c) => moves.push(T.move(c, [h.x, c.position.y, CHIP_Z], 0.3)));
  });
  await Promise.all(moves);
}

async function hit(h, sideways = false) {
  const card = shoe.pop();
  const i = h.cards.length;
  const mesh = await T.deal(card, { to: cardPos(h, i), duration: 0.38, yaw: sideways ? Math.PI / 2 : (Math.random() - 0.5) * 0.05 });
  h.cards.push(card);
  h.meshes.push(mesh);
  see(card);
  return card;
}

// --- Koç -------------------------------------------------------------------
function grade(cards, up, chosen, opts) {
  const dev = OPT.devs ? deviation(cards, up.rank, tc(), opts) : null;
  const rec = dev?.action ?? bestAction(cards, up.rank, opts);
  S.dec++;
  const ok = chosen === rec;
  if (ok) S.good++;
  if (OPT.coach) {
    if (ok) sfx.good();
    else sfx.bad();
    const why = dev ? `Sayıma göre sapma: ${dev.note}.` : explainAction(cards, up.rank, rec);
    msg(ok ? `Doğru hamle. <span class="g-why">${why}</span>` : `Koç: burada doğrusu **${ACTION_NAMES[rec]}**. <span class="g-why">${why}</span>`);
  }
  updateHud();
}

// --- Bir el ----------------------------------------------------------------
async function round() {
  if (shoe.length < shoeSize * (1 - OPT.penetration / 100) || shoe.length < 20) {
    msg('**Kesme kartı** geldi: kumarhaneler destelerin hepsini dağıtmaz, belli bir yerde durup karıştırır. Yeni destelerle **sayım sıfırdan başlar**.');
    shuffleShoe();
    await T.wait(1.2);
  }

  // Bahis
  for (;;) {
    if (S.bank < UNIT) {
      msg('Kasan bitti. Bu bir antrenman; gerçek para yok, yeniden başlayabilirsin.');
      await choose([{ id: 'r', label: `Kasayı ${money(OPT.startBank)} ile yenile`, key: 'r', cls: 'g-btn--main' }]);
      S.bank = OPT.startBank;
      persist();
      updateHud();
    }
    while (S.bet > S.bank) S.bet = BETS.filter((b) => b <= S.bank).pop() ?? UNIT;
    const sug = UNIT * betUnits(tc());
    const hint = OPT.showCount && OPT.coach;
    msg(S.hands === 0 && !hint
      ? 'Önce **bahsini** seç: bu elde ortaya koyduğun miktar. Kazanırsan bahsin kadar kazanırsın, kaybedersen bahsin gider. Sonra **Dağıt**.'
      : hint
        ? `Bahsini seç. Gerçek sayım **${fmtCount(tc())}**, bu yüzden önerilen bahis **${money(sug)}** (altı çizili fiş). Sayım yükseldikçe bahis büyür.`
        : 'Bahsini seç ve dağıt.');
    const id = await choose([
      ...BETS.map((v) => ({ id: `b${v}`, label: money(v), disabled: v > S.bank, cls: `${v === S.bet ? 'is-on' : ''} ${hint && v === sug ? 'is-sug' : ''}` })),
      { id: 'deal', label: 'Dağıt', key: ' ', cls: 'g-btn--main' },
    ]);
    if (id === 'deal') break;
    S.bet = Number(id.slice(1));
    updateHud();
  }

  const betHint = OPT.showCount && OPT.coach && S.bet !== UNIT * betUnits(tc());
  const sugAtDeal = UNIT * betUnits(tc());
  S.bank -= S.bet;
  updateHud();
  const hands = [newHand(S.bet)];
  placeChips(hands[0]);
  const dealer = { cards: [], meshes: [] };
  const dAnchor = T.add(new THREE.Object3D());
  dAnchor.position.set(0, 0, DEALER_Z);
  const dTag = T.tag(dAnchor, '', { offset: [0, 0, -0.56], cls: 'tag--hand', align: 'bottom' });
  const dealerCard = async (faceUp = true) => {
    const card = shoe.pop();
    const i = dealer.cards.length;
    const mesh = await T.deal(card, { to: [-0.2 + i * 0.36, undefined, DEALER_Z], faceUp, duration: 0.38 });
    dealer.cards.push(card);
    dealer.meshes.push(mesh);
    if (faceUp) see(card);
  };
  const revealHole = async () => {
    if (dealer.revealed) return;
    dealer.revealed = true;
    await T.flip(dealer.meshes[1]);
    see(dealer.cards[1]);
  };
  const dealerLabel = () => dTag.set(`KRUPİYE ${describeHand(dealer.revealed ? dealer.cards : [dealer.cards[0]])}`);

  msg(betHint ? `Önerilen bahis ${money(sugAtDeal)} idi. Sayım yükseldikçe bahsi büyütmek kazancın kaynağıdır.` : '');
  await hit(hands[0]);
  await dealerCard();
  await hit(hands[0]);
  await dealerCard(false);
  labelHand(hands[0]);
  dealerLabel();
  const up = dealer.cards[0];

  // Sigorta
  let ins = 0;
  if (up.rank === 'A') {
    const want = tc() >= 3;
    const id = await choose([
      { id: 'yes', label: `Sigorta al (${money(S.bet / 2)})`, key: 'i', disabled: S.bank < S.bet / 2 },
      { id: 'no', label: 'Sigorta alma', key: 'n', cls: 'g-btn--main' },
    ]);
    if (id === 'yes') {
      ins = S.bet / 2;
      S.bank -= ins;
    }
    S.dec++;
    if ((id === 'yes') === want) S.good++;
    if (OPT.coach) msg(((id === 'yes') === want ? 'Doğru. ' : 'Koç: ') + (want ? 'Gerçek sayım +3 ve üstündeyken sigorta kârlıdır.' : 'Sigorta, gerçek sayım +3\'ün altında uzun vadede kaybettirir.'));
    updateHud();
  }

  // Krupiye blackjack kontrolü
  const peek = up.rank === 'A' || isTen(up.rank);
  if (peek && isBlackjack(dealer.cards)) {
    await revealHole();
    dealerLabel();
    let text = 'Krupiyede **blackjack** var.';
    if (ins) {
      S.bank += ins * 3;
      S.net += ins * 2;
      text += ' Sigortan ödendi.';
    }
    if (isBlackjack(hands[0].cards)) {
      S.bank += S.bet;
      text += ' Sende de blackjack var: berabere.';
      labelHand(hands[0], false, ' = berabere');
    } else {
      S.net -= S.bet;
      labelHand(hands[0], false, ` −${money(S.bet)}`);
    }
    return finish(text);
  }
  if (ins) {
    S.net -= ins;
    msg('Krupiyede blackjack yok, sigorta bahsi kaybetti.');
  }

  // Oyuncunun blackjack'i
  if (isBlackjack(hands[0].cards)) {
    await revealHole();
    dealerLabel();
    S.bank += S.bet * 2.5;
    S.net += S.bet * 1.5;
    labelHand(hands[0], false, ` +${money(S.bet * 1.5)}`);
    T.punch(1);
    sfx.chipRain(12);
    return finish('**Blackjack!** 3:2 kazandın.');
  }

  // Oyuncu elleri
  for (let i = 0; i < hands.length; i++) {
    const h = hands[i];
    if (h.cards.length === 1) await hit(h);
    labelHand(h, true);
    if (h.splitAces) {
      labelHand(h);
      continue;
    }
    while (handTotal(h.cards).total < 21) {
      const two = h.cards.length === 2;
      const canDouble = two && S.bank >= h.bet;
      const canSplit = two && sameRank(h.cards[0], h.cards[1]) && hands.length < 4 && S.bank >= h.bet;
      const id = await choose([
        { id: 'H', label: 'Kart çek', key: 'h' },
        { id: 'S', label: 'Dur', key: 's' },
        { id: 'D', label: 'Double', key: 'd', disabled: !canDouble },
        { id: 'P', label: 'Böl', key: 'p', disabled: !canSplit },
      ]);
      grade(h.cards, up, id, { canDouble, canSplit });
      if (id === 'S') break;
      if (id === 'H') {
        await hit(h);
        labelHand(h, true);
        continue;
      }
      if (id === 'D') {
        S.bank -= h.bet;
        h.bet *= 2;
        h.doubled = true;
        placeChips(h);
        updateHud();
        await hit(h, true);
        break;
      }
      if (id === 'P') {
        S.bank -= h.bet;
        updateHud();
        const nh = newHand(h.bet);
        nh.cards.push(h.cards.pop());
        nh.meshes.push(h.meshes.pop());
        h.splitAces = nh.splitAces = nh.cards[0].rank === 'A';
        hands.splice(i + 1, 0, nh);
        placeChips(nh);
        await layout(hands);
        labelHand(nh);
        await hit(h);
        labelHand(h, true);
        if (h.splitAces) break;
      }
    }
    labelHand(h);
  }

  // Krupiye
  await revealHole();
  dealerLabel();
  const live = hands.some((h) => handTotal(h.cards).total <= 21);
  while (live && handTotal(dealer.cards).total < 17) {
    await T.wait(0.35);
    await dealerCard();
    dealerLabel();
  }

  // Hesap
  const dt = handTotal(dealer.cards).total;
  let total = 0;
  for (const h of hands) {
    const t = handTotal(h.cards).total;
    const delta = t > 21 ? -h.bet : dt > 21 || t > dt ? h.bet : t === dt ? 0 : -h.bet;
    S.bank += h.bet + delta;
    S.net += delta;
    total += delta;
    labelHand(h, false, delta > 0 ? ` +${money(delta)}` : delta < 0 ? ` −${money(-delta)}` : ' = berabere');
  }
  if (total > 0) sfx.chipRain(total >= S.bet * 2 ? 10 : 5);
  else if (total < 0) sfx.lose();
  if (total >= S.bet * 2) T.punch(0.7);
  const dText = dt > 21 ? `Krupiye ${dt} ile patladı.` : `Krupiye ${dt}.`;
  return finish(`${dText} ${total > 0 ? `**+${money(total)}** kazandın.` : total < 0 ? `**−${money(-total)}** kaybettin.` : 'Berabere.'}`);
}

async function finish(text) {
  S.hands++;
  persist();
  showBadges(checkBadges());
  updateHud();
  const prev = $('g-msg').textContent;
  $('g-msg').innerHTML = fmt(OPT.coach && prev && !prev.startsWith('Önerilen') ? `${text} <span class="g-prev">${fmt(prev)}</span>` : text);
  if (OPT.voiceGame) voice.say(text, { queue: true });
  if (OPT.quizEvery && S.hands % OPT.quizEvery === 0) {
    await T.wait(0.6);
    const v = await askCount();
    msg(v === rc ? `Doğru, akan sayım **${fmtCount(rc)}**.` : `Akan sayım **${fmtCount(rc)}**, sen ${fmtCount(v)} dedin.`);
  }
  await choose([{ id: 'next', label: 'Yeni el', key: ' ', cls: 'g-btn--main' }]);
  await T.clear({ duration: 0.3, to: [-2.55, 0.2, -0.95] });
  tray.userData.setHeight((shoeSize - shoe.length) / 52);
}

// --- Ayarlar ---------------------------------------------------------------
const toggles = { 'o-show': 'showCount', 'o-coach': 'coach', 'o-devs': 'devs' };
for (const [id, key] of Object.entries(toggles)) {
  const el = $(id);
  el.checked = OPT[key];
  el.addEventListener('change', () => {
    settings.set(key, el.checked);
    updateHud();
  });
}
const quizBox = $('o-quiz');
quizBox.checked = !!OPT.quizEvery;
quizBox.addEventListener('change', () => settings.set('quizEvery', quizBox.checked ? 5 : 0));
$('g-reset').addEventListener('click', () => {
  Object.assign(S, { bank: OPT.startBank, net: 0, hands: 0, dec: 0, good: 0 });
  persist();
  updateHud();
});

if (import.meta.env.DEV) window.__game = { S, get rc() { return rc; }, get shoe() { return shoe; } };

shuffleShoe();
for (;;) {
  try {
    await round();
  } catch (e) {
    console.error(e);
    await T.clear();
  }
}
