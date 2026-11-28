import { cards, C, shuffled } from '../engine.js';
import { bestAction, deviation, describeHand } from '../../core/blackjack.js';
import { fmtCount } from '../../core/deck.js';

const PLAYER_Z = 0.7;
const DEALER_Z = -0.5;
const at = (i, z) => [i * 0.42 - 0.2, undefined, z];
const LABEL = { H: 'Kart çek', S: 'Dur', D: 'Double', P: 'Böl' };

// Alıştırma: [el, krupiye, sapmanın eşiği]; gerçek sayım eşiğin biraz altında ya da üstünde seçilir
const DRILL = [
  ['10♠ 6♦', '10♣', 0], ['9♥ 6♣', 'K♦', 4], ['K♠ Q♦', '6♥', 4], ['10♦ 2♠', '3♣', 2],
  ['8♣ 4♥', '2♦', 3], ['6♠ 5♦', 'A♣', 1], ['6♥ 4♣', '10♠', 4], ['5♣ 4♦', '2♥', 1],
  ['10♣ 2♥', '4♦', 0], ['9♦ 7♠', '9♣', 5],
];

async function show(T, player, up, tc) {
  const pc = cards(player);
  await T.deal(pc[0], { to: at(0, PLAYER_Z), duration: 0.3 });
  const um = await T.deal(C(up), { to: at(0, DEALER_Z), duration: 0.3 });
  await T.deal(pc[1], { to: at(1, PLAYER_Z), duration: 0.3 });
  await T.deal(C('2♣'), { to: at(1, DEALER_Z), duration: 0.3, faceUp: false });
  if (tc !== undefined) T.tag(new T.THREE.Vector3(1.55, 0, 0.1), `GERÇEK SAYIM<br><b>${fmtCount(tc)}</b>`, { cls: 'tag--count' });
  return um;
}

export default {
  id: 'sapmalar',
  async run(L, T) {
    await L.say('Temel strateji, destenin **normal** olduğunu varsayar: ne büyük kart fazlası var ne küçük kart. Ama sayarken destenin normal olmadığını **bilirsin**.');
    await L.say('Gerçek sayım yükseldikçe destede 10\'lar ve aslar çoğalır. Bazı ellerde bu, doğru hamleyi değiştirir. Temel stratejiden bu bilinçli ayrılışlara **sapma** denir.');
    await L.say('Yüzlerce sapma var ama kazancın büyük kısmı **birkaç tanesinden** gelir. Bu derste en değerli olanları, nedenleriyle öğreneceksin. Her sapmanın bir **eşiği** var: gerçek sayım o sayıya ulaşınca hamle değişir.');

    // Sigorta
    await show(T, '10♥ 9♠', 'A♦', 3);
    await L.say('**1. Sigorta.** Krupiye as gösterince sana sigorta önerir: bahsinin yarısını koyarsın, krupiyenin gizli kartı 10 puanlıksa 2 katını alırsın.');
    await L.say('Normal destede gizli kartın 10 olma ihtimali yaklaşık **%31**. Sigortanın kârlı olması için **%33**\'ün üstü gerekir. Bu yüzden temel strateji der ki: **sigorta alma.**');
    await L.ask('Ama gerçek sayım **+3** ve üstündeyse destede 10\'lar o kadar çoğalmıştır ki ihtimal %33\'ü geçer. Şimdi gerçek sayım +3. Ne yaparsın?', [
      { label: 'Sigorta al', correct: true, why: '+3 ve üstünde 10 gelme ihtimali sigortanın istediği %33\'ü geçer. Bu, en değerli sapmadır.' },
      { label: 'Sigorta alma', why: 'Normal destede doğru, ama +3\'te destede 10\'lar çok fazla. Sigorta kârlı hale geldi.' },
    ]);
    await T.clear();

    // 16'ya karşı 10
    await show(T, '10♠ 6♦', '10♣', 0);
    await L.say('**2. 16 krupiye 10.** Temel strateji: kart çek. Ama 16\'da seni 6\'dan büyük her kart patlatır ve sayım artıdaysa destede bu kartlar çok.');
    await L.say('Eşik **0**. Gerçek sayım 0 ya da üstündeyse **dur**, eksideyse kart çek. Bu, en sık karşılaşacağın sapma.');
    await T.clear();
    await show(T, '9♥ 6♣', '10♦', 4);
    await L.say('**3. 15 krupiye 10.** Aynı mantık, ama 15 biraz daha az patlar. Eşik **+4**: o zaman dur.');
    await T.clear();

    // 10'ları bölmek
    await show(T, 'K♠ Q♦', '6♥', 4);
    await L.say('**4. İki 10 krupiye 6.** 20 harika bir el; normalde asla bölmezsin. Ama +4 ve üstünde krupiye 6\'yla çok sık patlar ve her 10 yeni bir 20 yapar. Bölmek daha çok kazandırır. Krupiye 5 gösteriyorsa eşik **+5**.');
    await L.say('Bir uyarı: 20\'yi bölmek masada çok **göze batar**. Kumarhaneler sayan oyuncuyu çoğu zaman tam bu hamleden tanır. Birçok sayıcı bu sapmayı bilerek atlar.');
    await T.clear();

    // 12'ler
    await show(T, '10♦ 2♠', '3♣', 2);
    await L.say('**5. 12 krupiye 3 ve 2.** Temel strateji kart çek der; çünkü 12\'yi sadece 10\'lar patlatır. Sayım artıysa 10\'lar çoğalır ve risk büyür: krupiye 3\'te eşik **+2**, krupiye 2\'de **+3**. O zaman dur.');
    await L.say('Ters yönde de sapma var: **12 krupiye 4**\'te normalde durursun, ama gerçek sayım **eksiye** düşerse kart çek. Küçük kartlar çoğalınca kart çekmek güvenli hale gelir.');
    await T.clear();

    // Double'lar
    await show(T, '6♠ 5♦', 'A♣', 1);
    await L.say('**6. 11 krupiye as.** Bu masada normalde kart çekersin. **+1** ve üstünde **double** yap: 10 gelme ihtimali arttı. Aynı mantıkla **10 krupiye 10**\'da eşik +4, **9 krupiye 2**\'de +1.');
    await T.clear();

    await L.say('Bütün bu sapmaların ortak mantığı tek cümle: **sayım artıdaysa 10 gelmesine daha çok güven, eksideyse daha az.** Durmak, double ve bölmek artıda güçlenir.');

    // Alıştırma
    await L.say('Şimdi alıştırma. Masada bir el, krupiyenin kartı ve **gerçek sayım** olacak. Sapma varsa uygula, yoksa temel stratejiyle oyna.');
    let right = 0;
    const list = shuffled(DRILL).slice(0, 6);
    for (let n = 0; n < list.length; n++) {
      const [p, up, index] = list[n];
      const pc = cards(p);
      // Eşiğin hemen altında ya da üstünde
      const tc = Math.random() < 0.5 ? index - 1 - Math.floor(Math.random() * 2) : index + Math.floor(Math.random() * 2);
      await show(T, p, up, tc);
      const upRank = C(up).rank;
      const base = bestAction(pc, upRank);
      const dev = deviation(pc, upRank, tc);
      const correct = dev ? dev.action : base;
      const keys = [...new Set(['H', 'S', 'D', base, correct, ...(pc[0].rank === pc[1].rank || (/^(10|J|Q|K)$/.test(pc[0].rank) && /^(10|J|Q|K)$/.test(pc[1].rank)) ? ['P'] : [])])];
      const why = dev
        ? `Gerçek sayım ${fmtCount(tc)}, eşiğe ulaştı: ${dev.note}.`
        : `Gerçek sayım ${fmtCount(tc)}; sapmanın eşiğine ulaşmadı. Temel strateji geçerli: ${LABEL[base].toLowerCase()}.`;
      const first = await L.ask(
        `Soru ${n + 1}/6. Elin **${describeHand(pc)}**, krupiye **${upRank}**, gerçek sayım **${fmtCount(tc)}**. Ne yaparsın?`,
        keys.map((k) => ({ label: LABEL[k], correct: k === correct, why: k === correct ? why : 'Bu değil. Önce temel stratejiyi düşün, sonra gerçek sayımın bu elin eşiğine ulaşıp ulaşmadığına bak.' })),
      );
      if (first) right++;
      await T.clear({ duration: 0.25 });
    }
    await L.say(`6 sorudan ${right} tanesini ilk denemede bildin.`);
    await L.say('Bütün sapmalar ve eşikleri **El kitabında**. Blackjack masasında **Sapmalar** ayarını açarsan koç sayıma göre değişen hamleleri de değerlendirir.');
  },
};
