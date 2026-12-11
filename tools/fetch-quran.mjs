// Kuran metnini (Osmanlı hattı) ve Diyanet mealini indirip www/data/quran.json olarak kaydeder.
// GitHub Actions'ta çalışır: node tools/fetch-quran.mjs
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
mkdirSync('www/data', { recursive: true });

const OUT = 'www/data/quran.json';
if (existsSync(OUT) && !process.argv.includes('--force')) {
  const cur = JSON.parse(readFileSync(OUT, 'utf8'));
  if (!cur.sample && cur.ayahs?.length === 6236) { console.log('quran.json zaten tam, atlandı'); process.exit(0); }
}

async function get(url) {
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(url);
      if (r.ok) return (await r.json()).data;
      console.log(url, r.status);
    } catch (e) { console.log(url, e.message); }
    await new Promise(r => setTimeout(r, 3000 * (i + 1)));
  }
  throw new Error('indirilemedi: ' + url);
}

const ar = await get('https://api.alquran.cloud/v1/quran/quran-uthmani');
const tr = await get('https://api.alquran.cloud/v1/quran/tr.diyanet');

const surahs = [], ayahs = [];
for (let si = 0; si < 114; si++) {
  const s = ar.surahs[si], t = tr.surahs[si];
  surahs.push({ n: s.number, ar: s.name, en: s.englishName, c: s.ayahs.length, t: s.revelationType === 'Meccan' ? 'Mekki' : 'Medeni' });
  s.ayahs.forEach((a, ai) => {
    let text = a.text.replace(/^﻿/, '').trim();
    if (a.numberInSurah === 1 && s.number !== 1 && s.number !== 9 && text.startsWith('بِسْمِ')) {
      text = text.split(/\s+/).slice(4).join(' ');
    }
    ayahs.push([s.number, a.numberInSurah, a.page, a.juz, text, t.ayahs[ai].text.trim(), a.sajda ? 1 : 0]);
  });
}
if (ayahs.length !== 6236) throw new Error('ayet sayısı hatalı: ' + ayahs.length);
writeFileSync(OUT, JSON.stringify({ sample: false, source: 'alquran.cloud quran-uthmani + tr.diyanet', surahs, ayahs }));
console.log('yazıldı', OUT, ayahs.length);
