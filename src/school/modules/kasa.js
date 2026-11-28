import { makeBetStack } from '../../three/props.js';

// Normal dağılım: P(Z < z)
function phi(z) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}
/** Sabit bahisle, %edge avantajla n el oynayınca zararda bitirme ihtimali (%). El başı sapma ~1,15 bahis. */
export function lossChance(n, edge = 0.01, sd = 1.15) {
  const p = phi((-edge * Math.sqrt(n)) / sd) * 100;
  return p < 1 ? p.toFixed(1).replace('.', ',') : String(Math.round(p));
}

const stack = (T, amount, x, z) => (typeof document === 'undefined' ? null : T.add(makeBetStack(amount, [x, z])));

export default {
  id: 'kasa',
  async run(L, T) {
    await L.say('Kart saymak sana kasaya karşı küçük bir **avantaj** verir. Ama "küçük" kelimesinin altını çiz: iyi bir sayıcının avantajı yaklaşık **%1**.');
    await L.say('Yani her 100 liralık bahiste ortalama 1 lira kazanırsın. Ortalama, uzun vadede. Kısa vadede sonuçlar bir oraya bir buraya sallanır. Bu sallanmaya **dalgalanma** denir.');

    // Kısa vade vs uzun vade
    const rows = [[100, -1.6], [1000, -0.55], [10000, 0.5], [100000, 1.55]];
    for (const [n, x] of rows) {
      T.tag(new T.THREE.Vector3(x, 0, -0.3), `${n.toLocaleString('tr-TR')} el<br><b>%${lossChance(n)}</b>`, { cls: 'tag--count' });
    }
    await L.say(`Masada gördüğün sayılar: %1 avantajla, her elde aynı bahsi koyarak oynasan **zararda bitirme ihtimalin**. 100 el sonra yaklaşık %${lossChance(100)}: neredeyse yazı tura.`);
    await L.say(`1.000 el sonra hâlâ %${lossChance(1000)}. 10.000 elde %${lossChance(10000)}. Ancak 100.000 elde %${lossChance(100000)}'e düşer. Yani avantajın gerçekten görünmesi için **on binlerce el** oynamak gerekir.`);
    await L.ask('Bir akşam 200 el oynadın, sayımı hiç şaşırmadın ama zarardasın. Bu ne demek?', [
      { label: 'Normal; dalgalanma', correct: true, why: 'Birkaç yüz elde zararda olmak, avantajlı oyuncu için de çok olağan. Önemli olan doğru oynamaya devam etmek.' },
      { label: 'Sayma işe yaramıyor', why: 'Hayır. 200 elde sonucun yarıya yakın ihtimalle zarar olması beklenir. Avantaj ancak çok uzun vadede görünür.' },
      { label: 'Bahsi büyütmeliyim', why: 'Kaybı kovalamak en tehlikeli hatadır. Bahsini kasana ve sayıma göre belirle, son sonuca göre değil.' },
    ]);
    T.clearTags();

    // Avantaj ve gerçek sayım
    await L.say('Avantajın her elde aynı değil, **gerçek sayıma** bağlı. Kabaca hesap: kasa normal destede yaklaşık %0,5 önde. Gerçek sayımdaki her +1, avantajı yaklaşık **%0,5** senin tarafına çeker.');
    const tcs = [[0, -1.6], [1, -0.55], [3, 0.5], [5, 1.55]];
    for (const [tc, x] of tcs) {
      const edge = (tc - 1) * 0.5;
      T.tag(new T.THREE.Vector3(x, 0, -0.3), `sayım ${tc > 0 ? '+' : ''}${tc}<br><b>${edge > 0 ? '+' : edge < 0 ? '−' : ''}%${Math.abs(edge).toString().replace('.', ',')}</b>`, { cls: 'tag--count' });
    }
    await L.say('Sayım +1\'de denk sayılırsın. +3\'te yaklaşık %1, +5\'te %2 öndesin. Sayım düşükken **en az** bahsi, yüksekken **daha büyük** bahsi koymanın nedeni bu.');
    T.clearTags();

    // Birim ve kasa
    stack(T, 300, -1.2, 0.15);
    T.tag(new T.THREE.Vector3(-1.2, 0, 0.15), '1 BİRİM', { cls: 'tag--label', offset: [0, 0, 0.45] });
    for (let k = 0; k < 5; k++) stack(T, 1400, 0.35 + k * 0.38, 0.15);
    T.tag(new T.THREE.Vector3(1.1, 0, 0.15), 'KASA', { cls: 'tag--label', offset: [0, 0, 0.45] });
    await L.say('Bahisleri **birim** ile düşün. Birim, sayım düşükken koyduğun en küçük bahis. Sayım yükselince 2, 4, 6, 8 birim koyarsın.');
    await L.say('Dalgalanmaya dayanmak için **kasan** (bu iş için ayırdığın toplam para) yüzlerce birim olmalı. Sağlam bir kural: **birim, kasanın binde biri** olsun.');
    await L.ask('Kasan 5.000 lira. Birimin kaç lira olmalı?', [
      { label: '5 lira', correct: true, why: '5.000 ÷ 1.000 = 5. Sayım yüksekken 8 birim, yani 40 lira koyarsın. Kötü bir gecede bile kasan tükenmez.' },
      { label: '50 lira', why: 'Bu kasanın yüzde biri. 8 birimlik bahis 400 lira eder; birkaç kötü elde kasanın büyük kısmı gider.' },
      { label: '500 lira', why: 'Bu kasanın onda biri. Birkaç el kaybetmen her şeyi bitirir; avantajın görünmeye hiç fırsat bulamaz.' },
    ]);
    await L.say('Kasası küçük olan sayıcının en büyük düşmanı kumarhane değil, **iflas riskidir**: avantajı olsa bile, şanssız bir seride parası biter ve oyun orada kalır.');
    await T.clear();

    // Kurallar
    await L.say('Son olarak kasayı koruyan üç kural.');
    await L.say('**Bir:** Kasan, kaybetmeyi göze alabileceğin para olsun. Kira, fatura, birikim asla kasaya girmez.');
    await L.say('**İki:** Kaybı kovalama. "Geri almak için" bahsi büyütmek, avantajı sıfırlayan en yaygın hatadır. Bahsi sadece **gerçek sayım** belirler.');
    await L.say('**Üç:** Masaya bir oturum bütçesiyle otur ve bittiğinde kalk. Yorgunken sayım şaşar; şaşan sayım avantajı yok eder.');
    await L.ask('Üst üste 6 el kaybettin, gerçek sayım −1. Bir sonraki bahsin ne olmalı?', [
      { label: '1 birim', correct: true, why: 'Sayım düşük, yani avantaj kasada. Kaybettiğin eller bunu değiştirmez; en az bahsi koy.' },
      { label: '8 birim, geri almak için', why: 'Sayım −1 iken avantaj kasada. Büyük bahis kaybı kovalamaktır; uzun vadede en çok para bu hatada gider.' },
    ]);
    await L.say('Kumarın bir eğlence olmaktan çıktığını hissedersen dur ve yardım al. Bu sitenin amacı oyunun matematiğini öğretmek; kumarhaneye gitmeni teşvik etmek değil.');
  },
};
