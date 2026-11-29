import '../style.css';
import './settings.css';
import { mountLayout } from '../layout.js';
import { settings, STORAGE } from '../core/settings.js';
import { voice, voiceSupported, turkishVoices, onVoicesReady } from '../core/voice.js';
import { sfx } from '../core/sfx.js';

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
      { key: 'room', type: 'toggle', label: 'Oda ayrıntıları', hint: 'Krupiyenin elleri, lamba ışığındaki toz, kül tablası, bardak ve duvar saati. Yavaş bir cihazda kapatmak akıcılığı artırır.' },
      { key: 'habits', type: 'toggle', label: 'Krupiyenin molaları', hint: 'Krupiye boş kaldığında arada bir sigarasından bir nefes çeker ya da birasından bir yudum alır. Oda ayrıntıları açıkken görünür.' },
      { key: 'vices', type: 'toggle', label: 'Senin içkin ve sigaran', hint: 'Oyun masalarındaki bira, viski, sigara ve puro (ana sayfada çıkmaz). Hangilerinin duracağını ve yerlerini masadaki "İçki · sigara" düğmesinden seçersin. Tıklayınca kullanırsın: içki görüntüyü bir süre sallar, duman odayı bulandırır, yanında kumarhanelerle ilgili kısa bir bilgi çıkar.' },
      { key: 'cinematic', type: 'toggle', label: 'Kamera vurguları', hint: 'Blackjack ya da büyük bir kazanç gibi önemli anlarda kamera hafifçe yaklaşır.' },
    ],
  },
  {
    title: 'Ses efektleri',
    items: [
      { key: 'sfxOn', type: 'toggle', label: 'Masa sesleri', hint: 'Kart kayması ve çevrilmesi, fiş tıkırtısı, doğru ve yanlış cevap sesleri.' },
      { key: 'sfxVolume', type: 'range', label: 'Masa sesleri düzeyi', min: 0.1, max: 1, step: 0.1, fmt: (v) => `%${Math.round(v * 100)}` },
      { key: 'ambienceOn', type: 'toggle', label: 'Ortam sesi', hint: 'Lambanın vızıltısı, titrerken çıtırtısı ve odanın boğuk uğultusu.' },
      { key: 'ambienceVolume', type: 'range', label: 'Ortam sesi düzeyi', min: 0.1, max: 1, step: 0.1, fmt: (v) => `%${Math.round(v * 100)}` },
      { key: 'sfxDemo', type: 'button', label: 'Masa seslerini dinle', button: 'Dene' },
    ],
  },
  {
    title: 'Sesli anlatım',
    items: [
      { key: 'voiceRoom', type: 'toggle', label: 'Oda yankısı', hint: 'Krupiyenin kayıtlı sesine odanın hafif yankısını ekler.' },
      { key: 'voiceOn', type: 'toggle', label: 'Krupiyeyi sesli dinle', hint: 'Derslerde krupiyenin her cümlesi sesli okunur. Derste M tuşuyla da açıp kapatabilirsin.' },
      { key: 'voiceFallback', type: 'toggle', label: 'Kaydı olmayan cümlelerde tarayıcı sesi kullan', hint: 'Derslerin sabit cümleleri stüdyo kalitesinde kayıtlı. Duruma göre değişen cümleler (ör. el sonuçları) için tarayıcının sesi kullanılır. Kapatırsan bu cümleler sadece yazı olarak kalır.' },
      { key: 'voiceName', type: 'voice', label: 'Tarayıcı sesi', hint: 'Tarayıcında yüklü Türkçe sesler. Microsoft Edge’in "Natural" sesleri en doğal olanlardır.' },
      { key: 'voiceRate', type: 'range', label: 'Konuşma hızı', min: 0.7, max: 1.5, step: 0.1, fmt: (v) => `${Number(v).toFixed(1).replace('.', ',')}x` },
      { key: 'voiceVolume', type: 'range', label: 'Ses düzeyi', min: 0.1, max: 1, step: 0.1, fmt: (v) => `%${Math.round(v * 100)}` },
      { key: 'voiceAuto', type: 'toggle', label: 'Konuşma bitince otomatik geç', hint: 'Açıkken dersi hiç dokunmadan dinleyebilirsin; soru gelince seni bekler.' },
      { key: 'voiceGame', type: 'toggle', label: 'Blackjack masasında koçu seslendir', hint: 'Koçun önerileri ve el sonuçları sesli okunur.' },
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
      { key: 'penetration', type: 'range', label: 'Penetrasyon', hint: 'Karıştırmadan önce destelerin ne kadarının dağıtılacağı. Yüksek penetrasyon sayana daha çok fırsat verir.', min: 50, max: 90, step: 5, fmt: (v) => `%${v}` },
      { key: 'startBank', type: 'select', label: 'Başlangıç kasası', hint: 'Kasa bitince ya da sıfırlayınca bu miktarla başlarsın.', options: [['500', '500'], ['1000', '1.000'], ['5000', '5.000']], num: true },
    ],
  },
  {
    title: 'Poker masası',
    items: [
      { key: 'pokerCoach', type: 'toggle', label: 'Koç', hint: 'Sıra sende olduğunda Poker stratejisi dersindeki kurallarla ne yapman gerektiğini işaretler, hamleden sonra nedenini söyler.' },
      { key: 'pokerPanel', type: 'toggle', label: 'Hesap paneli', hint: 'Pot, ödemen gereken para, gereken şans, out sayın ve tahmini şansın ekranda durur.' },
      { key: 'pokerBots', type: 'select', label: 'Rakip sayısı', hint: 'Yeni bir masa açınca uygulanır.', options: [['3', '3 rakip'], ['4', '4 rakip'], ['5', '5 rakip']], num: true },
      { key: 'pokerStart', type: 'select', label: 'Başlangıç fişi', hint: 'Herkes bu kadar fişle başlar. Körler 5 / 10.', options: [['500', '500'], ['1000', '1.000'], ['2000', '2.000']], num: true },
      { key: 'pokerSpeed', type: 'select', label: 'Rakiplerin hızı', hint: 'Botların karar verirken ne kadar bekleyeceği.', options: [['yavas', 'Yavaş'], ['normal', 'Normal'], ['hizli', 'Hızlı']] },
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
  if (item.type === 'button') {
    return `<div class="set-row"><span class="set-row__text"><b>${item.label}</b></span><button type="button" class="btn btn--ghost" id="${id}">${item.button}</button></div>`;
  }
  if (item.type === 'voice') {
    return `<div class="set-row">
      <label class="set-row__text" for="${id}"><b>${item.label}</b><small>${item.hint}</small><small id="voice-note"></small></label>
      <div class="set-voice">
        <select id="${id}" data-key="${item.key}"><option value="">Otomatik</option></select>
        <button type="button" class="btn btn--ghost" id="voice-test">Dene</button>
      </div>
    </div>`;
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
    <label class="set-row__text" for="${id}"><b>${item.label}: <output id="${id}-out">${item.fmt(v)}</output></b>${item.hint ? `<small>${item.hint}</small>` : ''}</label>
    <input type="range" id="${id}" data-key="${item.key}" data-num min="${item.min}" max="${item.max}" step="${item.step}" value="${v}" />
  </div>`;
}

function render() {
  form.innerHTML = GROUPS.map(
    (g) => `<fieldset class="settings__group"><legend><h2>${g.title}</h2></legend>${g.items.map(control).join('')}</fieldset>`,
  ).join('') + '<button type="button" class="btn btn--ghost" id="s-defaults">Bütün ayarları varsayılana döndür</button>';
  fillVoices();
  document.getElementById('s-sfxDemo')?.addEventListener('click', () => sfx.demo());
  document.getElementById('voice-test')?.addEventListener('click', () =>
    voice.say('Masaya hoş geldin. Kupa yedilisi artı bir değil, sıfırdır. Gerçek sayım artı 2.', { force: true }),
  );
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
const ITEMS = Object.fromEntries(GROUPS.flatMap((g) => g.items).map((i) => [i.key, i]));
form.addEventListener('input', (e) => {
  if (e.target.type !== 'range') return;
  const out = document.getElementById(`${e.target.id}-out`);
  if (out) out.textContent = ITEMS[e.target.dataset.key].fmt(Number(e.target.value));
});

function fillVoices() {
  const sel = document.getElementById('s-voiceName');
  const note = document.getElementById('voice-note');
  if (!sel) return;
  if (!voiceSupported) {
    sel.disabled = true;
    note.textContent = 'Bu tarayıcı sesli okumayı desteklemiyor.';
    return;
  }
  const current = settings.get('voiceName');
  const list = turkishVoices();
  sel.innerHTML = '<option value="">Otomatik</option>' + list.map((v) => `<option value="${v.name}" ${v.name === current ? 'selected' : ''}>${v.name}</option>`).join('');
  note.textContent = list.length
    ? ''
    : 'Bu tarayıcıda Türkçe ses bulunamadı. Okuma yine çalışır ama aksanlı olabilir. Windows’ta Ayarlar > Saat ve dil > Konuşma bölümünden Türkçe ses ekleyebilir ya da Microsoft Edge kullanabilirsin.';
}
onVoicesReady(fillVoices);

// Veriler
const DATA = [
  [STORAGE.progress, 'Ders ilerlemesini sıfırla', 'Masadaki ✓ işaretleri silinir.'],
  [STORAGE.records, 'Antrenman rekorlarını sil', 'En iyi süreler ve seriler silinir.'],
  [STORAGE.game, 'Blackjack kasasını ve istatistiklerini sıfırla', 'Kasa başlangıç miktarına döner.'],
  [STORAGE.poker, 'Poker fişlerini ve istatistiklerini sıfırla', 'Masaya başlangıç fişiyle yeniden oturursun.'],
  [STORAGE.resume, 'Yarım kalan dersi unut', 'Masa, kaldığın yeri hatırlamaz.'],
  [STORAGE.train, 'Antrenman geçmişini, serini ve rozetlerini sil', 'Grafikler, günlük seri, zayıf noktalar ve rozetler silinir.'],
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

