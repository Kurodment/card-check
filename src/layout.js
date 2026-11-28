import { settings } from './core/settings.js';
import { headerHtml, footerHtml } from './nav.js';

export function mountLayout() {
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
  }
  document.documentElement.classList.toggle('text-lg', settings.get('textSize') === 'buyuk');
  const page = document.body.dataset.page;
  const header = document.getElementById('site-header');
  if (header) {
    header.classList.add('site-header');
    if (!header.children.length) header.innerHTML = headerHtml(page);
  }
  const footer = document.getElementById('site-footer');
  if (footer) {
    footer.classList.add('site-footer');
    if (!footer.children.length) footer.innerHTML = footerHtml();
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
