import { cards, rowPos, shuffled } from '../engine.js';
import { countOuts, ruleOfTwoFour } from '../../core/poker.js';

// Out alıştırması: [elin, masa, açıklama]
const OUT_DRILL = [
  ['8♠ 9♦', '10♣ J♥ 2♠', 'açık uçlu kent: iki ucundan da tamamlanır (7 ya da kız), her birinden 4 kart'],
  ['A♥ 5♥', 'K♥ 9♥ 2♣', 'floş umudu: 13 kupadan 4\'ü görünüyor, 9 kaldı'],
  ['9♣ 10♣', 'J♣ Q♦ 2♣', 'floş ve kent umudu birlikte: 9 sinek + kenti tamamlayan 6 sinek olmayan kart'],
  ['7♠ 8♦', '9♣ J♥ 2♦', 'ortası boş kent: sadece 10 tamamlar, 4 tane'],
  ['K♦ Q♦', 'J♠ 10♥ 3♦', 'açık uçlu kent: as ya da 9 tamamlar'],
];

export default {
  id: 'elokuma',
  async run(L, T) {
    await L.say('Pokerde rakibin kartlarını göremezsin. Ama **hiçbir şey bilmiyor** da değilsin: yaptığı her hamle, elinde ne olabileceğini daraltır. Buna **el okuma** denir.');

    // Aralık
    await L.say('Rakibin tek bir elini tahmin etmeye çalışma. Onun yerine **olabilecek bütün ellerin listesini** düşün. Bu listeye **aralık** denir.');
    const strong = cards('A♠ A♦ K♥ K♣ A♣ K♦ Q♠ Q♥');
    for (let i = 0; i < 8; i++) {
      const pairIdx = Math.floor(i / 2);
      await T.deal(strong[i], { to: [-1.65 + pairIdx * 1.1 + (i % 2) * 0.3, undefined, -0.3], duration: 0.15, faceUp: true });
    }
    T.tag(new T.THREE.Vector3(0, 0, -0.3), 'ERKEN YERDEN ARTIRAN', { cls: 'tag--label', offset: [0, 0, -0.62], align: 'bottom' });
    await L.say('Örnek: masanın **erken** yerinde oturan, sıkı oynayan biri bahsi büyük artırdı. Poker stratejisi dersini hatırla: erken yerden sadece güçlü eller oynanır. Aralığı büyük ihtimalle bunlar: büyük çiftler ve as-papaz.');
    await L.say('Aynı artırma **düğmedeki gevşek** bir oyuncudan gelseydi aralığı çok daha geniş olurdu: ardışık kartlar, küçük çiftler, hatta blöf.');
    await T.clear({ duration: 0.25 });

    const board = cards('A♣ K♦ 7♠');
    for (let i = 0; i < 3; i++) await T.deal(board[i], { to: rowPos(5, i, 0, 0.72), duration: 0.25 });
    await L.ask('Erken yerden artıran sıkı oyuncu, flop **as, papaz, 7** açılınca büyük bahis koydu. Elinde en büyük ihtimalle ne var?', [
      { label: 'As ya da papaz içeren güçlü bir el', correct: true, why: 'Aralığı zaten büyük çiftler ve as-papazdı. Bu flop o ellerin hepsine çok iyi oturdu.' },
      { label: 'Hiçbir şey, blöf yapıyor', why: 'Sıkı oyuncular az blöf yapar. Erken yerden artırdığı aralığa bu flop tam oturuyor; bahsine inanmak gerekir.' },
      { label: '7\'li zayıf bir çift', why: 'Sıkı biri erken yerden 7\'li zayıf bir elle artırmaz. Aralığında bu tür eller yok.' },
    ]);
    await T.clear({ duration: 0.25 });

    // Out tablosu
    await L.say('Şimdi kendi elimize dönelim. Poker stratejisi dersinde **out**\'u öğrendin: işine yarayacak kartlar. Bazı durumlar o kadar sık çıkar ki sayıları ezberlenir.');
    const table = [['Floş umudu', 9], ['Açık uçlu kent', 8], ['Floş + kent', 15], ['Ortası boş kent', 4], ['İki büyük kart', 6]];
    table.forEach(([name, outs], i) => {
      T.tag(new T.THREE.Vector3((i - 2) * 1.05, 0, -0.2), `${name}<br><b>${outs} out</b>`, { cls: 'tag--count' });
    });
    await L.say('**Floş umudu 9**, **açık uçlu kent 8**, ikisi birden **15**, **ortası boş kent 4**. Masadaki kartlardan büyük iki kartın varsa, çift yapmak için **6** out.');
    await L.say('Hatırla: flop\'tayken out × 4, turn\'dayken out × 2 kabaca şansını yüzde olarak verir. Floş umuduyla flop\'ta yaklaşık %36, turn\'de %18.');
    T.clearTags();

    // Alıştırma
    await L.say('Şimdi sen say. Elini ve masayı göstereceğim; kaç out\'un var?');
    let right = 0;
    for (const [hole, b, why] of shuffled(OUT_DRILL).slice(0, 3)) {
      const hc = cards(hole);
      const bc = cards(b);
      await T.deal(hc[0], { to: [-0.35, undefined, 0.95], duration: 0.25 });
      await T.deal(hc[1], { to: [0.35, undefined, 0.95], duration: 0.25 });
      for (let i = 0; i < bc.length; i++) await T.deal(bc[i], { to: rowPos(5, i, -0.1, 0.72), duration: 0.22 });
      const { outs } = countOuts(hc, bc);
      const opts = [...new Set([outs, outs + 4, Math.max(2, outs - 4), outs === 9 ? 8 : 9])].sort((x, y) => x - y);
      const ok = await L.ask('Kaç out\'un var?', opts.map((o) => ({
        label: `${o} out`,
        correct: o === outs,
        why: o === outs ? `${why}. Flop\'tayız: 4 kuralıyla şansın yaklaşık %${ruleOfTwoFour(outs, 2)}.` : 'Bu değil. Hangi kartlar elini kent ya da floşa çevirir, onları say; elinde ve masada görünenleri çıkar.',
      })));
      if (ok) right++;
      await T.clear({ duration: 0.25 });
    }
    await L.say(`3 sorudan ${right} tanesini ilk denemede bildin.`);

    // Gizli tuzak ve ileride kazanılacak para
    await L.say('İki ince nokta. Birincisi: her out gerçekten temiz değildir. Örneğin floş için beklediğin kart masada bir çift oluşturuyorsa, rakibine **ful** verebilir. Böyle şüpheli out\'ları yarım say.');
    await L.say('İkincisi: pot oranı sadece **şu anki** potu hesaba katar. Elini tamamlarsan rakibin sana **ileride daha fazla** ödeyebilir. Bu yüzden pot oranı biraz yetmese de, güçlü bir el yakalama şansın varsa ödemek bazen doğrudur. Ama bunu abartma: rakip her zaman ödemez.');
    await L.ask('Turn\'desin, floş umudun var (%18). Ödemen %22 istiyor. Rakibin her şeyi ödeyen, hiç çekilmeyen biri. Ne yaparsın?', [
      { label: 'Öde', correct: true, why: 'Şansın biraz eksik ama floşu yaparsan bu rakip river\'da da büyük ödeyecek. İleride kazanacağın para farkı kapatır.' },
      { label: 'Çekil', why: 'Normalde doğru olurdu. Ama her şeyi ödeyen bir rakibe karşı floşu yaparsan ileride çok kazanırsın; küçük eksiklik kapanır.' },
    ]);
    await L.say('Bu dersle poker tarafını tamamladın. **Pokerde oyna** masasında aralık düşünmeyi dene: her rakibin tipine (sıkı, gevşek, dengeli) bak ve hamlelerinden elini tahmin et.');
  },
};
