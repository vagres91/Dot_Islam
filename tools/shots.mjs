// Ekran görüntüleri: node tools/shots.mjs <url> <outdir>
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
const [url, out] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'tr-TR', timezoneId: 'Europe/Istanbul', isMobile: true, hasTouch: true });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
await p.addInitScript(() => { if (!localStorage.getItem('di.settings')) { localStorage.setItem('di.settings', JSON.stringify({ name: 'Hakan', theme: 'light' })); localStorage.setItem('di.onb', 'true'); localStorage.setItem('di.notes', JSON.stringify({ '2:255': 'Ayetel Kürsi: her gece yatmadan önce oku.' })); } });
await p.goto(url); await p.waitForTimeout(1500);
const shot = async n => { await p.waitForTimeout(500); await p.screenshot({ path: `${out}/${n}.png` }); };
await shot('1-ana-sayfa');
await p.click('[data-tab=daily]'); await shot('2-gunun-ayeti');
await p.click('[data-tab=quran]'); await shot('3-kuran-liste');
await p.click('[data-surah="2"]'); await p.waitForTimeout(600); await shot('4-okuyucu-aydinlik');
// sayfa çevirme anı
await p.evaluate(() => document.querySelector('#rNext').click()); await p.waitForTimeout(260); await p.screenshot({ path: `${out}/5-sayfa-cevirme.png` }); await p.waitForTimeout(600);
await p.click('#rTheme'); await shot('6-okuyucu-koyu');
await p.click('#rMeal'); await shot('7-okuyucu-sadece-arapca');
await p.click('#rMeal');
await p.click('.page:last-child .ay'); await shot('8-ayet-menu');
await p.mouse.click(195, 40); await p.waitForTimeout(400);
await p.click('#rBack'); await p.waitForTimeout(300);
await p.click('[data-tab=prayer]'); await shot('9-namaz-vakitleri-koyu');
await p.click('[data-tab=settings]'); await p.click('input[name=th][value=light]'); await shot('10-ayarlar');
await p.click('[data-tab=prayer]'); await p.click('[data-act=city]'); await shot('11-konum-sec');
console.log(errs.length ? 'HATALAR:\n' + errs.join('\n') : 'hata yok');
await b.close();
