import { cards, rowPos, shuffled } from '../engine.js';
import { hiLo, fmtCount, randomCard } from '../../core/deck.js';

const ZONES = { 1: -1.7, 0: 0, '-1': 1.7 };
const ZONE_Z = -0.5;

export default {
  id: 'sayim',
  async run(L, T) {
    await L.say('Blackjack\'in küçük bir sırrı var: oynanan kartlar **desteye geri dönmez**.');
    await L.say('Yani her elden sonra destede kalanlar değişir. Bazen büyük kartlar birikir, bazen küçükler.');

    // Zengin / fakir deste görseli
    const big = cards('10♠ K♥ A♦ Q♣ J♠ 10♥ A♣ K♦');
    for (let i = 0; i < big.length; i++) await T.deal(big[i], { to: rowPos(8, i, 0.2, 0.7), duration: 0.22 });
    await L.say('Destede **10\'lar ve aslar** çoksa avantaj sende: daha sık Blackjack gelir, krupiye daha sık patlar.');
    await T.clear();
    const small = cards('2♠ 5♥ 3♦ 6♣ 4♠ 2♥ 5♣ 3♠');
    for (let i = 0; i < small.length; i++) await T.deal(small[i], { to: rowPos(8, i, 0.2, 0.7), duration: 0.22 });
    await L.say('Destede **küçük kartlar** (2–6) çoksa avantaj krupiyede.');
    await T.clear();
    await L.say('Kart saymak her kartı ezberlemek değildir. Aklında **tek bir sayı** tutarsın, o kadar.');
    await L.say('En yaygın yöntemin adı **Hi-Lo**. Kartları üç gruba ayırır.');

    // Üç bölge
    const zoneTags = [
      T.tag(new T.THREE.Vector3(ZONES[1], 0, ZONE_Z), '+1', { cls: 'tag--zone is-plus', offset: [0, 0, -0.62] }),
      T.tag(new T.THREE.Vector3(ZONES[0], 0, ZONE_Z), '0', { cls: 'tag--zone', offset: [0, 0, -0.62] }),
      T.tag(new T.THREE.Vector3(ZONES[-1], 0, ZONE_Z), '−1', { cls: 'tag--zone is-minus', offset: [0, 0, -0.62] }),
    ];
    const piles = { 1: 0, 0: 0, '-1': 0 };
    const toZone = (v) => [ZONES[v] + (piles[v] % 4) * 0.12 - 0.18, undefined, ZONE_Z + Math.floor(piles[v]++ / 4) * 0.15];

    for (const c of cards('2♦ 4♣ 6♥')) await T.deal(c, { to: toZone(1), duration: 0.3 });
    await L.say('**2, 3, 4, 5, 6** → **+1**. Küçük bir kart çıktı, deste senin lehine bir adım iyileşti.');
    for (const c of cards('7♠ 8♦ 9♣')) await T.deal(c, { to: toZone(0), duration: 0.3 });
    await L.say('**7, 8, 9** → **0**. Nötr kartlar. Gördün, geçtin.');
    for (const c of cards('10♥ K♣ A♠')) await T.deal(c, { to: toZone(-1), duration: 0.3 });
    await L.say('**10, J, Q, K, A** → **−1**. Büyük bir kart gitti, deste senin için biraz kötüleşti.');

    // Gruplama alıştırması
    await L.say('Şimdi sen ayır. Ortaya gelen her kartın grubunu seç.');
    const drill = shuffled(cards('3♠ J♦ 8♥ 5♣ A♥ 9♦ 6♠ Q♣'));
    let firstTry = 0;
    for (const c of drill) {
      const m = await T.deal(c, { to: [0, undefined, 0.6], duration: 0.3 });
      const v = hiLo(c.rank);
      const ok = await askValue(L, c, v);
      if (ok) firstTry++;
      await T.move(m, toZone(v), 0.35);
    }
    await L.say(`${drill.length} karttan ${firstTry} tanesini ilk denemede bildin.`);
    zoneTags.forEach((t) => t.remove());
    await T.clear();

    // Akan sayım
    await L.say('Asıl iş şu: sayım **0**\'dan başlar. Her kart açıldığında grubunu sayına eklersin.');
    await L.say('Bu sayıya **akan sayım** denir. Birlikte yapalım.');
    const seq = cards('5♠ K♥ 3♦ 9♣ 2♥ A♦');
    let rc = 0;
    for (let i = 0; i < seq.length; i++) {
      const m = await T.deal(seq[i], { to: rowPos(6, i, 0.1, 0.8), duration: 0.35 });
      const v = hiLo(seq[i].rank);
      rc += v;
      T.tag(m, `<small>${fmtCount(v)}</small>${fmtCount(rc)}`, { cls: 'tag--count' });
      await L.say(
        i === 0
          ? `5 küçük kart: +1. Sayım **${fmtCount(rc)}**.`
          : `${seq[i].rank} → ${fmtCount(v)}. Sayım **${fmtCount(rc)}**.`,
      );
    }
    await L.say('Kartın altındaki küçük sayı kartın değeri, büyük sayı o ana kadarki sayım.');
    await T.clear();

    // Sayım alıştırmaları
    for (let round = 1; round <= 2; round++) {
      const hand = Array.from({ length: 5 + round }, randomCard);
      for (let i = 0; i < hand.length; i++) await T.deal(hand[i], { to: rowPos(hand.length, i, 0.15, 0.78), duration: 0.3 });
      const right = hand.reduce((a, c) => a + hiLo(c.rank), 0);
      const opts = shuffled([...new Set([right, right + 1, right - 1, right + 2 * (Math.random() < 0.5 ? 1 : -1)])]).slice(0, 4);
      if (!opts.includes(right)) opts[0] = right;
      await L.ask(
        `Sıra sende (${round}/2). Soldan sağa say. Akan sayım kaç?`,
        opts.sort((a, b) => a - b).map((n) => ({
          label: fmtCount(n),
          correct: n === right,
          why: n === right ? '' : 'Tutmadı. Kartları teker teker +1, 0, −1 diye geç.',
        })),
      );
      T.cards.forEach((m) => {
        const v = hiLo(m.userData.card.rank);
        T.tag(m, fmtCount(v), { cls: 'tag--count' });
      });
      await L.wait(0.8);
      await T.clear();
    }

    // Bahis
    await L.say('Bu sayı ne işe yarar? **Bahsini** ona göre ayarlarsın.');
    const stackAt = (n, x) => { for (let i = 0; i < n; i++) T.add(T.chip(n > 2 ? 'red' : 'black', [x, i * 0.045, 0.2])); };
    stackAt(1, -1.2);
    T.tag(new T.THREE.Vector3(-1.2, 0, 0.2), 'sayım 0 ya da eksi', { cls: 'tag--label' });
    await L.say('Sayım sıfır ya da eksiyse kasa öndedir. **En düşük bahsi** koyarsın.');
    stackAt(6, 1.2);
    T.tag(new T.THREE.Vector3(1.2, 0, 0.2), 'sayım yüksek', { cls: 'tag--label' });
    await L.say('Sayım yükseldikçe büyük kartlar birikmiştir. **Bahsini büyütürsün.** Kazancın büyük kısmı bu farktan gelir.');
    await T.clear();

    // Gerçek sayım
    await L.say('Son bir ayrıntı. Kumarhanede genelde **6 deste** birlikte kullanılır.');
    await L.say('+6 sayım ilk elde 6 desteye yayılır, etkisi azdır. Son destede ise çok güçlüdür.');
    await L.say('Bu yüzden sayımı **kalan deste sayısına bölersin**. Sonuca **gerçek sayım** denir.');
    await L.ask('Akan sayım **+8**, geriye **2 deste** kaldı. Gerçek sayım kaç?', [
      { label: '+2', why: '8 ÷ 2 kaç eder?' },
      { label: '+4', correct: true, why: '8 ÷ 2 = 4.' },
      { label: '+16', why: 'Çarpma değil, bölme.' },
    ]);
    await L.say('Temeli öğrendin. Hızlanmak için **Antrenman** kronometresine, tüm ayrıntılar için **El kitabına** bak.');
    await L.say('Sayımın işe yaraması için her eli doğru oynaman gerekir. Bunu **Temel strateji** durağında öğreneceksin.');
  },
};

async function askValue(L, card, v) {
  const order = [1, 0, -1];
  return L.ask(
    `${card.rank}${card.suit} hangi grupta?`,
    order.map((n) => ({
      label: fmtCount(n),
      correct: n === v,
      why: n === v ? '' : 'Hatırla: 2–6 → +1, 7–9 → 0, 10 ve üstü ile as → −1.',
    })),
    { quiet: true },
  );
}
