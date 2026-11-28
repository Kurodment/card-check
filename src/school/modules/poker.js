import { cards, rowPos } from '../engine.js';

// Zayıftan güçlüye el sıralaması
const RANKINGS = [
  ['Yüksek kart', 'K♠ 10♦ 7♣ 4♥ 2♠', 'Hiçbir şey tutmadıysa en büyük kartın konuşur.'],
  ['Bir çift (per)', 'J♥ J♣ 9♠ 5♦ 3♣', 'Aynı sayıdan iki kart.'],
  ['İki çift (döper)', '8♠ 8♦ 4♣ 4♥ K♦', 'İki ayrı çift.'],
  ['Üçlü (set)', '7♣ 7♥ 7♠ Q♦ 2♣', 'Aynı sayıdan üç kart.'],
  ['Kent (sıralı)', '5♦ 6♣ 7♥ 8♠ 9♦', 'Takımı fark etmeden art arda beş kart.'],
  ['Floş (renk)', 'A♥ J♥ 8♥ 6♥ 2♥', 'Sırası fark etmeden aynı takımdan beş kart.'],
  ['Ful', '10♠ 10♥ 10♣ 3♦ 3♠', 'Bir üçlü ve bir çift birlikte.'],
  ['Kare', '9♠ 9♥ 9♦ 9♣ 5♠', 'Aynı sayıdan dört kart.'],
  ['Sıralı floş', '5♣ 6♣ 7♣ 8♣ 9♣', 'Aynı takımdan art arda beş kart.'],
  ['Royal floş', '10♠ J♠ Q♠ K♠ A♠', 'As ile biten sıralı floş. En güçlü el.'],
];

const DUELS = [
  [5, 4, 'Floş, kentten güçlüdür.'],
  [3, 2, 'Üçlü, iki çiftten güçlüdür.'],
  [6, 5, 'Ful, floştan güçlüdür.'],
];

export default {
  id: 'poker',
  async run(L, T) {
    await L.say('Poker blackjack\'ten çok farklıdır. Burada krupiyeye karşı değil, **diğer oyunculara karşı** oynarsın.');
    await L.say('En çok oynanan türü **Texas Hold\'em**. Akışını görelim.');

    // Akış
    const mine = cards('A♦ K♦');
    await T.deal(mine[0], { to: [-0.35, undefined, 0.85], duration: 0.4 });
    await T.deal(mine[1], { to: [0.35, undefined, 0.85], duration: 0.4 });
    const theirs = cards('7♠ 7♥');
    await T.deal(theirs[0], { to: [-0.35, undefined, -0.95], duration: 0.4, faceUp: false });
    await T.deal(theirs[1], { to: [0.35, undefined, -0.95], duration: 0.4, faceUp: false });
    T.tag(new T.THREE.Vector3(0, 0, 0.85), 'SENİN KARTLARIN', { offset: [0, 0, 0.6], cls: 'tag--label' });
    T.tag(new T.THREE.Vector3(0, 0, -0.95), 'RAKİP', { offset: [0, 0, -0.6], cls: 'tag--label' });
    await L.say('Herkese **2 kapalı kart** dağıtılır. Bunları sadece sen görürsün.');
    await L.say('Sonra bir **bahis turu** olur. Sırası gelen oyuncu **pas** geçebilir, öncekinin bahsini **takip** edebilir, **artırabilir** ya da elini atıp **çekilebilir**.');
    const board = cards('Q♦ 7♣ J♦ 2♠ 10♦');
    const pos = (i) => rowPos(5, i, -0.05, 0.72);
    for (let i = 0; i < 3; i++) await T.deal(board[i], { to: pos(i), duration: 0.35 });
    T.tag(new T.THREE.Vector3(...pos(1).map((v) => v ?? 0)), 'FLOP', { cls: 'tag--small' });
    await L.say('Ortaya 3 **ortak kart** açılır: **flop**. Herkes bunları kullanabilir. Yine bahis turu.');
    await T.deal(board[3], { to: pos(3), duration: 0.35 });
    T.tag(new T.THREE.Vector3(...pos(3).map((v) => v ?? 0)), 'TURN', { cls: 'tag--small' });
    await L.say('4. kart: **turn**. Bir bahis turu daha.');
    const river = await T.deal(board[4], { to: pos(4), duration: 0.35 });
    T.tag(river, 'RIVER', { cls: 'tag--small' });
    await L.say('5. ve son kart: **river**. Son bahis turu.');
    await L.say('Sonunda herkes elindeki 2 kart ve ortadaki 5 karttan **en iyi 5 kartlık eli** yapar. En iyi el potu alır.');
    T.cards.forEach((m) => {
      const c = m.userData.card;
      if (c.suit === '♦' && ['10', 'J', 'Q', 'K', 'A'].includes(c.rank) && m.position.z > -0.5) T.highlight(m);
    });
    await L.say('Bak: senin A♦ K♦ kartların ve ortadaki Q♦ J♦ 10♦... Bu **royal floş**, pokerin en güçlü eli. Gerçekte çok nadir gelir.');
    await T.clear();

    // El sıralaması
    await L.say('Pokerde her şey **el sıralamasına** dayanır. Zayıftan güçlüye gidelim.');
    for (let r = 0; r < RANKINGS.length; r++) {
      const [name, hand, desc] = RANKINGS[r];
      const hc = cards(hand);
      const ms = [];
      for (let i = 0; i < 5; i++) ms.push(await T.deal(hc[i], { to: rowPos(5, i, 0.15, 0.72), duration: 0.18 }));
      T.tag(new T.THREE.Vector3(0, 0, 0.15), `${r + 1}. ${name}`, { offset: [0, 0, 0.62], cls: 'tag--label' });
      await L.say(`**${name}.** ${desc}`);
      await T.clear({ duration: 0.2 });
    }

    // Düellolar
    await L.say('Bakalım aklında kaldı mı. Hangi el kazanır?');
    for (const [a, b, why] of DUELS) {
      const left = Math.random() < 0.5;
      const [L1, R1] = left ? [a, b] : [b, a];
      const lh = cards(RANKINGS[L1][1]);
      const rh = cards(RANKINGS[R1][1]);
      for (let i = 0; i < 5; i++) await T.deal(lh[i], { to: [-2.1 + i * 0.42, undefined, 0.2], duration: 0.15 });
      for (let i = 0; i < 5; i++) await T.deal(rh[i], { to: [0.42 + i * 0.42, undefined, 0.2], duration: 0.15 });
      await L.ask('Hangisi kazanır?', [
        { label: 'Soldaki', correct: L1 === a, why: L1 === a ? why : `Soldaki ${RANKINGS[L1][0].toLowerCase()}. ${why}` },
        { label: 'Sağdaki', correct: R1 === a, why: R1 === a ? why : `Sağdaki ${RANKINGS[R1][0].toLowerCase()}. ${why}` },
      ]);
      await T.clear({ duration: 0.25 });
    }

    await L.say('Pokerin temelini biliyorsun. **Başlangıç elleri, pozisyon ve pot oranları** dersleri yakında bu masaya gelecek.');
  },
};
