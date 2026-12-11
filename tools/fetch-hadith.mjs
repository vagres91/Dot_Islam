// Türkçe hadis kitaplarını (fawazahmed0/hadith-api, Unlicense) indirip www/data/hadis/ altına yazar.
// GitHub Actions'ta çalışır: node tools/fetch-hadith.mjs  (--force ile yeniden indirir)
import { writeFileSync, existsSync, mkdirSync } from 'node:fs';
const OUT = 'www/data/hadis';
mkdirSync(OUT, { recursive: true });
if (existsSync(OUT + '/index.json') && !process.argv.includes('--force')) { console.log('hadis verisi zaten var, atlandı'); process.exit(0); }

const BASES = ['https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1', 'https://raw.githubusercontent.com/fawazahmed0/hadith-api/1'];
async function getJson(path) {
  for (let i = 0; i < 3; i++) for (const b of BASES) {
    const url = /^https?:/.test(path) ? path : b + path;
    try { const r = await fetch(url); if (r.ok) return await r.json(); console.log(url, r.status); } catch (e) { console.log(url, e.message); }
    if (/^https?:/.test(path)) break;
  }
  return null;
}
const BOOKS = {
  bukhari: ['buhari', 'Sahîh-i Buhârî', 'Buhârî'], muslim: ['muslim', 'Sahîh-i Müslim', 'Müslim'],
  abudawud: ['ebudavud', 'Sünen-i Ebû Dâvûd', 'Ebû Dâvûd'], tirmidhi: ['tirmizi', 'Sünen-i Tirmizî', 'Tirmizî'],
  nasai: ['nesai', 'Sünen-i Nesâî', 'Nesâî'], ibnmajah: ['ibnmace', 'Sünen-i İbn Mâce', 'İbn Mâce'], malik: ['muvatta', 'Muvatta', 'Muvatta']
};
const eds = await getJson('/editions.json');
if (!eds) { console.log('editions.json alınamadı'); process.exit(0); }
const index = [];
for (const [key, info] of Object.entries(eds)) {
  const col = info.collection || [];
  const tur = col.find(c => c.language === 'Turkish' || /^tur-/.test(c.name));
  console.log(key, col.map(c => c.name).join(','));
  if (!tur || !BOOKS[key]) continue;
  const ara = col.find(c => c.name === 'ara-' + key) || col.find(c => c.language === 'Arabic');
  const t = await getJson(`/editions/${tur.name}.min.json`) || await getJson(`/editions/${tur.name}.json`);
  if (!t?.hadiths) { console.log('alınamadı', tur.name); continue; }
  const a = ara ? (await getJson(`/editions/${ara.name}.min.json`) || await getJson(`/editions/${ara.name}.json`)) : null;
  const arMap = new Map((a?.hadiths || []).map(h => [h.hadithnumber, (h.text || '').trim()]));
  const rows = [];
  for (const h of t.hadiths) {
    const tr = (h.text || '').replace(/\s+/g, ' ').trim();
    if (!tr) continue;
    rows.push([h.hadithnumber, h.reference?.book ?? 0, tr, arMap.get(h.hadithnumber) || '']);
  }
  const [id, ad, kisa] = BOOKS[key];
  const sections = t.metadata?.sections || {};
  console.log(id, rows.length, 'hadis; örnek bölümler:', Object.entries(sections).slice(0, 4).map(x => x.join('=')).join(' | '));
  console.log('örnek:', rows[0]?.[2]?.slice(0, 160));
  writeFileSync(`${OUT}/${id}.json`, JSON.stringify({ id, ad, kisa, sections, rows }));
  index.push({ id, ad, kisa, n: rows.length });
}
const order = ['buhari', 'muslim', 'ebudavud', 'tirmizi', 'nesai', 'ibnmace', 'muvatta'];
index.sort((x, y) => order.indexOf(x.id) - order.indexOf(y.id));
if (index.length) writeFileSync(`${OUT}/index.json`, JSON.stringify(index));
console.log('hadis kitapları:', index.map(b => `${b.id}(${b.n})`).join(' ') || 'yok');
