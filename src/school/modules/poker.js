import { cards, rowPos } from '../engine.js';

// Zayıftan güçlüye el sıralaması: [ad, örnek, açıklama, vurgulanacak kart indeksleri]
const RANKINGS = [
  ['Yüksek kart', 'K♠ 10♦ 7♣ 4♥ 2♠', 'Hiçbir kombinasyon yoksa en büyük kartın konuşur. Burada papaz.', [0]],
  ['Bir çift (per)', 'J♥ J♣ 9♠ 5♦ 3♣', 'Aynı değerden iki kart. Burada iki vale.', [0, 1]],
  ['İki çift (döper)', '8♠ 8♦ 4♣ 4♥ K♦', 'İki ayrı çift. Burada sekizler ve dörtler.', [0, 1, 2, 3]],
  ['Üçlü (set)', '7♣ 7♥ 7♠ Q♦ 2♣', 'Aynı değerden üç kart.', [0, 1, 2]],
  ['Kent (sıralı)', '5♦ 6♣ 7♥ 8♠ 9♦', 'Art arda beş değer; takımlar karışık olabilir. As hem en başta (A-2-3-4-5) hem en sonda (10-J-Q-K-A) olabilir.', [0, 1, 2, 3, 4]],
  ['Floş (renk)', 'A♥ J♥ 8♥ 6♥ 2♥', 'Aynı takımdan beş kart; sıralı olmaları gerekmez.', [0, 1, 2, 3, 4]],
  ['Ful', '10♠ 10♥ 10♣ 3♦ 3♠', 'Bir üçlü ve bir çift aynı anda.', [0, 1, 2, 3, 4]],
  ['Kare', '9♠ 9♥ 9♦ 9♣ 5♠', 'Aynı değerden dört kart.', [0, 1, 2, 3]],
  ['Sıralı floş', '5♣ 6♣ 7♣ 8♣ 9♣', 'Hem aynı takım hem art arda beş kart.', [0, 1, 2, 3, 4]],
  ['Royal floş', '10♠ J♠ Q♠ K♠ A♠', 'As ile biten sıralı floş. En güçlü el ve son derece nadir.', [0, 1, 2, 3, 4]],
];

const DUELS = [
  [5, 4, 'Floş, kentten güçlüdür. Sıralamada daha yukarıda.'],
  [3, 2, 'Üçlü, iki çiftten güçlüdür.'],
  [6, 5, 'Ful, floştan güçlüdür.'],
];

export default {
  id: 'poker',
  async run(L, T) {
    await L.say('Poker blackjack\'ten çok farklıdır. Burada krupiyeye karşı değil, **masadaki diğer oyunculara karşı** oynarsın. Krupiye sadece kartları dağıtır.');
    await L.say('Herkesin koyduğu bahisler ortada toplanır. Bu birikmiş paraya **pot** denir. Eli kazanan, potun tamamını alır.');
    await L.say('Pokerin birçok türü var. En çok oynanan **Texas Hold\'em**; bu derste onu öğreneceğiz.');

    // Körler ve pot
    const potPos = [0, -0.05];
    T.tag(new T.THREE.Vector3(potPos[0], 0, potPos[1]), 'POT', { offset: [0, 0, 0.32], cls: 'tag--label' });
    for (let i = 0; i < 1; i++) T.add(T.chip('red', [-0.25, i * 0.042, potPos[1]]));
    for (let i = 0; i < 2; i++) T.add(T.chip('red', [0.25, i * 0.042, potPos[1]]));
    await L.say('El başlamadan, iki oyuncu kartlarını görmeden **zorunlu bahis** koyar: **küçük kör** ve onun iki katı **büyük kör**. Böylece potta her zaman kazanılacak bir şey olur.');
    await L.say('Körler her elde bir sonraki oyuncuya geçer; yani herkes sırayla öder. Kimse sonsuza kadar bekleyip sadece iyi kartla oynayamaz.');

    // Kartlar
    const mine = cards('A♦ K♦');
    await T.deal(mine[0], { to: [-0.35, undefined, 0.85], duration: 0.4 });
    await T.deal(mine[1], { to: [0.35, undefined, 0.85], duration: 0.4 });
    const theirs = cards('7♠ 7♥');
    await T.deal(theirs[0], { to: [-0.35, undefined, -0.95], duration: 0.4, faceUp: false });
    await T.deal(theirs[1], { to: [0.35, undefined, -0.95], duration: 0.4, faceUp: false });
    T.tag(new T.THREE.Vector3(0, 0, 0.85), 'SENİN KARTLARIN', { offset: [0, 0, 0.55], cls: 'tag--label' });
    T.tag(new T.THREE.Vector3(0, 0, -0.95), 'RAKİP', { offset: [0, 0, -0.55], cls: 'tag--label', align: 'bottom' });
    await L.say('Herkese **2 kapalı kart** dağıtılır. Bunları sadece sen görürsün; rakibin kartlarını bilmezsin. Senin kartların: as ve papaz, ikisi de karo. Çok güçlü bir başlangıç.');

    // Hamleler
    await L.say('Sonra ilk **bahis turu** başlar. Sırası gelen oyuncu dört şeyden birini yapar. Tek tek bakalım.');
    await L.say('**Pas (check):** henüz kimse bahis koymadıysa, para koymadan sırayı bir sonrakine geçirirsin.');
    for (let i = 2; i < 4; i++) T.add(T.chip('red', [0.25, i * 0.042, potPos[1]]));
    await L.say('**Bahis / artır (bet / raise):** ortaya para koyarsın ya da öncekinin bahsinden fazlasını koyarsın. Diğerleri ya buna uymak ya da çekilmek zorunda kalır. Rakibin şimdi artırdı.');
    for (let i = 1; i < 4; i++) T.add(T.chip('red', [-0.25, i * 0.042, potPos[1]]));
    await L.say('**Takip (call):** öncekinin bahsinin aynısını koyup oyunda kalırsın. Sen takip ettin.');
    await L.say('**Çekil (fold):** kartlarını atıp eli bırakırsın. O ana kadar potaya koyduğun para gider ama daha fazlasını kaybetmezsin. Kötü kartla çekilmek pokerde en sık yapılan, en doğru hamledir.');
    await L.say('Bir eli kazanmanın iki yolu var: ya herkes sana karşı **çekilir**, ya da sona kadar kalanlar kartlarını açar ve **en iyi el** kazanır.');

    // Ortak kartlar
    const board = cards('Q♦ 7♣ J♦ 2♠ 10♦');
    const bx = (i) => [rowPos(5, i, 0, 0.72)[0], undefined, 0.08];
    await T.clear();
    await T.deal(mine[0], { to: [-0.35, undefined, 0.95], duration: 0.3 });
    await T.deal(mine[1], { to: [0.35, undefined, 0.95], duration: 0.3 });
    T.tag(new T.THREE.Vector3(0, 0, 0.95), 'SENİN KARTLARIN', { offset: [0, 0, 0.55], cls: 'tag--label' });
    for (let i = 0; i < 3; i++) await T.deal(board[i], { to: bx(i), duration: 0.35 });
    T.tag(new T.THREE.Vector3(bx(1)[0], 0, 0.08), 'FLOP', { offset: [0, 0, -0.55], cls: 'tag--small', align: 'bottom' });
    await L.say('Ortaya 3 kart açılır. Bunlara **ortak kart** denir; **herkes** kendi eli için kullanabilir. İlk üç ortak karta **flop** denir. Ardından yine bahis turu.');
    await T.deal(board[3], { to: bx(3), duration: 0.35 });
    T.tag(new T.THREE.Vector3(bx(3)[0], 0, 0.08), 'TURN', { offset: [0, 0, -0.55], cls: 'tag--small', align: 'bottom' });
    await L.say('Dördüncü ortak kart: **turn**. Bir bahis turu daha.');
    const river = await T.deal(board[4], { to: bx(4), duration: 0.35 });
    T.tag(river, 'RIVER', { offset: [0, 0, -0.55], cls: 'tag--small', align: 'bottom' });
    await L.say('Beşinci ve son ortak kart: **river**. Son bahis turu.');
    await L.say('Sonunda her oyuncunun kullanabileceği **7 kart** var: kendi 2 kartı + ortadaki 5 kart. Bu 7 kartın içinden **en iyi 5 kartlık** kombinasyonu seçersin.');
    T.cards.forEach((m) => {
      const c = m.userData.card;
      if (c.suit === '♦' && ['10', 'J', 'Q', 'K', 'A'].includes(c.rank)) T.highlight(m);
    });
    T.punch?.(1);
    await L.say('Bak: senin A♦ K♦ ve ortadaki Q♦ J♦ 10♦. Hepsi karo ve art arda: bu **royal floş**, pokerin en güçlü eli. Ortadaki 7 ve 2\'yi kullanmazsın.');
    await L.say('Rakibin kartlarını açar: 7♠ 7♥. Ortadaki 7♣ ile **üçlü** yapmış. İyi bir el ama royal floşun yanında şansı yok. Pot senin.');
    await T.clear();

    // El sıralaması
    await L.say('Hangi elin hangisini yendiğini bilmek pokerin temelidir. On el var. **Zayıftan güçlüye** gidelim; vurgulanan kartlar eli oluşturan kartlar.');
    for (let r = 0; r < RANKINGS.length; r++) {
      const [name, hand, desc, hi] = RANKINGS[r];
      const hc = cards(hand);
      const ms = [];
      for (let i = 0; i < 5; i++) ms.push(await T.deal(hc[i], { to: rowPos(5, i, 0.15, 0.72), duration: 0.18 }));
      hi.forEach((i) => T.highlight(ms[i]));
      T.tag(new T.THREE.Vector3(0, 0, 0.15), `${r + 1}. ${name}`, { offset: [0, 0, 0.6], cls: 'tag--label' });
      await L.say(`**${r + 1}. ${name}.** ${desc}`);
      await T.clear({ duration: 0.2 });
    }
    await L.say('İki oyuncu **aynı tür** ele sahipse büyük olan kazanır: papaz çifti vale çiftini yener, 9\'la biten kent 8\'le biteni yener.');

    // Düellolar
    await L.say('Bakalım aklında kaldı mı. İki el göstereceğim; hangisinin kazandığını seç.');
    for (const [a, b, why] of DUELS) {
      const left = Math.random() < 0.5;
      const [L1, R1] = left ? [a, b] : [b, a];
      const lh = cards(RANKINGS[L1][1]);
      const rh = cards(RANKINGS[R1][1]);
      for (let i = 0; i < 5; i++) await T.deal(lh[i], { to: [-2.1 + i * 0.42, undefined, 0.2], duration: 0.15 });
      for (let i = 0; i < 5; i++) await T.deal(rh[i], { to: [0.42 + i * 0.42, undefined, 0.2], duration: 0.15 });
      await L.ask('Hangisi kazanır?', [
        { label: 'Soldaki', correct: L1 === a, why: L1 === a ? why : `Soldaki ${RANKINGS[L1][0].toLowerCase()}, sağdaki ${RANKINGS[R1][0].toLowerCase()}. ${why}` },
        { label: 'Sağdaki', correct: R1 === a, why: R1 === a ? why : `Sağdaki ${RANKINGS[R1][0].toLowerCase()}, soldaki ${RANKINGS[L1][0].toLowerCase()}. ${why}` },
      ]);
      await T.clear({ duration: 0.25 });
    }
    // Aynı tür
    const kk = cards('K♠ K♥ 9♣ 5♦ 2♠');
    const jj = cards('J♦ J♣ A♥ 8♠ 4♣');
    for (let i = 0; i < 5; i++) await T.deal(kk[i], { to: [-2.1 + i * 0.42, undefined, 0.2], duration: 0.15 });
    for (let i = 0; i < 5; i++) await T.deal(jj[i], { to: [0.42 + i * 0.42, undefined, 0.2], duration: 0.15 });
    await L.ask('Son soru: ikisi de bir çift. Hangisi kazanır?', [
      { label: 'Soldaki (papaz çifti)', correct: true, why: 'Çiftler karşılaşınca büyük çift kazanır. Sağdakinin ası olması fark etmez; önce çiftlere bakılır.' },
      { label: 'Sağdaki (vale çifti ve as)', why: 'Önce çiftlere bakılır: papaz çifti vale çiftinden büyük. Yan kartlara (as) sadece çiftler eşitse bakılır.' },
    ]);
    await L.say('Pokerin temelini biliyorsun. Kazanmak için gereken **başlangıç elleri, pozisyon ve pot oranı** bir sonraki durakta.');
  },
};
