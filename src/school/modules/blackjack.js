import { cards, C, rowPos } from '../engine.js';
import { makeShoe } from '../../core/deck.js';
import { handTotal, isBlackjack, describeHand, cardValue, bestAction, explainAction } from '../../core/blackjack.js';

const PLAYER_Z = 0.75;
const DEALER_Z = -0.55;
const at = (i, z, x0 = 0) => [x0 + i * 0.42 - 0.2, undefined, z];
const chips = (T, n, x, z, color = 'red', from = 0) => {
  for (let i = from; i < from + n; i++) T.add(T.chip(color, [x, i * 0.042, z]));
};

export default {
  id: 'blackjack',
  async run(L, T) {
    await L.say('Blackjack dünyada kumarhanelerde en çok oynanan kart oyunudur. Kuralları basittir; bir kere öğrenince unutmazsın.');
    await L.say('Masada sen ve **krupiye** varsın. Başka oyuncular da oturabilir ama onlar seninle değil, her biri ayrı ayrı krupiyeyle oynar.');

    // Bahis ve fiş
    chips(T, 3, 0, 0.9);
    T.tag(new T.THREE.Vector3(0, 0, 0.9), 'BAHİS', { offset: [0, 0, 0.4], cls: 'tag--label' });
    await L.say('Her el başlamadan önce **bahis** koyarsın: o elde ortaya koyduğun paradır. Masada para yerine **fiş** kullanılır; her fişin bir değeri vardır.');
    await L.say('Eli kazanırsan bahsin kadar kazanırsın (10 koyduysan 10 kazanırsın). Kaybedersen bahsin krupiyeye gider. Bu masada gerçek para yok, sadece öğreniyoruz.');
    await T.clear();

    // Amaç
    await L.say('**Amaç:** kartlarının toplamı **21\'e krupiyeninkinden daha yakın** olsun. Ama dikkat: 21\'i **geçmemelisin**.');
    await T.deal(C('10♣'), { to: at(0, 0.3) });
    await T.deal(C('9♦'), { to: at(1, 0.3) });
    await T.deal(C('5♠'), { to: at(2, 0.3) });
    await L.say('Bu elin toplamı 10 + 9 + 5 = **24**. 21\'i geçti. Buna **patlamak** denir; patlayan oyuncu krupiye ne yaparsa yapsın o eli kaybeder.');
    await T.clear();

    // Kart değerleri
    const row = cards('2♣ 5♥ 9♠ 10♦ J♣ Q♥ K♠ A♦');
    const ms = [];
    for (let i = 0; i < row.length; i++) ms.push(await T.deal(row[i], { to: rowPos(8, i, 0.1, 0.72), duration: 0.25 }));
    await L.say('Toplamı hesaplamak için her kartın kaç puan olduğunu bilmen gerek. Takımın (♠ ♥ ♦ ♣) hiçbir önemi yok, sadece değere bakılır.');
    ms.slice(0, 4).forEach((m, i) => T.tag(m, String(cardValue(row[i].rank)), { cls: 'tag--big' }));
    await L.say('**Sayı kartları üzerindeki sayı kadar** puan eder: 2 iki puan, 9 dokuz puan.');
    ms.slice(4, 7).forEach((m) => T.tag(m, '10', { cls: 'tag--big' }));
    await L.say('**Vale, kız ve papazın üçü de 10 puandır.** Yani destede 10 puanlık çok kart var: 10, J, Q, K. Bunu aklında tut, sonra çok işine yarayacak.');
    T.tag(ms[7], '1 / 11', { cls: 'tag--big' });
    await L.say('**As 1 ya da 11 puandır.** Seçmek zorunda değilsin; elin için hangisi daha iyiyse o sayılır.');
    await T.clear();

    // Toplam soruları
    await T.deal(C('K♣'), { to: at(0, 0.3), duration: 0.35 });
    await T.deal(C('7♦'), { to: at(1, 0.3), duration: 0.35 });
    await L.ask('Bu iki kartın toplamı kaç?', [
      { label: '14', why: 'Papaz 7 değil. Resimli kartlar kaç puandı?' },
      { label: '17', correct: true, why: 'Papaz 10 puan, artı 7.' },
      { label: '27', why: 'Papaz 20 değil, 10 puan.' },
    ]);
    await T.clear();

    // Yumuşak el
    const a1 = await T.deal(C('A♠'), { to: at(0, 0.3), duration: 0.35 });
    await T.deal(C('6♥'), { to: at(1, 0.3), duration: 0.35 });
    await L.ask('Peki bu el kaç?', [
      { label: '7', why: 'Olabilir, ama tek cevap değil. As kaç puan olabiliyordu?' },
      { label: '17', why: 'Olabilir, ama tek cevap değil. As kaç puan olabiliyordu?' },
      { label: 'İkisi de', correct: true, why: 'As 1 sayılırsa 7, 11 sayılırsa 17.' },
    ]);
    const tag = T.tag(a1, '11', { cls: 'tag--big' });
    await L.say('İçinde **11 sayılan bir as** olan ele **yumuşak el** denir. Bu el şu an **yumuşak 17**.');
    const nine = await T.deal(C('9♣'), { to: at(2, 0.3), duration: 0.4 });
    T.highlight(nine);
    await L.say('Şimdi bir 9 geldi. As 11 kalsaydı 11 + 6 + 9 = 26 olurdu, patlardın. Ama as kendiliğinden **1\'e döner**:');
    tag.set('1');
    await L.say('1 + 6 + 9 = **16**. Patlamadın. Yumuşak elin güzelliği bu: kart çekerken patlama korkusu yoktur. As olmayan, ya da as 1 sayılmak zorunda olan ele **sert el** denir.');
    await T.clear();

    // Oyun sırası
    await L.say('Şimdi bir elin baştan sona nasıl oynandığını görelim. Sıra hep aynıdır.');
    chips(T, 2, 0, 1.35);
    await L.say('**1.** Bahsini koyarsın.');
    await T.deal(C('10♠'), { to: at(0, PLAYER_Z) });
    await T.deal(C('9♥'), { to: at(0, DEALER_Z) });
    await T.deal(C('6♣'), { to: at(1, PLAYER_Z) });
    await T.deal(C('8♣'), { to: at(1, DEALER_Z), faceUp: false });
    T.tag(new T.THREE.Vector3(0, 0, PLAYER_Z), 'SENİN ELİN: 16', { offset: [0, 0, -0.55], cls: 'tag--label' });
    T.tag(new T.THREE.Vector3(0, 0, DEALER_Z), 'KRUPİYE', { offset: [0, 0, -0.55], cls: 'tag--label', align: 'bottom' });
    await L.say('**2.** Krupiye kartları dağıtır: sana iki kart, ikisi de **açık**. Kendine de iki kart, ama biri **kapalı**. Bu kapalı karta **gizli kart** denir.');
    await L.say('Krupiyenin açık kartı 9. Gizli kartı bilmiyorsun; bu oyunun bütün gerilimi buradan gelir.');
    await L.say('**3.** Sıra sende. İki temel hamlen var: **Kart çek** (İngilizce "hit") ya da **dur** ("stand"). İstediğin kadar kart çekebilirsin, ta ki durana ya da patlayana kadar.');
    await L.say('Gerçek masada kart istemek için parmağınla masaya vurursun, durmak için elini yatay sallarsın. Burada düğmeler yeterli.');
    await L.say('Diyelim ki 16 ile **kart çektin**...');
    const third = await T.deal(C('9♠'), { to: at(2, PLAYER_Z) });
    T.highlight(third);
    await L.say('10 + 6 + 9 = **25**. 21\'i geçtin, **patladın**. Bahsin hemen krupiyeye gider; onun gizli kartını açmasına bile gerek kalmaz.');
    await L.say('16 kötü bir eldir: durursan genelde kaybedersin, çekersen sık sık patlarsın. Bu kararı en doğru şekilde vermeyi **Temel strateji** dersinde öğreneceksin.');
    await T.clear();

    // Krupiye kuralı
    chips(T, 2, 0, 1.35);
    await T.deal(C('Q♦'), { to: at(0, PLAYER_Z) });
    await T.deal(C('5♠'), { to: at(0, DEALER_Z) });
    await T.deal(C('8♥'), { to: at(1, PLAYER_Z) });
    const hole = await T.deal(C('9♣'), { to: at(1, DEALER_Z), faceUp: false });
    await L.say('Yeni el. Bu sefer elin 10 + 8 = **18**, iyi bir el. **Duruyorsun**.');
    await L.say('**4.** Sen bitince sıra krupiyeye geçer. Ama krupiye senin gibi karar veremez; **kuralı sabittir**:');
    await L.say('Toplamı **16 veya altındaysa kart çekmek zorunda**, **17 veya üstündeyse durmak zorunda**. Bu kural masaya yazılıdır ve hiç değişmez.');
    await T.flip(hole);
    await L.say('Önce gizli kartını açar: 9. Krupiyenin eli 5 + 9 = **14**. 17\'nin altında, demek ki **çekmek zorunda**.');
    const dc = await T.deal(C('K♣'), { to: at(2, DEALER_Z) });
    T.highlight(dc);
    await L.say('Papaz geldi: 14 + 10 = **24**. **Krupiye patladı.** Sen patlamadığın için kazandın.');
    chips(T, 2, 0.5, 1.35, 'bone');
    await L.say('**5.** Ödeme: krupiye bahsinin yanına aynı miktarda fiş koyar. 20 koymuştun, 20 kazandın.');
    await L.say('Eşitlikte (ikiniz de 18 gibi) kimse kazanmaz; buna **berabere** (İngilizce "push") denir ve bahsin sana geri döner.');
    await L.say('Krupiyenin açık kartı **2–6 arasıysa** büyük ihtimalle kart çekmek zorunda kalır ve sık patlar. Bu kartlar senin için iyi haberdir. Bunu da aklında tut.');
    await T.clear();

    // Blackjack
    await T.deal(C('A♥'), { to: at(0, 0.3) });
    await T.deal(C('K♦'), { to: at(1, 0.3) });
    await L.say('İlk iki kartın **bir as ve 10 puanlık bir kart** ise (11 + 10 = 21) buna **Blackjack** denir. Oyunun adı buradan gelir ve en iyi eldir.');
    chips(T, 2, -0.9, 0.3);
    chips(T, 3, -0.55, 0.3, 'bone');
    await L.say('Blackjack normal kazançtan fazla öder: **3\'e 2**. Yani 10 koyduysan 15 kazanırsın. Krupiyede de blackjack varsa berabere biter.');
    await T.clear();

    // Double
    await T.deal(C('6♠'), { to: [-0.2, undefined, 0.3] });
    await T.deal(C('5♦'), { to: [0.22, undefined, 0.3] });
    chips(T, 2, -0.95, 0.3);
    await L.say('İki özel hamle daha var. Birincisi **double** (ikiye katlamak).');
    await L.say('Elin 11. İlk iki kartını gördükten sonra **bahsini ikiye katlayabilirsin**. Karşılığında **sadece bir kart daha** alırsın, sonra durmak zorundasın.');
    chips(T, 2, -0.95, 0.3, 'red', 2);
    await L.wait(0.3);
    const dd = await T.deal(C('Q♣'), { to: [0.8, undefined, 0.3], yaw: Math.PI / 2 });
    T.highlight(dd);
    await L.say('Bir 10\'luk geldi: **21**. Bahsin iki katı olduğu için kazancın da iki kat. Double kartı yan konur ki bir kart daha alınmadığı belli olsun.');
    await L.say('Double, elin **10 ya da 11** iken mantıklıdır: destede 10 puanlık kart çok olduğu için büyük ihtimalle güçlü bir ele ulaşırsın.');
    await T.clear();

    // Split
    const e1 = await T.deal(C('8♠'), { to: [-0.2, undefined, 0.3] });
    const e2 = await T.deal(C('8♥'), { to: [0.22, undefined, 0.3] });
    chips(T, 2, 0, 1.0);
    await L.say('İkincisi **split** (bölmek). İlk iki kartın **aynı değerdeyse** (8 ve 8 gibi) onları ikiye ayırıp **iki ayrı el** oynayabilirsin.');
    await Promise.all([T.move(e1, [-0.8, undefined, 0.3]), T.move(e2, [0.8, undefined, 0.3])]);
    chips(T, 2, 0.8, 1.0);
    await L.say('Yeni ele de ilk bahsin kadar fiş koyarsın. Sonra krupiye her ele ayrı ayrı bir kart verir.');
    await T.deal(C('3♣'), { to: [-0.38, undefined, 0.3] });
    await T.deal(C('10♦'), { to: [1.22, undefined, 0.3] });
    await L.say('Artık iki elin var: 8 + 3 = **11** ve 8 + 10 = **18**. Her biri krupiyeye karşı ayrı oynanır; biri kazanıp diğeri kaybedebilir.');
    await T.clear();

    // Alıştırma elleri
    await L.say('Kurallar bu kadar. Şimdi sıra sende: **üç el** oynayacağız. Sadece kart çek ya da dur. Her kararından sonra sana bir ipucu vereceğim.');
    const shoe = makeShoe(6);
    let wins = 0;
    for (let h = 1; h <= 3; h++) {
      const res = await playHand(L, T, shoe, h);
      if (res > 0) wins++;
      await T.clear();
    }
    await L.say(`Üç elden ${wins} tanesini kazandın. Kısa vadede şans çok etkilidir; doğru oynayıp kaybetmek de, yanlış oynayıp kazanmak da olur. Önemli olan uzun vadede doğru karar vermek.`);
    await L.say('Sıradaki duraklar: hangi durumda ne yapacağını **4. Temel strateji**, kasaya karşı avantajı nasıl kazanacağını **3. Kart sayma** öğretir. Öğrendiklerini **Sayarak oyna** masasında gerçek bir oyunda deneyebilirsin.');
  },
};

async function playHand(L, T, shoe, n) {
  const player = [];
  const dealer = [];
  const draw = () => shoe.pop();
  const pc = async () => {
    const c = draw();
    player.push(c);
    await T.deal(c, { to: at(player.length - 1, PLAYER_Z) });
  };
  const dcard = async (faceUp = true) => {
    const c = draw();
    dealer.push(c);
    return T.deal(c, { to: at(dealer.length - 1, DEALER_Z), faceUp });
  };
  chips(T, 1, 0, 1.35);
  await pc();
  await dcard();
  await pc();
  const hole = await dcard(false);
  const tagP = T.tag(new T.THREE.Vector3(0.2, 0, PLAYER_Z), '', { offset: [0, 0, -0.55], cls: 'tag--label' });
  const tagD = T.tag(new T.THREE.Vector3(0.2, 0, DEALER_Z), `KRUPİYE ${describeHand([dealer[0]])}`, { offset: [0, 0, -0.55], cls: 'tag--label', align: 'bottom' });
  const updateP = () => tagP.set(`SEN ${describeHand(player)}`);
  updateP();

  if (isBlackjack(player)) {
    await T.flip(hole);
    tagD.set(`KRUPİYE ${describeHand(dealer)}`);
    if (isBlackjack(dealer)) {
      await L.say('İkinizde de Blackjack var. Berabere: bahsin geri döner.');
      return 0;
    }
    await L.say('**Blackjack!** Bu eli 3\'e 2 kazandın.');
    return 1;
  }

  while (handTotal(player).total < 21) {
    const rec = bestAction(player, dealer[0].rank, { canDouble: false, canSplit: false });
    const i = await L.choose(`El ${n}/3. Elin **${describeHand(player)}**, krupiyenin açık kartı **${dealer[0].rank}**. Ne yapıyorsun?`, ['Kart çek', 'Dur']);
    const chosen = i === 0 ? 'H' : 'S';
    const why = explainAction(player, dealer[0].rank, rec);
    await L.say(chosen === rec ? `İyi karar. ${why}` : `İpucu: burada **${rec === 'H' ? 'kart çekmek' : 'durmak'}** daha doğru. ${why}`);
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
    await L.say(`Senin ${pt}, krupiyenin ${dt}. 21'e sen daha yakınsın: **kazandın.**`);
    return 1;
  }
  if (pt === dt) {
    await L.say(`İkiniz de ${pt}. Berabere: bahsin geri döner.`);
    return 0;
  }
  await L.say(`Senin ${pt}, krupiyenin ${dt}. Krupiye 21'e daha yakın, bu eli kaybettin.`);
  return -1;
}
