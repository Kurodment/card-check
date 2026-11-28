import { cards, rowPos, shuffled } from '../engine.js';
import { labelTexture, PIXEL_FONT } from '../../three/cardTextures.js';

// Başlangıç eli alıştırması: [kartlar, oynanır mı, neden]
const HANDS = [
  ['A♠ A♦', true, 'İki as, Texas Hold\'em\'in en güçlü başlangıç eli. Her yerden oynanır, hatta artırılır.'],
  ['K♥ K♣', true, 'Papaz çifti, astan sonraki en güçlü el. Her zaman oyna.'],
  ['A♣ K♣', true, 'As-papaz aynı takım. Çok güçlü; hem büyük çift hem floş yapabilir.'],
  ['Q♦ Q♠', true, 'Kız çifti güçlü bir el. Oynanır.'],
  ['7♣ 2♦', false, '7-2 farklı takım, pokerin en kötü başlangıç eli. Ne kent ne floş yapabilir, çift yapsa bile küçük kalır. Çekil.'],
  ['K♠ 4♥', false, 'Papaz iyi görünür ama yanındaki 4 çok zayıf. Papaz çifti yapsan bile rakibin daha iyi yan kartı seni yener. Çekil.'],
  ['J♦ 3♣', false, 'Vale-üç farklı takım: birbirine bağlanmayan iki kart. Çekil.'],
  ['Q♣ 8♥', false, 'Kız-sekiz farklı takım. Çoğu zaman ikinci en iyi el olup para kaybettirir. Çekil.'],
];

function dealerButton(T, [x, z]) {
  const { THREE } = T;
  const tex = labelTexture((ctx, w, h) => {
    ctx.fillStyle = '#f2eee2';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111';
    ctx.font = `bold 150px ${PIXEL_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('D', w / 2, h / 2 + 8);
  }, 256, 256);
  const side = new THREE.MeshStandardMaterial({ color: 0xe8e2d2, roughness: 0.5 });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 32), [side, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }), side]);
  m.position.set(x, 0.026, z);
  m.castShadow = true;
  return m;
}

export default {
  id: 'pokerstrateji',
  async run(L, T) {
    await L.say('Pokerde tek bir eli şans kazanır, ama yüzlerce elin sonunda **iyi karar veren** kazanır. Bu derste kazanan oyuncuların kullandığı dört aracı öğreneceksin.');
    await L.say('Bunlar: hangi elleri oynayacağın, masadaki yerin, ödemeye değer mi hesabı ve blöf. Sırayla gidelim.');

    // 1. Başlangıç elleri
    await L.say('**Birinci araç: başlangıç elleri.** Eline gelen iki kartın çoğu kötüdür. İyi oyuncular ellerin **dörtte üçünden fazlasında hemen çekilir.**');
    await L.say('Yeni başlayanların en büyük hatası her eli oynamaktır. Kötü elle oyuna girersen, çoğu zaman ikinci en iyi eli yapar ve en çok parayı orada kaybedersin.');
    const strong = cards('A♠ A♦ K♥ K♦ A♣ K♣ Q♦ Q♠');
    for (let i = 0; i < 8; i++) {
      const pair = Math.floor(i / 2);
      await T.deal(strong[i], { to: [-1.65 + pair * 1.1 + (i % 2) * 0.3, undefined, 0.1], duration: 0.2 });
    }
    T.tag(new T.THREE.Vector3(0, 0, 0.1), 'GÜÇLÜ ELLER', { offset: [0, 0, 0.6], cls: 'tag--label' });
    await L.say('En güçlü başlangıç elleri bunlar: **büyük çiftler** (as, papaz, kız çifti) ve **as-papaz**. Bunlarla oyna, hatta bahsi artır.');
    await T.clear({ duration: 0.25 });

    const mid = cards('8♥ 9♥ 5♣ 5♦ A♠ 6♠');
    for (let i = 0; i < 6; i++) {
      const pair = Math.floor(i / 2);
      await T.deal(mid[i], { to: [-1.1 + pair * 1.1 + (i % 2) * 0.3, undefined, 0.1], duration: 0.2 });
    }
    T.tag(new T.THREE.Vector3(-1.1 + 0.15, 0, 0.1), 'ARDIŞIK, AYNI TAKIM', { offset: [0, 0, 0.6], cls: 'tag--small' });
    T.tag(new T.THREE.Vector3(0.15, 0, 0.1), 'KÜÇÜK ÇİFT', { offset: [0, 0, 0.6], cls: 'tag--small' });
    T.tag(new T.THREE.Vector3(1.1 + 0.15, 0, 0.1), 'AS VE AYNI TAKIM', { offset: [0, 0, 0.6], cls: 'tag--small' });
    await L.say('Bunlar **bazen** oynanır: art arda iki kart aynı takımdan (kent ya da floş umudu), küçük çiftler (üçlü yapma umudu) ve yanında aynı takımdan küçük bir kart olan as.');
    await L.say('Bu eller tek başına zayıftır; ortak kartlar tutarsa büyük el olurlar. O yüzden onları **ucuza** ve **iyi bir yerden** oynarsın. Yer meselesine birazdan geleceğiz.');
    await L.say('Bir ipucu: iki kartın **aynı takımdan** olması eli biraz güçlendirir, çünkü floş yapma şansı verir. Kartların **birbirine yakın** olması da kent şansı verir.');
    await T.clear({ duration: 0.25 });

    await L.say('Şimdi sen karar ver. Eline iki kart gelecek: **oynar mısın, çekilir misin?**');
    const picks = [...shuffled(HANDS.filter((h) => h[1])).slice(0, 2), ...shuffled(HANDS.filter((h) => !h[1])).slice(0, 2)];
    for (const [hand, play, why] of shuffled(picks)) {
      const hc = cards(hand);
      await T.deal(hc[0], { to: [-0.35, undefined, 0.6], duration: 0.3 });
      await T.deal(hc[1], { to: [0.35, undefined, 0.6], duration: 0.3 });
      await L.ask('Bu eli oynar mısın?', [
        { label: 'Oynarım', correct: play, why },
        { label: 'Çekilirim', correct: !play, why },
      ]);
      await T.clear({ duration: 0.25 });
    }

    // 2. Pozisyon
    await L.say('**İkinci araç: pozisyon**, yani masadaki yerin. Pokerde herkes sırayla konuşur ve **en son konuşan** büyük avantaja sahiptir.');
    const seats = ['KÜÇÜK<br>KÖR', 'BÜYÜK<br>KÖR', 'ERKEN', 'ORTA', 'GEÇ', 'DÜĞME'];
    const sx = (i) => -1.9 + i * 0.76;
    const backs = cards('2♠ 2♠ 2♠ 2♠ 2♠ 2♠');
    for (let i = 0; i < 6; i++) {
      const m = await T.deal(backs[i], { to: [sx(i), undefined, -0.35], duration: 0.2, faceUp: false });
      T.tag(m, seats[i], { offset: [0, 0, 0.55], cls: 'tag--small' });
    }
    if (typeof document !== 'undefined') T.add(dealerButton(T, [sx(5), 0.25]));
    await L.say('Masada beyaz bir **düğme** dolaşır; üstünde D harfi yazar. Düğmenin önündeki oyuncu o elin **en iyi yerinde** oturur. Düğme her elde bir kişi sola kayar, yani bu yer herkese sırayla gelir.');
    await L.say('Flop\'tan sonra her bahis turunda **düğme en son konuşur.** Diğerlerinin pas mı geçtiğini, bahis mi koyduğunu görerek karar verir. Rakiplerin hakkında daha çok bilgiyle oynar.');
    await L.say('**Erken** yerdekiler ilk konuşur; arkalarındaki herkesin ne yapacağını bilmezler. Bu yüzden kural basit: **erken yerde sadece güçlü elleri oyna, geç yerde ve düğmede daha fazla el oynayabilirsin.**');
    await L.ask('Kalp sekiz-dokuz elin var ve **erken** yerdesin. Ne yaparsın?', [
      { label: 'Çekilirim', correct: true, why: 'Bu el ancak ucuza ve iyi bir yerden oynanır. Erken yerde arkandaki herkes bahsi artırabilir; zayıf bir elle pahalı bir ele girersin.' },
      { label: 'Oynarım', why: 'Erken yerde bu el çok zayıf kalır. Arkanda konuşacak beş kişi var; biri artırırsa ya parayı bırakır ya da kötü bir ele para koyarsın.' },
    ]);
    await L.ask('Aynı el, ama bu sefer **düğmedesin** ve kimse bahsi artırmadı. Ne yaparsın?', [
      { label: 'Oynarım', correct: true, why: 'Düğmede her turda son sen konuşursun ve önündekiler zayıf görünüyor. Ardışık aynı takım kartlar için ideal yer.' },
      { label: 'Çekilirim', why: 'Burası bu el için en iyi yer: son sen konuşacaksın ve kimse güç göstermedi. Oynamak doğru.' },
    ]);
    await T.clear({ duration: 0.3 });

    // 3. Pot oranı
    await L.say('**Üçüncü araç: pot oranı.** Bu, "bu parayı ödemeye değer mi" sorusunun matematiksel cevabıdır. Korkma, sadece iki adım var.');
    const mine = cards('A♥ 5♥');
    await T.deal(mine[0], { to: [-0.35, undefined, 0.95], duration: 0.3 });
    await T.deal(mine[1], { to: [0.35, undefined, 0.95], duration: 0.3 });
    T.tag(new T.THREE.Vector3(0, 0, 0.95), 'SENİN KARTLARIN', { offset: [0, 0, 0.55], cls: 'tag--label' });
    const board = cards('K♥ 9♥ 2♣ 7♠');
    const bx = (i) => [rowPos(5, i, 0, 0.72)[0], undefined, -0.05];
    const bm = [];
    for (let i = 0; i < 4; i++) bm.push(await T.deal(board[i], { to: bx(i), duration: 0.3 }));
    await L.say('Durum şu: turn açıldı, bir kart kaldı. Elinde iki kupa var, ortada da iki kupa. Toplam **dört kupa**. River\'da bir kupa daha gelirse **floş** yaparsın. Şu an elin bir şey değil.');
    T.cards.forEach((m) => m.userData.card.suit === '♥' && T.highlight(m));

    await L.say('**Adım 1: Kaç kart işine yarar?** Destede 13 kupa var. 4\'ü masada ve elinde, yani **9 kupa** kaldı. İşine yarayan bu kartlara **out** denir.');
    await L.say('Kısa yol: out sayısını **2 ile çarp**, bir sonraki kartta tutturma şansını yaklaşık yüzde olarak bulursun. 9 çarpı 2: yaklaşık **%18**. Flop\'tayken önünde iki kart varsa 4 ile çarparsın.');

    const potPos = [0, -0.75];
    for (let i = 0; i < 5; i++) T.add(T.chip('black', [-0.2, i * 0.042, potPos[1]]));
    for (let i = 0; i < 5; i++) T.add(T.chip('black', [0.2, i * 0.042, potPos[1]]));
    T.tag(new T.THREE.Vector3(0, 0, potPos[1]), 'POT 100', { offset: [0, 0, -0.35], cls: 'tag--label', align: 'bottom' });
    for (let i = 0; i < 2; i++) T.add(T.chip('red', [0.75, i * 0.042, -0.45]));
    T.tag(new T.THREE.Vector3(0.75, 0, -0.45), 'BAHİS 20', { offset: [0, 0, -0.3], cls: 'tag--small', align: 'bottom' });
    await L.say('**Adım 2: Ne kadar ödüyorsun, ne kadar kazanabilirsin?** Potta 100 var. Rakip 20 bahis koydu. Oyunda kalmak için 20 ödemen gerek.');
    await L.say('Ödeyeceğin parayı, sonunda ortada olacak toplam paraya böl: 20 bölü 140 eder (pot 100 + rakibin 20 + senin 20). Bu yaklaşık **%14**. Yani bu ödeme ancak en az %14 şansın varsa kârlı.');
    await L.ask('Senin şansın yaklaşık %18, ödemenin gerektirdiği şans %14. Ne yaparsın?', [
      { label: 'Öderim (call)', correct: true, why: 'Şansın, ödemenin istediğinden yüksek. Bu kararı yüz kere verirsen uzun vadede kâr edersin; tek seferde kaybetsen bile.' },
      { label: 'Çekilirim', why: 'Şansın %18, ödemenin gerektirdiği %14. Şans daha yüksek olduğu için ödemek uzun vadede kâr getirir.' },
    ]);
    await L.say('Peki rakip 20 yerine **100** koysaydı? O zaman 100 bölü 300, yani yaklaşık **%33** şans gerekirdi. Senin %18\'in yetmez; doğrusu çekilmek olurdu.');
    await L.say('Kural: **şansın, ödemenin istediğinden büyükse öde; küçükse çekil.** Bu hesap seni tek bir elde korumaz ama yüzlerce elde kazandırır.');
    await T.clear({ duration: 0.3 });

    // 4. Blöf
    await L.say('**Dördüncü araç: blöf.** Blöf, kötü elle bahis koyup rakibini çekilmeye zorlamaktır. Filmlerde çok görürsün ama gerçekte **az ve seçerek** yapılır.');
    await L.say('Blöf şu durumlarda mantıklıdır: karşında **bir ya da iki** rakip varsa, masadaki kartlar korkutucuysa (örneğin ortada üç kupa varsa) ve bahsin hikâyesi tutarlıysa. Yani en başından güçlü el varmış gibi oynadıysan.');
    await L.say('Her ele ödeme yapan, hiç çekilmeyen birine **asla blöf yapma.** Onu yenmenin yolu, iyi elin olduğunda bahsi büyütmektir.');
    await L.ask('Karşında üç rakip var ve hepsi her ele ödüyor. Elin zayıf. Blöf yapar mısın?', [
      { label: 'Hayır, çekilirim', correct: true, why: 'Blöf, rakip çekilebiliyorsa işe yarar. Üç rakip ve hepsi her şeyi ödüyorsa, en az biri ödeyecek ve paranı kaybedeceksin.' },
      { label: 'Evet, büyük bahis koyarım', why: 'Hiç çekilmeyen rakiplere karşı blöf sadece para kaybettirir. Üç kişiden en az biri ödeyecektir.' },
    ]);

    await L.say('Özetleyelim: **az ama güçlü el oyna, geç yerde daha rahat ol, ödemeden önce şansını hesapla, blöfü seçerek yap.** Bu dört kural seni masadaki çoğu oyuncunun önüne geçirir.');
  },
};
