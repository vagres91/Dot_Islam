// Wikimedia Commons'tan özgür lisanslı bir ezan kaydı bulur, assets/ezan-src.* olarak indirir.
// Kaynak ve lisans assets/ezan-source.json'a yazılır. GitHub Actions'ta çalışır.
import { writeFileSync, existsSync } from 'node:fs';
if (existsSync('assets/ezan.ogg')) { console.log('ezan.ogg var, atlandı'); process.exit(0); }
const api = 'https://commons.wikimedia.org/w/api.php?format=json&origin=*&action=query&generator=search&gsrnamespace=6&gsrlimit=40' +
  '&prop=imageinfo&iiprop=url|size|mime|extmetadata&gsrsearch=' + encodeURIComponent('adhan OR azan OR ezan filetype:audio');
const H = { 'User-Agent': 'DotIslamBuild/1.0 (GitHub Actions)' };
const j = await (await fetch(api, { headers: H })).json();
const items = Object.values(j.query?.pages || {}).map(p => ({ title: p.title, ...(p.imageinfo?.[0] || {}) }))
  .filter(x => /^audio\//.test(x.mime || '') && x.size > 100000 && x.size < 15e6)
  .filter(x => /adhan|azan|ezan|athan/i.test(x.title))
  .map(x => ({ ...x, lic: x.extmetadata?.LicenseShortName?.value || '' }))
  .filter(x => /cc|public domain|pd/i.test(x.lic));
console.log(items.map(x => `${x.title} | ${x.lic} | ${x.size}`).join('\n'));
if (!items.length) throw new Error('uygun ezan kaydı bulunamadı');
// Başlığında "Makkah/Mecca/Fajr" olmayan genel ezanı tercih et, yoksa ilki
const pick = items.find(x => !/fajr|sabah/i.test(x.title)) || items[0];
const buf = Buffer.from(await (await fetch(pick.url, { headers: H })).arrayBuffer());
const ext = pick.url.split('.').pop().toLowerCase();
writeFileSync('assets/ezan-src.' + ext, buf);
writeFileSync('assets/ezan-source.json', JSON.stringify({
  title: pick.title, url: pick.url, license: pick.lic,
  artist: (pick.extmetadata?.Artist?.value || '').replace(/<[^>]+>/g, '').trim(),
  page: 'https://commons.wikimedia.org/wiki/' + encodeURIComponent(pick.title.replace(/ /g, '_'))
}, null, 1));
console.log('seçildi:', pick.title, pick.lic, 'src ext', ext);
