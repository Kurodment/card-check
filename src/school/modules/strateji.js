import { cards, C, rowPos, shuffled } from '../engine.js';
import { bestAction, describeHand, explainAction, handTotal } from '../../core/blackjack.js';

const PLAYER_Z = 0.7;
const DEALER_Z = -0.5;
const at = (i, z) => [i * 0.42 - 0.2, undefined, z];

const LABEL = { H: 'Kart çek', S: 'Dur', D: 'Double', P: 'Böl' };
const TENS = ['10', 'J', 'Q', 'K'];

// Krupiyenin açık kartına göre yaklaşık patlama ihtimali (6 deste, krupiye yumuşak 17'de durur)
const BUST = { 2: 35, 3: 38, 4: 40, 5: 43, 6: 42, 7: 26, 8: 24, 9: 23, 10: 21, A: 12 };

// Alıştırma senaryoları: [oyuncu kartları, krupiye açık kartı]
const SCENARIOS = [
  ['10♠ 7♦', '10♣'], ['10♥ 3♠', '5♦'], ['9♣ 6♦', '10♠'], ['6♠ 5♥', '7♦'], ['8♠ 8♦', '10♥'],
  ['A♣ A♦', '6♠'], ['10♦ 10♣', '6♥'], ['K♠ 4♣', '3♥'], ['7♣ 5♠', '9♦'], ['6♥ 4♦', '4♠'],
  ['9♠ 7♥', '6♣'], ['Q♥ 2♣', '8♠'], ['A♠ 6♦', '4♥'], ['A♥ 7♣', '10♦'], ['A♦ 8♠', '6♣'],
  ['10♣ 2♦', '3♠'], ['5♣ 5♦', '9♥'], ['A♠ 7♥', '5♣'], ['9♦ 2♣', 'A♥'], ['A♣ 3♠', '8♦'],
  ['Q♠ 6♣', '7♥'], ['7♠ 6♥', '2♦'],
];

const isPair = (pc) => pc.length === 2 && (pc[0].rank === pc[1].rank || (TENS.includes(pc[0].rank) && TENS.includes(pc[1].rank)));

/** Elin türü: alıştırmanın sonunda neyi tekrar etmek gerektiğini söylemek için */
function kind(pc) {
  if (isPair(pc)) return 'pair';
  return handTotal(pc).soft ? 'soft' : 'hard';
}
const KIND_TIP = {
  hard: '**sert eller** (kural 1–4: 17 dur, 12–16 krupiyeye bak, 10–11 double)',
  soft: '**yumuşak eller** (kural 6–7: yumuşak 17 ve altında durma, yumuşak 18 krupiyeye göre)',
  pair: '**çiftler** (kural 5: as ve 8 böl, 10 ve 5 bölme)',
};

/** Bir eli masaya koyup doğru hamleyi sor. İlk denemede doğruysa true. */
async function decide(L, T, player, up, question, hint) {
  const pc = cards(player);
  await show(T, player, up);
  const correct = bestAction(pc, C(up).rank);
  const keys = ['H', 'S', 'D', ...(isPair(pc) ? ['P'] : [])];
  const why = explainAction(pc, C(up).rank, correct);
  return L.ask(
    question ?? `Elin **${describeHand(pc)}**, krupiye **${C(up).rank}** gösteriyor. Ne yaparsın?`,
    keys.map((k) => ({
      label: LABEL[k],
      correct: k === correct,
      why: k === correct ? why : hint ?? 'Bu değil. Önce krupiyenin kartına bak: zayıf mı güçlü mü? Sonra elinin sert mi yumuşak mı olduğuna.',
    })),
  );
}

export default {
  id: 'strateji',
  async run(L, T) {
    await L.say('Blackjack\'te her an iki şeyi bilirsin: **kendi kartlarını** ve **krupiyenin açık kartını**. Bu iki bilgiyle her durum için matematiksel olarak **en iyi hamle** hesaplanabilir.');
    await L.say('Bilgisayarlar her durumu milyonlarca kez oynayıp en az kaybettiren hamleyi buldu. Bu hamlelerin listesine **temel strateji** denir.');
    await L.say('Rastgele ya da "içinden geldiği gibi" oynayan biri kasaya karşı %2–5 dezavantajlıdır. Temel stratejiyle bu fark yaklaşık **%0,5**\'e iner. Kart sayma da ancak bunun üstüne kurulabilir.');
    await L.say('Bu derste kuralları ezberlemeyeceğiz; **nedenlerini** anlayacağız. Nedenini bilen, kuralı unutsa bile doğru hamleyi kendisi bulur.');

    // İki terim
    await L.say('Önce iki kelimeyi hatırlayalım.');
    await show(T, '10♠ 6♦', '7♣');
    await L.say('**Sert el:** içinde as olmayan ya da asın 1 sayılmak zorunda olduğu el. Bu 16 bir sert el: bir kart daha çekersen patlayabilirsin.');
    await T.clear();
    await show(T, 'A♠ 6♦', '7♣');
    await L.say('**Yumuşak el:** içinde 11 sayılan bir as olan el. Bu yumuşak 17: bir kart daha çeksen bile patlamazsın, as 1\'e döner. Yumuşak eller daha cesur oynanır.');
    await T.clear();

    // Gizli kart neden 10 varsayılır
    await show(T, '10♥ 6♣', '7♦');
    await L.say('Krupiyenin gizli kartını göremezsin ama tahmin edebilirsin. Destede her üç karttan biri 10 puan eder; bu yüzden **gizli kartı 10 say**. Kesin değil, ama en iyi tahmin bu.');
    await L.ask('Krupiye 7 gösteriyor. Gizli kartı 10 ise eli kaç olur, ne yapar?', [
      { label: '17, durur', correct: true, why: 'Krupiye 17\'de durmak zorunda. Senin 16\'n ona yenilir. Bu yüzden 16 ile durmak burada işe yaramaz.' },
      { label: '17, kart çeker', why: 'Krupiye 17 ve üstünde durmak zorundadır.' },
      { label: '16, kart çeker', why: '7 + 10 kaç eder? Bir daha topla.' },
    ]);
    await T.clear();

    // Krupiyenin açık kartı ve patlama yüzdeleri
    const ups = cards('2♠ 3♥ 4♣ 5♦ 6♠ 7♥ 8♣ 9♦ 10♠ A♥');
    const um = [];
    for (let i = 0; i < ups.length; i++) um.push(await T.deal(ups[i], { to: rowPos(10, i, 0, 0.62), duration: 0.2 }));
    await L.say('Her kararda **ilk bakacağın şey krupiyenin açık kartı**. Şimdi her kartın altına, krupiyenin o kartla elini **patlatma ihtimalini** yazıyorum.');
    um.forEach((m, i) => T.tag(m, `%${BUST[ups[i].rank]}`, { cls: `tag--small ${i < 5 ? 'is-plus' : 'is-minus'}` }));
    await L.say('Farkı görüyor musun? **2–6** gösteren krupiye yaklaşık **üç elden birinde ya da daha sık** patlar. **7 ve üstünde** bu ihtimal dörtte bire, as gösterdiğinde ise sekizde bire düşer.');
    um.slice(0, 5).forEach((m) => T.highlight(m));
    await L.ask('Krupiye en sık hangi kartlarla patlar?', [
      { label: '5 ve 6', correct: true, why: '5 ya da 6 gösteren krupiye, gizli kart 10 ise 15 ya da 16 yapar ve **çekmek zorunda** kalır. 16\'dan çeken sık patlar: neredeyse %43.' },
      { label: '10 ve as', why: 'Tam tersi: 10 ve as en güçlü kartlardır, en az patlatan onlardır.' },
      { label: '7 ve 8', why: '7 ile gizli 10, 17 eder ve krupiye durur. Patlama ihtimali sadece %25 civarı.' },
    ]);
    um.slice(0, 5).forEach((m) => T.highlight(m, false));
    await L.say('Bu yüzden **2–6 zayıf**, **7, 8, 9, 10 ve as güçlü** kartlardır. Bütün temel strateji bu ayrımın üstüne kurulur.');
    await T.clear();

    // Kendi patlama ihtimalin
    await show(T, '10♣ 6♥', '10♦');
    await L.say('Şimdi kendi tarafına bak. Sert 16 ile kart çekersen 6\'dan büyük her kart seni patlatır: yaklaşık **%62**. Sert 12\'de bu sadece **%31**.');
    await L.ask('O zaman 16 ile krupiyenin 10\'una karşı **neden** hâlâ kart çekeriz?', [
      { label: 'Durursak neredeyse kesin kaybederiz', correct: true, why: 'Durunca ancak krupiye patlarsa kazanırsın; 10 gösterirken bu sadece **%21**. Yani 5 elden 4\'ünü kaybedersin. Kart çekmek kötü bir seçenek ama durmaktan az kaybettirir.' },
      { label: 'Kart çekmek güvenlidir', why: '%62 patlama ihtimali hiç güvenli değil. Asıl soru: durmak ne kadar kötü?' },
      { label: 'Krupiye her zaman blöf yapar', why: 'Krupiye blöf yapamaz; kuralı sabittir.' },
    ]);
    await L.say('Temel stratejinin asıl dersi bu: bazen bütün seçenekler kötüdür. Biz **en az kötü** olanı seçeriz. Uzun vadede fark yaratan bu küçük farklardır.');
    await T.clear();

    // Altın kurallar
    await L.say('Tablonun tamamı El kitabında. Ama şu **yedi kural** ellerin büyük çoğunluğunu doğru oynatır. Her birinin nedenini söyleyip hemen bir elde deneteceğim.');

    await show(T, '10♠ 8♦', '9♣');
    await L.say('**1.** Sert elin **17 veya üstüyse her zaman dur.** Neden: 17\'de bir kart daha çekersen 5\'ten büyük her kart seni patlatır; bu destenin yarısından fazlası.');
    await T.clear();
    await decide(L, T, 'K♠ 7♣', 'A♦', 'Deneyelim: sert **17**, krupiye **as** gösteriyor. Ne yaparsın?', 'Kural 1: sert 17 ve üstünde, krupiye ne gösterirse göstersin dur.');
    await T.clear({ duration: 0.25 });

    await show(T, '10♥ 4♠', '5♦');
    await L.say('**2.** Sert elin **12–16** ve krupiye **2–6** gösteriyorsa **dur.** Neden: krupiye zayıf; kuralı gereği çekmek zorunda ve sık patlar. Sen riske girme, onun patlamasını bekle.');
    await L.say('Tek istisna: elin **12** ve krupiye **2 ya da 3** gösteriyorsa kart çek. 12\'de seni sadece 10 puanlık kartlar patlatır ve krupiyenin 2–3\'ü o kadar da zayıf değildir.');
    await T.clear();
    await decide(L, T, '10♣ 3♦', '4♥', undefined, 'Kural 2: krupiye zayıf (2–6). Riske girme, onun patlamasını bekle.');
    await T.clear({ duration: 0.25 });
    await decide(L, T, '10♦ 2♠', '2♣', 'Şimdi istisna: sert **12**, krupiye **2**. Ne yaparsın?', 'Kural 2\'nin istisnası: 12\'de krupiye 2 ya da 3 gösteriyorsa kart çek.');
    await T.clear({ duration: 0.25 });

    await show(T, '9♥ 6♠', '10♦');
    await L.say('**3.** Sert elin **12–16** ve krupiye **7 veya üstü** gösteriyorsa **kart çek.** Neden: krupiye büyük ihtimalle 17–21 yapacak; durursan neredeyse kesin kaybedersin. Kart çekmek korkutucu ama daha az kaybettirir.');
    await T.clear();
    await decide(L, T, '10♠ 5♥', '9♣', undefined, 'Kural 3: krupiye güçlü (7 ve üstü). Durursan büyük ihtimalle kaybedersin.');
    await T.clear({ duration: 0.25 });

    await show(T, '7♣ 4♦', '6♥');
    await L.say('**4.** Elin **10 ya da 11** ise ve krupiyenin açık kartı **seninkinden küçükse double** yap. Neden: bir kart sonra 10 gelme ihtimali yüksek; 20 ya da 21 yapıp bahsin iki katını kazanırsın.');
    await T.clear();
    await decide(L, T, '6♣ 4♥', '9♠', undefined, 'Kural 4: elin 10, krupiyenin 9\'u seninkinden küçük. Bahsi büyütme anı.');
    await T.clear({ duration: 0.25 });
    await decide(L, T, '7♦ 4♠', 'A♣', 'Peki **11**, krupiye **as** gösteriyorsa?', 'Kural 4\'e dikkat: as 11 sayılır, seninkinden küçük değil. Krupiye çok güçlü; bahsi büyütme.');
    await T.clear({ duration: 0.25 });

    await show(T, '8♠ 8♥', '10♣');
    await L.say('**5.** **Asları ve 8\'leri her zaman böl.** İki as sadece 12 eder ama bölünce her biri 11\'den başlar. İki 8 = 16, en kötü el; bölünce iki tane 8\'den başlayan el olur.');
    await L.say('**10\'ları ve 5\'leri asla bölme.** İki 10 = 20, zaten harika bir el. İki 5 = 10, double için mükemmel bir el; bölünce iki zayıf 5 elde edersin.');
    await T.clear();
    await decide(L, T, '5♠ 5♥', '6♦', 'Bir çift: iki **5**, krupiye **6**. Ne yaparsın?', 'Kural 5: 5\'leri asla bölme. İki 5 = 10; 10 ile krupiye 6\'ya karşı ne yapıyorduk?');
    await T.clear({ duration: 0.25 });

    await show(T, 'A♠ 5♦', '5♣');
    await L.say('**6.** **Yumuşak 17 ve altında asla durma.** Yumuşak elde kart çekmek seni patlatmaz. Krupiye 4–6 gösteriyorsa çoğu yumuşak elde double bile yaparsın.');
    await T.clear();
    await decide(L, T, 'A♠ 4♦', '10♣', undefined, 'Kural 6: yumuşak 15 zayıf bir el ve kart çekmek seni patlatmaz. Durmak için hiçbir neden yok.');
    await T.clear({ duration: 0.25 });

    await show(T, 'A♦ 7♣', '9♠');
    await L.say('**7.** **Yumuşak 18** inceliklidir. Krupiye **2, 7 ya da 8** gösteriyorsa **dur**. **3–6** gösteriyorsa **double** yap. **9, 10 ya da as** gösteriyorsa **kart çek**.');
    await L.say('Neden: 18 kötü değil ama krupiyenin 9\'u, 10\'u ya da ası çoğu zaman 19–20 yapar. Yumuşak elde kart çekmek seni patlatmaz, o yüzden elini büyütmeyi denersin.');
    await T.clear();
    await decide(L, T, 'A♦ 7♣', '9♠', undefined, 'Kural 7: yumuşak 18, krupiye 9, 10 ya da as gösteriyorsa kart çek. Patlama riskin yok.');
    await T.clear({ duration: 0.25 });

    // Alıştırma
    await L.say('Şimdi karışık sırayla **10 el** göstereceğim. Yanlış oynadığın eller en sona tekrar gelecek; doğru bulana kadar.');
    let right = 0;
    const list = shuffled(SCENARIOS).slice(0, 10);
    const missed = { hard: 0, soft: 0, pair: 0 };
    const again = [];
    for (let n = 0; n < list.length; n++) {
      const [p, up] = list[n];
      const first = await decide(L, T, p, up, `El ${n + 1}/${list.length}. Elin **${describeHand(cards(p))}**, krupiye **${C(up).rank}** gösteriyor. Ne yaparsın?`);
      if (first) right++;
      else {
        missed[kind(cards(p))]++;
        again.push([p, up]);
      }
      await T.clear({ duration: 0.25 });
    }
    await L.say(`10 elden ${right} tanesini ilk denemede doğru oynadın.${again.length ? ` Şimdi yanlış yaptığın ${again.length} eli bir kez daha soracağım.` : ' Hepsi doğru, harika!'}`);
    for (let n = 0; n < again.length; n++) {
      const [p, up] = again[n];
      await decide(L, T, p, up, `Tekrar ${n + 1}/${again.length}. Elin **${describeHand(cards(p))}**, krupiye **${C(up).rank}** gösteriyor. Ne yaparsın?`);
      await T.clear({ duration: 0.25 });
    }
    const weakest = Object.entries(missed).sort((a, b) => b[1] - a[1])[0];
    if (weakest[1] > 0) await L.say(`En çok zorlandığın konu ${KIND_TIP[weakest[0]]}. Antrenman sayfasında bu ellere ayrıca çalışabilirsin.`);
    await L.say('Özetle: **önce krupiyenin kartına bak** (2–6 zayıf, 7–as güçlü), **gizli kartı 10 say**, sonra elinin sert, yumuşak ya da çift olduğuna göre kuralı uygula.');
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
