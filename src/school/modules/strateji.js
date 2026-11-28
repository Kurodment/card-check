import { cards, C, rowPos, shuffled } from '../engine.js';
import { bestAction, describeHand } from '../../core/blackjack.js';

const PLAYER_Z = 0.7;
const DEALER_Z = -0.5;
const at = (i, z) => [i * 0.42 - 0.2, undefined, z];

const LABEL = { H: 'Kart çek', S: 'Dur', D: 'Double', P: 'Böl' };
const REASON = {
  hard17: '17 ve üstünde hep dur. Kart çekersen büyük ihtimalle patlarsın.',
  weak: 'Krupiye zayıf kart gösteriyor. Riske girme, patlamasını bekle.',
  strong: 'Krupiye güçlü kart gösteriyor; büyük ihtimalle 17–21 yapacak. 12–16 ile durursan çoğu zaman kaybedersin.',
  double: 'Bir kart sonra güçlü bir el yapma ihtimalin yüksek. Bahsi büyütmenin tam zamanı.',
  split: 'Bu çifti bölmek, tek el olarak oynamaktan daha kârlıdır.',
  nosplit: 'Bu çifti bölme; tek el olarak daha güçlü.',
};

// Alıştırma senaryoları: [oyuncu kartları, krupiye açık kartı, açıklama anahtarı]
const SCENARIOS = [
  ['10♠ 7♦', '10♣', 'hard17'],
  ['10♥ 3♠', '5♦', 'weak'],
  ['9♣ 6♦', '10♠', 'strong'],
  ['6♠ 5♥', '7♦', 'double'],
  ['8♠ 8♦', '10♥', 'split'],
  ['A♣ A♦', '6♠', 'split'],
  ['10♦ 10♣', '6♥', 'nosplit'],
  ['K♠ 4♣', '3♥', 'weak'],
  ['7♣ 5♠', '9♦', 'strong'],
  ['6♥ 4♦', '4♠', 'double'],
  ['9♠ 7♥', '6♣', 'weak'],
  ['Q♥ 2♣', '8♠', 'strong'],
];

export default {
  id: 'strateji',
  async run(L, T) {
    await L.say('Blackjack\'te her durum için matematiksel olarak **en iyi bir hamle** vardır.');
    await L.say('Bilgisayarlar milyonlarca el oynayıp bunu buldu. Bu hamleler listesine **temel strateji** denir.');
    await L.say('Temel stratejiyle oynayan biri karşısında kasanın avantajı yaklaşık **%0,5**\'e iner. Rastgele oynayan birine karşı bunun birkaç katıdır.');

    // Krupiyenin açık kartı
    const ups = cards('2♠ 3♥ 4♣ 5♦ 6♠ 7♥ 8♣ 9♦ 10♠ A♥');
    const um = [];
    for (let i = 0; i < ups.length; i++) um.push(await T.deal(ups[i], { to: rowPos(10, i, 0, 0.62), duration: 0.2 }));
    await L.say('Her kararda önce **krupiyenin açık kartına** bakarsın.');
    um.slice(0, 5).forEach((m) => { T.highlight(m); T.tag(m, 'zayıf', { cls: 'tag--small is-plus' }); });
    await L.say('**2–6 zayıf kartlardır.** Krupiye büyük ihtimalle kart çekmek zorunda kalacak ve patlayabilir.');
    um.slice(0, 5).forEach((m) => T.highlight(m, false));
    um.slice(5).forEach((m) => T.tag(m, 'güçlü', { cls: 'tag--small is-minus' }));
    await L.say('**7, 8, 9, 10 ve as güçlüdür.** Krupiye büyük ihtimalle iyi bir ele ulaşacak.');
    await T.clear();

    // Altın kurallar
    await L.say('Tablonun tamamı el kitabında. Ama şu **beş kural** ellerin çoğunu doğru oynatır.');
    await show(T, '10♠ 8♦', '9♣');
    await L.say('**1.** Elin **17 veya üstüyse dur.**');
    await T.clear();
    await show(T, '10♥ 4♠', '5♦');
    await L.say('**2.** Elin **12–16** arası ve krupiyede **2–6** varsa **dur.** Bırak o riske girsin. (Tek istisna: 12 varken krupiye 2 ya da 3 gösteriyorsa kart çek.)');
    await T.clear();
    await show(T, '9♥ 6♠', '10♦');
    await L.say('**3.** Elin **12–16** arası ve krupiyede **7 veya üstü** varsa **kart çek.** Korkutucu ama durmak daha çok kaybettirir.');
    await T.clear();
    await show(T, '7♣ 4♦', '6♥');
    await L.say('**4.** Elin **10 ya da 11** ise ve krupiyenin kartı seninkinden küçükse **double** yap.');
    await T.clear();
    await show(T, '8♠ 8♥', '10♣');
    await L.say('**5.** **Asları ve 8\'leri her zaman böl.** **10\'ları ve 5\'leri asla bölme.**');
    await T.clear();

    // Alıştırma
    await L.say('Şimdi sen karar ver. **8 el**. Her birinde doğru hamleyi seç.');
    let right = 0;
    const list = shuffled(SCENARIOS).slice(0, 8);
    for (let n = 0; n < list.length; n++) {
      const [p, up, why] = list[n];
      const pc = cards(p);
      await show(T, p, up);
      const code = bestAction(pc, C(up).rank);
      const correct = code === 'Ds' ? 'D' : code === 'R' ? 'H' : code;
      const isPair = pc[0].rank === pc[1].rank || (['10', 'J', 'Q', 'K'].includes(pc[0].rank) && ['10', 'J', 'Q', 'K'].includes(pc[1].rank));
      const keys = ['H', 'S', 'D', ...(isPair ? ['P'] : [])];
      const first = await L.ask(
        `El ${n + 1}/8. Elin **${describeHand(pc)}**, krupiye **${C(up).rank}** gösteriyor.`,
        keys.map((k) => ({
          label: LABEL[k],
          correct: k === correct,
          why: k === correct ? REASON[why] : 'Tabloya göre değil. Bir daha düşün.',
        })),
      );
      if (first) right++;
      await T.clear({ duration: 0.25 });
    }
    await L.say(`8 elden ${right} tanesini ilk denemede doğru oynadın.`);
    await L.say('Tam tabloyu **El kitabında** bulabilirsin. Ezberledikten sonra **Kart sayma** ile birleştir.');
  },
};

async function show(T, player, up) {
  const pc = cards(player);
  await T.deal(pc[0], { to: at(0, PLAYER_Z), duration: 0.3 });
  await T.deal(C(up), { to: at(0, DEALER_Z), duration: 0.3 });
  await T.deal(pc[1], { to: at(1, PLAYER_Z), duration: 0.3 });
  await T.deal(C('2♣'), { to: at(1, DEALER_Z), duration: 0.3, faceUp: false });
}
