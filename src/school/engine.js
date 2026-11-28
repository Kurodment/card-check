import { reducedMotion } from '../three/table.js';
import { settings, TYPE_STEP } from '../core/settings.js';
import { voice } from '../core/voice.js';
import { sfx } from '../core/sfx.js';

export class Abort extends Error {}

/** **kalın** → <b>, satır içi HTML'e çevirir; daktilo için parçalar. */
function segments(text) {
  const out = [];
  const re = /\*\*(.+?)\*\*/g;
  let last = 0;
  let m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ t: text.slice(last, m.index) });
    out.push({ t: m[1], b: true });
    last = re.lastIndex;
  }
  if (last < text.length) out.push({ t: text.slice(last) });
  return out;
}
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
function renderUpTo(segs, n) {
  let html = '';
  let left = n;
  for (const s of segs) {
    if (left <= 0) break;
    const part = s.t.slice(0, left);
    left -= part.length;
    html += s.b ? `<b>${esc(part)}</b>` : esc(part);
  }
  return html;
}

/**
 * Bir dersin çalıştığı ortam. Modüller bu nesneyle konuşur:
 *   await L.say('metin')            → yaz, oyuncu devam edene kadar bekle
 *   await L.ask('soru', seçenekler) → doğru seçilene kadar bekle
 *   await L.choose('soru', etiketler) → doğru/yanlış yok, seçilen indeks
 *   await L.pick('soru', kart => bool) → masadan doğru kart tıklanana kadar bekle
 */
export class Lesson {
  constructor(table, dom) {
    this.T = table;
    this.dom = dom;
    this.aborted = false;
    this.pending = new Set();
    this.speaker = 'KRUPİYE';
    this.step = 0; // dersin kaçıncı adımında olduğumuz
    this.resumeAt = 0; // bu adıma kadar hızla ileri sar
    this.onStep = null;
    this._depth = 0;
    this._skip = false;
  }

  /** Dersi n. adımdan devam ettir: önceki adımlar sessiz ve animasyonsuz geçilir. */
  resume(n) {
    this.resumeAt = n;
    if (n > 1) this._skipping(true);
  }

  _skipping(on) {
    if (this._skip === on) return;
    this._skip = on;
    this.T.instant = on;
    sfx.muted = on;
  }

  /** Bir ders adımına gir. Atlanacaksa true döner. */
  _enter() {
    this.check();
    if (this._depth > 0) return false;
    this.step++;
    const skip = this.step < this.resumeAt;
    this._skipping(skip);
    if (!skip) this.onStep?.(this.step);
    return skip;
  }

  async _nested(fn) {
    this._depth++;
    try {
      return await fn();
    } finally {
      this._depth--;
    }
  }

  _guard(executor) {
    if (this.aborted) return Promise.reject(new Abort());
    return new Promise((resolve, reject) => {
      const entry = { reject };
      this.pending.add(entry);
      executor(
        (v) => { this.pending.delete(entry); resolve(v); },
        cleanup => (entry.cleanup = cleanup),
      );
    });
  }

  abort() {
    this.aborted = true;
    for (const p of this.pending) {
      p.cleanup?.();
      p.reject(new Abort());
    }
    this.pending.clear();
    this._skipping(false);
    voice.stop();
    this.dom.dialog.hidden = true;
    this.T.onPick = null;
    this.T.pickCards = false;
  }

  check() {
    if (this.aborted) throw new Abort();
  }

  async wait(s) {
    this.check();
    if (this._skip) return;
    await this.T.wait(s);
    this.check();
  }

  _type(text, who = this.speaker) {
    const { dialog, who: whoEl, text: textEl, choices, more } = this.dom;
    dialog.hidden = false;
    whoEl.textContent = who;
    choices.innerHTML = '';
    more.hidden = true;
    this._speech = voice.say(text);
    const segs = segments(text);
    const total = segs.reduce((a, s) => a + s.t.length, 0);
    const step = TYPE_STEP[settings.get('typeSpeed')] ?? 2;
    if (reducedMotion() || step === Infinity) {
      textEl.innerHTML = renderUpTo(segs, total);
      return Promise.resolve();
    }
    return this._guard((resolve, onCleanup) => {
      let n = 0;
      const timer = setInterval(() => {
        n = Math.min(total, n + step);
        textEl.innerHTML = renderUpTo(segs, n);
        if (n >= total) done();
      }, 22);
      const skip = (e) => {
        if (e.type === 'keydown' && ![' ', 'Enter'].includes(e.key)) return;
        if (e.type === 'keydown') e.preventDefault();
        n = total;
        textEl.innerHTML = renderUpTo(segs, n);
        done();
      };
      const done = () => {
        clearInterval(timer);
        dialog.removeEventListener('click', skip);
        window.removeEventListener('keydown', skip, true);
        resolve();
      };
      onCleanup(() => clearInterval(timer));
      dialog.addEventListener('click', skip);
      window.addEventListener('keydown', skip, true);
    });
  }

  _continue() {
    const { dialog, more } = this.dom;
    more.hidden = false;
    return this._guard((resolve, onCleanup) => {
      const go = (e) => {
        if (e.type === 'keydown' && ![' ', 'Enter'].includes(e.key)) return;
        if (e.type === 'keydown') e.preventDefault();
        off();
        more.hidden = true;
        resolve();
      };
      const off = () => {
        dialog.removeEventListener('click', go);
        window.removeEventListener('keydown', go);
      };
      onCleanup(off);
      // Otomatik geçiş: konuşma bitince kendiliğinden devam et
      if (settings.get('voiceAuto') && voice.enabled && this._speech) {
        const mine = this._speech;
        mine.then((finished) => {
          if (finished && this._speech === mine && !more.hidden) setTimeout(() => go({ type: 'auto' }), 450);
        });
      }
      // Daktiloyu geçen tıklama devam sayılmasın
      setTimeout(() => {
        dialog.addEventListener('click', go);
        window.addEventListener('keydown', go);
      }, 60);
    });
  }

  /** Metni yaz ve oyuncunun devam etmesini bekle. */
  async say(text, who) {
    if (this._enter()) return;
    await this._type(text, who);
    await this._continue();
    this.check();
  }

  /** Metni yaz, bekleme (ardından bir görev gelir). */
  async show(text, who) {
    if (this._enter()) return;
    await this._type(text, who);
  }

  _buttons(labels) {
    const { choices } = this.dom;
    choices.innerHTML = '';
    return labels.map((label, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'choice';
      b.innerHTML = `<kbd>${i + 1}</kbd>${label}`;
      choices.appendChild(b);
      return b;
    });
  }

  _choiceKeys(buttons, handler) {
    const onKey = (e) => {
      const i = Number(e.key) - 1;
      if (i >= 0 && i < buttons.length && !buttons[i].disabled) {
        e.preventDefault();
        handler(i);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }

  /** Seçimli soru. options: [{ label, correct, why }] — doğru bulunana kadar sürer. */
  async ask(question, options, opts = {}) {
    if (this._enter()) return true;
    return this._nested(() => this._ask(question, options, opts));
  }

  async _ask(question, options, { praise = 'Doğru.', quiet = false } = {}) {
    await this.show(question);
    const buttons = this._buttons(options.map((o) => o.label));
    buttons[0]?.focus({ preventScroll: true });
    let tries = 0;
    const chosen = await this._guard((resolve, onCleanup) => {
      const handler = (i) => {
        tries++;
        const o = options[i];
        if (o.correct) {
          sfx.good();
          off();
          resolve(o);
        } else {
          sfx.bad();
          buttons[i].disabled = true;
          buttons[i].classList.add('is-wrong');
          this.dom.note.textContent = o.why ?? 'Bu değil. Bir daha dene.';
          this.dom.note.hidden = false;
          voice.say(this.dom.note.textContent);
        }
      };
      buttons.forEach((b, i) => b.addEventListener('click', () => handler(i)));
      const offKeys = this._choiceKeys(buttons, handler);
      const off = () => { offKeys(); this.dom.note.hidden = true; };
      onCleanup(off);
    });
    this.check();
    if (quiet) {
      this.dom.choices.querySelectorAll('.choice').forEach((b) => (b.disabled = true));
      this.dom.choices.children[options.indexOf(chosen)]?.classList.add('is-right');
      await this.wait(0.45);
    } else {
      await this.say(chosen.why ? `${praise} ${chosen.why}` : praise);
    }
    return tries === 1;
  }

  /** Doğru/yanlışı olmayan seçim. Seçilen indeksi döndürür. */
  async choose(question, labels) {
    if (this._enter()) return 0;
    return this._nested(() => this._choose(question, labels));
  }

  async _choose(question, labels) {
    await this.show(question);
    const buttons = this._buttons(labels);
    buttons[0]?.focus({ preventScroll: true });
    const i = await this._guard((resolve, onCleanup) => {
      const handler = (k) => { off(); resolve(k); };
      buttons.forEach((b, k) => b.addEventListener('click', () => handler(k)));
      const off = this._choiceKeys(buttons, handler);
      onCleanup(off);
    });
    this.dom.choices.innerHTML = '';
    this.check();
    return i;
  }

  /** Masadaki kartlardan birini tıklat. test(card) doğruysa biter. */
  async pick(question, test, wrong) {
    if (this._enter()) {
      const all = [...this.T.cards];
      const m = all.find((x) => test(x.userData.card)) ?? all[0];
      if (m) this.T.highlight(m, true);
      return m;
    }
    return this._nested(() => this._pick(question, test, wrong));
  }

  async _pick(question, test, wrong = () => 'Bu değil. Bir daha bak.') {
    await this.show(question);
    this.dom.note.hidden = true;
    this.T.pickCards = true;
    const mesh = await this._guard((resolve, onCleanup) => {
      const handle = (obj, card) => {
        if (!card) return;
        if (test(card)) {
          sfx.good();
          this.T.onPick = null;
          this.T.pickCards = false;
          this.dom.note.hidden = true;
          resolve(obj);
        } else {
          sfx.bad();
          this.dom.note.textContent = wrong(card);
          this.dom.note.hidden = false;
          voice.say(this.dom.note.textContent);
        }
      };
      this.T.onPick = handle;
      // Klavye ve küçük ekran için: masadaki açık kartlar düğme olarak da seçilebilir
      const open = [...this.T.cards]
        .filter((m) => Math.abs(m.userData.pivot?.rotation.y ?? 0) < 0.1)
        .sort((x, y) => x.position.z - y.position.z || x.position.x - y.position.x);
      const label = ({ rank, suit }) => `<span class="${suit === '♥' || suit === '♦' ? 'is-red' : ''}">${rank}${suit}</span>`;
      const buttons = this._buttons(open.map((m) => label(m.userData.card)));
      buttons.forEach((b, i) => {
        b.classList.add('choice--card');
        b.addEventListener('click', () => handle(open[i], open[i].userData.card));
      });
      onCleanup(() => {
        this.T.onPick = null;
        this.T.pickCards = false;
        this.dom.choices.innerHTML = '';
      });
    });
    this.dom.choices.innerHTML = '';
    this.check();
    this.T.highlight(mesh, true);
    return mesh;
  }

  hide() {
    this.dom.dialog.hidden = true;
  }
}

// --- Modüllerin ortak yardımcıları -------------------------------------------
export const C = (s) => ({ rank: s.slice(0, -1), suit: s.slice(-1) });
export const cards = (str) => str.split(' ').map(C);

/** n kartı x ekseninde ortalanmış bir sıraya diz. */
export const rowPos = (n, i, z = 0.2, gap = 0.72) => [(i - (n - 1) / 2) * gap, undefined, z];

export function shuffled(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
