import { settings } from './core/settings.js';

const NAV = [
  { href: './index.html', id: 'masa', label: 'Masa' },
  { href: './blackjack.html', id: 'blackjack', label: 'Blackjack masası' },
  { href: './poker.html', id: 'poker', label: 'Poker masası' },
  { href: './antrenman.html', id: 'antrenman', label: 'Antrenman' },
  { href: './hi-lo.html', id: 'hilo', label: 'El kitabı' },
  { href: './istatistik.html', id: 'ilerleme', label: 'İlerleme' },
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

/** Yeni kazanılan rozetleri köşede kısa süre gösterir. */
export function showBadges(list) {
  if (!list?.length || typeof document === 'undefined') return;
  let box = document.querySelector('.badge-toasts');
  if (!box) {
    box = document.createElement('div');
    box.className = 'badge-toasts';
    box.setAttribute('aria-live', 'polite');
    document.body.appendChild(box);
  }
  for (const b of list) {
    const el = document.createElement('a');
    el.className = 'badge-toast';
    el.href = './istatistik.html#rozetler';
    el.innerHTML = `<span class="badge-toast__icon" aria-hidden="true">${b.icon}</span><span><small>Yeni rozet</small><b>${b.name}</b>${b.desc}</span>`;
    box.appendChild(el);
    setTimeout(() => el.classList.add('is-gone'), 6000);
    setTimeout(() => el.remove(), 6600);
  }
}
