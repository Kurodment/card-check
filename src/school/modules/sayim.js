import { cards, rowPos, shuffled } from '../engine.js';
import { hiLo, fmtCount, randomCard } from '../../core/deck.js';

const ZONES = { 1: -1.7, 0: 0, '-1': 1.7 };
const ZONE_Z = -0.5;

export default {
  id: 'sayim',
  async run(L, T) {
    await L.say('Bu derste blackjack\'te kasayı yenmenin bilinen tek yasal yolunu öğreneceksin: **kart saymak**. Önce neden işe yaradığını anlayalım.');
    await L.say('Kumarhanede kartlar her elden sonra desteye geri **karıştırılmaz**. Oynanan kartlar kenardaki bir kutuya atılır ve birkaç deste bitene kadar oyun devam eder.');
    await L.say('Yani çıkan her kart, **kalan destede neler olduğunu değiştirir**. Az önce dört as çıktıysa, destede o kadar az as kalmıştır.');

    // Zengin / fakir deste görseli
    const big = cards('10♠ K♥ A♦ Q♣ J♠ 10♥ A♣ K♦');
    for (let i = 0; i < big.length; i++) await T.deal(big[i], { to: rowPos(8, i, 0.2, 0.7), duration: 0.22 });
    await L.say('Diyelim ki kalan destede böyle **büyük kartlar** (10, J, Q, K, A) çok. Bu senin işine yarar, çünkü:');
    await L.say('**Blackjack daha sık gelir** (as + 10) ve sana 3\'e 2 öder. **Double** yaptığında 10 gelme ihtimali artar. Krupiye 12–16 arasında kart çekmek zorunda kaldığında **daha sık patlar**.');
    await T.clear();
    const small = cards('2♠ 5♥ 3♦ 6♣ 4♠ 2♥ 5♣ 3♠');
    for (let i = 0; i < small.length; i++) await T.deal(small[i], { to: rowPos(8, i, 0.2, 0.7), duration: 0.22 });
    await L.say('Kalan destede **küçük kartlar** (2–6) çoksa durum tersine döner: krupiye patlamadan 17\'ye ulaşır, senin blackjack şansın düşer. Avantaj kasaya geçer.');
    await T.clear();
    await L.say('Kart saymanın amacı tek bir soruya cevap vermek: **Kalan destede büyük kart mı fazla, küçük kart mı?**');
    await L.say('Bunun için kartları ezberlemezsin. Aklında **tek bir sayı** tutarsın ve her kartla onu biraz değiştirirsin. En yaygın yöntemin adı **Hi-Lo** (yüksek-alçak).');

    // Üç grup
    const zoneTags = [
      T.tag(new T.THREE.Vector3(ZONES[1], 0, ZONE_Z), '+1', { cls: 'tag--zone is-plus', offset: [0, 0, -0.5], align: 'bottom' }),
      T.tag(new T.THREE.Vector3(ZONES[0], 0, ZONE_Z), '0', { cls: 'tag--zone', offset: [0, 0, -0.5], align: 'bottom' }),
      T.tag(new T.THREE.Vector3(ZONES[-1], 0, ZONE_Z), '−1', { cls: 'tag--zone is-minus', offset: [0, 0, -0.5], align: 'bottom' }),
    ];
    const piles = { 1: 0, 0: 0, '-1': 0 };
    const toZone = (v) => [ZONES[v] + (piles[v] % 4) * 0.12 - 0.18, undefined, ZONE_Z + Math.floor(piles[v]++ / 4) * 0.15];

    await L.say('Hi-Lo her kartı üç gruptan birine koyar. Masada üç alan açtım.');
    for (const c of cards('2♦ 4♣ 6♥')) await T.deal(c, { to: toZone(1), duration: 0.3 });
    await L.say('**2, 3, 4, 5, 6 → +1.** Küçük bir kart oyundan çıktı. Destede küçük kart azaldı, büyük kartların oranı arttı: senin için iyi, sayına **bir ekle**.');
    for (const c of cards('7♠ 8♦ 9♣')) await T.deal(c, { to: toZone(0), duration: 0.3 });
    await L.say('**7, 8, 9 → 0.** Bu kartlar ne sana ne krupiyeye belirgin bir avantaj sağlar. Görürsün, sayına dokunmazsın.');
    for (const c of cards('10♥ K♣ A♠')) await T.deal(c, { to: toZone(-1), duration: 0.3 });
    await L.say('**10, J, Q, K, A → −1.** Büyük bir kart oyundan çıktı, destede senin işine yarayan kartlardan biri eksildi. Sayından **bir çıkar**.');
    await L.say('Dikkat et: tek bir destede 20 tane +1 kart, 20 tane −1 kart vardır. Bütün desteyi sayarsan sonuç tam **0** çıkar. Kendini kontrol etmenin güzel bir yolu.');

    // Gruplama alıştırması
    await L.say('Şimdi sen ayır. Ortaya gelen her kartın grubunu seç. Acele etme; önce doğru, hız sonra gelir.');
    const drill = shuffled(cards('3♠ J♦ 8♥ 5♣ A♥ 9♦ 6♠ Q♣'));
    let firstTry = 0;
    for (const c of drill) {
      const m = await T.deal(c, { to: [0, undefined, 0.6], duration: 0.3 });
      const v = hiLo(c.rank);
      const ok = await askValue(L, c, v);
      if (ok) firstTry++;
      await T.move(m, toZone(v), 0.35);
    }
    await L.say(`${drill.length} karttan ${firstTry} tanesini ilk denemede bildin.${firstTry < drill.length ? ' Grupları ezberleyene kadar bu adımı tekrar etmekte fayda var; Antrenman masasındaki "Hızlı kart" modu tam bunun için.' : ' Harika.'}`);
    zoneTags.forEach((t) => t.remove());
    await T.clear();

    // Akan sayım
    await L.say('Şimdi asıl işe geçelim. Desteler yeni karıştırıldığında sayın **0**\'dan başlar.');
    await L.say('Masada bir kart açıldıkça, değerini sayına eklersin. Ulaştığın sayıya **akan sayım** denir (İngilizce "running count"). Birlikte yapalım.');
    const seq = cards('5♠ K♥ 3♦ 9♣ 2♥ A♦');
    let rc = 0;
    for (let i = 0; i < seq.length; i++) {
      const m = await T.deal(seq[i], { to: rowPos(6, i, 0.1, 0.8), duration: 0.35 });
      const v = hiLo(seq[i].rank);
      const before = rc;
      rc += v;
      T.tag(m, `<small>${fmtCount(v)}</small>${fmtCount(rc)}`, { cls: 'tag--count' });
      await L.say(`${seq[i].rank}${seq[i].suit} → **${fmtCount(v)}**. ${fmtCount(before)} ${v >= 0 ? '+' : '−'} ${Math.abs(v)} = sayım **${fmtCount(rc)}**.`);
    }
    await L.say('Kartın altındaki küçük sayı kartın değeri, büyük sayı o ana kadarki akan sayım. Son durum **+1**: destede büyük kartlar çok az da olsa fazla.');
    await T.clear();

    // İptal ettirme
    const pairA = await T.deal(cards('4♣')[0], { to: [-0.4, undefined, 0.2], duration: 0.3 });
    const pairB = await T.deal(cards('Q♦')[0], { to: [0.4, undefined, 0.2], duration: 0.3 });
    T.highlight(pairA);
    T.highlight(pairB);
    await L.say('Hız için bir hile: bir küçük kart (+1) ile bir büyük kart (−1) aynı anda masadaysa **birbirini götürür**. 4 ve kız = 0. Saymana gerek yok, atla.');
    await L.say('Gerçek masada kartlar hızlı açılır. Bu yüzden kartları tek tek değil, **çift çift** görüp iptal edenleri atlamayı alışkanlık haline getir.');
    await T.clear();

    // Sayım alıştırmaları
    for (let round = 1; round <= 2; round++) {
      const hand = Array.from({ length: 5 + round }, randomCard);
      for (let i = 0; i < hand.length; i++) await T.deal(hand[i], { to: rowPos(hand.length, i, 0.15, 0.78), duration: 0.3 });
      const right = hand.reduce((a, c) => a + hiLo(c.rank), 0);
      const opts = shuffled([...new Set([right, right + 1, right - 1, right + 2 * (Math.random() < 0.5 ? 1 : -1)])]).slice(0, 4);
      if (!opts.includes(right)) opts[0] = right;
      await L.ask(
        `Sıra sende (${round}/2). 0'dan başla, soldan sağa say. Akan sayım kaç?`,
        opts.sort((a, b) => a - b).map((n) => ({
          label: fmtCount(n),
          correct: n === right,
          why: n === right ? '' : 'Tutmadı. Her kartı +1, 0 ya da −1 diye geç, iptal eden çiftleri atla.',
        })),
      );
      T.cards.forEach((m) => T.tag(m, fmtCount(hiLo(m.userData.card.rank)), { cls: 'tag--count' }));
      await L.wait(1.2);
      await T.clear();
    }

    // Bahis
    await L.say('Bu sayı ne işe yarıyor? Kart saymanın bütün kazancı **bahis farkından** gelir.');
    await L.say('Önce bir kelime: **birim**. Masadaki en küçük bahsine 1 birim de. Örneğin en düşük bahis 10 ise, 1 birim = 10, 4 birim = 40.');
    const stackAt = (n, x) => { for (let i = 0; i < n; i++) T.add(T.chip(n > 2 ? 'red' : 'black', [x, i * 0.042, 0.2])); };
    stackAt(1, -1.2);
    T.tag(new T.THREE.Vector3(-1.2, 0, 0.2), 'sayım 0 ya da eksi: 1 birim', { cls: 'tag--label' });
    await L.say('Sayım **0 ya da eksiyken** kasa öndedir. **En küçük bahsi** (1 birim) koyarsın, ya da hiç oynamazsın.');
    stackAt(6, 1.2);
    T.tag(new T.THREE.Vector3(1.2, 0, 0.2), 'sayım yüksek: 6 birim', { cls: 'tag--label' });
    await L.say('Sayım **yükseldikçe** destede büyük kartlar birikmiştir ve avantaj sana geçer. Tam o zaman **bahsini büyütürsün**.');
    await L.say('Kısacası: kötü zamanlarda az kaybeder, iyi zamanlarda çok kazanırsın. Kart saymanın bütün sırrı bu.');
    await T.clear();

    // Gerçek sayım
    await L.say('Son bir ayrıntı kaldı. Kumarhaneler genelde **6 deste** kartı birlikte karıştırır ve **ayakkabı** denen bir kutudan dağıtır.');
    await L.say('Düşün: akan sayım +6. Bu "destede 6 tane fazladan büyük kart var" demek. Peki bu 6 kart nereye dağılmış?');
    const stacks = [];
    for (let i = 0; i < 6; i++) stacks.push(T.add(makeDeckStack(T, [-1.75 + i * 0.7, 0.1])));
    await L.say('Geriye **6 deste** kaldıysa, bu 6 fazla kart 6 desteye yayılmıştır: her destede sadece **1 tane** fazla. Etkisi zayıf.');
    stacks.slice(1).forEach((s) => T.scene.remove(s));
    await L.say('Ama geriye **1 deste** kaldıysa, 6 fazla kartın hepsi o tek destede. Her kart açılışında büyük kart gelme ihtimali çok daha yüksek. Etkisi çok güçlü.');
    await L.say('Bu yüzden akan sayımı **kalan deste sayısına bölersin**. Sonuca **gerçek sayım** denir. Bahsini ve kararlarını hep gerçek sayıma göre verirsin.');
    await L.say('Kalan desteyi nasıl bilirsin? Oynanan kartlar masadaki **ıskarta kutusunda** birikir. Kutudaki yığına bakıp kaç deste oynandığını tahmin eder, toplamdan çıkarırsın.');
    await T.clear();
    await L.ask('Akan sayım **+8**, geriye **2 deste** kaldı. Gerçek sayım kaç?', [
      { label: '+2', why: '8 ÷ 2 kaç eder?' },
      { label: '+4', correct: true, why: '8 ÷ 2 = 4. Destenin her bir parçasında 4 fazla büyük kart var gibi düşün.' },
      { label: '+16', why: 'Çarpma değil, bölme: sayıyı kalan desteye bölüyoruz.' },
    ]);
    await L.say('Temeli öğrendin. Akıcı hale gelmek için her gün birkaç dakika **Antrenman masasında** çalış. Ayrıntılar (bahis tablosu, sapmalar) **El kitabında**.');
    await L.say('Sayımın işe yaraması için her eli doğru oynaman şart. Bunu **4. Temel strateji** durağında öğreneceksin. Sonra hepsini **Sayarak oyna** masasında birleştir.');
  },
};

function makeDeckStack(T, [x, z]) {
  const { THREE } = T;
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.12, 0.7),
    [0, 1, 2, 3, 4, 5].map((i) => new THREE.MeshStandardMaterial({ color: i === 2 ? 0x5a1414 : 0xd8cfb8, roughness: 0.8 })),
  );
  m.position.set(x, 0.06, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}

async function askValue(L, card, v) {
  const order = [1, 0, -1];
  return L.ask(
    `${card.rank}${card.suit} hangi grupta?`,
    order.map((n) => ({
      label: fmtCount(n),
      correct: n === v,
      why: n === v ? '' : 'Hatırla: 2–6 → +1, 7–9 → 0, 10, resimli kartlar ve as → −1.',
    })),
    { quiet: true },
  );
}
