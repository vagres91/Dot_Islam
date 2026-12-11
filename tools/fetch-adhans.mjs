// Wikimedia Commons'taki özgür lisanslı ezan kayıtlarından seçilmiş liste (elle seçildi, hepsi gerçek ezan).
// assets/ezanlar/src-NN.* olarak indirir, bilgiler assets/ezanlar/candidates.json'a yazılır.
// Dönüştürme (ffmpeg) tools/convert-adhans.sh ile yapılır. GitHub Actions'ta çalışır.
import { writeFileSync, existsSync, mkdirSync } from 'node:fs';
const DIR = 'assets/ezanlar';
mkdirSync(DIR, { recursive: true });
if (existsSync(DIR + '/list.json') && !process.argv.includes('--force')) { console.log('ezan listesi var, atlandı'); process.exit(0); }
const H = { 'User-Agent': 'DotIslamBuild/1.0 (https://github.com/vagres91/Dot_Islam; GitHub Actions)' };
// [Commons dosya adı, uygulamada görünen ad, kayıttan kaç saniye sonra başlasın]
const SEC = [
  ['File:Call to prayer by Sabah Fakhry.mp3', 'Sabah Fahri (Halep usulü)', 0],
  ['File:AzaanMaahur.ogg', 'Mahur makamı (Saeed Hatamzadeh)', 0],
  ['File:33937 ejaz215 call-to-prayer-from-the-prophet-s-mo.ogg', 'Mescid-i Nebevi (Medine)', 0],
  ['File:Oración Al-Azzan.ogg', 'Medine akşam ezanı', 0],
  ['File:Llamada a oración Mezquita Hassan II.wav', 'Hasan II Camii (Kazablanka)', 0],
  ['File:Athan during Ramadan 2.wav', 'Ramazan ezanı 1', 0],
  ['File:Athan in Ramadan.wav', 'Ramazan ezanı 2', 0],
  ['File:Beautiful adhan.ogg', 'Huzurlu ezan', 0],
  ['File:Azan.ogg', 'Klasik ezan', 0],
  ['File:Adhan.ogg', 'Kısa ezan', 0],
  ['File:Call to prayer.ogg', 'Afrika ezanı', 0]
];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const strip = s => (s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const api = 'https://commons.wikimedia.org/w/api.php?format=json&origin=*&action=query&prop=imageinfo&iiprop=url|size|mime|extmetadata&titles=' + encodeURIComponent(SEC.map(x => x[0]).join('|'));
const j = await (await fetch(api, { headers: H })).json();
const info = new Map();
for (const p of Object.values(j.query?.pages || {})) {
  const ii = p.imageinfo?.[0]; if (!ii) { console.log('bulunamadı', p.title); continue; }
  const norm = (j.query.normalized || []).find(n => n.to === p.title);
  info.set(norm ? norm.from : p.title, { url: ii.url, lic: strip(ii.extmetadata?.LicenseShortName?.value), artist: strip(ii.extmetadata?.Artist?.value).slice(0, 60) });
}
const out = [];
for (const [title, ad, skip] of SEC) {
  const x = info.get(title); if (!x) { console.log('bilgi yok', title); continue; }
  if (!/^(cc0|cc[ -]by|public domain|pd)/i.test(x.lic) || /nc|nd/i.test(x.lic)) { console.log('lisans uygun değil', title, x.lic); continue; }
  const n = String(out.length + 2).padStart(2, '0'), ext = x.url.split('?')[0].split('.').pop().toLowerCase();
  let ok = false;
  for (let i = 0; i < 4 && !ok; i++) {
    try {
      await sleep(2500 * (i + 1));
      const r = await fetch(x.url, { headers: H });
      if (!r.ok) { console.log('indirme', r.status, title); continue; }
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length < 100000) { console.log('çok küçük', title, buf.length); continue; }
      writeFileSync(`${DIR}/src-${n}.${ext}`, buf); ok = true;
    } catch (e) { console.log('hata', title, e.message); }
  }
  if (!ok) continue;
  out.push({ n, title, ad, skip, lic: x.lic, artist: x.artist, src: `src-${n}.${ext}`, page: 'https://commons.wikimedia.org/wiki/' + encodeURIComponent(title.replace(/ /g, '_')) });
  console.log('indirildi', n, title, x.lic);
}
writeFileSync(DIR + '/candidates.json', JSON.stringify(out, null, 1));
console.log('indirilen:', out.length);
