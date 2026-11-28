// Eksik cümleleri ElevenLabs ile seslendirir: npm run voice
// Önce voice-lines.mjs'i çalıştırır, sonra sadece kaydı olmayan cümleleri üretir.
// API anahtarı: ELEVENLABS_API_KEY ortam değişkeni ya da proje kökündeki .env.local dosyası.
//   node scripts/voice-generate.mjs           → eksikleri üret
//   node scripts/voice-generate.mjs --dry     → sadece ne kadar tutacağını göster
//   node scripts/voice-generate.mjs --prune   → artık kullanılmayan kayıtları sil
import { readFileSync, writeFileSync, existsSync, mkdirSync, unlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const root = new URL('../', import.meta.url);
const VOICE_ID = 'X6EHbOBe9sjpG7kyfrOA'; // Ömür – sakin, derin Türkçe anlatıcı
const MODEL = 'eleven_multilingual_v2';
const FORMAT = 'mp3_44100_64';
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

execFileSync(process.execPath, [new URL('./voice-lines.mjs', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')], { stdio: 'inherit' });
const lines = JSON.parse(readFileSync(new URL('./voice-lines.json', import.meta.url), 'utf8'));
const dir = new URL('public/voice/', root);
mkdirSync(dir, { recursive: true });
const manifestPath = new URL('manifest.json', dir);
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : { clips: {} };
manifest.voice = VOICE_ID;
manifest.model = MODEL;
const save = () => writeFileSync(manifestPath, JSON.stringify(manifest, null, 1));

if (args.has('--prune')) {
  let n = 0;
  for (const k of Object.keys(manifest.clips)) {
    if (lines[k]) continue;
    delete manifest.clips[k];
    try { unlinkSync(new URL(`${k}.mp3`, dir)); } catch {}
    n++;
  }
  save();
  console.log(`${n} kullanılmayan kayıt silindi.`);
  process.exit(0);
}

const todo = Object.entries(lines).filter(([k]) => !manifest.clips[k] || !existsSync(new URL(`${k}.mp3`, dir)));
const chars = todo.reduce((a, [, s]) => a + s.length, 0);
console.log(`Seslendirilecek: ${todo.length} cümle, ~${chars} karakter (kredi).`);
if (!todo.length || args.has('--dry')) process.exit(0);

const key = apiKey();
if (!key) {
  console.error('ELEVENLABS_API_KEY bulunamadı. Ortam değişkeni olarak ya da .env.local dosyasında tanımla.');
  process.exit(1);
}

async function tts(text) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}?output_format=${FORMAT}`, {
      method: 'POST',
      headers: { 'xi-api-key': key, 'content-type': 'application/json', accept: 'audio/mpeg' },
      body: JSON.stringify({
        text,
        model_id: MODEL,
        voice_settings: { stability: 0.55, similarity_boost: 0.8, style: 0.15, use_speaker_boost: true },
      }),
    });
    if (res.ok) return Buffer.from(await res.arrayBuffer());
    const body = await res.text();
    if (res.status === 401 || res.status === 403 || /quota|credits/i.test(body)) throw new Error(`${res.status}: ${body.slice(0, 200)}`);
    if (attempt === 4) throw new Error(`${res.status}: ${body.slice(0, 200)}`);
    await new Promise((r) => setTimeout(r, 1500 * attempt));
  }
}

let done = 0;
let failed = 0;
const queue = [...todo];
async function worker() {
  while (queue.length) {
    const [k, text] = queue.shift();
    try {
      writeFileSync(new URL(`${k}.mp3`, dir), await tts(text));
      manifest.clips[k] = text;
      done++;
      if (done % 20 === 0) {
        save();
        console.log(`${done}/${todo.length}`);
      }
    } catch (e) {
      failed++;
      console.error(`Hata (${k}): ${e.message}`);
      if (/^(401|403)|quota|credits/i.test(e.message)) queue.length = 0;
    }
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker));
save();
console.log(`Bitti: ${done} kayıt üretildi${failed ? `, ${failed} hata` : ''}.`);
