import { cards, C, rowPos } from '../engine.js';
import { makeShoe } from '../../core/deck.js';
import { handTotal, isBlackjack, describeHand, cardValue, bestAction, explainAction } from '../../core/blackjack.js';

const PLAYER_Z = 0.75;
const DEALER_Z = -0.55;
const at = (i, z, x0 = 0) => [x0 + i * 0.42 - 0.2, undefined, z];
const chips = (T, n, x, z, color = 'red', from = 0) => {
  for (let i = from; i < from + n; i++) T.add(T.chip(color, [x, i * 0.042, z]));
};
const FACES = ['J', 'Q', 'K'];
const TENS = ['10', ...FACES];
const upName = (r) => (r === 'A' ? 'as' : TENS.includes(r) ? '10' : r);
const weakUp = (r) => !['A', ...TENS].includes(r) && Number(r) <= 6;

/** Oyuncu ve krupiye ellerini yan yana koyar, etiketler. */
async function duel(T, mine, theirs) {
  const p = cards(mine);
  const d = cards(theirs);
  for (let i = 0; i < Math.max(p.length, d.length); i++) {
    if (p[i]) await T.deal(p[i], { to: at(i, PLAYER_Z), duration: 0.3 });
    if (d[i]) await T.deal(d[i], { to: at(i, DEALER_Z), duration: 0.3 });
  }
  T.tag(new T.THREE.Vector3(0.2, 0, PLAYER_Z), `SEN ${describeHand(p)}`, { offset: [0, 0, -0.55], cls: 'tag--label' });
  T.tag(new T.THREE.Vector3(0.2, 0, DEALER_Z), `KRUPİYE ${describeHand(d)}`, { offset: [0, 0, -0.55], cls: 'tag--label', align: 'bottom' });
}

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
    const valueTags = ms.slice(0, 4).map((m, i) => T.tag(m, String(cardValue(row[i].rank)), { cls: 'tag--big' }));
    await L.say('**Sayı kartları üzerindeki sayı kadar** puan eder: 2 iki puan, 9 dokuz puan.');
    const faceTags = ms.slice(4, 7).map((m) => T.tag(m, '10', { cls: 'tag--big' }));
    await L.say('**Vale, kız ve papazın üçü de 10 puandır.** Yani destede 10 puanlık çok kart var: 10, J, Q, K. Bunu aklında tut, sonra çok işine yarayacak.');
    const aceTag = T.tag(ms[7], '1 / 11', { cls: 'tag--big' });
    await L.say('**As 1 ya da 11 puandır.** Seçmek zorunda değilsin; elin için hangisi daha iyiyse o sayılır.');
    await L.say('Bir deste 52 karttır ve her değerden 4 tane vardır. 10 puanlık kartlardan ise **16 tane** var (10, J, Q, K\'nin dördü). Yani kabaca **her üç karttan biri 10 puan** eder. Blackjack\'teki kararların çoğu bu gerçeğe dayanır.');
    for (const t of [...valueTags, ...faceTags, aceTag]) t.remove?.();
    await L.pick('Hadi deneyelim: masada **resimli olup 10 puan eden** bir kart göster.', (c) => FACES.includes(c.rank), (c) =>
      c.rank === 'A' ? 'As resimli değil ve 1 ya da 11 puan eder.' : c.rank === '10' ? 'Bu da 10 puan eder ama resimli değil, üzerinde sayı yazıyor.' : `${c.rank} sayı kartıdır, ${c.rank} puan eder. Üzerinde resim olanlara bak.`);
    await L.say('Doğru. Vale, kız ve papaz: üçü de 10.');
    await T.clear();

    // Toplam soruları
    await T.deal(C('K♣'), { to: at(0, 0.3), duration: 0.35 });
    await T.deal(C('7♦'), { to: at(1, 0.3), duration: 0.35 });
    await L.ask('Bu iki kartın toplamı kaç?', [
      { label: '14', why: 'Papaz 7 değil. Resimli kartlar kaç puandı?' },
      { label: '17', correct: true, why: 'Papaz 10 puan, artı 7.' },
      { label: '27', why: 'Papaz 20 değil, 10 puan.' },
    ]);
    await T.deal(C('4♠'), { to: at(2, 0.3), duration: 0.35 });
    await L.ask('Bir kart daha geldi. Şimdi toplam kaç?', [
      { label: '21', correct: true, why: '17 + 4 = 21. Tam isabet; 21\'den iyisi yok.' },
      { label: '20', why: 'Bir daha topla: papaz 10, 7 ve 4.' },
      { label: 'Patladı', why: 'Patlamak için 21\'i geçmek gerekir. 10 + 7 + 4 kaç ediyor?' },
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
    await L.ask('Bu el artık yumuşak mı, sert mi?', [
      { label: 'Yumuşak', why: 'As artık 11 sayılamıyor; 11 sayılsa 26 olur. Yani esnekliğini kaybetti.' },
      { label: 'Sert', correct: true, why: 'As 1 sayılmak zorunda kaldığı için bu artık **sert 16**. Bir kart daha çekersen patlayabilirsin.' },
    ]);
    await T.clear();

    // Patlama ihtimali
    await T.deal(C('9♠'), { to: at(0, 0.3), duration: 0.35 });
    await T.deal(C('6♦'), { to: at(1, 0.3), duration: 0.35 });
    await L.ask('Elin sert **15**. Bir kart daha çekersen hangi kartlar seni patlatır?', [
      { label: 'Sadece 10 puanlıklar', why: '15 + 7 = 22. 10\'dan küçük kartlar da patlatabiliyor.' },
      { label: '7 ve üstü', correct: true, why: '15 + 7 = 22. 7, 8, 9 ve dört çeşit 10 puanlık kart: 13 değerden 7\'si seni patlatır.' },
      { label: 'Hiçbiri', why: '15\'e büyük bir kart gelirse 21 geçilir.' },
    ]);
    await L.say('Yani 15\'te kart çekersen yaklaşık **%54** ihtimalle patlarsın. Elin büyüdükçe bu artar: 12\'de **%31**, 14\'te **%46**, 16\'da **%62**, 17\'de **%69**. Bu sayıları bilmek, neden bazen durup bazen çektiğimizi anlamanı sağlar.');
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
    await L.say('Krupiyeye karşı en büyük avantajı buradan gelir: **önce sen oynarsın**. Sen patlarsan, sonra krupiye de patlasa bile sen kaybetmiş olursun.');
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
    await L.ask('Gizli kartı açtı: 9. Krupiyenin eli 5 + 9 = **14**. Şimdi ne yapmak zorunda?', [
      { label: 'Kart çekmek', correct: true, why: '14, 17\'nin altında. Krupiye istese de istemese de **çekmek zorunda**.' },
      { label: 'Durmak', why: 'Krupiye ancak 17 ve üstünde durabilir. 14 yetmez.' },
      { label: 'İstediğini yapar', why: 'Krupiyenin seçme hakkı yok; kuralı masada yazılıdır.' },
    ]);
    const dc = await T.deal(C('K♣'), { to: at(2, DEALER_Z) });
    T.highlight(dc);
    await L.say('Papaz geldi: 14 + 10 = **24**. **Krupiye patladı.** Sen patlamadığın için kazandın.');
    chips(T, 2, 0.5, 1.35, 'bone');
    await L.say('**5.** Ödeme: krupiye bahsinin yanına aynı miktarda fiş koyar. 20 koymuştun, 20 kazandın.');
    await L.say('Eşitlikte (ikiniz de 18 gibi) kimse kazanmaz; buna **berabere** (İngilizce "push") denir ve bahsin sana geri döner.');
    await L.say('Krupiyenin açık kartı **2–6 arasıysa** büyük ihtimalle kart çekmek zorunda kalır ve sık patlar. Bu kartlar senin için iyi haberdir. Bunu da aklında tut.');
    await T.clear();

    // Kim kazandı?
    await L.say('Sonucu okumayı deneyelim. Üç el göstereceğim, her birinde sonucu sen söyle.');
    await duel(T, '10♥ 9♣', 'K♠ Q♦');
    await L.ask('Sen **19**, krupiye **20**. Sonuç?', [
      { label: 'Kazandım', why: '20, 21\'e 19\'dan daha yakın.' },
      { label: 'Kaybettim', correct: true, why: 'Krupiye 21\'e daha yakın. Bahsin gider.' },
      { label: 'Berabere', why: 'Berabere için toplamların aynı olması gerekir.' },
    ], { quiet: true });
    await T.clear({ duration: 0.25 });
    await duel(T, '8♦ Q♣', '7♠ A♥');
    await L.ask('Sen **18**. Krupiyenin eli as ve 7: **yumuşak 18** (as 11 sayılıyor, 17\'yi geçtiği için durdu). Sonuç?', [
      { label: 'Kazandım', why: 'İkinizin de toplamı aynı.' },
      { label: 'Kaybettim', why: 'Krupiye senden yüksek değil.' },
      { label: 'Berabere', correct: true, why: '18\'e 18. Bahsin sana geri döner.' },
    ], { quiet: true });
    await T.clear({ duration: 0.25 });
    await duel(T, '10♠ 2♦', '6♥ 10♣ 8♠');
    await L.ask('Sen sadece **12** ile durdun. Krupiye 6 + 10 ile 16 yaptı, çekmek zorunda kaldı ve 8 geldi: **24**. Sonuç?', [
      { label: 'Kazandım', correct: true, why: 'Krupiye patladı; sen patlamadığın için elin küçük olsa da kazandın. Zayıf krupiye kartlarına karşı durmanın sırrı bu.' },
      { label: 'Kaybettim', why: 'Patlayan krupiye. 21\'i geçen kaybeder.' },
      { label: 'Berabere', why: 'Biri patlayınca berabere olmaz.' },
    ]);
    await T.clear();

    // Blackjack
    await T.deal(C('A♥'), { to: at(0, 0.3) });
    await T.deal(C('K♦'), { to: at(1, 0.3) });
    await L.say('İlk iki kartın **bir as ve 10 puanlık bir kart** ise (11 + 10 = 21) buna **Blackjack** denir. Oyunun adı buradan gelir ve en iyi eldir.');
    chips(T, 2, -0.9, 0.3);
    chips(T, 3, -0.55, 0.3, 'bone');
    await L.ask('Blackjack **3\'e 2** öder: koyduğun her 2 fiş için 3 fiş kazanırsın. **10** fişle oynadın ve blackjack yaptın. Kaç fiş kazanırsın?', [
      { label: '10', why: 'Bu normal kazanç. Blackjack daha fazla öder.' },
      { label: '15', correct: true, why: '10\'un yarısı 5, üstüne 10: 15 fiş kazanırsın. Krupiyede de blackjack varsa berabere biter.' },
      { label: '20', why: 'Bu 2\'ye 1 olurdu. Blackjack 3\'e 2 öder.' },
    ]);
    await L.say('Dikkat: bazı masalar blackjack\'e sadece **6\'ya 5** öder (10 koyana 12). Küçük bir fark gibi görünür ama kasanın avantajını yaklaşık **%1,4** artırır. Böyle masalardan uzak dur.');
    await L.say('Üç kartla 21 yapmak (7 + 7 + 7 gibi) güzeldir ama blackjack değildir; normal kazanç öder.');
    await T.clear();

    // Sigorta
    await T.deal(C('10♦'), { to: at(0, PLAYER_Z) });
    await T.deal(C('A♠'), { to: at(0, DEALER_Z) });
    await T.deal(C('9♣'), { to: at(1, PLAYER_Z) });
    await T.deal(C('7♥'), { to: at(1, DEALER_Z), faceUp: false });
    await L.say('Krupiyenin açık kartı **as** olunca sana **sigorta** önerir: bahsinin yarısını ayrıca koyarsın; gizli kart 10 puanlıysa (krupiyede blackjack varsa) sigorta 2\'ye 1 öder.');
    await L.ask('Kulağa güvenli geliyor. Ama gizli kartın 10 puanlık olma ihtimali kaç?', [
      { label: 'Yaklaşık yarısı', why: '10 puanlık kartlar çok, ama yarısı kadar değil.' },
      { label: 'Yaklaşık üçte biri', correct: true, why: 'Her üç karttan biri 10 puan eder; ihtimal yaklaşık **%31**. Sigortanın kâr etmesi için %33\'ün üstü gerekir.' },
      { label: 'Neredeyse hiç', why: 'Destede 16 tane 10 puanlık kart var, az değil.' },
    ]);
    await L.say('Bu yüzden kural basit: **sigorta alma.** Uzun vadede para kaybettirir. (Kart sayanlar bunun tek istisnasını **Sapmalar** dersinde öğrenir.)');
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
    await L.ask('Double ne zaman mantıklı? Hangi el double için en iyisi?', [
      { label: 'Elim 11, krupiye 6', correct: true, why: 'Her üç karttan biri 10: büyük ihtimalle 21\'e yakın bir el yaparsın. Krupiye de zayıf. Bahsi büyütme anı tam bu.' },
      { label: 'Elim 16, krupiye 10', why: '16\'ya tek kart almak çoğu zaman patlatır; burada bahsi büyütmek en son yapılacak şey.' },
      { label: 'Elim 19, krupiye 5', why: '19 zaten iyi; bir kart daha almak onu bozabilir. Dur.' },
    ]);
    await L.say('Genel kural: double, elin **10 ya da 11** iken ve krupiyenin kartı seninkinden zayıfken yapılır. Ayrıntılarını **Temel strateji** dersinde göreceksin.');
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
    await L.ask('Hangi iki kart **bölünebilir**?', [
      { label: '9 ve 6', why: 'Bölmek için iki kartın aynı değerde olması gerekir.' },
      { label: 'Kız ve papaz', correct: true, why: 'İkisi de 10 puan; aynı değerde oldukları için çoğu masada bölünebilir. Ama 20 zaten harika bir el, bölmek pek akıllıca değildir.' },
      { label: 'As ve 10', why: 'Bu blackjack! Bölmek değil, sevinmek gerekir.' },
    ]);
    await L.say('Bölünen asların her birine genelde **sadece bir kart** verilir. As ile 10 bu durumda 21 sayılır ama blackjack sayılmaz.');
    await T.clear();

    // Özet
    await L.say('Kısa bir özet:\n• 21\'e krupiyeden yakın ol, geçme.\n• Resimli kartlar 10, as 1 ya da 11.\n• Krupiye 16\'da çeker, 17\'de durur.\n• Blackjack 3\'e 2 öder, sigorta alma.\n• Double: tek kart, iki kat bahis. Split: aynı değerli iki kart, iki el.');

    // Alıştırma elleri
    await L.say('Şimdi sıra sende: **dört el** oynayacağız. Kart çekebilir, durabilir, ilk iki kartta **double** da yapabilirsin. Her kararından sonra sana bir ipucu vereceğim.');
    const shoe = makeShoe(6);
    let wins = 0;
    let good = 0;
    let total = 0;
    for (let h = 1; h <= 4; h++) {
      const res = await playHand(L, T, shoe, h, 4);
      if (res.result > 0) wins++;
      good += res.good;
      total += res.decisions;
      await T.clear();
    }
    await L.say(`Dört elden ${wins} tanesini kazandın; ${total} kararının ${good} tanesi temel stratejiye uygundu. Kısa vadede şans çok etkilidir; doğru oynayıp kaybetmek de, yanlış oynayıp kazanmak da olur. Önemli olan uzun vadede doğru karar vermek.`);
    await L.say('Sıradaki duraklar: hangi durumda ne yapacağını **4. Temel strateji**, kasaya karşı avantajı nasıl kazanacağını **3. Kart sayma** öğretir. Öğrendiklerini **Sayarak oyna** masasında gerçek bir oyunda deneyebilirsin.');
  },
};

async function playHand(L, T, shoe, n, of) {
  const player = [];
  const dealer = [];
  const draw = () => shoe.pop();
  let doubled = false;
  let good = 0;
  let decisions = 0;
  const pc = async (opts = {}) => {
    const c = draw();
    player.push(c);
    await T.deal(c, { to: at(player.length - 1, PLAYER_Z), ...opts });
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
  const out = (result) => ({ result, good, decisions });

  if (isBlackjack(player)) {
    await T.flip(hole);
    tagD.set(`KRUPİYE ${describeHand(dealer)}`);
    if (isBlackjack(dealer)) {
      await L.say('İkinizde de Blackjack var. Berabere: bahsin geri döner.');
      return out(0);
    }
    await L.say('**Blackjack!** Bu eli 3\'e 2 kazandın.');
    return out(1);
  }

  const up = dealer[0].rank;
  const upHint = weakUp(up)
    ? `Krupiyenin açık kartı ${upName(up)}: **zayıf** bir kart, çekmek zorunda kalıp patlayabilir.`
    : `Krupiyenin açık kartı ${upName(up)}: **güçlü** bir kart, büyük ihtimalle 17–21 yapacak.`;
  while (handTotal(player).total < 21) {
    const two = player.length === 2;
    const rec = bestAction(player, up, { canDouble: two, canSplit: false });
    const labels = ['Kart çek', 'Dur', ...(two ? ['Double'] : [])];
    const i = await L.choose(`El ${n}/${of}. Elin **${describeHand(player)}**. ${upHint} Ne yapıyorsun?`, labels);
    const chosen = ['H', 'S', 'D'][i];
    const why = explainAction(player, up, rec);
    const recName = { H: 'kart çekmek', S: 'durmak', D: 'double yapmak' }[rec];
    decisions++;
    if (chosen === rec) good++;
    await L.say(chosen === rec ? `İyi karar. ${why}` : `İpucu: burada **${recName}** daha doğru. ${why}`);
    if (chosen === 'S') break;
    if (chosen === 'D') {
      doubled = true;
      chips(T, 1, 0, 1.35, 'red', 1);
      await pc({ yaw: Math.PI / 2 });
      updateP();
      break;
    }
    await pc();
    updateP();
  }
  const k = doubled ? 2 : 1;
  const pt = handTotal(player).total;
  if (pt > 21) {
    await L.say(`${pt}. Patladın, bu eli kaybettin${doubled ? '; double yaptığın için iki bahis birden gitti' : ''}.`);
    return out(-k);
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
  const twice = doubled ? ' Double sayesinde iki kat kazandın.' : '';
  if (dt > 21) {
    await L.say(`Krupiye ${dt} ile patladı. **Kazandın.**${twice}`);
    return out(k);
  }
  if (pt > dt) {
    await L.say(`Senin ${pt}, krupiyenin ${dt}. 21'e sen daha yakınsın: **kazandın.**${twice}`);
    return out(k);
  }
  if (pt === dt) {
    await L.say(`İkiniz de ${pt}. Berabere: bahsin geri döner.`);
    return out(0);
  }
  await L.say(`Senin ${pt}, krupiyenin ${dt}. Krupiye 21'e daha yakın, bu eli kaybettin.`);
  return out(-k);
}
