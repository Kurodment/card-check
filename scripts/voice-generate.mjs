// Eksik kayıtları ElevenLabs ile seslendirir: npm run voice
// Önce voice-lines.mjs'i çalıştırır, sonra kaydı olmayan ya da eski sesle kaydedilmiş metinleri üretir.
// Konuşma kutuları tek parça ve önceki/sonraki kutu bağlamıyla üretilir; böylece ton sabit kalır.
// Kredi yetmiyorsa sadece tamamı sığan gruplar (dersler) üretilir; bir ders yarım sesle kalmaz.
// API anahtarı: ELEVENLABS_API_KEY ortam değişkeni ya da proje kökündeki .env.local dosyası.
//   node scripts/voice-generate.mjs           → eksikleri üret
//   node scripts/voice-generate.mjs --dry     → sadece ne kadar tutacağını göster
//   node scripts/voice-generate.mjs --prune   → artık kullanılmayan kayıtları sil
import { readFileSync, writeFileSync, existsSync, mkdirSync, unlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const root = new URL('../', import.meta.url);
const VOICE_ID = 'NNNuG3HBwBJwqLWIs0wZ'; // Adilcan – enerjik, pozitif Türkçe anlatıcı
const MODEL = 'eleven_multilingual_v2';
const FORMAT = 'mp3_44100_64';
const SETTINGS = { stability: 0.7, similarity_boost: 0.8, style: 0.3, use_speaker_boost: true };
const SEED = 7;
const CONCURRENCY = 3;
const args = new Set(process.argv.slice(2));

function apiKey() {
  if (process.env.ELEVENLABS_API_KEY) return process.env.ELEVENLABS_API_KEY.trim();
  const env = new URL('.env.local', root);
  if (existsSync(env)) {
    const m = readFileSync(env, 'utf8').match(/^ELEVENLABS_API_KEY\s*=\s*(.+)$/m);
    if (m) return m[1].trim().replace(/^["']|["']$/g, '');
  }
  return null;
}

const script = new URL('./voice-lines.mjs', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1');
execFileSync(process.execPath, [script], { stdio: 'inherit', env: { ...process.env, CC_VOICE_ID: VOICE_ID } });
const list = JSON.parse(readFileSync(new URL('./voice-lines.json', import.meta.url), 'utf8'));
const dir = new URL('public/voice/', root);
mkdirSync(dir, { recursive: true });
const manifestPath = new URL('manifest.json', dir);
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : { clips: {} };
manifest.voices ??= {};
manifest.voice = VOICE_ID;
manifest.model = MODEL;
const save = () => writeFileSync(manifestPath, JSON.stringify(manifest, null, 1));

if (args.has('--prune')) {
  const used = new Set(list.map((x) => x.key));
  let n = 0;
  for (const k of Object.keys(manifest.clips)) {
    if (used.has(k)) continue;
    delete manifest.clips[k];
    delete manifest.voices[k];
    try { unlinkSync(new URL(`${k}.mp3`, dir)); } catch {}
    n++;
  }
  save();
  console.log(`${n} kullanılmayan kayıt silindi.`);
  process.exit(0);
}

const missing = list.filter((x) => !manifest.clips[x.key] || manifest.voices[x.key] !== VOICE_ID || !existsSync(new URL(`${x.key}.mp3`, dir)));
const chars = (l) => l.reduce((a, x) => a + x.text.length, 0);
console.log(`Seslendirilecek: ${missing.length} kayıt, ~${chars(missing)} karakter (kredi).`);
if (!missing.length || args.has('--dry')) process.exit(0);

const key = apiKey();
if (!key) {
  console.error('ELEVENLABS_API_KEY bulunamadı. Ortam değişkeni olarak ya da .env.local dosyasında tanımla.');
  process.exit(1);
}

// Kalan krediye göre: gruplar sırayla, tamamı sığıyorsa
let left = Infinity;
try {
  const sub = await (await fetch('https://api.elevenlabs.io/v1/user/subscription', { headers: { 'xi-api-key': key } })).json();
  if (sub.character_limit) left = sub.character_limit - sub.character_count - 200;
} catch {}
const todo = [];
const skipped = [];
for (const g of [...new Set(missing.map((x) => x.group))]) {
  const items = missing.filter((x) => x.group === g);
  if (chars(items) <= left) {
    todo.push(...items);
    left -= chars(items);
  } else skipped.push(`${g} (${chars(items)})`);
}
if (skipped.length) console.log(`Kredi yetmediği için sonraya kaldı: ${skipped.join(', ')}`);
console.log(`Şimdi üretilecek: ${todo.length} kayıt, ~${chars(todo)} karakter.`);

async function tts(item) {
  const body = { text: item.text, model_id: MODEL, seed: SEED, voice_settings: SETTINGS };
  if (item.prev) body.previous_text = item.prev;
  if (item.next) body.next_text = item.next;
  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}?output_format=${FORMAT}`, {
      method: 'POST',
      headers: { 'xi-api-key': key, 'content-type': 'application/json', accept: 'audio/mpeg' },
      body: JSON.stringify(body),
    });
    if (res.ok) return Buffer.from(await res.arrayBuffer());
    const text = await res.text();
    if (res.status === 401 || res.status === 403 || /quota|credits/i.test(text)) throw new Error(`${res.status}: ${text.slice(0, 200)}`);
    if (attempt === 4) throw new Error(`${res.status}: ${text.slice(0, 200)}`);
    await new Promise((r) => setTimeout(r, 1500 * attempt));
  }
}

let done = 0;
let failed = 0;
const queue = [...todo];
async function worker() {
  while (queue.length) {
    const item = queue.shift();
    try {
      writeFileSync(new URL(`${item.key}.mp3`, dir), await tts(item));
      manifest.clips[item.key] = item.text;
      manifest.voices[item.key] = VOICE_ID;
      done++;
      if (done % 20 === 0) {
        save();
        console.log(`${done}/${todo.length}`);
      }
    } catch (e) {
      failed++;
      console.error(`Hata (${item.key}): ${e.message}`);
      if (/^(401|403)|quota|credits/i.test(e.message)) queue.length = 0;
    }
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker));
save();
console.log(`Bitti: ${done} kayıt üretildi${failed ? `, ${failed} hata` : ''}.`);
