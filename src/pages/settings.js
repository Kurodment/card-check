import '../style.css';
import './settings.css';
import { mountLayout } from '../layout.js';
import { settings, STORAGE } from '../core/settings.js';

mountLayout();

// Ayar şeması: yeni bir ayar eklemek için buraya bir satır eklemek yeterli.
const GROUPS = [
  {
    title: 'Görüntü',
    items: [
      { key: 'pixel', type: 'toggle', label: 'Piksel efekti', hint: 'Düşük çözünürlüklü, eski ekran görünümü. Kapatınca görüntü pürüzsüzleşir.' },
      { key: 'pixelSize', type: 'select', label: 'Piksel boyutu', hint: 'Büyük piksel daha çok atmosfer, küçük piksel daha okunaklı kart demektir.', options: [['dusuk', 'Büyük piksel'], ['orta', 'Orta'], ['yuksek', 'Küçük piksel']] },
      { key: 'grain', type: 'toggle', label: 'Gren ve tarama çizgileri', hint: 'Görüntüdeki kumlanma ve ince yatay çizgiler.' },
      { key: 'flicker', type: 'toggle', label: 'Lamba titremesi', hint: 'Lambanın ara sıra titremesi ve neon tabelanın yanıp sönmesi. Işığa duyarlıysan kapat.' },
      { key: 'animSpeed', type: 'select', label: 'Kart animasyon hızı', options: [['yavas', 'Yavaş'], ['normal', 'Normal'], ['hizli', 'Hızlı']] },
    ],
  },
  {
    title: 'Dersler',
    items: [
      { key: 'typeSpeed', type: 'select', label: 'Krupiyenin yazma hızı', hint: 'Metnin harf harf belirme hızı. Tıklayarak her zaman atlayabilirsin.', options: [['yavas', 'Yavaş'], ['normal', 'Normal'], ['hizli', 'Hızlı'], ['aninda', 'Anında']] },
      { key: 'textSize', type: 'select', label: 'Yazı boyutu', options: [['normal', 'Normal'], ['buyuk', 'Büyük']] },
    ],
  },
  {
    title: 'Blackjack masası',
    items: [
      { key: 'showCount', type: 'toggle', label: 'Sayım panelini göster', hint: 'Kapalıyken sayımı kendin tutarsın; panelde "?" görünür.' },
      { key: 'coach', type: 'toggle', label: 'Koç', hint: 'Her hamleden sonra doğrusunu ve nedenini söyler.' },
      { key: 'devs', type: 'toggle', label: 'Sapmalar', hint: 'Koç, gerçek sayıma göre değişen hamleleri de hesaba katar. Temel stratejiyi bildikten sonra aç.' },
      { key: 'quizEvery', type: 'select', label: 'Sayımı sor', hint: 'Belirli aralıklarla akan sayımı sorar.', options: [['0', 'Hiç'], ['3', 'Her 3 elde'], ['5', 'Her 5 elde'], ['10', 'Her 10 elde']], num: true },
      { key: 'decks', type: 'select', label: 'Deste sayısı', hint: 'Bir sonraki karıştırmada uygulanır. Az deste = sayım daha hızlı etkili olur.', options: [['1', '1 deste'], ['2', '2 deste'], ['6', '6 deste'], ['8', '8 deste']], num: true },
      { key: 'penetration', type: 'range', label: 'Penetrasyon', hint: 'Karıştırmadan önce destelerin ne kadarının dağıtılacağı. Yüksek penetrasyon sayana daha çok fırsat verir.', min: 50, max: 90, step: 5, unit: '%' },
      { key: 'startBank', type: 'select', label: 'Başlangıç kasası', hint: 'Kasa bitince ya da sıfırlayınca bu miktarla başlarsın.', options: [['500', '500'], ['1000', '1.000'], ['5000', '5.000']], num: true },
    ],
  },
];

const form = document.getElementById('settings-form');
const status = document.getElementById('settings-status');
let statusTimer;
const saved = (text = 'Kaydedildi.') => {
  status.textContent = text;
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => (status.textContent = ''), 1800);
};

function control(item) {
  const id = `s-${item.key}`;
  const v = settings.get(item.key);
  if (item.type === 'toggle') {
    return `<label class="set-row set-row--toggle" for="${id}">
      <span class="set-row__text"><b>${item.label}</b>${item.hint ? `<small>${item.hint}</small>` : ''}</span>
      <input type="checkbox" id="${id}" data-key="${item.key}" ${v ? 'checked' : ''} />
      <span class="switch" aria-hidden="true"></span>
    </label>`;
  }
  if (item.type === 'select') {
    return `<div class="set-row">
      <label class="set-row__text" for="${id}"><b>${item.label}</b>${item.hint ? `<small>${item.hint}</small>` : ''}</label>
      <select id="${id}" data-key="${item.key}" ${item.num ? 'data-num' : ''}>
        ${item.options.map(([val, text]) => `<option value="${val}" ${String(v) === val ? 'selected' : ''}>${text}</option>`).join('')}
      </select>
    </div>`;
  }
  return `<div class="set-row">
    <label class="set-row__text" for="${id}"><b>${item.label}: <output id="${id}-out">${item.unit ?? ''}${v}</output></b>${item.hint ? `<small>${item.hint}</small>` : ''}</label>
    <input type="range" id="${id}" data-key="${item.key}" data-num min="${item.min}" max="${item.max}" step="${item.step}" value="${v}" />
  </div>`;
}

function render() {
  form.innerHTML = GROUPS.map(
    (g) => `<fieldset class="settings__group"><legend><h2>${g.title}</h2></legend>${g.items.map(control).join('')}</fieldset>`,
  ).join('') + '<button type="button" class="btn btn--ghost" id="s-defaults">Bütün ayarları varsayılana döndür</button>';
  document.getElementById('s-defaults').addEventListener('click', () => {
    settings.reset();
    render();
    saved('Varsayılan ayarlara dönüldü.');
  });
}
render();

form.addEventListener('change', (e) => {
  const el = e.target;
  const key = el.dataset.key;
  if (!key) return;
  const value = el.type === 'checkbox' ? el.checked : 'num' in el.dataset ? Number(el.value) : el.value;
  settings.set(key, value);
  if (key === 'textSize') document.documentElement.classList.toggle('text-lg', value === 'buyuk');
  saved();
});
form.addEventListener('input', (e) => {
  if (e.target.type !== 'range') return;
  const out = document.getElementById(`${e.target.id}-out`);
  if (out) out.textContent = `%${e.target.value}`;
});

// Veriler
const DATA = [
  [STORAGE.progress, 'Ders ilerlemesini sıfırla', 'Masadaki ✓ işaretleri silinir.'],
  [STORAGE.records, 'Antrenman rekorlarını sil', 'En iyi süreler ve seriler silinir.'],
  [STORAGE.game, 'Blackjack kasasını ve istatistiklerini sıfırla', 'Kasa başlangıç miktarına döner.'],
];
document.getElementById('settings-data').innerHTML = DATA.map(
  ([key, label, hint]) => `<div class="set-row"><span class="set-row__text"><b>${label}</b><small>${hint}</small></span><button type="button" class="btn btn--ghost" data-clear="${key}">Sıfırla</button></div>`,
).join('');
document.getElementById('settings-data').addEventListener('click', (e) => {
  const b = e.target.closest('[data-clear]');
  if (!b) return;
  if (b.dataset.confirm !== '1') {
    b.dataset.confirm = '1';
    b.textContent = 'Emin misin? Tekrar bas';
    b.classList.add('is-danger');
    return;
  }
  localStorage.removeItem(b.dataset.clear);
  b.dataset.confirm = '';
  b.textContent = 'Silindi';
  b.disabled = true;
  saved('Silindi.');
});

