# Card Check

Kart saymayı ve blackjack/poker stratejilerini 3D bir masada öğreten açık kaynak site. Three.js + Vite ile yazıldı, sunucu gerektirmez.

## Şu an neler var

- **Ana sayfa:** 6 desteli ayakkabıdan canlı dağıtım ve anlık Hi-Lo sayımı (akan sayım, kalan deste, gerçek sayım).
- **Hi-Lo dersi:** kart değerleri, akan sayım, gerçek sayım, bahis aralığı, temel strateji tablosu (S17, DAS, geç teslim) ve en önemli sapmalar. Alıştırmalar ve gerçek sayım hesaplayıcısı içerir.
- **Antrenman masası** (3D):
  - *Deste sayımı:* ayarlanabilir hız, tek tek ya da ikişer kart, hata izi.
  - *Gerçek sayım:* ıskarta kutusundaki yüksekliğe bakıp kalan desteyi tahmin et.
  - *Hızlı kart:* 30 kartta tepki süresi ve doğruluk.
  - Rekorlar tarayıcıda (localStorage) saklanır.

## Yol haritası

- [ ] Temel strateji antrenörü (el el oynayıp geri bildirim alma)
- [ ] Sayımla birlikte tam blackjack simülasyonu
- [ ] Poker: başlangıç elleri, pozisyon, pot oranları, beklenen değer

## Geliştirme

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # dist/ klasörüne statik çıktı
```

`main` dalına yapılan her push, GitHub Actions ile GitHub Pages'e yayınlanır.

## Not

Bu proje eğitim amaçlıdır. Kart saymak kazanç garantisi vermez. Sürekli karıştırıcı makinelerde ve online RNG masalarında işe yaramaz. Kaybetmeyi göze alamayacağın parayla oynama.

## Lisans

MIT
