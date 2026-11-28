import { cards, C, rowPos, shuffled } from '../engine.js';
import { bestAction, describeHand, explainAction } from '../../core/blackjack.js';

const PLAYER_Z = 0.7;
const DEALER_Z = -0.5;
const at = (i, z) => [i * 0.42 - 0.2, undefined, z];

const LABEL = { H: 'Kart çek', S: 'Dur', D: 'Double', P: 'Böl' };

// Alıştırma senaryoları: [oyuncu kartları, krupiye açık kartı]
const SCENARIOS = [
  ['10♠ 7♦', '10♣'], ['10♥ 3♠', '5♦'], ['9♣ 6♦', '10♠'], ['6♠ 5♥', '7♦'], ['8♠ 8♦', '10♥'],
  ['A♣ A♦', '6♠'], ['10♦ 10♣', '6♥'], ['K♠ 4♣', '3♥'], ['7♣ 5♠', '9♦'], ['6♥ 4♦', '4♠'],
  ['9♠ 7♥', '6♣'], ['Q♥ 2♣', '8♠'], ['A♠ 6♦', '4♥'], ['A♥ 7♣', '10♦'], ['A♦ 8♠', '6♣'],
];

export default {
  id: 'strateji',
  async run(L, T) {
    await L.say('Blackjack\'te her an iki şeyi bilirsin: **kendi kartlarını** ve **krupiyenin açık kartını**. Bu iki bilgiyle her durum için matematiksel olarak **en iyi hamle** hesaplanabilir.');
    await L.say('Bilgisayarlar her durumu milyonlarca kez oynayıp en az kaybettiren hamleyi buldu. Bu hamlelerin listesine **temel strateji** denir.');
    await L.say('Rastgele ya da "içinden geldiği gibi" oynayan biri kasaya karşı %2–5 dezavantajlıdır. Temel stratejiyle bu fark yaklaşık **%0,5**\'e iner. Kart sayma da ancak bunun üstüne kurulabilir.');

    // İki terim
    await L.say('Önce iki kelimeyi hatırlayalım.');
    await show(T, '10♠ 6♦', '7♣');
    await L.say('**Sert el:** içinde as olmayan ya da asın 1 sayılmak zorunda olduğu el. Bu 16 bir sert el: bir kart daha çekersen patlayabilirsin.');
    await T.clear();
    await show(T, 'A♠ 6♦', '7♣');
    await L.say('**Yumuşak el:** içinde 11 sayılan bir as olan el. Bu yumuşak 17: bir kart daha çeksen bile patlamazsın, as 1\'e döner. Yumuşak eller daha cesur oynanır.');
    await T.clear();

    // Krupiyenin açık kartı
    const ups = cards('2♠ 3♥ 4♣ 5♦ 6♠ 7♥ 8♣ 9♦ 10♠ A♥');
    const um = [];
    for (let i = 0; i < ups.length; i++) um.push(await T.deal(ups[i], { to: rowPos(10, i, 0, 0.62), duration: 0.2 }));
    await L.say('Her kararda **ilk bakacağın şey krupiyenin açık kartı**. Çünkü gizli kartın büyük ihtimalle 10 puanlık bir kart olduğunu varsayarsın: destede en sık değer bu.');
    um.slice(0, 5).forEach((m) => { T.highlight(m); T.tag(m, 'zayıf', { cls: 'tag--small is-plus' }); });
    await L.say('**2–6 zayıf kartlardır.** Örneğin krupiye 6 gösteriyorsa, gizli kart 10 ise eli 16 olur ve **kart çekmek zorunda** kalır. 16\'dan kart çeken sık sık patlar.');
    um.slice(0, 5).forEach((m) => T.highlight(m, false));
    um.slice(5).forEach((m) => T.tag(m, 'güçlü', { cls: 'tag--small is-minus' }));
    await L.say('**7, 8, 9, 10 ve as güçlüdür.** Krupiye 10 gösteriyorsa, gizli kart 10 ise eli zaten 20. Büyük ihtimalle 17–21 arası bir ele ulaşacak.');
    await T.clear();

    // Altın kurallar
    await L.say('Tablonun tamamı El kitabında. Ama şu **altı kural** ellerin büyük çoğunluğunu doğru oynatır. Her birinin nedenini de söyleyeceğim.');
    await show(T, '10♠ 8♦', '9♣');
    await L.say('**1.** Sert elin **17 veya üstüyse her zaman dur.** Neden: 17\'de bir kart daha çekersen 5\'ten büyük her kart seni patlatır; bu destenin yarısından fazlası.');
    await T.clear();
    await show(T, '10♥ 4♠', '5♦');
    await L.say('**2.** Sert elin **12–16** ve krupiye **2–6** gösteriyorsa **dur.** Neden: krupiye zayıf; kuralı gereği çekmek zorunda ve sık patlar. Sen riske girme, onun patlamasını bekle.');
    await L.say('Tek istisna: elin **12** ve krupiye **2 ya da 3** gösteriyorsa kart çek. 12\'de seni sadece 10 puanlık kartlar patlatır ve krupiyenin 2–3\'ü o kadar da zayıf değildir.');
    await T.clear();
    await show(T, '9♥ 6♠', '10♦');
    await L.say('**3.** Sert elin **12–16** ve krupiye **7 veya üstü** gösteriyorsa **kart çek.** Neden: krupiye büyük ihtimalle 17–21 yapacak; durursan neredeyse kesin kaybedersin. Kart çekmek korkutucu ama daha az kaybettirir.');
    await T.clear();
    await show(T, '7♣ 4♦', '6♥');
    await L.say('**4.** Elin **10 ya da 11** ise ve krupiyenin açık kartı **seninkinden küçükse double** yap. Neden: bir kart sonra 10 gelme ihtimali yüksek; 20 ya da 21 yapıp bahsin iki katını kazanırsın.');
    await T.clear();
    await show(T, '8♠ 8♥', '10♣');
    await L.say('**5.** **Asları ve 8\'leri her zaman böl.** İki as sadece 12 eder ama bölünce her biri 11\'den başlar. İki 8 = 16, en kötü el; bölünce iki tane 8\'den başlayan el olur.');
    await L.say('**10\'ları ve 5\'leri asla bölme.** İki 10 = 20, zaten harika bir el. İki 5 = 10, double için mükemmel bir el; bölünce iki zayıf 5 elde edersin.');
    await T.clear();
    await show(T, 'A♠ 5♦', '5♣');
    await L.say('**6.** **Yumuşak 17 ve altında asla durma.** Yumuşak elde kart çekmek seni patlatmaz. Krupiye 4–6 gösteriyorsa çoğu yumuşak elde double bile yaparsın.');
    await T.clear();

    // Alıştırma
    await L.say('Şimdi sen karar ver. **8 el** göstereceğim. Her birinde doğru hamleyi seç; yanlış seçersen nedenini söyleyeceğim.');
    let right = 0;
    const list = shuffled(SCENARIOS).slice(0, 8);
    for (let n = 0; n < list.length; n++) {
      const [p, up] = list[n];
      const pc = cards(p);
      await show(T, p, up);
      const correct = bestAction(pc, C(up).rank);
      const isPair = pc[0].rank === pc[1].rank || (['10', 'J', 'Q', 'K'].includes(pc[0].rank) && ['10', 'J', 'Q', 'K'].includes(pc[1].rank));
      const keys = ['H', 'S', 'D', ...(isPair ? ['P'] : [])];
      const why = explainAction(pc, C(up).rank, correct);
      const first = await L.ask(
        `El ${n + 1}/8. Elin **${describeHand(pc)}**, krupiye **${C(up).rank}** gösteriyor. Ne yaparsın?`,
        keys.map((k) => ({
          label: LABEL[k],
          correct: k === correct,
          why: k === correct ? why : 'Bu değil. Önce krupiyenin kartına bak: zayıf mı güçlü mü? Sonra elinin sert mi yumuşak mı olduğuna.',
        })),
      );
      if (first) right++;
      await T.clear({ duration: 0.25 });
    }
    await L.say(`8 elden ${right} tanesini ilk denemede doğru oynadın.${right < 6 ? ' Kuralları oturtmak birkaç tekrar ister; bu dersi istediğin kadar tekrar oynayabilirsin.' : ''}`);
    await L.say('Tam tablo **El kitabında**. Gerçek bir oyunda pratik yapmak için **Sayarak oyna** masasını aç: koç her hamlende doğrusunu ve nedenini söyler.');
  },
};

async function show(T, player, up) {
  const pc = cards(player);
  await T.deal(pc[0], { to: at(0, PLAYER_Z), duration: 0.3 });
  await T.deal(C(up), { to: at(0, DEALER_Z), duration: 0.3 });
  await T.deal(pc[1], { to: at(1, PLAYER_Z), duration: 0.3 });
  await T.deal(C('2♣'), { to: at(1, DEALER_Z), duration: 0.3, faceUp: false });
}
