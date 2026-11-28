const NAV = [
  { href: './hi-lo.html', id: 'hilo', label: 'Hi-Lo dersi' },
  { href: './antrenman.html', id: 'antrenman', label: 'Antrenman masası' },
  { href: null, id: 'poker', label: 'Poker', soon: true },
];

export function mountLayout() {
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
            n.soon
              ? `<li><span class="nav-soon" title="Yakında">${n.label}<small>yakında</small></span></li>`
              : `<li><a href="${n.href}"${n.id === page ? ' aria-current="page"' : ''}>${n.label}</a></li>`,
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
