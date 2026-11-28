# Card Check

[![Siteyi aç](https://img.shields.io/badge/%E2%96%B6%20Siteyi%20a%C3%A7-kurodment.github.io%2Fcard--check-8e1c1c?style=for-the-badge)](https://kurodment.github.io/card-check/)

**Canlı site:** https://kurodment.github.io/card-check/

Kart saymayı ve blackjack/poker stratejilerini 3D bir masada öğreten açık kaynak site. Three.js + Vite ile yazıldı, sunucu gerektirmez.

| Masa: her eşya bir ders | Ders: krupiye anlatır, sen karar verirsin | Poker masası: botlara karşı |
|---|---|---|
| ![Lambanın altında, üstünde on ders eşyası olan masa](docs/img/masa.jpg) | ![Sapmalar dersi: sigorta sorusu ve gerçek sayım etiketi](docs/img/ders.jpg) | ![Poker masası: oyuncunun iki kartı, etrafında rakipler](docs/img/poker.jpg) |

**Telefona kurulabilir:** Site bir uygulama gibi ana ekrana eklenebilir (tarayıcı menüsünde "Ana ekrana ekle"). Bir kez açıldıktan sonra internetsiz de çalışır; krupiyenin ses kayıtları çalındıkça cihaza kaydedilir.

## Şu an neler var

Site loş, tek lambalı bir kulüp odasında geçer: düşük çözünürlüklü, grenli, piksel efektli bir 3D masa. Masadaki her eşya bir derstir ve hiç kart tutmamış biri için yazılmıştır. Krupiye anlatır; sen kartları tıklayarak ve seçim yaparak ilerlersin.

| # | Masadaki eşya | Ders |
|---|---|---|
| 1 | Deste | Kartları tanı: takımlar, sayılar, resimli kartlar, köşeyi okumak |
| 2 | As + papaz ve fişler | Blackjack kuralları: değerler, yumuşak el, kart çek/dur, double, split, 3 alıştırma eli |
| 3 | Kara tahta | Kart sayma: Hi-Lo grupları, akan sayım, bahis, gerçek sayım |
| 4 | Strateji kâğıdı | Temel strateji: krupiyenin zayıf/güçlü kartları, beş kural, 8 ellik test |
| 5 | Renkli fişler | Poker temelleri: Texas Hold'em akışı, 10 el sıralaması |
| 6 | As-beş kupa ve fişler | Poker stratejisi: başlangıç elleri, pozisyon, out ve pot oranı, blöf |
| 7 | As ve "+3" tahtası | Sapmalar: sigorta, 16/15 krupiye 10, 10'ları bölmek, 12'ler, double sapmaları, 6 soruluk alıştırma |
| 8 | Fiş kuleleri | Kasa ve risk: dalgalanma, sayıma göre avantaj, birim seçimi, kaybı kovalamamak |
| 9 | Iskarta tablası | Masada sayma: yasal durum, çift iptali, tam tur sayımı, arkadan sayma, doğal görünmek |
| 10 | Kapalı kartlar ve "?" | El okuma ve olasılık: aralık, out tablosu, şüpheli out'lar, ileride kazanılacak para |

Ayrıca:
- **Antrenman ve ilerleme:** deste sayımı, gerçek sayım, hızlı kart, günlük karışık set (gün serisi), sapma kararı, deste tahmini ve poker oranları. Yanlış yapılan durumlar daha sık sorulur. İlerleme sayfasında grafikler, 11 rozet ve masa istatistikleri var.
- **Poker masası:** Texas Hold'em, 3–5 bota karşı (sıkı, gevşek, dengeli). Yan potlar dahil tam kurallar. Koç her kararda başlangıç elini, yerini, out sayısını ve pot oranını hesaba katar; hesap paneli gereken şansı ve tahmini şansını gösterir.
- **Blackjack masası:** 6 desteli ayakkabı ve %75 penetrasyon. Bahis, kart çek/dur/double/böl ve sigorta var. Sayım paneli açılıp kapatılabiliyor. Koç her kararı temel stratejiye (isteğe bağlı olarak Hi-Lo sapmalarına) göre değerlendiriyor ve sayıma göre bahis öneriyor. İstenirse her 5 elde bir sayım sorusu geliyor.
- **Antrenman masası:** deste sayımı, ıskarta kutusundan gerçek sayım tahmini, hızlı kart refleksi.
- **El kitabı:** Hi-Lo'nun yazılı hali, tam strateji tablosu ve sapmalar.
- **Ses efektleri:** kart kayması, çevirme, toplama, fiş tıkırtısı, doğru/yanlış sesleri, lamba vızıltısı ve titreme çıtırtısı, oda uğultusu. Hepsi Web Audio ile anlık üretilir (`src/core/sfx.js`), dosya yok.
- **Sesli anlatım:** her konuşma kutusu ElevenLabs ile tek parça, önceki ve sonraki kutunun bağlamıyla kayıtlı; ton baştan sona sabit (`public/voice/`, ses: Adilcan). Duruma göre değişen metinler tarayıcının Türkçe sesiyle okunur. Derste M tuşu sesi açıp kapatır.
- **Ayarlar:** piksel efekti ve boyutu, gren, lamba titremesi, animasyon ve yazı hızı, yazı boyutu, blackjack masası (deste, penetrasyon, kasa, koç, sapmalar, sayım sorusu) ve veri sıfırlama. Yeni bir ayar eklemek için `src/pages/settings.js` içindeki şemaya bir satır eklemek yeterli.
- İlerleme, rekorlar ve ayarlar tarayıcıda (localStorage) saklanır.

## Yol haritası

Ayrıntılı plan: [docs/YOL-HARITASI.md](docs/YOL-HARITASI.md)

- [x] Sayımla birlikte tam blackjack masası
- [x] Poker dersleri ve botlara karşı poker masası
- [x] Ses efektleri ve sesli anlatım
- [x] Sapmalar, kasa yönetimi, kumarhane pratiği ve el okuma dersleri
- [x] Günlük antrenman, rozetler, ilerleme sayfası

## Geliştirme

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # dist/ klasörüne statik çıktı
npm test         # Vitest: kurallar, poker motoru, dersler
```

### Sesli anlatım kayıtları

Yeni ders cümlesi ekledikten sonra:

```bash
npm run voice:check   # kaç cümle eksik, kaç kredi tutar
npm run voice         # sadece eksik cümleleri seslendirir
```

API anahtarı `.env.local` dosyasında durur (`ELEVENLABS_API_KEY=...`); bu dosya git'e eklenmez.

`main` dalına yapılan her push, GitHub Actions ile GitHub Pages'e yayınlanır.

## Katkı

Hata bulduysan ya da bir fikrin varsa [issue aç](https://github.com/Kurodment/card-check/issues). Kod katkısı için:

1. Depoyu çatalla (fork), `npm install` ve `npm run dev` ile çalıştır.
2. Değişikliğini yap. Sitedeki bütün metinler **Türkçe** ve hiç kart tutmamış birinin anlayacağı dilde olmalı.
3. `npm test` ve `npm run build` geçsin. Kural ya da motor değişikliği yaptıysan `tests/` altına test ekle.
4. Yeni bir ders eklemek için: `src/school/modules/` altına bir modül yaz, `src/school/stations.js`'e durağı, `src/school/hub.js`'e masadaki eşyasını, `src/pages/school.js`'e yükleyicisini ekle. `npm run voice:check` hangi cümlelerin seslendirilmesi gerektiğini gösterir.
5. Görsel tarz özgün kalmalı: başka bir oyundan ya da gerçek bir markadan karakter, logo, desen veya ses kopyalama.

Ayrıntılı plan ve neyin bittiği: [docs/YOL-HARITASI.md](docs/YOL-HARITASI.md)

## Not

Bu proje eğitim amaçlıdır. Kart saymak kazanç garantisi vermez. Sürekli karıştırıcı makinelerde ve online RNG masalarında işe yaramaz. Kaybetmeyi göze alamayacağın parayla oynama.

## Lisans

MIT
