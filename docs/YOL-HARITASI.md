# Card Check: yol haritası

Bu belge, sitenin kendi tarzında (karanlık kulüp odası, pikselli 3D, sesli krupiye) en iyi haline gelmesi için yapılacakları sıralar. Her aşamanın sonunda **bitti sayılma ölçütü** var. Aşamalar sırayla yapılır; bir aşama bitmeden sonrakine geçilmez.

## Şu anki durum

- 6 ders durağı: Kartları tanı, Blackjack kuralları, Kart sayma, Temel strateji, Poker temelleri, Poker stratejisi.
- Blackjack masası (6 deste, sayım paneli, koç, sapmalar, bahis önerisi), antrenman masası, El kitabı, Ayarlar.
- Sesli anlatım (ElevenLabs, ses: Adilcan) ve tarayıcı sesi yedeği, Web Audio ile ses efektleri ve ortam sesi.
- Derslerde kaldığın yerden devam etme, ders ilerlemesi (✓).
- **Aşama 1 bitti (28 Kasım):** 390×844 ve 768×1024'te bütün sayfalar yana taşmadan çalışıyor; masa dar ekranda 2 sütun, ders kamerası ekran oranına göre geri çekiliyor (sis ve lamba buna göre ayarlı). İlk yükleme 209 kB (gzip), Three.js ayrı dosyada, dersler açılınca yükleniyor. Telefonda kart dokuları %75 çözünürlükte. Kart seçtiren sorular klavyeyle/düğmeyle de cevaplanabiliyor. Vitest ile 28 test; GitHub Actions yayından önce testleri çalıştırıyor.
- **Aşama 2 bitti (28 Kasım):** `poker.html`: Texas Hold'em, 3–5 bot (sıkı / gevşek / dengeli), yan potlar, düğme ve körler. El değerlendirici, botlar ve pot dağıtımı `src/core/poker.js` içinde, tarayıcısız test ediliyor (50 ellik otomatik oyun ve all-in testleri, toplam fiş her elde korunuyor). Koç ve hesap paneli Poker stratejisi dersindeki kuralları kullanıyor. Ana masada "Pokerde oyna" eşyası, menüde Poker masası, Ayarlar'da Poker bölümü.
- **Aşama 3 bitti (28 Kasım):** 4 yeni ders (7 Sapmalar, 8 Kasa ve risk, 9 Masada sayma, 10 El okuma ve olasılık). Masada 10 durak: genişte iki sıra, telefonda 2 × 5. Testler ve tarayıcıda baştan sona otomatik koşu hatasız.
- Ses: masa konuşmaları, 1, 2, 3, 5. dersler ve oyun masaları yeni sesle (Adilcan). Kalanlar kredi takviminde.
- **Aşama 4 bitti (28 Kasım):** Antrenmanda 4 yeni mod (Günlük 12 soru ve gün serisi, Sapma, Deste tahmini, Poker oranları). Yanlış yapılan durumlar ağırlıklı olarak tekrar sorulur. Yeni İlerleme sayfası: özet, dersler, 11 rozet, mod başına doğruluk grafiği, zorlanılan durumlar, masa ve rekor istatistikleri. Kazanılan rozetler köşede bildirim olarak çıkar ve ana masanın ön kenarında altın madalyon olarak durur. Veriler `cardcheck.train.v1`'de; Ayarlar'dan silinebilir.
- **Aşama 5 bitti (28 Kasım):** Yüzü görünmeyen krupiyenin kolları ve elleri (kart dağıtırken uzanır), lamba ışığında toz, tüten kül tablası, viski bardağı, gerçek saati gösteren duvar saati (`src/three/room.js`). Giriş ekranında lamba titreyerek yanar. Blackjack, ful ve üstü eller ve büyük kazançlarda kısa kamera vurgusu; kazançta fiş yağmuru, kayıpta boğuk vuruş; krupiye sesine hafif oda yankısı. Ayarlar'da: Oda ayrıntıları, Kamera vurguları, Oda yankısı. Masaüstünde ölçülen kare hızı ~240 fps; gerçek bir orta seviye telefonda ölçülemedi (bu ortamda cihaz yok), yavaş cihazda Oda ayrıntıları ve Piksel efekti kapatılabilir.
- **Aşama 6 (28 Kasım):** Site telefona kurulabilir ve bir kez açıldıktan sonra internetsiz çalışır (manifest, simgeler, service worker; denendi: sunucu kapalıyken sayfa açıldı). Bütün sayfalarda Open Graph etiketleri ve paylaşım görseli, `robots.txt`, site haritası. Üst menü derleme sırasında HTML'e yazılıyor, VT323 için ölçüleri uydurulmuş yedek yazı tipi var: sayfa açılırken kayma yok. Lighthouse (masaüstü, 7 sayfa): performans 92–96, erişilebilirlik 100, en iyi uygulamalar 100, SEO 100. Telefon ölçümünde 3D sayfaların performansı ~60 (başsız tarayıcıda ekran kartı olmadan yazılımla çizim + 4 kat yavaşlatılmış işlemci); 3D olmayan sayfalar etkilenmiyor. Son tur: 7 sayfa × 2 mobil boyut taşmasız ve hatasız, 10 dersin hepsi tarayıcıda baştan sona otomatik oynandı, 65 test geçiyor.
- **Bütün aşamalar bitti.** Ses: masa konuşmaları, 1, 2, 3, 5. dersler ve oyun masaları Adilcan sesiyle; diğer dersler kullanıcının kararıyla eski kayıtlar ve tarayıcı sesiyle.

## Değişmez kurallar

1. Arayüz ve bütün metinler Türkçe. Hiç kart tutmamış birinin anlayacağı dil.
2. Tarz: Buckshot Roulette havası ama **tamamen özgün**. O oyundan karakter, model, ses ya da görsel kopyalanmaz. Gerçek markaların (Bicycle vb.) logosu ve tescilli desenleri kullanılmaz.
3. Yeni ders metni eklenince `npm run voice:check`, kredi varsa `npm run voice`. Bir ders yarı yeni, yarı eski sesle bırakılmaz (betik bunu zaten engelliyor).
4. `.env.local` (API anahtarı) asla commit edilmez.
5. Testler hafif tutulur: build + bir JS kontrolü + az sayıda küçük ekran görüntüsü.
6. GitHub'a her aşamanın sonunda (ya da birkaç geliştirmede bir) push edilir. Hesap: Kurodment.

---

## Aşama 1: Sağlam zemin

Amaç: yeni şey eklemeden önce var olanın her cihazda düzgün ve hızlı çalışması.

- [x] **Telefon ve tablet:** 390×844 ve 768×1024 boyutlarında bütün sayfaları gez. Masa yerleşimi, etiketler, diyalog kutusu, blackjack düğmeleri, ayarlar formu üst üste binmemeli. Dokunmatikte kart seçme (`L.pick`) çalışmalı.
- [x] **Paket boyutu:** `table` paketi 766 kB. Three.js'i ayrı bir parçaya böl, ders modüllerini sadece açılınca yükle (dinamik `import()`), kart dokularını ilk kullanımda üret. Hedef: ilk yükleme 300 kB altı (gzip).
- [x] **Bellek:** 52 kart dokusu 512 px. Telefonda dokuları 384 px'e düşür (`devicePixelRatio` ve ekran genişliğine göre).
- [x] **Erişilebilirlik:** bütün düğmelere klavyeyle ulaşılabilmeli, odak görünmeli, `prefers-reduced-motion` saygı görmeli (zaten kısmen var; denetle).
- [x] **Otomatik test:** Vitest ekle. `handTotal`, `bestAction`, `deviation`, `betUnits`, Hi-Lo değerleri ve ders motorunun ileri sarma (resume) mantığı için birim testleri. GitHub Actions deploy'dan önce testleri çalıştırsın.

**Bitti sayılma:** iki mobil boyutta ekran görüntüsünde çakışma yok, `npm test` yeşil, ilk yükleme hedefin altında, konsolda hata yok.

## Aşama 2: Botlara karşı poker masası

Amaç: poker derslerinde öğrenileni oynayarak pekiştirmek, tıpkı blackjack masası gibi.

- [x] Yeni sayfa `poker.html`: Texas Hold'em, oyuncu + 3–5 bot, körler, düğme her elde kayar.
- [x] **El değerlendirici** (`src/core/poker.js`): 7 karttan en iyi 5 kart, eşitlikte yan kartlar. Kapsamlı birim testleri.
- [x] **Botlar:** üç kişilik tipi: sıkı (az el, çok artırır), gevşek (her ele girer), dengeli. Kararlar başlangıç eli grubu + pozisyon + pot oranı + biraz rastgelelikle. Botlar hile yapmaz (kartlarını bilmez).
- [x] **Koç:** Poker stratejisi dersindeki kurallarla her kararda ipucu verir: "Bu el erken yerde çekilir", "Out sayın 9, şansın %18, ödemen %14 istiyor: öde".
- [x] **Panel:** pot, ödenecek miktar, gereken şans yüzdesi, out sayısı (isteğe bağlı açılır).
- [x] Fişler 3D masada, kartlar aynı kumarhane kartları, sesler mevcut `sfx` ile.
- [x] Masadaki hub'a "Pokerde oyna" eşyası (blackjack'teki ayakkabı gibi bir nesne) ve gezinme menüsüne bağlantı.
- [x] Ayarlar'a poker bölümü: bot sayısı, başlangıç parası, koç açık/kapalı.

**Bitti sayılma:** 50 el boyunca otomatik oynatmada hata yok, para toplamı her elde korunuyor, el değerlendirici testleri yeşil, koç ipuçları dersle tutarlı.

## Aşama 3: Daha derin dersler

Amaç: "kartları tanı"dan "kumarhanede sayabilen oyuncuya" giden yolu tamamlamak.

Yeni duraklar (her biri mevcut ders motoruyla, 3D masada, soru-cevaplı):

1. [x] **Sapmalar:** Illustrious 18'in en önemli 6–8 tanesi (sigorta, 16'ya karşı 10, 15'e karşı 10, 10'larla bölme, 12'ye karşı 3/2...). Masada gerçek sayımla örnek, sonra alıştırma.
2. [x] **Kasa yönetimi ve risk:** bahis aralığı, kasa büyüklüğü, iflas riski, neden kısa vadede kaybedilebileceği. Basit grafik (3D masada fiş yığınlarıyla).
3. [x] **Kumarhanede sayma pratiği:** göze batmamak, masaya ne zaman girip çıkılır (wonging), dikkat dağınıklığında sayımı tutmak. Yasal uyarı: sayma yasaldır ama kumarhane oyuncuyu masadan kaldırabilir.
4. [x] **Poker: el okuma ve olasılık tablosu:** rakibin el aralığını daraltma, yaygın out sayıları (floş 9, açık uçlu kent 8, gutshot 4), 2 ve 4 kuralının tablosu.

Her ders için seslendirme (kredi kuralına uyarak) ve hub'da yeni eşya.

**Bitti sayılma:** 4 yeni ders otomatik koşuda hatasız biter, ses kayıtları (kredi varsa) tamam, hub'da yerleşim çakışmasız.

## Aşama 4: Antrenmanı oyunlaştırma

- [x] **Günlük antrenman:** her gün 5 dakikalık karışık set (sayım hızı, gerçek sayım, sapma kararı, poker oran sorusu). Seri (kaç gün üst üste) sayacı.
- [x] **Tekrar sistemi:** yanlış yapılan sorular (ör. "16'ya karşı 10") daha sık sorulur.
- [x] **Yeni antrenman modları:** sapma kararı alıştırması, çift kart sayma (iki kart birden), ıskarta tablasından kalan deste tahmini, poker out sayma.
- [x] **İstatistik sayfası:** her mod için en iyi süre, doğruluk, gelişim grafiği (Canvas, sitenin pikselli tarzında).
- [x] **Rozetler:** "İlk 6 deste hatasız", "100 el temel strateji %95" gibi, masada küçük 3D madalyonlar olarak.

**Bitti sayılma:** veriler localStorage'da, Ayarlar'daki "verileri sıfırla" bunları da siliyor, mobilde de kullanılabilir.

## Aşama 5: Atmosfer ve cila

Amaç: odanın daha canlı, daha "yaşayan" hissettirmesi (özgün tasarımla).

- [x] **Krupiye:** yüzü görünmeyen, sadece elleri ve kolları görünen özgün bir krupiye. Kart dağıtırken eller hareket eder. Basit geometriden, pikselli tarza uygun.
- [x] **Oda:** tavandan sarkan lambanın etrafında duman/toz parçacıkları, masada kül tablası ve bardak gibi küçük eşyalar, duvarda saat. Hepsi ince, dikkat dağıtmayan.
- [x] **Kamera:** ders başlangıcında kısa, sinematik bir yaklaşma; önemli anlarda (blackjack, royal floş) küçük bir vurgu.
- [x] **Ses:** büyük kazançta fiş yağmuru sesi, el kaybında boğuk vuruş, krupiye sesinin hafif oda yankısı (Web Audio ConvolverNode).
- [x] **Giriş ekranı:** ilk açılışta karanlık odaya lambanın yanmasıyla giriş.

**Bitti sayılma:** kare hızı orta seviye bir telefonda 30 fps üstü, efektler Ayarlar'dan kapatılabiliyor.

## Aşama 6: Yayın kalitesi

- [x] **PWA:** çevrimdışı çalışma (ses dosyaları hariç ya da isteğe bağlı), ana ekrana eklenebilir, uygulama simgesi.
- [x] **Paylaşım:** sayfa başlıkları, açıklamaları ve Open Graph görseli (masadan çekilmiş bir görüntü).
- [x] **README:** ekran görüntüleri (masa, ders, poker masası), telefona kurma notu, nasıl katkı verilir bölümü. GIF yerine üç ekran görüntüsü kullanıldı.
- [x] **Son seslendirme:** kullanıcı kararıyla (28 Kasım) kapsam değişti: Temel strateji, Poker stratejisi, Sapmalar, Kasa ve risk, Masada sayma ve El okuma dersleri eski kayıtlar ve tarayıcı sesiyle kalıyor; yeniden kayıt yapılmayacak. Bu yüzden eski kayıtlar silinmez (`--prune` çalıştırma).
- [x] Son bir tam tur: bütün sayfalar, iki mobil boyut, bütün dersler otomatik koşuda.

**Bitti sayılma:** Lighthouse'ta (masaüstü ölçümü; kullanıcı kararı, 28 Kasım) performans, erişilebilirlik ve en iyi uygulamalar 90 üstü; ses kapsamı kullanıcı kararına göre (yukarıda). Telefon ölçümü bilgi olarak notlarda.

---

## Kredi takvimi (ElevenLabs)

- Aylık limit ~38.900 karakter; yenilenme her ayın ~24'ü.
- **28 Kasım:** Kart sayma, masa konuşmaları ve oyun masaları da kaydedildi (kalan kredi yetti).
- **Karar (28 Kasım):** kalan dersler yeniden kaydedilmeyecek. Yeni bir ders eklenirse `npm run voice:check` ile maliyetine bakılır; kayıt yapılmazsa o ders tarayıcı sesiyle okunur.
- Poker masasının koç ve olay metinleri sayı içerdiği için tarayıcı sesiyle okunur; sadece sabit mesajlar ("Fişlerin bitti…") `game` grubunda kaydedilir.
- Aşama 3'teki yeni dersler sonraki aylara bölünür. Kredi yetmeyen ders tarayıcı sesiyle çalışmaya devam eder.
