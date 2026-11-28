import { cards, C, rowPos } from '../engine.js';
import { isRed } from '../../core/deck.js';

const NAMES = { '♠': 'Maça', '♥': 'Kupa', '♦': 'Karo', '♣': 'Sinek' };
const RANK_NAMES = { A: 'As', J: 'Vale', Q: 'Kız', K: 'Papaz' };
const nameOf = (c) => `${NAMES[c.suit]} ${RANK_NAMES[c.rank] ?? c.rank}`;

export default {
  id: 'deste',
  async run(L, T) {
    await L.say('Otur. Hiç kart tutmadıysan sorun değil. Her şeye en baştan başlayacağız.');

    // Yüzü kapalı yelpaze
    const fan = [];
    const deck = cards('7♥ K♠ 2♦ A♣ 9♠ Q♥ 4♣ J♦ 10♠ 3♥ 6♣ 8♦');
    for (let i = 0; i < deck.length; i++) {
      const a = (i - (deck.length - 1) / 2) * 0.11;
      fan.push(T.deal(deck[i], { to: [Math.sin(a) * 2.2, undefined, 0.75 - Math.cos(a) * 1.0], yaw: -a, faceUp: false, duration: 0.35 }));
      await L.wait(0.06);
    }
    const fanMeshes = await Promise.all(fan);
    await L.say('Bu bir iskambil destesinin parçası. Tam bir destede **52 kart** vardır.');
    await L.say('Arkaları hep aynıdır. Yüzünü görmeden hangi kart olduğunu bilemezsin. Çevirelim.');
    for (const m of fanMeshes) {
      T.flip(m);
      await L.wait(0.05);
    }
    await L.wait(0.4);
    await L.say('Her kartın yüzünde iki bilgi var: bir **sayı ya da harf**, bir de **sembol**.');
    await T.clear();

    // Takımlar
    const aces = cards('A♠ A♥ A♦ A♣');
    const aceMeshes = [];
    for (let i = 0; i < 4; i++) {
      aceMeshes.push(await T.deal(aces[i], { to: rowPos(4, i, 0.05, 1.0), duration: 0.4 }));
    }
    await L.say('Sembollere **takım** denir. Dört takım var.');
    aceMeshes.forEach((m, i) => T.tag(m, `${aces[i].suit} ${NAMES[aces[i].suit]}`, { cls: isRed(aces[i].suit) ? 'is-red' : '' }));
    await L.say('**Maça** ♠, **Kupa** ♥, **Karo** ♦ ve **Sinek** ♣.');
    await L.say('Kupa ve karo **kırmızı**, maça ve sinek **siyahtır**. Renk bazı oyunlarda önemlidir, blackjack\'te değil.');
    T.clearTags();

    await T.clear();
    const mix = cards('5♣ 9♥ K♠ 3♦ J♣ 7♠');
    for (let i = 0; i < mix.length; i++) await T.deal(mix[i], { to: rowPos(6, i, 0.15, 0.78), duration: 0.3 });
    await L.pick('Sıra sende. **Kırmızı** bir kartı tıkla.', (c) => isRed(c.suit), (c) => `${nameOf(c)} siyah. Kırmızılar kupa ♥ ve karo ♦.`);
    await L.say('Güzel. Kartı tıklayarak seçeceğin daha çok görev var.');
    await T.clear();

    // Bir takımın 13 kartı
    const suit = cards('A♠ 2♠ 3♠ 4♠ 5♠ 6♠ 7♠ 8♠ 9♠ 10♠ J♠ Q♠ K♠');
    const sm = [];
    for (let i = 0; i < 13; i++) {
      const top = i < 7;
      const pos = top ? rowPos(7, i, -0.45, 0.7) : rowPos(6, i - 7, 0.6, 0.7);
      sm.push(await T.deal(suit[i], { to: pos, duration: 0.25 }));
    }
    await L.say('Her takımda **13 kart** var. Burada maçanın hepsi duruyor.');
    await L.say('2\'den 10\'a kadar olanlar sayı kartıdır. Üzerindeki sembol sayısı, kartın sayısıyla aynıdır.');
    [10, 11, 12].forEach((i) => T.highlight(sm[i]));
    [10, 11, 12].forEach((i) => T.tag(sm[i], RANK_NAMES[suit[i].rank]));
    await L.say('Bu üçü **resimli kartlar**: J **Vale** (bazıları bacak der), Q **Kız**, K **Papaz**.');
    [10, 11, 12].forEach((i) => T.highlight(sm[i], false));
    T.clearTags();
    T.highlight(sm[0]);
    T.tag(sm[0], 'As');
    await L.say('A ise **As**. Oyuna göre en küçük ya da en büyük karttır. Blackjack\'te istediğin gibi 1 ya da 11 sayılır.');
    T.clearTags();

    await L.ask('4 takım var, her takımda 13 kart. Destede toplam kaç kart olur?', [
      { label: '40', why: '4 × 13 hesapla.' },
      { label: '52', correct: true, why: '4 × 13 = 52.' },
      { label: '54', why: 'Bazı destelerde 2 Joker olur, ama blackjack ve pokerde kullanılmaz.' },
    ]);
    await T.clear();

    // Köşe
    const seven = await T.deal(C('7♥'), { to: [0, undefined, 0.3], duration: 0.4 });
    await T.moveCamera({ pos: [-0.35, 0.9, 1.05], look: [-0.15, 0, 0.1] }, 1.0);
    await L.say('Krupiyeler ve oyuncular kartları üst üste tutar. O zaman sadece **köşe** görünür.');
    await L.say('Köşede sayı ve takım yazar. Burada: **7** ve **♥**. Yani kupa yedilisi.');
    await T.moveCamera({ pos: [0, 2.6, 3.0], look: [0, 0, 0.15] }, 0.9);
    T.remove(seven);

    // Bulma görevleri
    const field = cards('Q♠ 4♥ Q♥ 10♦ K♥ 8♣ Q♦ J♥');
    for (let i = 0; i < field.length; i++) {
      const pos = i < 4 ? rowPos(4, i, -0.35, 0.85) : rowPos(4, i - 4, 0.7, 0.85);
      await T.deal(field[i], { to: pos, duration: 0.28 });
    }
    await L.pick('**Kupa kızını** bul. (Kız = Q, kupa = ♥)', (c) => c.rank === 'Q' && c.suit === '♥', (c) => `Bu ${nameOf(c)}.`);
    await L.say('Tam isabet.');
    await L.pick('Şimdi **karo** takımından bir kart seç.', (c) => c.suit === '♦', (c) => `Bu ${NAMES[c.suit].toLowerCase()}. Karo ♦ sembolünü ara.`);
    await L.pick('Son olarak bir **papaz** bul.', (c) => c.rank === 'K', (c) => `Bu ${nameOf(c)}. Papazın köşesinde K yazar.`);
    await T.clear();

    // Dağıtım
    await L.say('Her oyundan önce kartlar **karıştırılır**, sonra krupiye dağıtır.');
    await T.deal(C('9♣'), { to: [-0.5, undefined, 0.3], duration: 0.5 });
    await T.deal(C('5♦'), { to: [0.5, undefined, 0.3], duration: 0.5, faceUp: false });
    await L.say('Bazı kartlar **yüzü açık** gelir, herkes görür. Bazıları **yüzü kapalı** gelir, kimse görmez.');
    await L.say('Kartları tanıyorsun. Sıradaki durak: **Blackjack kuralları**.');
    await T.clear();
  },
};
