// Wikimedia Commons'tan özgür lisanslı (CC0 / CC BY / CC BY-SA / kamu malı) farklı ezan kayıtları bulur.
// assets/ezanlar/src-NN.* olarak indirir, adaylar assets/ezanlar/candidates.json'a yazılır.
// Dönüştürme (ffmpeg) workflow'da yapılır. GitHub Actions'ta çalışır.
import { writeFileSync, existsSync, mkdirSync } from 'node:fs';
const DIR = 'assets/ezanlar';
mkdirSync(DIR, { recursive: true });
if (existsSync(DIR + '/list.json') && !process.argv.includes('--force')) { console.log('ezan listesi var, atlandı'); process.exit(0); }
const H = { 'User-Agent': 'DotIslamBuild/1.0 (GitHub Actions; open source app)' };
const API = 'https://commons.wikimedia.org/w/api.php?format=json&origin=*&action=query';
const INFO = '&prop=imageinfo&iiprop=url|size|mime|extmetadata';
const pages = new Map();
async function q(params) {
  try { const j = await (await fetch(API + params, { headers: H })).json(); for (const p of Object.values(j.query?.pages || {})) pages.set(p.title, p); return j; }
  catch (e) { console.log('hata', e.message); return {}; }
}
const terms = ['adhan', 'azan', 'ezan', 'athan', 'adzan', '"call to prayer"', 'أذان', 'ezan sesi', 'ezan makam', 'muezzin'];
for (const t of terms) await q(`&generator=search&gsrnamespace=6&gsrlimit=50${INFO}&gsrsearch=${encodeURIComponent(t + ' filetype:audio')}`);
const cats = ['Category:Adhan', 'Category:Ezan', 'Category:Audio files of adhan', 'Category:Adhan recordings', 'Category:Sound recordings of adhan', 'Category:Muezzins'];
for (const c of cats) {
  await q(`&generator=categorymembers&gcmtype=file&gcmlimit=100${INFO}&gcmtitle=${encodeURIComponent(c)}`);
  const sub = await (await fetch(API + `&list=categorymembers&cmtype=subcat&cmlimit=50&cmtitle=${encodeURIComponent(c)}`, { headers: H }).catch(() => null))?.json().catch(() => ({}));
  for (const s of sub?.query?.categorymembers || []) await q(`&generator=categorymembers&gcmtype=file&gcmlimit=100${INFO}&gcmtitle=${encodeURIComponent(s.title)}`);
}
const strip = s => (s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
let items = [...pages.values()].map(p => ({ title: p.title, ...(p.imageinfo?.[0] || {}) }))
  .filter(x => /^(audio\/|application\/ogg|video\/webm)/.test(x.mime || '') && x.size > 250000 && x.size < 40e6)
  .filter(x => !/^File:LL-|pronunc|pronunciation|wiktionary|-word|De-|En-us-/i.test(x.title))
  .map(x => ({ title: x.title, url: x.url, size: x.size, mime: x.mime, lic: strip(x.extmetadata?.LicenseShortName?.value), artist: strip(x.extmetadata?.Artist?.value).slice(0, 80), desc: strip(x.extmetadata?.ImageDescription?.value).slice(0, 200) }))
  .filter(x => /^(cc0|cc[ -]by|public domain|pd)/i.test(x.lic) && !/nc|nd/i.test(x.lic));
const KNOWN = 'File:The Adhan - Muslim Call to Prayer - Aaqib Azeez.mp3';
items = items.filter(x => x.title !== KNOWN);
const score = x => (/saba|hicaz|uşşak|ussak|rast|segah|hüseyni|huseyni|makam|maqam/i.test(x.title + x.desc) ? 10 : 0) + (/ezan|türk|turk|istanbul|cami/i.test(x.title + x.desc) ? 5 : 0) + (/adhan|azan|athan|ezan|أذان/i.test(x.title) ? 3 : 0);
items.sort((a, b) => score(b) - score(a) || b.size - a.size);
console.log('aday sayısı:', items.length);
for (const x of items) console.log(`ADAY | ${x.title} | ${x.lic} | ${x.artist} | ${Math.round(x.size / 1024)}KB | ${x.desc.slice(0, 90)}`);
const out = [];
for (const x of items.slice(0, 16)) {
  try {
    const n = String(out.length + 2).padStart(2, '0');
    const ext = x.url.split('?')[0].split('.').pop().toLowerCase();
    const buf = Buffer.from(await (await fetch(x.url, { headers: H })).arrayBuffer());
    writeFileSync(`${DIR}/src-${n}.${ext}`, buf);
    out.push({ n, ...x, src: `src-${n}.${ext}`, page: 'https://commons.wikimedia.org/wiki/' + encodeURIComponent(x.title.replace(/ /g, '_')) });
  } catch (e) { console.log('indirilemedi', x.title, e.message); }
}
writeFileSync(DIR + '/candidates.json', JSON.stringify(out, null, 1));
console.log('indirilen:', out.length);
