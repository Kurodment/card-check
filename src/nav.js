// Üst menü ve alt bilgi. Derleme sırasında HTML'e yazılır (sayfa açılırken kayma olmaz);
// tarayıcıda layout.js aynı işaretlemeyi gerekirse yeniden üretir.
export const NAV = [
  { href: './index.html', id: 'masa', label: 'Masa' },
  { href: './blackjack.html', id: 'blackjack', label: 'Blackjack masası' },
  { href: './poker.html', id: 'poker', label: 'Poker masası' },
  { href: './antrenman.html', id: 'antrenman', label: 'Antrenman' },
  { href: './hi-lo.html', id: 'hilo', label: 'El kitabı' },
  { href: './istatistik.html', id: 'ilerleme', label: 'İlerleme' },
  { href: './ayarlar.html', id: 'ayarlar', label: 'Ayarlar' },
];

export const headerHtml = (page) => `
      <a class="brand" href="./index.html" aria-label="Card Check ana sayfa">
        <span class="brand__chip" aria-hidden="true"></span>Card Check
      </a>
      <nav aria-label="Ana menü">
        <ul>
          ${NAV.map((n) => `<li><a href="${n.href}"${n.id === page ? ' aria-current="page"' : ''}>${n.label}</a></li>`).join('')}
        </ul>
      </nav>`;

export const footerHtml = () => `
      <p>Card Check açık kaynaklı bir eğitim projesidir. Kart saymak matematiksel bir beceridir; kazanç garantisi vermez.
      Kaybetmeyi göze alamayacağın parayla oynama ve bulunduğun yerin yasalarına uy.</p>
      <p><a href="https://github.com/Kurodment/card-check">Kaynak kodu GitHub'da</a></p>`;
