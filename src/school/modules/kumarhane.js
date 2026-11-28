import { cards, shuffled } from '../engine.js';
import { hiLo, makeDeck, shuffle, fmtCount } from '../../core/deck.js';

const sum = (cs) => cs.reduce((a, c) => a + hiLo(c.rank), 0);

export default {
  id: 'kumarhane',
  async run(L, T) {
    await L.say('Evde sayabilmek bir şey, gürültülü bir masada, krupiye hızla dağıtırken sayabilmek başka bir şey. Bu ders gerçek masaya hazırlık.');
    await L.say('Önce yasal durum. Kartları **aklında** saymak çoğu ülkede yasaldır; hile değildir. Ama sayan için cihaz, uygulama ya da bir başkasıyla gizli işaretleşme kullanmak birçok yerde **suçtur**.');
    await L.say('Kumarhane özel bir mekândır: sayan oyuncunun bahsini sınırlayabilir ya da onu kibarca masadan kaldırabilir. Türkiye\'de ise kumarhaneler 1998\'den beri yasaktır. Bu bilgiler yurt dışındaki yasal kumarhaneler ve oyunun matematiği içindir.');

    // Çift iptali
    await L.say('Masada kartlar tek tek değil, **yığın yığın** açılır. Hızlanmanın en iyi yolu kartları **ikişer ikişer** saymak.');
    const pair = cards('K♠ 4♦');
    await T.deal(pair[0], { to: [-0.4, undefined, 0.2], duration: 0.3 });
    await T.deal(pair[1], { to: [0.4, undefined, 0.2], duration: 0.3 });
    await L.say('Bir büyük kart (−1) ile bir küçük kart (+1) yan yanaysa birbirini **götürür**: toplam sıfır. Onları hiç saymadan geçersin. Bu tekniğe **çift iptali** denir.');
    await T.clear({ duration: 0.25 });

    const groups = [
      ['5♠ Q♥ 9♦ 3♣', 1], ['A♦ 2♠ K♣ J♥', -2], ['6♥ 6♣ 10♠ 8♦', 1], ['7♠ 4♥ A♣ 3♦', 1],
      ['J♠ Q♦ 2♣ 9♥', -1], ['3♥ 5♦ 4♠ K♥', 2],
    ];
    await L.say('Şimdi dört kartlık yığınlar göstereceğim. Çift iptaliyle **yığının toplamını** bul.');
    for (const [str] of shuffled(groups).slice(0, 3)) {
      const cs = cards(str);
      for (let i = 0; i < cs.length; i++) await T.deal(cs[i], { to: [(i - 1.5) * 0.66, undefined, 0.2], duration: 0.18 });
      const v = sum(cs);
      const opts = [...new Set([v, v + 1, v - 1, -v || 2])].slice(0, 3).sort((a, b) => a - b);
      await L.ask('Bu yığının toplamı kaç?', opts.map((o) => ({
        label: fmtCount(o),
        correct: o === v,
        why: o === v ? 'Doğru. Birbirini götüren çiftleri at, kalanları topla.' : `Bir daha bak: büyük ve küçük kartları eşleştir, eşleşenleri at. Kalanların toplamı ${fmtCount(v)}.`,
      })), { quiet: true });
      await T.clear({ duration: 0.2 });
    }

    // Tam bir el turu
    await L.say('Şimdi gerçek bir tur: masada üç oyuncu ve krupiye. Kartlar hızlı açılacak; sonunda **akan sayımı** soracağım. Başlangıç sayımı 0.');
    const deck = shuffle(makeDeck());
    const seats = [[-1.6, 0.6], [0, 0.85], [1.6, 0.6], [0, -0.55]];
    const shown = [];
    for (let r = 0; r < 2; r++) {
      for (const [x, z] of seats) {
        const c = deck.pop();
        shown.push(c);
        await T.deal(c, { to: [x + r * 0.32 - 0.16, undefined, z], duration: 0.16 });
      }
    }
    // Birkaç kart daha (oyuncular kart çekti)
    for (const [x, z] of seats.slice(0, 3)) {
      if (Math.random() < 0.6) {
        const c = deck.pop();
        shown.push(c);
        await T.deal(c, { to: [x + 0.48, undefined, z], duration: 0.16 });
      }
    }
    const rc = sum(shown);
    const opts = [...new Set([rc, rc + 1, rc - 1, rc + 2])].sort((a, b) => a - b);
    await L.ask('Masadaki bütün kartları saydın. Akan sayım kaç?', opts.map((o) => ({
      label: fmtCount(o),
      correct: o === rc,
      why: o === rc ? `Doğru: ${fmtCount(rc)}.` : `Doğrusu ${fmtCount(rc)}. Kartları oyuncu oyuncu ve çiftler halinde sayınca hata azalır.`,
    })));
    await T.clear();

    // Masaya girip çıkmak
    await L.say('Profesyonellerin bir yöntemi daha var: masada **oynamadan** arkadan izleyip saymak. Sayım yükselince masaya oturmak, düşünce kalkmak. Buna **arkadan sayma** denir.');
    await L.say('Böylece sayım düşükken, yani avantaj kasadayken, hiç bahis koymazsın. Ama her masa ortadan katılmaya izin vermez; bazıları yeni karışıma kadar bekletir.');
    for (const [tc, sit] of shuffled([[3, true], [-2, false], [0, false], [2, true]]).slice(0, 3)) {
      await L.ask(`Arkadan izliyorsun. Gerçek sayım **${fmtCount(tc)}**. Ne yaparsın?`, [
        { label: 'Masaya otur', correct: sit, why: sit ? 'Sayım +2 ve üstünde avantaj sende; oturmak için iyi an.' : 'Sayım düşük; avantaj kasada. Oturmak için erken.' },
        { label: 'İzlemeye devam et', correct: !sit, why: !sit ? 'Doğru. Avantaj sana geçene kadar bekle.' : 'Sayım yükseldi; beklersen fırsatı kaçırırsın.' },
      ]);
    }

    // Göze batmamak
    await L.say('Son olarak masada **doğal görünmek**. Kumarhaneler bahsi aniden 1 birimden 8 birime fırlayan oyuncuyu fark eder.');
    await L.say('Bahsi kademeli artır, mümkünse bir kazançtan sonra. Kartlara uzun uzun bakma, krupiyeyle sohbet et, kısa oturumlar oyna. Ve Sapmalar dersindeki 20\'yi bölmek gibi çok göze batan sapmaları atlamayı düşün.');
    await L.ask('Gerçek sayım +1\'den +5\'e fırladı. Hangi bahis değişikliği daha az dikkat çeker?', [
      { label: '1 birimden 4 birime, sonra 8\'e', correct: true, why: 'Kademeli artış doğal görünür. Avantajın çoğunu yine alırsın.' },
      { label: 'Bir anda 1 birimden 8 birime', why: 'Bu tam olarak kumarhanenin aradığı işaret. Kademeli artırmak daha uzun süre oynamanı sağlar.' },
    ]);
    await L.say('Antrenman masasındaki **deste sayımı** ve **hızlı kart** modları tam bu ders için. Hedef: 52 kartlık desteyi 30 saniyenin altında hatasız saymak.');
  },
};
