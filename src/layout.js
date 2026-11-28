import { settings } from './core/settings.js';

const NAV = [
  { href: './index.html', id: 'masa', label: 'Masa' },
  { href: './blackjack.html', id: 'blackjack', label: 'Blackjack masası' },
  { href: './poker.html', id: 'poker', label: 'Poker masası' },
  { href: './antrenman.html', id: 'antrenman', label: 'Antrenman' },
  { href: './hi-lo.html', id: 'hilo', label: 'El kitabı' },
  { href: './ayarlar.html', id: 'ayarlar', label: 'Ayarlar' },
];

export function mountLayout() {
  document.documentElement.classList.toggle('text-lg', settings.get('textSize') === 'buyuk');
  const page = document.body.dataset.page;
  const header = document.getElementById('site-header');
  if (header) {
    header.classList.add('site-header');
    header.innerHTML = `
      <a class="brand" href="./index.html" aria-label="Card Check ana sayfa">
        <span class="brand__chip" aria-hidden="true"></span>Card Check
      </a>
      <nav aria-label="Ana menü">
        <ul>
          ${NAV.map((n) =>
            `<li><a href="${n.href}"${n.id === page ? ' aria-current="page"' : ''}>${n.label}</a></li>`,
          ).join('')}
        </ul>
      </nav>`;
  }
  const footer = document.getElementById('site-footer');
  if (footer) {
    footer.classList.add('site-footer');
    footer.innerHTML = `
      <p>Card Check açık kaynaklı bir eğitim projesidir. Kart saymak matematiksel bir beceridir; kazanç garantisi vermez.
      Kaybetmeyi göze alamayacağın parayla oynama ve bulunduğun yerin yasalarına uy.</p>
      <p><a href="https://github.com/Kurodment/card-check">Kaynak kodu GitHub'da</a></p>`;
  }
}
