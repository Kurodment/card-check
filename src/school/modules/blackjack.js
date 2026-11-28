import { cards, C, rowPos } from '../engine.js';
import { makeShoe } from '../../core/deck.js';
import { handTotal, isBlackjack, describeHand, cardValue } from '../../core/blackjack.js';

const PLAYER_Z = 0.75;
const DEALER_Z = -0.55;
const at = (i, z, x0 = 0) => [x0 + i * 0.42 - 0.2, undefined, z];

export default {
  id: 'blackjack',
  async run(L, T) {
    await L.say('Blackjack\'te tek rakibin **krupiyedir**. Masadaki diğer oyuncular seninle yarışmaz.');
    await L.say('Amaç: kartlarının toplamı **21\'e krupiyeden daha yakın** olsun. Ama 21\'i geçme.');
    await L.say('21\'i geçersen **patlarsın** ve o eli kaybedersin. Krupiye ne yaparsa yapsın.');

    // Kart değerleri
    const row = cards('2♣ 5♥ 9♠ 10♦ J♣ Q♥ K♠ A♦');
    const ms = [];
    for (let i = 0; i < row.length; i++) ms.push(await T.deal(row[i], { to: rowPos(8, i, 0.1, 0.72), duration: 0.25 }));
    ms.slice(0, 4).forEach((m, i) => T.tag(m, String(cardValue(row[i].rank)), { cls: 'tag--big' }));
    await L.say('Sayı kartları **üzerindeki sayı kadar** değer taşır.');
    ms.slice(4, 7).forEach((m) => T.tag(m, '10', { cls: 'tag--big' }));
    await L.say('Vale, kız ve papaz **10** sayılır.');
    T.tag(ms[7], '1 / 11', { cls: 'tag--big' });
    await L.say('As ise **1 ya da 11** sayılır. Elin için hangisi daha iyiyse o.');
    await T.clear();

    // Toplam soruları
    await T.deal(C('K♣'), { to: at(0, 0.3), duration: 0.35 });
    await T.deal(C('7♦'), { to: at(1, 0.3), duration: 0.35 });
    await L.ask('Bu iki kartın toplamı kaç?', [
      { label: '14', why: 'Papaz 7 değil, 10 sayılır.' },
      { label: '17', correct: true, why: 'Papaz 10, artı 7.' },
      { label: '27', why: 'Papaz 20 değil, 10 sayılır.' },
    ]);
    await T.clear();
    await T.deal(C('A♠'), { to: at(0, 0.3), duration: 0.35 });
    await T.deal(C('6♥'), { to: at(1, 0.3), duration: 0.35 });
    await L.ask('Peki bu el kaç?', [
      { label: '7', why: 'Olabilir ama tek cevap değil.' },
      { label: '17', why: 'Olabilir ama tek cevap değil.' },
      { label: 'İkisi de', correct: true, why: 'As 1 sayılırsa 7, 11 sayılırsa 17. Buna **yumuşak 17** denir.' },
    ]);
    await L.say('İçinde 11 sayılan bir as olan ele **yumuşak el** denir. Bir kart daha çeksen de patlamazsın, çünkü as 1\'e döner.');
    await T.clear();

    // Dağıtım sırası
    const p = [await T.deal(C('10♠'), { to: at(0, PLAYER_Z) }), null];
    const d = [await T.deal(C('9♥'), { to: at(0, DEALER_Z) }), null];
    p[1] = await T.deal(C('6♣'), { to: at(1, PLAYER_Z) });
    d[1] = await T.deal(C('8♣'), { to: at(1, DEALER_Z), faceUp: false });
    T.tag(new T.THREE.Vector3(0, 0, PLAYER_Z), 'SENİN ELİN', { offset: [0, 0, 0.62], cls: 'tag--label' });
    T.tag(new T.THREE.Vector3(0, 0, DEALER_Z), 'KRUPİYE', { offset: [0, 0, -0.62], cls: 'tag--label' });
    await L.say('Oyun böyle başlar: sen iki kart alırsın, ikisi de açık. Krupiye de iki kart alır ama **biri kapalıdır**.');
    await L.say('Senin elin 16. Krupiyenin açık kartı 9. Şimdi karar senin.');
    await L.say('İki temel hamlen var: **Kart çek** (hit) ya da **dur** (stand). İstediğin kadar kart çekebilirsin.');
    await L.say('Kart çektiğini varsayalım...');
    const third = await T.deal(C('9♠'), { to: at(2, PLAYER_Z) });
    T.highlight(third);
    await L.say('10 + 6 + 9 = **25**. 21\'i geçtin, **patladın**. Krupiyenin kartını açmasına bile gerek kalmadı.');
    await T.clear();

    // Krupiye kuralı
    await T.deal(C('Q♦'), { to: at(0, PLAYER_Z) });
    await T.deal(C('5♠'), { to: at(0, DEALER_Z) });
    await T.deal(C('8♥'), { to: at(1, PLAYER_Z) });
    const hole = await T.deal(C('9♣'), { to: at(1, DEALER_Z), faceUp: false });
    await L.say('Bu sefer 18\'in var ve **duruyorsun**. Sıra krupiyede.');
    await L.say('Krupiyenin seçme hakkı yok. Kuralı hep aynı: **16 ve altında kart çeker, 17 ve üstünde durur.**');
    await T.flip(hole);
    await L.say('Kapalı kart 9 çıktı. Krupiye: 5 + 9 = 14. 17\'nin altında, çekmek zorunda.');
    const dc = await T.deal(C('K♣'), { to: at(2, DEALER_Z) });
    T.highlight(dc);
    await L.say('Papaz geldi: 14 + 10 = 24. **Krupiye patladı**, sen kazandın.');
    await L.say('İşte bu yüzden krupiyenin zayıf kartları (2–6) senin için iyi haberdir: patlama ihtimali artar.');
    await T.clear();

    // Blackjack, double, split
    await T.deal(C('A♥'), { to: at(0, 0.3) });
    await T.deal(C('K♦'), { to: at(1, 0.3) });
    await L.say('İlk iki kartın **as ve 10 değerinde bir kart** ise bu **Blackjack**\'tir. En iyi eldir.');
    await L.say('Blackjack genelde **3\'e 2** öder: 10 lira bahse 15 lira kazanırsın.');
    await T.clear();
    await T.deal(C('6♠'), { to: at(0, 0.3) });
    await T.deal(C('5♦'), { to: at(1, 0.3) });
    for (let i = 0; i < 3; i++) T.add(T.chip('red', [-0.9, i * 0.045, 0.3]));
    await L.say('**Double**: bahsini ikiye katlarsın ve sadece bir kart daha alırsın. 10 ya da 11\'in varken çok işe yarar.');
    for (let i = 0; i < 3; i++) T.add(T.chip('red', [-0.9, (3 + i) * 0.045, 0.3]));
    await L.wait(0.3);
    const dd = await T.deal(C('Q♣'), { to: [0.75, undefined, 0.3], yaw: Math.PI / 2 });
    T.highlight(dd);
    await L.say('11\'e bir 10 geldi: **21**. Double kartı genelde yan konur ki bir kart daha alınmadığı belli olsun.');
    await T.clear();
    const e1 = await T.deal(C('8♠'), { to: [-0.2, undefined, 0.3] });
    const e2 = await T.deal(C('8♥'), { to: [0.22, undefined, 0.3] });
    await L.say('**Split (bölme)**: iki kartın aynıysa, onları iki ayrı ele bölebilirsin. Yeni ele de bahis koyarsın.');
    await Promise.all([T.move(e1, [-0.8, undefined, 0.3]), T.move(e2, [0.8, undefined, 0.3])]);
    await T.deal(C('3♣'), { to: [-0.38, undefined, 0.3] });
    await T.deal(C('10♦'), { to: [1.22, undefined, 0.3] });
    await L.say('Artık iki ayrı elin var: 11 ve 18. Her biri ayrı oynanır.');
    await T.clear();

    // Alıştırma elleri
    await L.say('Şimdi sıra sende. **Üç el** oynayacağız. Sadece kart çek ya da dur.');
    const shoe = makeShoe(6);
    let wins = 0;
    for (let h = 1; h <= 3; h++) {
      const res = await playHand(L, T, shoe, h);
      if (res > 0) wins++;
      await T.clear();
    }
    await L.say(`Üç elden ${wins} tanesini kazandın. Kısa vadede şans büyük rol oynar, sonuçlara takılma.`);
    await L.say('Kuralları biliyorsun. Hangi durumda ne yapacağını **Temel strateji** durağı, kazancı nasıl artıracağını **Kart sayma** durağı öğretir.');
  },
};

async function playHand(L, T, shoe, n) {
  const player = [];
  const dealer = [];
  const pm = [];
  const draw = () => shoe.pop();
  const pc = async () => {
    const c = draw();
    player.push(c);
    pm.push(await T.deal(c, { to: at(player.length - 1, PLAYER_Z) }));
  };
  const dcard = async (faceUp = true) => {
    const c = draw();
    dealer.push(c);
    return T.deal(c, { to: at(dealer.length - 1, DEALER_Z), faceUp });
  };
  await pc();
  await dcard();
  await pc();
  const hole = await dcard(false);
  const tagP = T.tag(new T.THREE.Vector3(0.3, 0, PLAYER_Z), '', { offset: [0, 0, 0.62], cls: 'tag--label' });
  const tagD = T.tag(new T.THREE.Vector3(0.3, 0, DEALER_Z), `KRUPİYE ${describeHand([dealer[0]])}`, { offset: [0, 0, -0.62], cls: 'tag--label' });
  const updateP = () => tagP.set(`SEN ${describeHand(player)}`);
  updateP();

  if (isBlackjack(player)) {
    await T.flip(hole);
    tagD.set(`KRUPİYE ${describeHand(dealer)}`);
    if (isBlackjack(dealer)) {
      await L.say('İkinizde de Blackjack var. Berabere (push): bahsin geri döner.');
      return 0;
    }
    await L.say('**Blackjack!** Bu eli 3\'e 2 kazandın.');
    return 1;
  }

  while (handTotal(player).total < 21) {
    const i = await L.choose(`El ${n}/3. Elin ${describeHand(player)}, krupiyenin açık kartı ${dealer[0].rank}. Ne yapıyorsun?`, ['Kart çek', 'Dur']);
    if (i === 1) break;
    await pc();
    updateP();
  }
  const pt = handTotal(player).total;
  if (pt > 21) {
    await L.say(`${pt}. Patladın, bu eli kaybettin.`);
    return -1;
  }
  L.hide();
  await T.flip(hole);
  tagD.set(`KRUPİYE ${describeHand(dealer)}`);
  await L.wait(0.5);
  while (handTotal(dealer).total < 17) {
    await dcard();
    tagD.set(`KRUPİYE ${describeHand(dealer)}`);
    await L.wait(0.5);
  }
  const dt = handTotal(dealer).total;
  if (dt > 21) {
    await L.say(`Krupiye ${dt} ile patladı. **Kazandın.**`);
    return 1;
  }
  if (pt > dt) {
    await L.say(`Senin ${pt}, krupiyenin ${dt}. **Kazandın.**`);
    return 1;
  }
  if (pt === dt) {
    await L.say(`İkiniz de ${pt}. Berabere: bahsin geri döner.`);
    return 0;
  }
  await L.say(`Senin ${pt}, krupiyenin ${dt}. Bu eli kaybettin.`);
  return -1;
}
