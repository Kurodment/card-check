import { cards, C, rowPos } from '../engine.js';
import { isRed } from '../../core/deck.js';

const NAMES = { '♠': 'Maça', '♥': 'Kupa', '♦': 'Karo', '♣': 'Sinek' };
const RANK_NAMES = { A: 'As', J: 'Vale', Q: 'Kız', K: 'Papaz' };
const nameOf = (c) => `${NAMES[c.suit]} ${RANK_NAMES[c.rank] ?? c.rank}`;

export default {
  id: 'deste',
  async run(L, T) {
    await L.say('Otur. Hiç kart tutmadıysan hiç sorun değil; her şeye en baştan başlayacağız.');
    await L.say('Bu masada öğreneceğin bütün oyunlar (blackjack, poker) aynı şeyle oynanır: bir **iskambil destesi**.');

    // Yüzü kapalı yelpaze
    const fan = [];
    const deck = cards('7♥ K♠ 2♦ A♣ 9♠ Q♥ 4♣ J♦ 10♠ 3♥ 6♣ 8♦');
    for (let i = 0; i < deck.length; i++) {
      const a = (i - (deck.length - 1) / 2) * 0.11;
      fan.push(T.deal(deck[i], { to: [Math.sin(a) * 2.2, undefined, 0.75 - Math.cos(a) * 1.0], yaw: -a, faceUp: false, duration: 0.35 }));
      await L.wait(0.06);
    }
    const fanMeshes = await Promise.all(fan);
    await L.say('**Deste**, birlikte kullanılan kartların tamamıdır. Tam bir destede **52 kart** vardır. Burada sadece 12 tanesi duruyor.');
    await L.say('Kartların **arkası** hep aynıdır. Bu yüzden kart ters dururken hangi kart olduğunu kimse bilemez. Oyunların çoğu bu gizliliğe dayanır.');
    await L.say('Şimdi **yüzlerini** çevirelim.');
    for (const m of fanMeshes) {
      T.flip(m);
      await L.wait(0.05);
    }
    await L.wait(0.4);
    await L.say('Her kartın yüzünde iki bilgi var: bir **sayı ya da harf** (kartın değeri) ve bir **sembol** (kartın takımı).');
    await T.clear();

    // Takımlar
    const aces = cards('A♠ A♥ A♦ A♣');
    const aceMeshes = [];
    for (let i = 0; i < 4; i++) aceMeshes.push(await T.deal(aces[i], { to: rowPos(4, i, 0.05, 1.0), duration: 0.4 }));
    await L.say('Önce sembollere bakalım. Bunlara **takım** denir ve dört tane vardır.');
    aceMeshes.forEach((m, i) => T.tag(m, `${aces[i].suit} ${NAMES[aces[i].suit]}`, { cls: isRed(aces[i].suit) ? 'is-red' : '' }));
    await L.say('**Maça** ♠ ucu sivri bir yaprak gibidir. **Kupa** ♥ bildiğin kalptir. **Karo** ♦ baklava şeklindedir. **Sinek** ♣ üç yapraklı yoncaya benzer.');
    await L.say('Kupa ve karo **kırmızı**, maça ve sinek **siyahtır**. Renk bazı oyunlarda önemlidir; blackjack\'te önemsizdir, pokerde ise işe yarar.');
    await L.say('Her takımdan destede **13 kart** vardır. 4 takım × 13 kart = 52 kart.');
    T.clearTags();
    await T.clear();

    const mix = cards('5♣ 9♥ K♠ 3♦ J♣ 7♠');
    for (let i = 0; i < mix.length; i++) await T.deal(mix[i], { to: rowPos(6, i, 0.15, 0.78), duration: 0.3 });
    await L.say('Şimdi deneme zamanı. Bundan sonra bazı görevlerde masadaki bir kartı **fareyle tıklayarak** seçeceksin.');
    await L.pick('**Kırmızı** bir kartı tıkla.', (c) => isRed(c.suit), (c) => `${nameOf(c)} siyah bir kart. Kırmızılar kupa ♥ ve karo ♦.`);
    await L.say('Doğru. Kırmızı semboller kupa ya da karodur.');
    await T.clear();

    // Bir takımın 13 kartı
    const suit = cards('A♠ 2♠ 3♠ 4♠ 5♠ 6♠ 7♠ 8♠ 9♠ 10♠ J♠ Q♠ K♠');
    const sm = [];
    for (let i = 0; i < 13; i++) {
      const top = i < 7;
      const pos = top ? rowPos(7, i, -0.45, 0.7) : rowPos(6, i - 7, 0.6, 0.7);
      sm.push(await T.deal(suit[i], { to: pos, duration: 0.25 }));
    }
    await L.say('Şimdi değerlere bakalım. Masada maça takımının 13 kartının hepsi var, küçükten büyüğe dizili.');
    [1, 2, 3, 4, 5, 6, 7, 8, 9].forEach((i) => T.highlight(sm[i]));
    await L.say('**2\'den 10\'a kadar** olanlara **sayı kartı** denir. Değeri köşesinde yazar ve ortasında o kadar sembol vardır: 7 kartında 7 tane maça sayabilirsin.');
    [1, 2, 3, 4, 5, 6, 7, 8, 9].forEach((i) => T.highlight(sm[i], false));
    [10, 11, 12].forEach((i) => {
      T.highlight(sm[i]);
      T.tag(sm[i], RANK_NAMES[suit[i].rank]);
    });
    await L.say('Sonraki üç kartın üzerinde sayı değil harf var. Bunlara **resimli kart** denir.');
    await L.say('**J = Vale** (bazı yerlerde bacak denir), **Q = Kız**, **K = Papaz**. Harfler İngilizce adlarından gelir: Jack, Queen, King.');
    await L.say('Sıralamaları şöyledir: 10\'dan sonra vale, sonra kız, en büyük resimli kart papaz.');
    [10, 11, 12].forEach((i) => T.highlight(sm[i], false));
    T.clearTags();
    T.highlight(sm[0]);
    T.tag(sm[0], 'As');
    await L.say('Geriye bir kart kaldı: **A**, yani **As**. Üzerinde tek bir büyük sembol vardır.');
    await L.say('As özel bir karttır: oyuna göre ya en küçük ya da en büyük kart sayılır. Blackjack\'te **1 ya da 11**, hangisi işine gelirse. Pokerde çoğu zaman en büyük kart.');
    T.clearTags();

    await L.ask('4 takım var, her takımda 13 kart. Destede toplam kaç kart olur?', [
      { label: '40', why: '4 × 13 hesapla.' },
      { label: '52', correct: true, why: '4 × 13 = 52.' },
      { label: '54', why: 'Bazı destelerde 2 tane fazladan **Joker** kartı olur ama blackjack ve pokerde kullanılmaz, kutudan çıkınca kenara ayrılır.' },
    ]);
    await T.clear();

    // Köşe
    const seven = await T.deal(C('7♥'), { to: [0, undefined, 0.3], duration: 0.4 });
    await T.moveCamera({ pos: [-0.35, 0.9, 1.05], look: [-0.15, 0, 0.1] }, 1.0);
    await L.say('Bir şey daha. Oyuncular ve krupiyeler kartları çoğu zaman üst üste ya da yelpaze gibi tutar. O zaman kartın sadece **köşesi** görünür.');
    await L.say('Bu yüzden her kartın sol üst ve sağ alt köşesinde küçük bir değer ve takım yazar. Burada: **7** ve **♥**, yani **kupa yedilisi**.');
    await L.say('Kartlara bakarken gözün önce köşeye gitsin. Hızlı oyunlarda bu alışkanlık çok işine yarayacak.');
    await T.moveCamera({ pos: [0, 2.6, 3.0], look: [0, 0, 0.15] }, 0.9);
    T.remove(seven);

    // Bulma görevleri
    const field = cards('Q♠ 4♥ Q♥ 10♦ K♥ 8♣ Q♦ J♥');
    for (let i = 0; i < field.length; i++) {
      const pos = i < 4 ? rowPos(4, i, -0.35, 0.85) : rowPos(4, i - 4, 0.7, 0.85);
      await T.deal(field[i], { to: pos, duration: 0.28 });
    }
    await L.say('Şimdi biraz pratik. Kartların adı her zaman **takım + değer** şeklinde söylenir: "kupa kızı", "maça yedilisi" gibi.');
    await L.pick('**Kupa kızını** bul. Kız = Q, kupa = ♥.', (c) => c.rank === 'Q' && c.suit === '♥', (c) => `Bu ${nameOf(c)}. Köşesinde Q ve ♥ olanı ara.`);
    await L.say('Tam isabet.');
    await L.pick('Şimdi **karo** takımından herhangi bir kart seç.', (c) => c.suit === '♦', (c) => `Bu ${NAMES[c.suit].toLowerCase()}. Karo ♦ baklava şeklindedir.`);
    await L.pick('Son olarak bir **papaz** bul.', (c) => c.rank === 'K', (c) => `Bu ${nameOf(c)}. Papazın köşesinde K yazar.`);
    await T.clear();

    // Dağıtım ve terimler
    await L.say('Son olarak masada sık duyacağın üç kelime.');
    await L.say('**Karıştırmak:** her oyundan önce kartların sırası rastgele hale getirilir, böylece kimse sırayı bilemez.');
    await T.deal(C('9♣'), { to: [-0.5, undefined, 0.3], duration: 0.5 });
    await T.deal(C('5♦'), { to: [0.5, undefined, 0.3], duration: 0.5, faceUp: false });
    await L.say('**Krupiye:** masayı yöneten, kartları dağıtan kişi. Bu masada o benim. Kartlar bazen **yüzü açık** (herkes görür), bazen **yüzü kapalı** (kimse görmez) dağıtılır.');
    await L.say('**El:** bir oyuncunun önündeki kartların hepsine birden "el" denir. "Elin kaç?" diye sorulursa kartlarının toplamını söylersin.');
    await L.say('Kartları tanıyorsun. Sıradaki durak: **2. Blackjack kuralları**.');
    await T.clear();
  },
};
