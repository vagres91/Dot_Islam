// db İslam ana uygulama
{
const M = window.META, P = window.PRAYER;
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const AR_D = '٠١٢٣٤٥٦٧٨٩';
const arNum = n => String(n).replace(/\d/g, d => AR_D[d]);
const LAB = (() => { try { return window.top !== window; } catch { return true; } })();
const ic = name => `<svg class="i" aria-hidden="true"><use href="#i-${name}"/></svg>`;

// ---------- kalıcı depolama ----------
const store = {
  get(k, def) { try { const v = localStorage.getItem('di.' + k); return v == null ? def : JSON.parse(v); } catch { return def; } },
  set(k, v) { try { localStorage.setItem('di.' + k, JSON.stringify(v)); } catch {} }
};
const S = Object.assign({ name: '', theme: 'system', reciter: 'ar.alafasy', meal: true, arSize: 28, trSize: 17,
  loc: { name: 'İstanbul', lat: 41.01, lng: 28.98, tz: 'Europe/Istanbul' } }, store.get('settings', {}));
// Hafız, tema, okuyucu teması ve meal tercihi profile aittir ve cihazlar arasında eşitlenir.
// Yazı boyutu, sayfa çevirme, bildirimler ve konum cihaza özeldir.
const PREF_KEYS = ['reciter', 'theme', 'rtheme', 'meal'];
const saveS = () => { store.set('settings', S); for (const k of PREF_KEYS) if (S[k] !== undefined) window.PROF.set('p.' + k, S[k]); };
// Kalınan yerler, notlar ve ad seçili profile aittir (js/profile.js)
const PR = window.PROF;
let notes = PR.notes();                 // { "2:255": "metin" }
let lastPage = PR.get('lastPage', 1);
let viewStale = false;                  // bir pencere açıkken profil verisi değiştiyse pencere kapanınca sayfayı tazele
S.name = PR.get('name', S.name || '');
function loadPrefs() {           // profildeki tercihleri S'ye uygula; değişenleri döndür
  const ch = [];
  for (const k of PREF_KEYS) { const v = PR.get('p.' + k); if (v != null && JSON.stringify(v) !== JSON.stringify(S[k])) { S[k] = v; ch.push(k); } }
  return ch;
}
loadPrefs();
for (const k of PREF_KEYS) PR.seed('p.' + k, S[k]);

// ---------- tema ----------
const mq = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const dark = S.theme === 'dark' || (S.theme === 'system' && mq.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('meta[name=theme-color]').content = readerOpen ? (window.RTHEMES && typeof curRTheme === 'function' ? curRTheme().page : (dark ? '#16120b' : '#efe1bd')) : '#0b6b3a';
  syncBars();
}
// Android durum/gezinme çubuklarını ekranın üst ve alt rengine boya (beyaz şerit kalmasın)
function cssHex(c) {
  const m = String(c).match(/rgba?\(([^)]+)\)/); if (!m) return null;
  const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
  if (a === 0) return null;
  return '#' + [r, g, b].map(x => Math.round(x).toString(16).padStart(2, '0')).join('');
}
const isLight = h => { const n = parseInt(h.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; return (0.299 * r + 0.587 * g + 0.114 * b) > 150; };
let barsT = 0, lastBars = '';
addEventListener('splashdone', () => syncBars());
function syncBars() {
  clearTimeout(barsT);
  barsT = setTimeout(() => {
    const W = window.Capacitor?.isNativePlatform?.() && window.Capacitor.Plugins?.Widgets;
    if (!W?.setBars) return;
    const bg = el => el && cssHex(getComputedStyle(el).backgroundColor);
    const body = bg(document.body) || '#f3f6f2';
    let top, bottom;
    if (document.getElementById('splash')) top = bottom = '#0b6b3a';
    else if (liveOpen) top = bottom = bg($('#live')) || body;
    else if (readerOpen) { top = bg($('.rbar')) || body; bottom = bg($('#reader')) || top; }
    else { top = body; bottom = bg($('.tabs')) || body; }
    const k = top + bottom; if (k === lastBars) return; lastBars = k;
    W.setBars({ top, bottom, lightTop: isLight(top), lightBottom: isLight(bottom) }).catch?.(() => {});
  }, 30);
}
mq.addEventListener?.('change', applyTheme);

// ---------- toast ----------
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }

// ---------- Kuran verisi ----------
let Q = null, byRef = new Map(), pages = [], juzStart = [];
async function loadQuran() {
  const r = await fetch('data/quran.json');
  Q = await r.json();
  Q.ayahs.forEach((a, i) => {
    byRef.set(a[0] + ':' + a[1], i);
    (pages[a[2]] ||= []).push(i);
    if (!juzStart[a[3]]) juzStart[a[3]] = a[2];
  });
  Q.maxPage = pages.length - 1;
  if (!pages[lastPage]) lastPage = pages.findIndex(Boolean);
}
const ay = i => { const a = Q.ayahs[i]; return { i, s: a[0], a: a[1], page: a[2], juz: a[3], ar: a[4], tr: a[5], ref: a[0] + ':' + a[1] }; };
const sname = s => M.sureler[s - 1];
// Global ayet numarası (1..6236): ses dosyaları buna göre adlandırılır
const globalNo = i => Q.sample ? (Q.ayahs[i][7] || i + 1) : i + 1;

// ---------- tarih yardımcıları ----------
const DAY = 864e5;
const today0 = () => { const d = new Date(); d.setHours(12, 0, 0, 0); return d; };
const hijriFmt = new Intl.DateTimeFormat('en-US-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric', year: 'numeric' });
function hijri(date) {
  const p = {}; for (const x of hijriFmt.formatToParts(date)) p[x.type] = parseInt(x.value, 10);
  return { y: p.year, m: p.month, d: p.day };
}
const trDate = (d, o = { day: 'numeric', month: 'long', weekday: 'long' }) => d.toLocaleDateString('tr-TR', o);

function upcomingDays() {
  const start = today0(), found = {};
  for (let k = 0; k < 400 && Object.keys(found).length < M.gunler.length; k++) {
    const d = new Date(start.getTime() + k * DAY), h = hijri(d);
    for (const g of M.gunler) {
      if (found[g.id] != null) continue;
      if (g.ozel === 'regaip') {
        const n = hijri(new Date(d.getTime() + DAY));
        if (d.getDay() === 4 && n.m === 7 && n.d <= 7) found[g.id] = k;
      } else if (h.m === g.m && h.d === g.d) found[g.id] = k;
    }
  }
  return M.gunler.filter(g => found[g.id] != null)
    .map(g => ({ ...g, days: found[g.id], date: new Date(start.getTime() + found[g.id] * DAY) }))
    .sort((a, b) => a.days - b.days);
}
function countText(e) {
  if (e.days === 0) return `Bugün ${e.bugun || e.ad}${e.gece ? ' (bu akşam)' : ''}`;
  if (e.days === 1) return `${e.ad} yarın${e.gece ? ' akşam' : ''}`;
  return `${e.yon} <b>${e.days} gün</b> var`;
}
function greeting(d = new Date()) {
  const h = d.getHours();
  if (h >= 5 && h < 11) return 'Günaydın';
  if (h >= 11 && h < 17) return 'İyi günler';
  if (h >= 17 && h < 22) return 'İyi akşamlar';
  return 'İyi geceler';
}

// ---------- namaz yardımcıları ----------
const KEYS = ['imsak', 'gunes', 'ogle', 'ikindi', 'aksam', 'yatsi'];
const locTz = () => S.loc.tz || Intl.DateTimeFormat().resolvedOptions().timeZone;
function ymdIn(date, tz) {
  const p = {}; for (const x of new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(date)) p[x.type] = +x.value;
  return [p.year, p.month, p.day];
}
const fmtT = (t, tz = locTz()) => isNaN(t) ? '--:--' : new Date(t).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: tz });
function timesFor(offsetDays = 0) {
  const [y, m, d] = ymdIn(new Date(Date.now() + offsetDays * DAY), locTz());
  return P.vakitler(y, m, d, S.loc.lat, S.loc.lng);
}
function nextPrayer() {
  const now = Date.now(), t = timesFor(0);
  for (const k of KEYS) if (t[k] > now) return { k, t: t[k], cur: KEYS[KEYS.indexOf(k) - 1] || 'yatsi' };
  return { k: 'imsak', t: timesFor(1).imsak, cur: 'yatsi' };
}
function dur(ms) {
  const m = Math.max(0, Math.round(ms / 60000)), h = Math.floor(m / 60);
  return h ? `${h} sa ${m % 60} dk` : `${m} dk`;
}

// ---------- günün ayeti ----------
function dailyIndex(offset = 0) {
  const d = today0(); const n = Math.floor((d.getTime() - d.getTimezoneOffset() * 6e4) / DAY) + offset;
  const list = M.gununAyeti.map(([s, a]) => byRef.get(s + ':' + a)).filter(i => i != null);
  if (!list.length) return 0;
  return list[((n % list.length) + list.length) % list.length];
}

// ================== GÖRÜNÜMLER ==================
let tab = 'home', listMode = 'sure', dailyOffset = 0, randomDaily = null;
const view = $('#view');

function render() {
  document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-current', b.dataset.tab === tab ? 'page' : 'false'));
  view.innerHTML = ({ home: vHome, daily: vDaily, hadis: vHadis, quran: vQuran, prayer: vPrayer, settings: vSettings })[tab]();
  if (tab === 'settings') bindSettings();
  if (tab === 'hadis') bindHadis();
  if (tab === 'quran') { const s = $('#q'); s && s.addEventListener('input', () => filterList(s.value)); }
}

function vHome() {
  const ev = upcomingDays(), first = ev[0], np = nextPrayer(), h = hijri(today0());
  const vi = ay(dailyIndex());
  const dh = dailyHadis(0);
  const name = S.name ? ' ' + esc(S.name) : '';
  const friday = new Date().getDay() === 5 ? '<div class="count">Hayırlı cumalar</div>' : '';
  return `
  <section class="hero">
    <div class="brand"><svg class="logo" viewBox="0 0 120 120"><use href="#logo"/></svg>db İslam
      <small>${esc(trDate(new Date()))}<br>${esc(S.loc.name)}</small></div>
    <h1 class="greet">${greeting()}${name}</h1>
    ${first ? `<div class="count">${countText(first)}</div>` : ''}
    ${friday}
    <div class="hijri">${h.d} ${M.hicriAylar[h.m - 1]} ${h.y}</div>
  </section>
  <div class="cards">
    <button class="card" data-go="prayer" style="text-align:start">
      <h2>${ic('clock')}Sıradaki vakit <span class="more">Tümü</span></h2>
      <div class="next"><span class="big">${fmtT(np.t)}</span><span class="lbl">${P.adlar[np.k]} · ${P.yon[np.k]} ${dur(np.t - Date.now())} var</span></div>
    </button>
    <div class="card">
      <h2>${ic('moon')}Mübarek günler</h2>
      <ul class="ev">${ev.slice(0, 5).map(e => `<li><span class="n">${esc(e.ad)}<small>${esc(trDate(e.date, { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' }))}${e.gece ? ' akşamı' : ''}</small></span><span class="d"><span class="pill">${e.days === 0 ? 'Bugün' : e.days + ' gün'}</span></span></li>`).join('')}</ul>
    </div>
    <div class="wide">
      <div class="verse sm">
        <div class="pill" style="display:table;margin:0 auto 6px">Günün Ayeti</div>
        <p class="ar">${esc(vi.ar)}</p>
        <p class="tr">${esc(vi.tr)}</p>
        <div class="ref">${esc(sname(vi.s))} Suresi, ${vi.a}. ayet</div>
        <div class="actions"><button class="btn ghost" data-open="${vi.i}">${ic('book')}Aç</button><button class="btn" data-play="${vi.i}" data-one="1">${ic('play')}Dinle</button></div>
      </div>
    </div>
    <div class="wide">
      <div class="verse sm hadis-day">
        <div class="pill" style="display:table;margin:0 auto 10px">Günün Hadisi</div>
        <p class="tr">${esc(dh.t)}</p>
        <div class="ref">${esc(dh.k)}</div>
        <div class="actions"><button class="btn ghost" data-tab="hadis">${ic('scroll')}Hadisler</button><button class="btn ghost" data-hcopy="sel:${dh.n}">${ic('copy')}Kopyala</button></div>
      </div>
    </div>
  </div>${Q.sample ? '<p class="sample">Önizleme: tam Kuran verisi henüz yüklenmedi, şu an örnek sayfa gösteriliyor.</p>' : ''}`;
}

function vDaily() {
  const i = randomDaily ?? dailyIndex(dailyOffset), v = ay(i);
  const d = new Date(today0().getTime() + dailyOffset * DAY);
  return `
  <header class="page-title"><h1>Günün Ayeti</h1><p>${randomDaily != null ? 'Rastgele bir ayet' : esc(trDate(d, { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' }))}</p></header>
  <div class="verse">
    <p class="ar" style="font-size:${S.arSize + 4}px">${esc(v.ar)}</p>
    <p class="tr">${esc(v.tr)}</p>
    <div class="ref">${esc(sname(v.s))} Suresi, ${v.a}. ayet · Sayfa ${v.page}</div>
  </div>
  <div class="actions">
    <button class="btn" data-play="${i}" data-one="1">${ic('play')}Dinle</button>
    <button class="btn ghost" data-open="${i}">${ic('book')}Kuran'da aç</button>
    <button class="btn ghost" data-copy="${i}">${ic('copy')}Kopyala</button>
    <button class="btn ghost" data-note="${i}">${ic('edit')}Not</button>
  </div>
  <div class="actions">
    <button class="btn ghost" data-daily="-1">${ic('left')}Önceki gün</button>
    <button class="btn ghost" data-daily="rand">${ic('shuffle')}Rastgele</button>
    <button class="btn ghost" data-daily="1" ${dailyOffset >= 0 && randomDaily == null ? 'disabled style="opacity:.4"' : ''}>Sonraki gün${ic('right')}</button>
  </div>
  ${notes[v.ref] ? `<div class="card" style="margin-top:16px"><h2>${ic('edit')}Notun</h2><p style="margin:0;white-space:pre-wrap">${esc(notes[v.ref])}</p></div>` : ''}`;
}

// ================== HADİSLER ==================
let hIdx, hBook = null, hData = {}, hQ = '', hLimit = 30, hStart = 0;   // hStart: listede gösterilen ilk hadis (kaldığın yerden açınca)
function loadHadisIndex() {
  if (hIdx !== undefined) return;
  hIdx = null;
  fetch('data/hadis/index.json').then(r => r.ok ? r.json() : []).catch(() => []).then(j => { hIdx = Array.isArray(j) ? j : []; if (tab === 'hadis' && !hBook) render(); });
}
const hNorm = s => s.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const hCard = (tr, ref, copy, ar) => `<article class="hd"><p class="tr">${esc(tr)}</p>${ar ? `<details class="har"><summary>Arapçası</summary><p class="ar">${esc(ar)}</p></details>` : ''}<div class="hf"><span>${esc(ref)}</span><button data-hcopy="${copy}" aria-label="Kopyala">${ic('copy')}</button></div></article>`;
function vHadis() {
  loadHadisIndex();
  if (hBook) return vHadisBook();
  const books = hIdx == null ? '<p class="empty">Kitaplar yükleniyor…</p>' : hIdx.length ? `<ul class="list">${hIdx.map(b => `<li><button data-hbook="${b.id}"><span class="num"><span>${esc(b.kisa[0])}</span></span><span class="t"><b>${esc(b.ad)}</b><small>${b.n.toLocaleString('tr-TR')} hadis</small></span></button></li>`).join('')}</ul>` : '';
  return `
  <header class="page-title"><h1>Hadisler</h1><p>Seçme hadisler${hIdx?.length ? ' ve hadis kitapları' : ''}</p></header>
  ${hResumeBtn()}
  ${books ? `<h2 class="sec">Hadis kitapları</h2>${books}` : ''}
  <h2 class="sec">Seçme hadisler</h2>
  <input class="search" id="hq" type="search" placeholder="Seçme hadislerde ara" autocomplete="off">
  <div class="hlist" id="hres">${HADIS.map((h, n) => hCard(h.t, h.k, 'sel:' + n)).join('')}</div>`;
}
function hResumeBtn() {
  const h = PR.get('hadis'), b = h && (hIdx || []).find(x => x.id === h.b);
  return b ? `<button class="resume" data-hresume="1">${ic('scroll')}<span><small>Kaldığın yer</small><b>${esc(b.ad)} · ${esc(String(h.n))}. hadis</b></span></button>` : '';
}
let hPosT = 0;
function trackHadis() {             // kitapta ekranın üstündeki hadisi kaldığın yer olarak kaydet
  clearTimeout(hPosT); hPosT = setTimeout(() => {
    if (tab !== 'hadis' || !hBook || hQ.trim() || readerOpen) return;
    const top = ($('.top')?.offsetHeight || 0) + 8;
    const el = [...view.querySelectorAll('.hd [data-hcopy]')].map(x => x.closest('.hd')).find(a => a.getBoundingClientRect().bottom > top + 40);
    if (!el) return;
    const i = +el.querySelector('[data-hcopy]').dataset.hcopy.split(':')[1], d = hData[hBook];
    if (d && d.rows[i]) PR.set('hadis', { b: hBook, i, n: d.rows[i][0] });
  }, 400);
}
addEventListener('scroll', trackHadis, { passive: true });
function vHadisBook() {
  const b = (hIdx || []).find(x => x.id === hBook) || { ad: '', kisa: '' };
  return `
  <header class="page-title hbook"><button class="hback" data-hback="1" aria-label="Geri">${ic('left')}</button><div><h1>${esc(b.ad)}</h1><p>${b.n ? b.n.toLocaleString('tr-TR') + ' hadis' : ''}</p></div></header>
  <input class="search" id="hq" type="search" placeholder="Bu kitapta ara (kelime ya da hadis no)" autocomplete="off" value="${esc(hQ)}">
  <div class="hlist" id="hres">${hData[hBook] ? hBookList() : '<p class="empty">Yükleniyor…</p>'}</div>`;
}
function hBookList() {
  const d = hData[hBook]; if (!d) return '';
  const q = hNorm(hQ.trim());
  let rows = d.rows.map((r, i) => i);
  if (q) rows = /^\d+$/.test(q) ? rows.filter(i => String(d.rows[i][0]) === q) : rows.filter(i => (d.norm[i] ??= hNorm(d.rows[i][2])).includes(q));
  if (!rows.length) return '<p class="empty">Sonuç yok</p>';
  const st = q ? 0 : Math.min(hStart, rows.length - 1), left = rows.length - (st + hLimit);
  return (st > 0 ? `<button class="btn ghost more-btn" data-hprev="1">Önceki hadisleri göster</button>` : '') +
    rows.slice(st, st + hLimit).map(i => { const r = d.rows[i]; return hCard(r[2], `${d.kisa}, ${r[0]}`, `${hBook}:${i}`, r[3]); }).join('') +
    (left > 0 ? `<button class="btn ghost more-btn" data-hmore="1">Daha fazla göster (${left.toLocaleString('tr-TR')} kaldı)</button>` : '');
}
function openHadisBook(id, at) {
  hBook = id; hQ = ''; hLimit = 30; hStart = at > 0 ? at : 0; render(); scrollTo(0, 0); pushNav('hbook');
  const goAt = () => { if (at == null) return; const a = view.querySelector(`[data-hcopy="${id}:${at}"]`)?.closest('.hd'); if (a) scrollTo(0, a.getBoundingClientRect().top + scrollY - ($('.top')?.offsetHeight || 0) - 12); };
  if (hData[id]) requestAnimationFrame(goAt);
  else fetch(`data/hadis/${id}.json`).then(r => r.json()).then(j => { j.norm = []; hData[id] = j; if (hBook === id) { const el = $('#hres'); if (el) { el.innerHTML = hBookList(); requestAnimationFrame(goAt); } } })
    .catch(() => { const el = $('#hres'); if (el) el.innerHTML = '<p class="empty">Kitap açılamadı</p>'; });
}
function closeHadisBook(fromPop) { if (!hBook) return; hBook = null; if (!fromPop) popNav('hbook'); if (tab === 'hadis') { render(); scrollTo(0, 0); } }
function bindHadis() {
  const s = $('#hq'); if (!s) return;
  let t = 0;
  s.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => {
    hQ = s.value; hLimit = 30; if (hQ.trim()) hStart = 0;
    if (hBook) { $('#hres').innerHTML = hBookList(); return; }
    const q = hNorm(hQ.trim());
    $('#hres').innerHTML = HADIS.map((h, n) => (!q || hNorm(h.t + ' ' + h.k).includes(q)) ? hCard(h.t, h.k, 'sel:' + n) : '').join('') || '<p class="empty">Sonuç yok</p>';
  }, hBook ? 250 : 80); });
}
function hadisText(key) {
  const [id, n] = key.split(':');
  if (id === 'sel') { const h = HADIS[+n]; return `${h.t}\n(${h.k})`; }
  const d = hData[id], r = d && d.rows[+n]; return r ? `${r[2]}\n(${d.kisa}, ${r[0]})` : '';
}

function vQuran() {
  const lp = pages[lastPage] ? ay(pages[lastPage][0]) : null;
  let body = '';
  if (listMode === 'sure') {
    body = `<input class="search" id="q" type="search" placeholder="Sure ara (ör. Yasin, Mülk, 36)" autocomplete="off">
    <ul class="list" id="slist">${Q.surahs.map(s => `<li data-k="${esc((s.n + ' ' + sname(s.n) + ' ' + s.en).toLocaleLowerCase('tr'))}"><button data-surah="${s.n}">
      <span class="num"><span>${s.n}</span></span><span class="t"><b>${esc(sname(s.n))}</b><small>${s.t} · ${s.c} ayet</small></span><span class="a">${esc(s.ar.replace(/^سُورَةُ\s*/, ''))}</span></button></li>`).join('')}</ul>`;
  } else if (listMode === 'cuz') {
    body = `<ul class="list">${juzStart.map((p, j) => p ? `<li><button data-page="${p}"><span class="num"><span>${j}</span></span><span class="t"><b>${j}. Cüz</b><small>${esc(sname(ay(pages[p][0]).s))} · Sayfa ${p}</small></span></button></li>` : '').join('')}</ul>`;
  } else {
    const ks = Object.keys(notes).filter(k => byRef.has(k)).sort((a, b) => byRef.get(a) - byRef.get(b));
    body = ks.length ? `<ul class="list">${ks.map(k => { const v = ay(byRef.get(k)); return `<li><button data-open="${v.i}"><span class="num"><span>${v.a}</span></span><span class="t"><b>${esc(sname(v.s))} ${v.a}</b><span class="note-txt">${esc(notes[k])}</span></span></button></li>`; }).join('')}</ul>`
      : `<div class="empty">${ic('edit')}<p>Henüz not yok. Okurken bir ayete dokunup not ekleyebilirsin.</p></div>`;
  }
  return `
  <header class="page-title"><h1>Kur'an-ı Kerim</h1><p>Arapça metin ve Diyanet meali</p></header>
  ${lp ? `<button class="resume" data-page="${lastPage}">${ic('book')}<span><small>Kaldığın yer</small><b>${esc(sname(lp.s))} · Sayfa ${lastPage}</b></span></button>` : ''}
  <div class="seg" role="group">${[['sure', 'Sureler'], ['cuz', 'Cüzler'], ['not', 'Notlarım']].map(([k, t]) => `<button data-mode="${k}" aria-pressed="${listMode === k}">${t}</button>`).join('')}</div>
  ${body}`;
}
function filterList(q) {
  q = q.trim().toLocaleLowerCase('tr').replace(/[âàá]/g, 'a').replace(/[îí]/g, 'i').replace(/[ûú]/g, 'u');
  document.querySelectorAll('#slist li').forEach(li => {
    const k = li.dataset.k.replace(/[âàá]/g, 'a').replace(/[îí]/g, 'i').replace(/[ûú]/g, 'u').replace(/'/g, '');
    li.hidden = q && !k.includes(q.replace(/'/g, ''));
  });
}

function vPrayer() {
  const t = timesFor(0), now = Date.now(), np = nextPrayer();
  const rows = [];
  for (let k = 0; k < 7; k++) rows.push([k, timesFor(k)]);
  const tzNote = S.loc.tz && S.loc.tz !== Intl.DateTimeFormat().resolvedOptions().timeZone;
  return `
  <header class="page-title"><h1>Namaz Vakitleri</h1><p>${esc(trDate(new Date(), { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' }))}</p></header>
  <div class="card"><div class="loc">${ic('pin')}<b>${esc(S.loc.name)}</b><button class="btn ghost" data-act="city">Değiştir</button></div></div>
  <div class="card" style="margin-top:14px">
    <div class="next" style="margin-bottom:10px"><span class="big">${dur(np.t - now)}</span><span class="lbl">${P.yon[np.k]} kaldı</span></div>
    <ul class="times">${KEYS.map(k => `<li class="${k === np.cur && t[k] <= now ? 'now' : t[k] < now ? 'past' : ''}"><span>${P.adlar[k]}</span><span class="tm">${fmtT(t[k])}</span></li>`).join('')}</ul>
  </div>
  <div class="card" style="margin-top:14px">
    <h2>${ic('cal')}Haftalık</h2>
    <div class="scroll"><table class="week"><thead><tr><th>Gün</th>${KEYS.map(k => `<th>${P.adlar[k].slice(0, k === 'ikindi' ? 3 : 4)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(([k, r]) => `<tr class="${k ? '' : 'today'}"><td>${esc(new Date(Date.now() + k * DAY).toLocaleDateString('tr-TR', { day: 'numeric', weekday: 'short' }))}</td>${KEYS.map(x => `<td>${fmtT(r[x])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    ${tzNote ? `<p class="note">Saatler ${esc(S.loc.name)} yerel saatiyle</p>` : ''}
  </div>`;
}

function vSettings() {
  return `
  <header class="page-title"><h1>Ayarlar</h1></header>
  <div class="field"><span class="lab">Profil</span><div class="card loc prof" style="padding:10px 14px">${ic('user')}<span class="pn"><b id="profName">${esc(S.name || 'İsimsiz')}</b>${PR.account ? `<small>${ic('check')}${esc(PR.account.email)}</small>` : ''}</span><button class="btn ghost" data-act="prof">Profiller</button></div></div>
  <div class="field"><label for="nm">Adın</label><input id="nm" type="text" value="${esc(S.name)}" placeholder="Selamlamada görünür" autocomplete="given-name"></div>
  <div class="field"><span class="lab">Tema</span><div class="radios">${[['system', 'Sistem'], ['light', 'Aydınlık'], ['dark', 'Koyu']].map(([k, t]) => `<label><input type="radio" name="th" value="${k}" ${S.theme === k ? 'checked' : ''}>${t}</label>`).join('')}</div></div>
  <div class="field"><span class="lab">Hafız</span><div class="opts">${M.hafizlar.map(h => `<label class="opt"><input type="radio" name="rc" value="${h.id}" ${S.reciter === h.id ? 'checked' : ''}><span>${esc(h.ad)}<small>${esc(h.not)}</small></span><button class="play dl${Object.keys(dlIdx[h.id] || {}).length ? ' has' : ''}" data-dlrc="${h.id}" aria-label="${esc(h.ad)} seslerini indir">${ic('dl')}</button><button class="play" data-sample="${h.id}" aria-label="${esc(h.ad)} örnek dinle">${ic('play')}</button></label>`).join('')}</div></div>
  <div class="field"><span class="lab">Sayfa çevirme</span><div class="opts">${[['kitap', 'Kitap gibi', ''], ['basit', 'Basit kaydırma', 'Daha hızlı']].map(([k, t, n]) => `<label class="opt"><input type="radio" name="fx" value="${k}" ${(S.flipFx || 'kitap') === k ? 'checked' : ''}><span>${t}${n ? `<small>${n}</small>` : ''}</span></label>`).join('')}</div></div>
  <div class="field"><label class="opt"><input type="checkbox" id="meal" ${S.meal ? 'checked' : ''}><span>Okurken Türkçe meali göster</span></label></div>
  <div class="field"><label for="ars">Arapça yazı boyutu: <span id="arsv">${S.arSize}</span></label><input id="ars" type="range" min="20" max="44" value="${S.arSize}"></div>
  <div class="field"><label for="trs">Meal yazı boyutu: <span id="trsv">${S.trSize}</span></label><input id="trs" type="range" min="14" max="26" value="${S.trSize}"></div>
  <div class="field"><span class="lab">Namaz vakti bildirimleri</span>
    <label class="opt"><input type="checkbox" id="nOn" ${S.notif.on ? 'checked' : ''}><span>Vakit girince bildirim gönder</span></label>
    <div class="radios" style="margin-top:8px">${KEYS.map(k => `<label style="flex:1 1 30%"><input type="checkbox" data-nk="${k}" ${S.notif.keys[k] ? 'checked' : ''}>${P.adlar[k]}</label>`).join('')}</div>
    <span class="lab" style="margin-top:14px">Bildirim sesi</span>
    <div class="opts">${[{ id: 'default', ad: 'Varsayılan bildirim sesi' }, ...EZANLAR].map(e => `<label class="opt"><input type="radio" name="nSnd" value="${e.id}" ${S.notif.sound === e.id ? 'checked' : ''}><span>${esc(e.ad)}${e.artist ? `<small>${esc(e.artist)}</small>` : ''}</span>${e.id !== 'default' ? `<button class="play" data-ezprev="${e.id}" aria-label="Dinle">${ic('play')}</button>` : ''}</label>`).join('')}</div>
    <label class="opt" style="margin-top:12px"><input type="checkbox" id="kOn" ${S.notif.kacir.on ? 'checked' : ''}><span>Vakit çıkmadan önce hatırlat</span></label>
    <div class="radios" style="margin-top:8px">${[15, 30, 45, 60].map(m => `<label><input type="radio" name="kDk" value="${m}" ${S.notif.kacir.dk === m ? 'checked' : ''}>${m} dk</label>`).join('')}</div>
    <label class="opt" style="margin-top:12px"><input type="checkbox" id="lockOn" ${S.lock ? 'checked' : ''}><span>Kilit ekranında sıradaki vakit</span></label>
    <div class="actions" style="justify-content:flex-start;margin-top:10px"><button class="btn ghost" data-act="ntest">Deneme bildirimi</button><button class="btn ghost" data-act="exact" id="exactBtn" hidden>Tam zamanında bildirim izni</button></div>
  </div>
  <div class="field"><span class="lab">Konum</span><div class="card loc" style="padding:10px 14px">${ic('pin')}<b>${esc(S.loc.name)}</b><button class="btn ghost" data-act="city">Değiştir</button></div></div>
  <div class="field"><button class="btn ghost" data-act="upd" id="updBtn" style="width:100%">${ic('dl')}Güncellemeleri kontrol et</button></div>
  <p class="note">db İslam <span id="ver"></span> · Meal: Diyanet İşleri Başkanlığı · Ezan kayıtları: Wikimedia Commons</p>`;
}
function bindSettings() {
  fetch('version.json').then(r => r.json()).then(v => { const e = $('#ver'); if (e && v.build) e.textContent = 'v' + (v.name || '1.0.' + v.build); }).catch(() => {});
  $('#nm').addEventListener('input', e => { S.name = e.target.value.trim(); PR.set('name', S.name); saveS(); const b = $('#profName'); if (b) b.textContent = S.name || 'İsimsiz'; });
  view.querySelectorAll('input[name=th]').forEach(r => r.addEventListener('change', () => { S.theme = r.value; saveS(); applyTheme(); }));
  view.querySelectorAll('input[name=fx]').forEach(r => r.addEventListener('change', () => { S.flipFx = r.value; saveS(); toast(r.value === 'basit' ? 'Sayfalar artık yana kayarak geçecek' : 'Sayfalar kitap gibi çevrilecek'); }));
  view.querySelectorAll('input[name=rc]').forEach(r => r.addEventListener('change', () => { S.reciter = r.value; saveS(); urlCache.clear(); toast('Hafız seçildi'); }));
  $('#nOn').addEventListener('change', e => { S.notif.on = e.target.checked; saveS(); scheduleNotifs(true); });
  view.querySelectorAll('input[name=nSnd]').forEach(r => r.addEventListener('change', () => { S.notif.sound = r.value; saveS(); scheduleNotifs(); }));
  view.querySelectorAll('[data-nk]').forEach(c => c.addEventListener('change', () => { S.notif.keys[c.dataset.nk] = c.checked; saveS(); scheduleNotifs(); }));
  $('#kOn').addEventListener('change', e => { S.notif.kacir.on = e.target.checked; saveS(); scheduleNotifs(); });
  view.querySelectorAll('input[name=kDk]').forEach(r => r.addEventListener('change', () => { S.notif.kacir.dk = +r.value; saveS(); scheduleNotifs(); }));
  $('#lockOn').addEventListener('change', e => { S.lock = e.target.checked; saveS(); pushWidgets(); });
  exactAlarmState().then(st => { const b = $('#exactBtn'); if (b) b.hidden = st === 'granted'; });
  $('#meal').addEventListener('change', e => { S.meal = e.target.checked; saveS(); });
  $('#ars').addEventListener('input', e => { S.arSize = +e.target.value; $('#arsv').textContent = S.arSize; saveS(); setSizes(); });
  $('#trs').addEventListener('input', e => { S.trSize = +e.target.value; $('#trsv').textContent = S.trSize; saveS(); setSizes(); });
}
function setSizes() {
  document.documentElement.style.setProperty('--ars', S.arSize + 'px');
  document.documentElement.style.setProperty('--trs', S.trSize + 'px');
}

// ================== WIDGET'LAR ==================
// Widget'lar için 31 günlük veri (vakitler, günün ayeti/hadisi, mübarek günler) telefona yazılır; internet gerekmez.
const p2 = n => String(n).padStart(2, '0');
const ymdLocal = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
function dailyHadis(offset = 0) {
  const dn = Math.floor((today0().getTime() - new Date(2026, 0, 1).getTime()) / DAY) + offset, n = ((dn * 7) % HADIS.length + HADIS.length) % HADIS.length;
  return { ...HADIS[n], n };
}
function pushWidgets() {
  const W = window.Capacitor?.isNativePlatform?.() && window.Capacitor.Plugins.Widgets;
  if (!W) return;
  try {
    const tz = locTz(), days = [], daily = [], hadis = [];
    for (let k = 0; k <= 30; k++) {
      const t = timesFor(k), [y, m, d] = ymdIn(new Date(Date.now() + k * DAY), tz);
      days.push({ ymd: `${y}-${p2(m)}-${p2(d)}`, t: KEYS.map(x => t[x]), s: KEYS.map(x => fmtT(t[x])) });
      const dt = new Date(today0().getTime() + k * DAY), v = ay(dailyIndex(k)), h = dailyHadis(k);
      daily.push({ ymd: ymdLocal(dt), ar: v.ar, tr: v.tr, ref: `${sname(v.s)} Suresi, ${v.a}. ayet` });
      hadis.push({ ymd: ymdLocal(dt), t: h.t, k: h.k });
    }
    const events = upcomingDays().slice(0, 8).map(e => ({ ad: e.ad, ymd: ymdLocal(e.date), tarih: trDate(e.date, { day: 'numeric', month: 'long', weekday: 'long' }) + (e.gece ? ' akşamı' : '') }));
    const data = { city: S.loc.name, names: KEYS.map(k => P.adlar[k]), yon: KEYS.map(k => P.yon[k]), days, daily, hadis, events, lock: !!S.lock, at: Date.now() };
    W.setData({ json: JSON.stringify(data) }).catch(() => {});
  } catch (e) { console.warn('widget', e); }
}

// ================== NAMAZ VAKTİ BİLDİRİMLERİ ==================
// Vakitler telefonda hesaplanır; önümüzdeki 14 günün bildirimleri cihaza kurulur (internet gerekmez).
const LN = () => window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins.LocalNotifications : null;
S.notif = Object.assign({ on: true, sound: '01', keys: { imsak: true, gunes: false, ogle: true, ikindi: true, aksam: true, yatsi: true } }, S.notif || {});
if (S.notif.sound === 'ezan') S.notif.sound = '01';
S.notif.kacir = Object.assign({ on: true, dk: 30 }, S.notif.kacir || {});
if (S.lock == null) S.lock = true;
// Ezan sesleri (Wikimedia Commons, özgür lisanslı). 01 = ilk ezan (audio/ezan.ogg, res/raw/ezan.ogg)
let EZANLAR = [{ id: '01', ad: 'Aaqib Azeez', license: 'CC0' }];
fetch('audio/ezanlar/list.json').then(r => r.ok ? r.json() : null).then(j => { if (Array.isArray(j) && j.length) { EZANLAR = j; if (!EZANLAR.some(e => e.id === S.notif.sound) && S.notif.sound !== 'default') S.notif.sound = '01'; if (tab === 'settings') render(); } }).catch(() => {});
const ezanFile = id => id === '01' ? 'ezan.ogg' : `ezan_${id}.ogg`;
const ezanUrl = id => id === '01' ? 'audio/ezan.ogg' : `audio/ezanlar/ezan_${id}.ogg`;
const ezanChannel = id => id === '01' ? 'ezan_v1' : `ezan_${id}_v1`;
const KACIR = { imsak: 'gunes', ogle: 'ikindi', ikindi: 'aksam', aksam: 'yatsi', yatsi: 'imsak' };
const VAKIT_ADI = { imsak: 'Sabah namazı', ogle: 'Öğle', ikindi: 'İkindi', aksam: 'Akşam', yatsi: 'Yatsı' };
const NOTIF_DAYS = 14;
let notifBusy = false;
async function scheduleNotifs(ask) {
  pushWidgets();
  const L = LN(); if (!L || notifBusy) return;
  notifBusy = true;
  try {
    let perm = await L.checkPermissions();
    if (perm.display !== 'granted' && ask) perm = await L.requestPermissions();
    const pend = await L.getPending();
    const mine = (pend.notifications || []).filter(n => n.id < 7000);   // vakit bildirimleri; güncelleme bildirimine (7301) dokunma
    if (mine.length) await L.cancel({ notifications: mine.map(n => ({ id: n.id })) });
    if (!S.notif.on || perm.display !== 'granted') return;
    const snd = S.notif.sound;
    if (snd !== 'default') { const e = EZANLAR.find(x => x.id === snd) || { ad: 'Ezan' }; await L.createChannel({ id: ezanChannel(snd), name: `Ezan sesiyle vakit (${e.ad})`, description: 'Namaz vakti girince ezan sesi', importance: 5, sound: ezanFile(snd), vibration: true, visibility: 1 }); }
    await L.createChannel({ id: 'vakit_v1', name: 'Vakit (varsayılan ses)', description: 'Namaz vakti girince varsayılan bildirim sesi', importance: 4, vibration: true, visibility: 1 });
    if (S.notif.kacir.on) await L.createChannel({ id: 'kacir_v1', name: 'Vakit çıkıyor uyarısı', description: 'Vakit çıkmadan önce hatırlatma', importance: 4, vibration: true, visibility: 1 });
    const now = Date.now(), list = [];
    for (let k = 0; k < NOTIF_DAYS; k++) {
      const t = timesFor(k);
      KEYS.forEach((key, j) => {
        if (!S.notif.keys[key] || !(t[key] > now + 30000)) return;
        const ad = P.adlar[key];
        list.push({
          id: 1000 + k * 10 + j,
          title: key === 'gunes' ? 'Güneş doğdu' : `${ad} vakti`,
          body: key === 'gunes' ? `${S.loc.name} · ${fmtT(t[key])} · Kerahat vakti başladı` : `${S.loc.name} için ${ad} vakti girdi · ${fmtT(t[key])}`,
          schedule: { at: new Date(t[key]), allowWhileIdle: true },
          channelId: S.notif.sound !== 'default' && key !== 'gunes' ? ezanChannel(S.notif.sound) : 'vakit_v1',
          smallIcon: 'ic_stat_name', iconColor: '#0b6b3a'
        });
        // Vakit çıkıyor: vaktin bitmesine X dk kala
        const end = KACIR[key];
        if (S.notif.kacir.on && end) {
          const te = key === 'yatsi' ? timesFor(k + 1).imsak : t[end], at = te - S.notif.kacir.dk * 60000;
          if (at > now + 30000 && at > t[key]) list.push({
            id: 3000 + k * 10 + j,
            title: `${VAKIT_ADI[key]} vakti çıkıyor`,
            body: `${VAKIT_ADI[key]} vaktinin çıkmasına ${S.notif.kacir.dk} dk kaldı · ${P.adlar[end]} ${fmtT(te)}`,
            schedule: { at: new Date(at), allowWhileIdle: true },
            channelId: 'kacir_v1', smallIcon: 'ic_stat_name', iconColor: '#0b6b3a'
          });
        }
      });
    }
    if (list.length) await L.schedule({ notifications: list });
  } catch (e) { console.warn('bildirim', e); }
  finally { notifBusy = false; }
}
async function exactAlarmState() {
  const L = LN(); if (!L || !L.checkExactNotificationSetting) return 'granted';
  try { return (await L.checkExactNotificationSetting()).exact_alarm; } catch { return 'granted'; }
}
async function testNotif() {
  const L = LN();
  if (!L) return toast('Bu özellik telefondaki uygulamada çalışır');
  let perm = await L.checkPermissions();
  if (perm.display !== 'granted') perm = await L.requestPermissions();
  if (perm.display !== 'granted') return toast('Bildirim izni verilmedi');
  await scheduleNotifs();
  await L.schedule({ notifications: [{ id: 999, title: 'Öğle vakti (deneme)', body: `${S.loc.name} için deneme bildirimi`, schedule: { at: new Date(Date.now() + 5000), allowWhileIdle: true }, channelId: S.notif.sound !== 'default' ? ezanChannel(S.notif.sound) : 'vakit_v1' }] });
  toast('5 saniye içinde deneme bildirimi gelecek');
}

// ================== ŞEHİR SEÇİMİ ==================
function openCity() {
  const cities = M.sehirler.map(([n, lat, lng, tz]) => ({ n, lat, lng, tz: tz || 'Europe/Istanbul' }));
  openSheet(`<h3>Konum seç</h3>
    <button class="btn" id="gps" style="width:100%">${ic('pin')}Konumumu kullan</button>
    <input class="search" id="cq" type="search" placeholder="Şehir ara" style="margin-top:12px" autocomplete="off">
    <div class="citylist" id="cl">${cities.map((c, i) => `<button data-city="${i}"><span>${esc(c.n)}</span><small>${c.tz === 'Europe/Istanbul' ? 'Türkiye' : esc(c.tz.split('/')[1].replace('_', ' '))}</small></button>`).join('')}</div>`);
  const sh = $('#sheet');
  $('#cq', sh).addEventListener('input', e => {
    const q = e.target.value.toLocaleLowerCase('tr');
    sh.querySelectorAll('[data-city]').forEach(b => b.hidden = q && !b.textContent.toLocaleLowerCase('tr').includes(q));
  });
  sh.querySelectorAll('[data-city]').forEach(b => b.addEventListener('click', () => {
    const c = cities[+b.dataset.city]; S.loc = { name: c.n, lat: c.lat, lng: c.lng, tz: c.tz }; saveS(); scheduleNotifs(); closeSheet(); render(); toast(c.n + ' seçildi');
  }));
  $('#gps', sh).addEventListener('click', () => {
    if (!navigator.geolocation) return toast('Bu cihazda konum alınamıyor');
    toast('Konum alınıyor…');
    navigator.geolocation.getCurrentPosition(p => {
      const { latitude: lat, longitude: lng } = p.coords;
      let best = cities[0], bd = 1e9;
      for (const c of cities) { const d = (c.lat - lat) ** 2 + ((c.lng - lng) * Math.cos(lat * Math.PI / 180)) ** 2; if (d < bd) { bd = d; best = c; } }
      const near = Math.sqrt(bd) * 111 < 40;
      S.loc = { name: near ? best.n + ' (konumum)' : 'Konumum', lat: +lat.toFixed(4), lng: +lng.toFixed(4), tz: Intl.DateTimeFormat().resolvedOptions().timeZone };
      saveS(); scheduleNotifs(); closeSheet(); render(); toast('Konum güncellendi');
    }, () => toast('Konum izni verilmedi'), { enableHighAccuracy: false, timeout: 15000, maximumAge: 6e5 });
  });
}

// ================== ALT SAYFA ==================
let sheetOpen = false, sheetHideT = 0;
function openSheet(html) {
  clearTimeout(sheetHideT);
  $('#sheet').innerHTML = '<div class="grip"></div>' + html;
  $('#scrim').hidden = false; $('#sheet').hidden = false;
  requestAnimationFrame(() => { if (!sheetOpen) return; $('#scrim').classList.add('on'); $('#sheet').classList.add('on'); });
  if (!sheetOpen) { sheetOpen = true; pushNav('sheet'); }   // zaten açıksa yalnız içeriği değişir
}
function closeSheet(fromPop) {
  if (!sheetOpen) return;
  sheetOpen = false;
  $('#scrim').classList.remove('on'); $('#sheet').classList.remove('on');
  if (viewStale) { viewStale = false; setTimeout(() => { if (!readerOpen) render(); }, 0); }
  clearTimeout(sheetHideT);
  sheetHideT = setTimeout(() => { $('#scrim').hidden = true; $('#sheet').hidden = true; }, 250);
  document.querySelectorAll('.ay.sel').forEach(e => e.classList.remove('sel'));
  if (!fromPop) popNav('sheet');
}
function openAyah(i) {
  const v = ay(i);
  openSheet(`<h3>${esc(sname(v.s))} Suresi, ${v.a}. ayet</h3>
    <p class="ar">${esc(v.ar)}</p><p class="trm">${esc(v.tr)}</p>
    <div class="row"><button class="btn" data-play="${i}">${ic('play')}Bu ayetten dinle</button><button class="btn ghost" data-copy="${i}">${ic('copy')}Kopyala</button></div>
    <label for="nt" style="font-weight:600">Notun</label>
    <textarea id="nt" placeholder="Bu ayet hakkında notunu yaz…">${esc(notes[v.ref] || '')}</textarea>
    <div class="row"><button class="btn" id="ns">Notu kaydet</button>${notes[v.ref] ? '<button class="btn warn" id="nd">Notu sil</button>' : ''}</div>`);
  $('#ns').addEventListener('click', () => {
    const t = $('#nt').value.trim();
    if (t) notes[v.ref] = t; else delete notes[v.ref];
    PR.setNote(v.ref, t); closeSheet(); toast(t ? 'Not kaydedildi' : 'Not silindi'); refreshNotes();
  });
  $('#nd')?.addEventListener('click', () => { delete notes[v.ref]; PR.setNote(v.ref, null); closeSheet(); toast('Not silindi'); refreshNotes(); });
}
function refreshNotes() { pagCache.clear(); if (readerOpen) showPage(curPage, true); else render(); }

// ================== NAVİGASYON (geri tuşu) ==================
const navStack = [];
function pushNav(k) { navStack.push(k); history.pushState({ k }, ''); }
function popNav(k) { const i = navStack.lastIndexOf(k); if (i >= 0) { navStack.splice(i, 1); ignorePop++; history.back(); } }
let ignorePop = 0;
addEventListener('popstate', () => {
  if (ignorePop) { ignorePop--; return; }
  const k = navStack.pop();
  if (k === 'hbook') closeHadisBook(true); else if (k === 'sheet') closeSheet(true); else if (k === 'reader') closeReader(true); else if (k === 'live') closeLive(true);
});
// Geri: açık pencere varsa onu kapat, yoksa önceki sekmeye, o da yoksa ana sayfaya dön
const tabHist = [];
function goTab(t) { if (t !== tab) { tabHist.push(tab); if (tabHist.length > 30) tabHist.shift(); } tab = t; PR.syncSoon(8000); }
function goBack() {
  if (navStack.length) { history.back(); return true; }
  const t = tabHist.pop() || (tab !== 'home' ? 'home' : null);
  if (!t) return false;
  tab = t; randomDaily = null; dailyOffset = 0; render(); scrollTo(0, 0); return true;
}
// Android geri tuşu / sistem geri hareketi (tablette kenardan kaydırma): uygulamanın kendi geri mantığı.
// En başa gelince uygulamayı kapatmak yerine arka plana alır.
(() => {
  const A = window.Capacitor?.isNativePlatform?.() && window.Capacitor.Plugins?.App;
  if (!A) return;
  A.addListener('backButton', () => {
    if ($('#splash')) return;
    if (!goBack()) (A.minimizeApp ? A.minimizeApp() : A.exitApp());
  });
})();
// Ekranın en solundan sağa kaydır: geri
(() => {
  const EDGE = 24, ind = $('#edgeInd');
  let g = null;
  const show = dx => { const k = Math.min(1, dx / 90); ind.style.transform = `translateX(${-56 + k * 74}px)`; ind.style.opacity = k; ind.classList.toggle('go', dx > 80); };
  const reset = () => { ind.style.transition = 'transform .2s,opacity .2s'; show(0); setTimeout(() => { ind.style.transition = ''; }, 220); };
  addEventListener('touchstart', e => {
    const t = e.touches[0];
    if (e.touches.length !== 1 || t.clientX > EDGE || $('#splash')) { g = null; return; }
    g = { x: t.clientX, y: t.clientY, dx: 0, on: true };
    addEventListener('touchmove', move, { capture: true, passive: false });
    e.stopPropagation();
  }, { capture: true, passive: true });
  const move = e => {
    if (!g) { removeEventListener('touchmove', move, true); return; }
    const t = e.touches[0]; g.dx = t.clientX - g.x; const dy = Math.abs(t.clientY - g.y);
    if (g.dx < 12 && dy > 24) { g = null; reset(); return; }
    e.stopPropagation(); if (e.cancelable) e.preventDefault();
    show(Math.max(0, g.dx));
  };
  const end = e => {
    removeEventListener('touchmove', move, true);
    if (!g) return;
    const ok = g.dx > 80; g = null; e.stopPropagation(); reset();
    if (ok) { navigator.vibrate?.(10); goBack(); }
  };
  addEventListener('touchend', end, true);
  addEventListener('touchcancel', end, true);
})();

// ================== KURAN OKUYUCU ==================
let readerOpen = false, curPage = 1, flipping = null;
const book = $('#book');

// Arapça metni kelimelere böl; tek başına duran vakıf işaretleri önceki kelimeye eklenir
const MARK_ONLY = /^[\u06D6-\u06ED\u08D3-\u08FF\u0600-\u0605\u06DD\u06DE\u06E9]+$/;
function splitWords(ar) {
  const toks = ar.split(/\s+/).filter(Boolean), ws = [];
  for (const t of toks) { if (ws.length && MARK_ONLY.test(t)) ws[ws.length - 1] += ' ' + t; else ws.push(t); }
  return ws;
}
// Allah lafzı (temaya göre renkli gösterilir)
const isLafz = w => { const x = w.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '').replace(/ٱ/g, 'ا'); return /الله|لله/.test(x) && !/اللهو/.test(x); };
function wordsHTML(ar) {
  const ws = splitWords(ar);
  return ws.map((w, k) => `<span class="w${isLafz(w) ? ' lz' : ''}" data-w="${k + 1}">${esc(w)}${k < ws.length - 1 ? ' ' : ''}</span>`).join('');
}
// Kelime zamanlaması yoksa: ses süresini harf sayısına göre kelimelere dağıt
function estSegs(i, durMs) {
  const ws = splitWords(ay(i).ar), wt = ws.map(w => (w.match(/[\u0621-\u064A\u0671-\u06D3]/g) || []).length + 1);
  const tot = wt.reduce((a, b) => a + b, 0), a0 = durMs * 0.03, span = durMs * 0.94;
  let t = a0;
  return ws.map((w, k) => { const d = span * wt[k] / tot, sg = { w: k + 1, s: t, e: t + d }; t += d; return sg; });
}
// Bir mushaf sayfasının içerik blokları (ekrana sığacak şekilde ekran sayfalarına bölünür)
function pageBlocks(p) {
  const out = [];
  for (const i of pages[p] || []) {
    const v = ay(i), hn = notes[v.ref] ? `<svg class="nmark" aria-label="not var"><use href="#i-edit"/></svg>` : '';
    if (v.a === 1) {
      const s = Q.surahs[v.s - 1];
      out.push({ t: 'blk', html: `<div class="sh"><span class="sa">${esc(s.ar)}</span><b>${esc(sname(v.s))} Suresi</b><small>${s.t} · ${s.c} ayet</small></div>` });
      if (v.s !== 1 && v.s !== 9) out.push({ t: 'blk', html: `<div class="bsm">بِسْمِ <span class="lz">ٱللَّهِ</span> ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>` });
    }
    if (S.meal) out.push({ t: 'blk', html: `<div class="ay blk" data-i="${i}">${hn}<p class="ar" style="font-size:var(--ars)">${wordsHTML(v.ar)} <span class="an">${arNum(v.a)}</span></p><p class="tr" style="font-size:var(--trs)"><b>${v.a}</b>${esc(v.tr)}</p></div>` });
    else out.push({ t: 'inl', html: `<span class="ay" data-i="${i}">${wordsHTML(v.ar)} <span class="an">${arNum(v.a)}</span>${hn}</span> ` });
  }
  return out;
}
const headHTML = p => { const f = pages[p] ? ay(pages[p][0]) : null;
  if (!S.meal && f) return `<div class="pghead arh"><span>${esc(Q.surahs[f.s - 1].ar)}</span><span>الجزء ${arNum(f.juz)}</span></div>`;
  return `<div class="pghead"><span>${f ? f.juz + '. Cüz' : ''}</span><span>${f ? esc(sname(f.s)) : ''}</span></div>`; };
const footHTML = (p, k, n) => `<div class="pgfoot">— ${p}${n > 1 ? ` · ${k + 1}/${n}` : ''} —</div>`;

// Ölçerek ekran sayfalarına böl (kaydırma yok, sadece sayfa çevirme)
const pagCache = new Map();
let meas = null;
function paginate(p, W, H) {
  const key = [p, W, H, S.meal, S.arSize, S.trSize].join('|');
  if (pagCache.has(key)) return pagCache.get(key);
  if (!meas) { meas = document.createElement('div'); meas.className = 'mp measure'; meas.innerHTML = '<div class="pg"></div>'; $('#reader').append(meas); }
  meas.style.width = W + 'px'; meas.style.height = H + 'px';
  const pg = meas.firstChild;
  const screens = [];
  let body, flowEl, count;
  const reset = () => { pg.innerHTML = headHTML(p) + '<div class="pbody"></div>' + footHTML(p, 0, 2); body = pg.querySelector('.pbody'); flowEl = null; count = 0; };
  const fits = () => pg.scrollHeight <= pg.clientHeight + 1;
  const close = (tall) => screens.push({ p, body: body.innerHTML, ids: [...body.querySelectorAll('[data-i]')].map(e => +e.dataset.i), tall });
  reset();
  for (const b of pageBlocks(p)) {
    if (b.t === 'blk') {
      flowEl = null;
      body.insertAdjacentHTML('beforeend', b.html);
      if (!fits() && count) { body.lastElementChild.remove(); close(false); reset(); body.insertAdjacentHTML('beforeend', b.html); }
    } else {
      if (!flowEl) { flowEl = document.createElement('p'); flowEl.className = 'flow'; flowEl.style.fontSize = 'var(--ars)'; body.append(flowEl); }
      flowEl.insertAdjacentHTML('beforeend', b.html);
      if (!fits() && count) {
        flowEl.lastElementChild.remove(); flowEl.lastChild?.nodeType === 3 && flowEl.lastChild.remove();
        if (!flowEl.children.length) flowEl.remove();
        close(false); reset();
        flowEl = document.createElement('p'); flowEl.className = 'flow'; flowEl.style.fontSize = 'var(--ars)'; body.append(flowEl);
        flowEl.insertAdjacentHTML('beforeend', b.html);
      }
    }
    count++;
  }
  close(!fits());
  screens.forEach((s, k) => { s.k = k; s.n = screens.length; });
  pagCache.set(key, screens);
  return screens;
}

// ---------- Sayfa çevirme: StPageFlip (MIT, github.com/Nodlik/StPageFlip) ----------
// Mushaf sağdan ciltlidir: kitap CSS ile aynalanır, böylece mevcut sayfa sol kenarından kalkıp sağa döner ve alttaki sonraki sayfa açılır.
let pf = null, win = [], curS = 0, pendingRebuild = false, flipDone = null;
const RP = 3; // mevcut mushaf sayfasının iki yanında hazırlanan mushaf sayfası
const idle = f => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 600 }) : setTimeout(f, 120));
// Bir sonraki çevirmede kullanılacak sayfa kopyasını boşta hazırla (çevirme başında takılmasın)
function prewarm() { idle(() => { try { const pg = pf?.getPageCollection()?.getPages(); pg?.[curS]?.prewarm?.(); } catch {} }); }
const curEl = () => book.querySelector(`.mp[data-s="${curS}"]`);
function setHeader() {
  const s = win[curS]; if (!s) return;
  const f = pages[s.p] ? ay(pages[s.p][0]) : null;
  $('#rSurah').textContent = f ? sname(ay(s.ids[0] ?? pages[s.p][0]).s) : '';
  $('#rInfo').textContent = f ? `Sayfa ${s.p}${s.n > 1 ? ` (${s.k + 1}/${s.n})` : ''} · ${f.juz}. Cüz` : '';
  curPage = s.p; lastPage = s.p; PR.set('lastPage', s.p);
}
// Basit kaydırma: kitap efekti yerine sayfa yana kayar (zayıf cihazlar için). StPageFlip ile aynı küçük arayüz.
class SimpleFlip {
  constructor(root, o) { this.root = root; this.cur = o.startPage || 0; this.h = {}; this.busy = false; root.classList.add('sf-root'); }
  on(e, f) { this.h[e] = f; return this; }
  emit(e, d) { try { this.h[e]?.({ data: d }); } catch (err) { console.error(err); } }
  loadFromHTML(nodes) {
    this.pages = [...nodes];
    this.pages.forEach((p, i) => { p.style.display = i === this.cur ? 'block' : 'none'; });
    let st = null;
    this.pd = e => { if (e.button) return; st = { x: e.clientX, y: e.clientY }; };
    this.pu = e => { if (!st) return; const dx = e.clientX - st.x, dy = e.clientY - st.y; st = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3) (dx > 0 ? this.flipNext() : this.flipPrev()); };
    this.pc = () => { st = null; };
    this.root.addEventListener('pointerdown', this.pd); this.root.addEventListener('pointerup', this.pu); this.root.addEventListener('pointercancel', this.pc);
  }
  go(d) {
    const n = this.cur + d; if (this.busy || n < 0 || n >= this.pages.length) return;
    this.busy = true; this.emit('changeState', 'flipping');
    const a = this.pages[this.cur], b = this.pages[n], w = this.root.clientWidth, sg = d > 0 ? 1 : -1;
    // Mushaf yönü: sonraki sayfa soldan gelir, mevcut sayfa sağa çıkar
    b.style.display = 'block'; b.style.transform = `translate3d(${-sg * w}px,0,0)`; b.getBoundingClientRect();
    a.style.transition = b.style.transition = 'transform .3s cubic-bezier(.2,.8,.2,1)';
    a.style.transform = `translate3d(${sg * w}px,0,0)`; b.style.transform = 'translate3d(0,0,0)';
    setTimeout(() => { a.style.display = 'none'; a.style.transition = b.style.transition = a.style.transform = b.style.transform = '';
      this.cur = n; this.busy = false; this.emit('flip', n); this.emit('changeState', 'read'); }, 320);
  }
  flipNext() { this.go(1); } flipPrev() { this.go(-1); }
  destroy() { this.root.removeEventListener('pointerdown', this.pd); this.root.removeEventListener('pointerup', this.pu); this.root.removeEventListener('pointercancel', this.pc); }
  getPageCollection() { return null; }
}
// Ayarlar > Güncellemeleri kontrol et
async function checkUpdates() {
  const U = window.diUpdate, b = $('#updBtn');
  if (!U || !window.Capacitor?.isNativePlatform?.()) { toast('Güncelleme kontrolü uygulamada çalışır'); return; }
  if (b) { b.disabled = true; b.lastChild.textContent = 'Kontrol ediliyor…'; }
  const done = t => { if (b) { b.disabled = false; b.lastChild.textContent = t || 'Güncellemeleri kontrol et'; } };
  try {
    const u = await U.check(9000);
    if (u === null) { const v = await fetch('version.json').then(r => r.json()).catch(() => ({})); toast(`En güncel sürümdesin${v.name ? ' (v' + v.name + ')' : ''}`); return done(); }
    if (u === false) { toast('Kontrol edilemedi. İnternet bağlantını kontrol et.'); return done(); }
    if (!b) toast(`Yeni sürüm (v${verName(u.n)}) indiriliyor…`);
    const r = await U.install(u, p => { if (b) b.lastChild.textContent = `Yeni sürüm indiriliyor… %${p}`; });
    if (r?.status === 'permission') toast('Güncelleme için "bilinmeyen uygulamaları yükle" iznini ver, sonra tekrar dene');
    done();
  } catch { toast('Güncelleme indirilemedi, sonra tekrar dene'); done(); }
}
// Uygulama açıkken de yarım saatte bir (ve uygulamaya dönünce) yeni sürüm var mı bak; varsa bildirim + üstte "Güncelle" şeridi.
// Uygulama kapalıyken aynı kontrolü Android tarafında UpdateWorker yapar (aynı bildirim no: 7301, çift bildirim olmaz; 7001 kilit ekranı bildirimidir).
const verName = n => { const k = Math.max(0, n - 11); return `1.${Math.floor(k / 10)}.${k % 10}`; };
let lastUpdChk = Date.now(), updShown = 0;
async function bgUpdateCheck() {
  const U = window.diUpdate; if (!U || !window.Capacitor?.isNativePlatform?.()) return;
  lastUpdChk = Date.now();
  const u = await U.check(9000).catch(() => false); if (!u || !u.n) return;
  showUpdBar(u);
  if (store.get('updNotified', 0) >= u.n) return;
  store.set('updNotified', u.n);
  try {
    const L = LN(); if (!L) return;
    await L.createChannel({ id: 'update_v1', name: 'Güncellemeler', description: 'Yeni sürüm çıkınca haber verir', importance: 3 });
    await L.schedule({ notifications: [{ id: 7301, title: 'Güncelleme var', body: `db İslam ${verName(u.n)} hazır. Dokun, güncelle.`, channelId: 'update_v1', smallIcon: 'ic_stat_name', iconColor: '#0b6b3a', schedule: { at: new Date(Date.now() + 1000) } }] });
  } catch {}
}
function showUpdBar(u) {
  if (updShown === u.n) return; updShown = u.n;
  $('#updBar')?.remove();
  const el = document.createElement('button');
  el.id = 'updBar'; el.className = 'updbar'; el.dataset.act = 'upd';
  el.innerHTML = `${ic('dl')}<span>Yeni sürüm hazır <b>v${verName(u.n)}</b></span><em>Güncelle</em>`;
  document.body.append(el); document.documentElement.classList.add('upd');
}
setInterval(() => { if (!document.hidden) bgUpdateCheck(); }, 30 * 60 * 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - lastUpdChk > 15 * 60 * 1000) bgUpdateCheck(); });
setTimeout(bgUpdateCheck, 60 * 1000);
// p: mushaf sayfası; opt.k: ekran sayfası sırası, opt.ayah: bu ayetin olduğu ekranı aç
function buildBook(p, opt = {}) {
  if (pf) { try { pf.destroy(); } catch {} pf = null; }
  const simple = S.flipFx === 'basit';
  book.innerHTML = `<div id="pfRoot"${simple ? '' : ' class="rtl"'}></div>`;
  const root = $('#pfRoot');
  const W = book.clientWidth, H = book.clientHeight;
  win = [];
  for (let q = p - RP; q <= p + RP; q++) if (validPage(q)) win.push(...paginate(q, W, H));
  let start = win.findIndex(s => s.p === p && s.k === (opt.k === -1 ? s.n - 1 : (opt.k || 0)));
  if (opt.ayah != null) { const j = win.findIndex(s => s.ids.includes(opt.ayah)); if (j >= 0) start = j; }
  if (start < 0) start = Math.max(0, win.findIndex(s => s.p === p));
  curS = start;
  root.innerHTML = win.map((s, j) => `<div class="mp" data-s="${j}" data-density="soft"><div class="pg${s.tall ? ' tall' : ''}">${headHTML(s.p)}<div class="pbody">${s.body}</div>${footHTML(s.p, s.k, s.n)}</div></div>`).join('');
  setHeader();
  if (!window.St || !St.PageFlip) { root.querySelectorAll('.mp').forEach(e => e.hidden = +e.dataset.s !== curS); return; }
  pf = new (simple ? SimpleFlip : St.PageFlip)(root, {
    width: W, height: H, size: 'fixed', minWidth: W, maxWidth: W, minHeight: H, maxHeight: H,
    usePortrait: true, showCover: false, drawShadow: true, maxShadowOpacity: 0.6, flippingTime: 750,
    mobileScrollSupport: false, swipeDistance: 20, disableFlipByClick: true, showPageCorners: true,
    clickEventForward: true, startPage: curS, autoSize: true, rtl: true
  });
  pf.loadFromHTML(root.querySelectorAll('.mp'));
  pf.on('flip', e => {
    curS = e.data; setHeader(); markPlaying();
    if (curS < 1 || curS > win.length - 2) pendingRebuild = true;
    if (flipDone) { const d = flipDone; flipDone = null; setTimeout(d, 30); }
  });
  pf.on('changeState', e => {
    flipping = e.data === 'read' ? null : e.data;
    if (e.data === 'read' && pendingRebuild) {
      pendingRebuild = false;
      setTimeout(() => idle(() => { if (!flipping && readerOpen) { const s = win[curS]; buildBook(s.p, { k: s.k }); markPlaying(); } }), 250);
    } else if (e.data === 'read') prewarm();
  });
  markPlaying(); prewarm();
}
// Yazı tipi sonradan yüklenirse ölçümler eskidi: yeniden böl
document.fonts?.addEventListener?.('loadingdone', () => { pagCache.clear(); if (readerOpen && !flipping && pf) showPage(curPage, true); });
function showPage(p, keep) { const s = keep && win[curS]; buildBook(p, s ? { k: s.k } : {}); }
function finishAnim() {}
function openReader(p, focusIdx) {
  readerOpen = true; $('#reader').hidden = false; applyTheme();
  $('#rMeal').setAttribute('aria-pressed', S.meal);
  // Arapça yazı tipi yüklenmeden ölçersek sayfalar taşar: önce yazı tipini bekle (en fazla 1,5 sn)
  const go = () => requestAnimationFrame(() => { if (!readerOpen) return; buildBook(p, { ayah: focusIdx }); if (focusIdx != null) scrollToAyah(focusIdx); });
  const fl = document.fonts?.load ? Promise.all([document.fonts.load(`28px "Amiri Quran"`), document.fonts.load(`16px "Amiri"`)]) : Promise.resolve();
  Promise.race([fl, new Promise(r => setTimeout(r, 1500))]).catch(() => {}).then(go);
  pushNav('reader');
}
function closeReader(fromPop) {
  readerOpen = false; $('#reader').hidden = true; applyTheme(); PR.flush();
  if (pf) { try { pf.destroy(); } catch {} pf = null; book.innerHTML = ''; }
  if (!fromPop) popNav('reader');
  if (tab === 'quran') render();
}
// Ayeti göster: gerekirse o ekran sayfasına geç, kısa süre vurgula
function scrollToAyah(i, smooth) {
  if (!win[curS]?.ids.includes(i)) goToAyah(i);
  const el = curEl()?.querySelector(`.ay[data-i="${i}"]`);
  if (el && !smooth) { el.classList.add('sel'); setTimeout(() => el.classList.remove('sel'), 1600); }
}
function goToAyah(i) {
  const j = win.findIndex(s => s.ids.includes(i));
  if (j === curS) return;
  if (j === curS + 1 && pf && !flipping) return flip(1);
  buildBook(Q.ayahs[i][2], { ayah: i });
}
const validPage = p => p >= 1 && p <= Q.maxPage && pages[p];
function flip(dir, onDone) {
  if (!pf || flipping || !win[curS + dir]) return;
  flipDone = onDone || null;
  if (dir > 0) pf.flipNext('bottom'); else pf.flipPrev('bottom');
}
let rsT, lastWH = '';
addEventListener('resize', () => { clearTimeout(rsT); rsT = setTimeout(() => { const wh = book.clientWidth + 'x' + book.clientHeight; if (readerOpen && !flipping && wh !== lastWH) { lastWH = wh; showPage(curPage, true); } }, 250); });

// Ayete dokunma: çevirme değilse menüyü aç
// Kelimeye dokun: hoca tam o kelimeden okumaya başlar. Uzun bas ya da meale dokun: not/menü.
let tap = null, lpT = 0;
book.addEventListener('pointerdown', e => {
  tap = { x: e.clientX, y: e.clientY, t: Date.now(), long: false };
  clearTimeout(lpT);
  const t0 = tap;
  lpT = setTimeout(() => {
    if (tap !== t0 || flipping) return;
    const el = e.target.closest('.ay'); if (!el || !el.closest(`.mp[data-s="${curS}"]`)) return;
    t0.long = true; el.classList.add('sel'); navigator.vibrate?.(15); openAyah(+el.dataset.i);
  }, 550);
}, true);
book.addEventListener('pointermove', e => { if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 8) clearTimeout(lpT); }, true);
book.addEventListener('pointerup', e => {
  clearTimeout(lpT);
  if (!tap) return;
  const moved = Math.hypot(e.clientX - tap.x, e.clientY - tap.y), dt = Date.now() - tap.t, wasLong = tap.long; tap = null;
  if (wasLong || moved > 8 || dt > 550 || flipping) return;
  const el = e.target.closest('.ay'); if (!el || !el.closest(`.mp[data-s="${curS}"]`)) return;
  const w = e.target.closest('.w');
  if (w) {
    play(+el.dataset.i, false, +w.dataset.w);
    if (!store.get('hintLP', false)) { store.set('hintLP', true); setTimeout(() => toast('Not eklemek için ayete uzun bas'), 1200); }
  } else { el.classList.add('sel'); openAyah(+el.dataset.i); }
}, true);
book.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  if (!readerOpen || sheetOpen) return;
  if (e.key === 'ArrowLeft') flip(1); else if (e.key === 'ArrowRight') flip(-1);
});
// ================== SES ==================
const audio = $('#audio');
let playIdx = null, playing = false, oneShot = false, playRc = null;   // playRc: o an okuyan hafız (örnek dinlerken seçili hafızdan farklı olabilir)
const urlCache = new Map();
// Kelime kelime takip için quran.com kayıtları (kelime zamanlamalı). Olmazsa alquran.cloud sesine düşer.
const QC_IDS = { 'ar.alafasy': 7, 'ar.abdulbasitmurattal': 2, 'ar.abdurrahmaansudais': 3, 'ar.husary': 6, 'ar.minshawi': 9 };
async function ayahAudio(i, rc = S.reciter, net = false) {
  const n = globalNo(i), key = rc + n;
  if (!net && urlCache.has(key)) return urlCache.get(key);
  let res = null;
  const v = ay(i), id = QC_IDS[rc];
  if (!net) { const off = await offlineAudio(rc, v.s, v.a).catch(() => null); if (off) { urlCache.set(key, off); return off; } }
  if (id) {
    try {
      const r = await fetch(`https://api.quran.com/api/v4/recitations/${id}/by_ayah/${v.s}:${v.a}?fields=segments`);
      if (r.ok) {
        const f = (await r.json()).audio_files?.[0];
        if (f?.url) {
          const url = /^https?:/.test(f.url) ? f.url : f.url.startsWith('//') ? 'https:' + f.url : 'https://verses.quran.com/' + f.url.replace(/^\//, '');
          const segs = (f.segments || []).map(x => x.length >= 4 ? { w: x[0] + 1, s: x[2], e: x[3] } : { w: x[0], s: x[1], e: x[2] })
            .filter(x => x.w > 0 && isFinite(x.s) && isFinite(x.e));
          res = { url, segs: segs.length ? segs : null };
        }
      }
    } catch {}
  }
  if (!res) {
    let url = null;
    try {
      const r = await fetch(`https://api.alquran.cloud/v1/ayah/${n}/${rc}`);
      if (r.ok) { const j = await r.json(); url = j.data.audio || (j.data.audioSecondary || [])[0]; }
    } catch {}
    res = { url: url || `https://cdn.islamic.network/quran/audio/128/${rc}/${n}.mp3`, segs: null };
  }
  urlCache.set(key, res);
  return res;
}
// ---- İnternetsiz dinleme: hafız seslerini telefona indir ----
const FS = () => window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins.Filesystem : null;
const dlIdx = store.get('dl', {});            // { reciter: { sure: true } }
const dlSegs = new Map(), dlBase = {};
async function baseUri(rc) { if (!dlBase[rc]) dlBase[rc] = (await FS().getUri({ path: `hafiz/${rc}`, directory: 'DATA' })).uri; return dlBase[rc]; }
async function offlineAudio(rc, s, a) {
  if (!FS() || !dlIdx[rc]?.[s]) return null;
  const k = rc + ':' + s;
  if (!dlSegs.has(k)) { try { const r = await FS().readFile({ path: `hafiz/${rc}/${s}.json`, directory: 'DATA', encoding: 'utf8' }); dlSegs.set(k, JSON.parse(r.data)); } catch { dlSegs.set(k, {}); } }
  const url = window.Capacitor.convertFileSrc(`${await baseUri(rc)}/${s}/${a}.mp3`);
  return { url, segs: dlSegs.get(k)[a] || null, offline: true };
}
let dlQueue = [], dlBusy = false, dlCur = null;
function dlState(rc, s) { if (dlIdx[rc]?.[s]) return 'done'; if (dlCur && dlCur.rc === rc && dlCur.s === s) return 'run'; if (dlQueue.some(x => x.rc === rc && x.s === s)) return 'wait'; return 'none'; }
function queueDl(rc, list) { for (const s of list) if (dlState(rc, s) === 'none') dlQueue.push({ rc, s }); runDl(); refreshDlSheet(); }
async function dlOne(url, path) {
  const F = FS();
  if (F.downloadFile) { await F.downloadFile({ url, path, directory: 'DATA', recursive: true }); return; }
  const b = await (await fetch(url)).blob();
  const b64 = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(String(fr.result).split(',')[1]); fr.readAsDataURL(b); });
  await F.writeFile({ path, data: b64, directory: 'DATA', recursive: true });
}
async function runDl() {
  if (dlBusy || !FS()) return;
  dlBusy = true;
  while (dlQueue.length) {
    dlCur = { ...dlQueue.shift(), done: 0 };
    const { rc, s } = dlCur, n = Q.surahs[s - 1].c, segs = {};
    let ok = true, next = 1;
    const worker = async () => {
      while (ok && next <= n) {
        const a = next++, i = byRef.get(s + ':' + a);
        try {
          const r = await ayahAudio(i, rc, true);
          await dlOne(r.url, `hafiz/${rc}/${s}/${a}.mp3`);
          if (r.segs) segs[a] = r.segs;
          dlCur.done++; refreshDlSheet();
        } catch (e) { ok = false; }
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    if (ok) {
      try { await FS().writeFile({ path: `hafiz/${rc}/${s}.json`, data: JSON.stringify(segs), directory: 'DATA', encoding: 'utf8', recursive: true }); } catch {}
      (dlIdx[rc] ??= {})[s] = true; store.set('dl', dlIdx); dlSegs.delete(rc + ':' + s);
      for (let a = 1; a <= n; a++) urlCache.delete(rc + globalNo(byRef.get(s + ':' + a)));
    } else { toast(`${sname(s)} indirilemedi. İnternet bağlantını kontrol et.`); dlQueue = dlQueue.filter(x => x.rc !== rc); }
    dlCur = null; refreshDlSheet();
  }
  dlBusy = false; refreshDlSheet();
}
async function deleteDl(rc, s) {
  try { await FS().rmdir({ path: `hafiz/${rc}/${s}`, directory: 'DATA', recursive: true }); } catch {}
  try { await FS().deleteFile({ path: `hafiz/${rc}/${s}.json`, directory: 'DATA' }); } catch {}
  if (dlIdx[rc]) delete dlIdx[rc][s]; store.set('dl', dlIdx); dlSegs.delete(rc + ':' + s);
  for (let a = 1; a <= Q.surahs[s - 1].c; a++) urlCache.delete(rc + globalNo(byRef.get(s + ':' + a)));
  refreshDlSheet();
}
function dlRow(rc, s) {
  const st = dlState(rc, s), su = Q.surahs[s - 1];
  const right = st === 'done' ? `<button class="dlb done" data-dldel="${s}" aria-label="Sil">${ic('check')}</button>`
    : st === 'run' ? `<span class="dlp">%${Math.round(100 * dlCur.done / su.c)}</span>`
    : st === 'wait' ? `<span class="dlp">Sırada</span>` : `<button class="dlb" data-dl="${s}" aria-label="İndir">${ic('dl')}</button>`;
  return `<li data-s="${s}"><span class="num"><span>${s}</span></span><span class="t"><b>${esc(sname(s))}</b><small>${su.c} ayet</small></span>${right}</li>`;
}
let dlRc = S.reciter;   // indirme penceresinde açık olan hafız
function openDlSheet(r) {
  if (!FS()) return toast('Bu özellik telefondaki uygulamada çalışır');
  dlRc = r || S.reciter;
  const rc = dlRc, n = Object.keys(dlIdx[rc] || {}).length;
  openSheet(`<h3>İnternetsiz dinleme</h3>
    <p class="trm" style="font-family:var(--ui);font-size:14px">${esc(hafizAd(rc))} · ${n}/114 sure indirildi. İndirdiğin sureler internetsiz dinlenir. Silmek için indirilmiş sureye dokun.</p>
    <div class="row"><button class="btn" data-dlall="1">${ic('dl')}Tümünü indir</button>${dlQueue.length || dlBusy ? '<button class="btn ghost" data-dlstop="1">Durdur</button>' : ''}</div>
    <ul class="list dlist" id="dlist">${Q.surahs.map(su => dlRow(rc, su.n)).join('')}</ul>`);
}
let dlT = 0;
function refreshDlSheet() {
  clearTimeout(dlT);
  dlT = setTimeout(() => {
    const l = $('#dlist'); if (!l || !sheetOpen) return;
    const rc = dlRc;
    l.querySelectorAll('li').forEach(li => { const s = +li.dataset.s, html = dlRow(rc, s); if (li.outerHTML !== html) li.outerHTML = html; });
    const p = $('#sheet .trm'); if (p) p.innerHTML = p.innerHTML.replace(/\d+\/114/, Object.keys(dlIdx[rc] || {}).length + '/114');
  }, 150);
}
function hafizAd(id) { return (M.hafizlar.find(h => h.id === id) || M.hafizlar[0]).ad; }
let curSegs = null, curWord = 0, wordRaf = 0, curEls = [];
// Önizlemede (lab) ses çalamıyoruz: takibi sessiz bir saatle gösteriyoruz
let sim = null;
const curMs = () => sim ? (sim.paused ? sim.at : performance.now() - sim.t0) : audio.currentTime * 1000;
const isPaused = () => sim ? sim.paused : audio.paused;
function startSim(i, startWord) {
  const ar = ay(i).ar, dur = Math.max(2500, (ar.match(/[\u0621-\u064A\u0671-\u06D3]/g) || []).length * 95);
  if (!curSegs) curSegs = estSegs(i, dur);
  const sg = startWord > 1 && curSegs.find(x => x.w === startWord);
  sim = { dur: Math.max(dur, curSegs[curSegs.length - 1].e + 300), t0: performance.now() - (sg ? sg.s : 0), paused: false, at: 0 };
  if (!store.get('hintSim', false)) { store.set('hintSim', true); toast('Önizlemede ses yok, takip sessiz gösteriliyor. Sesi APK\'da duyarsın'); }
}
// startWord: o kelimeden başla (1'den sayılır)
let playTok = 0;   // her yeni çalma (ya da durdurma) bir öncekini geçersiz kılar
async function play(i, one, startWord, rc) {
  const tok = ++playTok;
  playIdx = i; oneShot = !!one; playing = true; curSegs = null; sim = null; setWord(0);
  const myRc = playRc = rc || S.reciter;
  updatePlayer(true); markPlaying(); if (liveOpen) renderLive();
  try {
    const a = await ayahAudio(i, myRc);
    if (tok !== playTok) return;
    curSegs = a.segs;
    audio.src = a.url;
    if (startWord > 1) {
      const sg = curSegs?.find(x => x.w === startWord);
      if (sg) await new Promise(res => { const f = () => { audio.removeEventListener('loadedmetadata', f); if (tok === playTok) try { audio.currentTime = sg.s / 1000; } catch {} res(); }; audio.addEventListener('loadedmetadata', f); setTimeout(f, 4000); });
      else if (!curSegs) toast('Ayetin başından okunuyor');
      if (tok !== playTok) return;
    }
    if (!curSegs) audio.addEventListener('loadedmetadata', function f() { audio.removeEventListener('loadedmetadata', f); if (tok === playTok && !curSegs && isFinite(audio.duration)) curSegs = estSegs(i, audio.duration * 1000); });
    await audio.play();
    if (tok !== playTok) return;
    if (startWord > 1 && curSegs) {   // bazı cihazlarda ilk atlama tutmayabilir: tekrar dene
      const sg = curSegs.find(x => x.w === startWord);
      if (sg && audio.currentTime < sg.s / 1000 - 0.3) { try { audio.currentTime = sg.s / 1000; } catch {} }
    }
    updatePlayer(); trackWords();
    if (!oneShot && i + 1 < Q.ayahs.length) ayahAudio(i + 1, myRc).catch(() => {});
  } catch (e) {
    if (tok !== playTok) return;   // bu arada başka ayet başlatıldı ya da durduruldu
    if (LAB) { startSim(i, startWord); updatePlayer(); trackWords(); return; }
    playing = false; updatePlayer(); markPlaying();
    toast(LAB ? 'Online önizlemede ses çalmıyor, APK\'da çalışır' : navigator.onLine === false ? 'Hafız sesi için internet bağlantısı gerekli' : 'Ses çalınamadı. İnternet bağlantını kontrol et.');
  }
}
// Okunan kelimeye kadar çizgi: önceki kelimeler dolu (wd), okunan kelime zamanla dolar (cw, --p)
function setWord(w) {
  if (w === curWord) return;
  curWord = w; curEls = [];
  document.querySelectorAll('.w.cw,.w.wd').forEach(e => { e.classList.remove('cw', 'wd'); e.style.removeProperty('--p'); });
  if (!w || playIdx == null) return;
  document.querySelectorAll(`.ay[data-i="${playIdx}"] .w`).forEach(e => {
    const k = +e.dataset.w;
    if (k < w) e.classList.add('wd'); else if (k === w) { e.classList.add('cw'); curEls.push(e); }
  });
  if (liveOpen) {
    const c = $('#lvBody .w.cw'), b = $('#lvBody');
    if (c) { const r = c.getBoundingClientRect(), br = b.getBoundingClientRect(); if (r.top < br.top + 20 || r.bottom > br.bottom - 20) c.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  }
}
function trackWords() {
  cancelAnimationFrame(wordRaf);
  const step = () => {
    if (playIdx == null || isPaused()) return;
    const t = curMs();
    if (sim && t >= sim.dur) { sim = null; return onEnded(); }
    if (curSegs) {
      let sg = null;
      for (const x of curSegs) { if (t >= x.s) sg = x; else break; }
      if (sg) {
        setWord(sg.w);
        const p = Math.max(0, Math.min(1, (t - sg.s) / Math.max(1, sg.e - sg.s))).toFixed(3);
        for (const e of curEls) e.style.setProperty('--p', p);
      }
    }
    wordRaf = requestAnimationFrame(step);
  };
  wordRaf = requestAnimationFrame(step);
}
function stopAudio() { playTok++; audio.pause(); sim = null; setWord(0); playing = false; playIdx = null; playRc = null; curSegs = null; updatePlayer(); markPlaying(); if (liveOpen) closeLive(); }
function onEnded() {
  if (oneShot || playIdx == null || playIdx + 1 >= Q.ayahs.length) return stopAudio();
  const n = playIdx + 1;
  if (readerOpen && !flipping) goToAyah(n);
  play(n);
}
audio.addEventListener('ended', onEnded);
function togglePP() {
  if (playIdx == null) return;
  if (sim) {
    if (sim.paused) { sim.t0 = performance.now() - sim.at; sim.paused = false; trackWords(); }
    else { sim.at = curMs(); sim.paused = true; }
    updatePlayer(); return;
  }
  if (audio.paused) audio.play().catch(() => play(playIdx, oneShot, 0, playRc)); else audio.pause();
}
// ---- Tam ekran okuma ----
let liveOpen = false;
function renderLive() {
  if (playIdx == null) return;
  const i = playIdx, v = ay(i), n = v.ar.length;
  const fs = n < 60 ? 46 : n < 140 ? 38 : n < 300 ? 32 : n < 600 ? 28 : 25;
  $('#lvT').textContent = `${sname(v.s)} Suresi, ${v.a}. ayet`;
  $('#lvS').textContent = hafizAd(playRc || S.reciter);
  $('#lvBody').innerHTML = `<div class="ay" data-i="${i}"><p class="ar" style="font-size:${fs}px">${wordsHTML(v.ar)} <span class="an">${arNum(v.a)}</span></p><p class="tr" style="font-size:${Math.max(17, Math.round(fs * .5))}px">${esc(v.tr)}</p></div>`;
  $('#lvBody').scrollTop = 0;
  $('#lvBody .ay').classList.add('playing');
  const w = curWord; curWord = 0; setWord(w);
}
function openLive() {
  if (playIdx == null) return;
  if (!liveOpen) { liveOpen = true; $('#live').hidden = false; pushNav('live'); }
  renderLive(); updatePlayer(); syncBars();
}
function closeLive(fromPop) {
  if (!liveOpen) return;
  liveOpen = false; $('#live').hidden = true; $('#lvBody').innerHTML = ''; curEls = [];
  if (!fromPop) popNav('live');
  const w = curWord; curWord = 0; setWord(w); syncBars();
}
$('#lvDown').addEventListener('click', () => closeLive());
$('#lvPP').addEventListener('click', togglePP);
const keepRc = () => oneShot ? playRc : undefined;
$('#lvPrev').addEventListener('click', () => { if (playIdx != null && playIdx > 0) { const n = playIdx - 1; if (readerOpen && !flipping) goToAyah(n); play(n, oneShot, 0, keepRc()); } });
$('#lvNext').addEventListener('click', () => { if (playIdx != null && playIdx + 1 < Q.ayahs.length) { const n = playIdx + 1; if (readerOpen && !flipping) goToAyah(n); play(n, oneShot, 0, keepRc()); } });
$('#lvBook').addEventListener('click', () => { const i = playIdx; if (i == null) return; closeLive(); if (readerOpen) goToAyah(i); else openReader(Q.ayahs[i][2], i); });
$('#lvBody').addEventListener('click', e => { const w = e.target.closest('.w'), a = e.target.closest('.ay'); if (w && a) play(+a.dataset.i, oneShot, +w.dataset.w, keepRc()); });
audio.addEventListener('pause', () => { if (playIdx != null && !sim) { playing = !audio.paused; updatePlayer(); } });
audio.addEventListener('play', () => { playing = true; updatePlayer(); trackWords(); });
function markPlaying() {
  document.querySelectorAll('.ay.playing').forEach(e => e.classList.remove('playing'));
  if (playIdx == null) return;
  document.querySelectorAll(`.ay[data-i="${playIdx}"]`).forEach(e => e.classList.add('playing'));
  const w = curWord; curWord = 0; setWord(w);
}
function updatePlayer(loading) {
  const pl = $('#player');
  if (playIdx == null) { pl.hidden = true; return; }
  const v = ay(playIdx);
  if (pl.hidden) { pl.hidden = false; pl.classList.toggle('mini', !!store.get('plMini', false)); }
  $('#plT').textContent = `${sname(v.s)} ${v.a}`;
  $('#plS').textContent = hafizAd(playRc || S.reciter);
  const h = loading ? ic('load').replace('class="i"', 'class="i spin"') : ic(playing && !isPaused() ? 'pause' : 'play');
  $('#plPP').innerHTML = h; $('#lvPP').innerHTML = h;
}
$('#plPP').addEventListener('click', togglePP);
$('#plX').addEventListener('click', stopAudio);
$('#plGo').addEventListener('click', openLive);
$('#plMin').addEventListener('click', () => {
  const pl = $('#player'), m = !pl.classList.contains('mini');
  pl.classList.toggle('mini', m); store.set('plMini', m);
  pl.classList.remove('pop'); void pl.offsetWidth; pl.classList.add('pop');
  $('#plMin').setAttribute('aria-label', m ? 'Oynatıcıyı büyüt' : 'Oynatıcıyı küçült');
});
// Oynatıcı alt menünün hemen üstünde dursun (tablette menü daha yüksek olabilir)
const setTabH = () => { const t = document.querySelector('.tabs'); if (t && t.offsetHeight) document.documentElement.style.setProperty('--tabh', t.offsetHeight + 'px'); };
addEventListener('resize', setTabH); setTimeout(setTabH, 50);
$('#rPlay').addEventListener('click', () => { const s = win[curS], i = s && s.ids && s.ids[0]; if (i == null) return; play(i); openLive(); });

// ================== GENEL TIKLAMALAR ==================
document.addEventListener('click', async e => {
  const b = e.target.closest('button,[data-go]'); if (!b) return;
  const d = b.dataset;
  if (d.tab) { if (hBook) closeHadisBook(); goTab(d.tab); randomDaily = null; dailyOffset = 0; render(); scrollTo(0, 0); }
  else if (d.go) { goTab(d.go); render(); scrollTo(0, 0); }
  else if (d.surah) { const i = byRef.get(d.surah + ':1'); openReader(Q.ayahs[i][2], i); }
  else if (d.page) openReader(+d.page);
  else if (d.open) { closeSheet(); const i = +d.open; openReader(Q.ayahs[i][2], i); }
  else if (d.mode) { listMode = d.mode; render(); }
  else if (d.play) { closeSheet(); play(+d.play, !!d.one); openLive(); }
  else if (d.sample) { e.preventDefault(); play(byRef.get('1:1'), true, 0, d.sample); }
  else if (d.rth) { S.rtheme = d.rth; saveS(); applyReaderTheme(); document.querySelectorAll('[data-rth]').forEach(x => x.setAttribute('aria-pressed', x.dataset.rth === S.rtheme)); pagCache.clear(); if (readerOpen) showPage(curPage, true); }
  else if (d.dlrc) { e.preventDefault(); openDlSheet(d.dlrc); }
  else if (d.dl) queueDl(dlRc, [+d.dl]);
  else if (d.dlall) queueDl(dlRc, Q.surahs.map(x => x.n));
  else if (d.dlstop) { dlQueue = []; refreshDlSheet(); toast('Kalan indirmeler durduruldu'); }
  else if (d.dldel) deleteDl(dlRc, +d.dldel);
  else if (d.act === 'dlsheet') openDlSheet();
  else if (d.act === 'upd') { $('#updBar')?.remove(); document.documentElement.classList.remove('upd'); updShown = 0; checkUpdates(); }
  else if (d.hbook) openHadisBook(d.hbook);
  else if (d.hresume) { const h = PR.get('hadis'); if (h) openHadisBook(h.b, h.i); }
  else if (d.act === 'prof') openProfiles();
  else if (d.psw) { PR.switchTo(d.psw); closeSheet(); toast(`${S.name || 'Profil'} profiline geçildi`); }
  else if (d.pdel) delProfile(d.pdel);
  else if (d.act === 'pnew') newProfile();
  else if (d.act === 'pgoogle') { b.disabled = true; const r = await PR.signIn(); b.disabled = false; viewStale = true; if (r === 'ok') { closeSheet(); toast(`Giriş yapıldı, ${S.name || 'profil'} eşitlendi`); } else if (r === 'net') { openProfiles(); toast(syncErrMsg() || 'Giriş yapıldı ama eşitlenemedi'); } else if (r !== 'cancel') toast(signErrMsg(PR.signInError)); }
  else if (d.act === 'pout') { await PR.signOut(); viewStale = true; openProfiles(); toast('Bu cihazda çıkış yapıldı, profil cihazda kaldı'); }
  else if (d.hback) closeHadisBook();
  else if (d.hmore) { hLimit += 30; $('#hres').innerHTML = hBookList(); }
  else if (d.hprev) {   // üste önceki 30 hadisi ekle, okunan hadis yerinde kalsın
    const a = $('#hres .hd'), y = a ? a.getBoundingClientRect().top : 0, n = Math.min(30, hStart);
    hStart -= n; hLimit += n; $('#hres').innerHTML = hBookList();
    const b2 = $('#hres').querySelectorAll('.hd')[n]; if (b2) scrollBy(0, b2.getBoundingClientRect().top - y);
  }
  else if (d.hcopy) { try { await navigator.clipboard.writeText(hadisText(d.hcopy)); toast('Kopyalandı'); } catch { toast('Kopyalanamadı'); } }
  else if (d.copy) { const v = ay(+d.copy); try { await navigator.clipboard.writeText(`${v.ar}\n\n${v.tr}\n(${sname(v.s)} ${v.a})`); toast('Kopyalandı'); } catch { toast('Kopyalanamadı'); } }
  else if (d.note) openAyah(+d.note);
  else if (d.daily) { if (d.daily === 'rand') randomDaily = Math.floor(Math.random() * Q.ayahs.length); else { randomDaily = null; dailyOffset = Math.min(0, dailyOffset + +d.daily); } render(); }
  else if (d.act === 'city') openCity();
  else if (d.act === 'ntest') testNotif();
  else if (d.act === 'exact') { try { await LN()?.changeExactNotificationSetting(); } catch {} }
  else if (d.ezprev) { e.preventDefault(); stopAudio(); const was = b.dataset.on; view.querySelectorAll('[data-ezprev]').forEach(x => { delete x.dataset.on; x.innerHTML = ic('play'); }); if (was) { audio.pause(); return; } try { audio.src = ezanUrl(d.ezprev); await audio.play(); b.dataset.on = '1'; b.innerHTML = ic('pause'); audio.onended = () => { delete b.dataset.on; b.innerHTML = ic('play'); }; } catch { toast(LAB ? 'Önizlemede ses çalmıyor, APK\'da çalışır' : 'Ezan sesi çalınamadı'); } }
  else if (d.act === 'ezanplay') { stopAudio(); try { audio.src = 'audio/ezan.ogg'; await audio.play(); toast('Ezan çalıyor, durdurmak için tekrar bas'); b.dataset.act = 'ezanstop'; } catch { toast(LAB ? 'Önizlemede ses çalmıyor, APK\'da çalışır' : 'Ezan sesi çalınamadı'); } }
  else if (d.act === 'ezanstop') { audio.pause(); b.dataset.act = 'ezanplay'; }
});
$('#scrim').addEventListener('click', () => closeSheet());
$('#rBack').addEventListener('click', () => closeReader());
$('#rMeal').addEventListener('click', () => { S.meal = !S.meal; saveS(); $('#rMeal').setAttribute('aria-pressed', S.meal); buildBook(curPage, { ayah: win[curS]?.ids[0] }); });
$('#rTheme').addEventListener('click', openThemes);
// ---- Okuyucu temaları ----
if (!S.rtheme) S.rtheme = S.theme === 'dark' ? 'gece' : 'klasik';
const curRTheme = () => RTHEMES.find(t => t.id === S.rtheme) || RTHEMES[0];
function applyReaderTheme() {
  const th = curRTheme();
  for (const el of [$('#reader'), $('#live')]) { for (const [k, v] of Object.entries(th.vars)) el.style.setProperty(k, v); el.dataset.rdark = th.dark ? '1' : '0'; }
  applyTheme();
}
function openThemes() {
  openSheet(`<h3>Okuma teması</h3><p class="trm" style="font-family:var(--ui);font-size:14px">Beğendiğin temaya dokun.</p>
    <div class="thgrid">${RTHEMES.map(t => `<button data-rth="${t.id}" aria-pressed="${t.id === S.rtheme}"><span class="thp" style='background:${t.paper};border-color:${t.acc}'><i style='background-image:${t.vars['--orn-pat']}'></i><b style="color:${t.ink}">بِسْمِ <span style="color:${t.vars['--lafz']}">ٱللَّهِ</span></b><em style='background-image:${t.vars['--rose']}'></em></span>${esc(t.ad)}</button>`).join('')}</div>`);
}
applyReaderTheme();

// ================== İLK AÇILIŞ ==================
// ================== PROFİLLER ==================
function openProfiles() {
  const list = PR.list();
  openSheet(`<h3>Profiller</h3>
    <p class="note" style="margin:0 0 10px">Her profilin kendi kaldığı yerleri ve notları olur.</p>
    <div class="opts">${list.map(p => `<div class="opt prow${p.cur ? ' cur' : ''}"><button class="pbtn" data-psw="${p.id}">${ic(p.cur ? 'check' : 'user')}<span>${esc(p.name)}${p.email ? `<small>${esc(p.email)}</small>` : ''}</span></button>${list.length > 1 ? `<button class="play" data-pdel="${p.id}" aria-label="${esc(p.name)} profilini sil">${ic('x')}</button>` : ''}</div>`).join('')}</div>
    <div class="row" style="margin-top:10px"><input id="pnName" type="text" placeholder="Yeni profil adı" autocomplete="off"><button class="btn" data-act="pnew">Ekle</button></div>
    ${PR.canSync ? `<h3 style="margin-top:22px">Diğer cihazlarla eşitle</h3>
    ${PR.account ? `<div class="pacct">${ic('check')}<span><b>${esc(PR.account.email)}</b><small id="psync">${syncText()}</small></span></div>
      <div class="row">${PR.needsLogin ? `<button class="btn" data-act="pgoogle">${GLOGO}Google ile giriş yap</button>` : ''}<button class="btn ghost" data-act="pout">Bu cihazda çıkış yap</button></div>`
    : `<p class="note" style="margin:0 0 8px">Google hesabınla giriş yap. Telefonunda ve tabletinde aynı hesapla girersen kaldığın yerler ve notlar ikisinde de aynı olur.</p>
      <button class="btn gbtn" data-act="pgoogle" style="width:100%">${GLOGO}Google ile giriş yap</button>`}` : ''}`);
  $('#pnName')?.addEventListener('keydown', e => { if (e.key === 'Enter') newProfile(); });
}
const GLOGO = '<svg class="i g" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.6 12.3c0-.8-.1-1.5-.2-2.3H12v4.3h5.9a5 5 0 0 1-2.2 3.3v2.8h3.6c2.1-1.9 3.3-4.8 3.3-8.1Z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.8c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.9A11 11 0 0 0 12 23Z"/><path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7H2.1a11 11 0 0 0 0 10l3.7-2.9Z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.3 1.7l3.2-3.2A11 11 0 0 0 2.1 7l3.7 2.9C6.7 7.3 9.1 5.4 12 5.4Z"/></svg>';
// Google giriş hatasını anlaşılır yaz; tanınmayan hatada kısa kodu da göster (ekran görüntüsünden sebebi bulabilelim)
function signErrMsg(m) {
  m = String(m || '');
  if (/network|7:|internet|unable to resolve|timeout/i.test(m)) return 'Google ile giriş yapılamadı: internet yok';
  if (/10:|developer|28444|not set up/i.test(m)) return 'Google ile giriş yapılamadı: uygulama imzası Firebase\'e kayıtlı değil';
  if (/no credential|no account/i.test(m)) return 'Google ile giriş yapılamadı: cihazda Google hesabı bulunamadı';
  return 'Google ile giriş yapılamadı' + (m ? ' (' + m.slice(0, 80) + ')' : '');
}
function syncErrMsg() {
  const e = PR.syncError; if (!e) return '';
  return { nodb: 'Eşitlenemedi: Firebase\'de Firestore veritabanı yok', rules: 'Eşitlenemedi: Firestore kuralları izin vermiyor', token: 'Eşitlenemedi: Google oturumu alınamadı, tekrar giriş yap', net: 'Eşitlenemedi: internet yok', conflict: 'Eşitlenemedi, birazdan tekrar denenecek' }[e] || 'Eşitlenemedi (' + e + ')';
}
function syncText() {
  if (PR.needsLogin) return 'Eşitlemek için tekrar giriş yap';
  if (PR.syncError) return '<span class="perr">' + esc(syncErrMsg()) + '</span>';
  return PR.synced ? 'Son eşitleme ' + new Date(PR.synced).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : 'Eşitleniyor…';
}
function newProfile() {
  const n = $('#pnName')?.value.trim(); if (!n) { $('#pnName')?.focus(); return; }
  PR.create(n); closeSheet(); toast(`${n} profili açıldı`);
}
function delProfile(id) {
  const p = PR.list().find(x => x.id === id); if (!p) return;
  const b = document.querySelector(`[data-pdel="${id}"]`);
  if (!b.dataset.sure) { b.dataset.sure = '1'; b.classList.add('warn'); toast('Silmek için tekrar bas'); setTimeout(() => { delete b.dataset.sure; b.classList.remove('warn'); }, 3000); return; }
  PR.remove(id); openProfiles(); toast(`${p.name} silindi`);
}
PR.on(why => {
  if (why === 'status') { const el = $('#psync'); if (el) el.innerHTML = syncText(); return; }
  const prevNotes = JSON.stringify(notes), before = JSON.stringify([prevNotes, lastPage, S.name]);
  notes = PR.notes(); lastPage = PR.get('lastPage', 1); S.name = PR.get('name', '');
  if (!pages[lastPage]) lastPage = pages.findIndex(Boolean);
  const ch = loadPrefs(); saveS();
  if (ch.includes('theme')) applyTheme();
  if (ch.includes('rtheme')) applyReaderTheme();
  if (ch.includes('reciter')) urlCache.clear();
  if (ch.includes('meal')) $('#rMeal')?.setAttribute('aria-pressed', S.meal);
  const notesCh = prevNotes !== JSON.stringify(notes);
  const same = !ch.length && before === JSON.stringify([JSON.stringify(notes), lastPage, S.name]);
  const pageCh = why === 'switch' || notesCh || ch.includes('rtheme') || ch.includes('meal');
  if (pageCh) pagCache.clear();
  if (readerOpen) {
    if (why === 'switch') closeReader();
    else { if (pageCh) { if (flipping) pendingRebuild = true; else showPage(curPage, true); } return; }    // okurken sayfayı yalnız not/tema değişince yeniden çiz (çevirme sürerken değil)
  }
  if (why === 'switch' && hBook) { hBook = null; popNav('hbook'); }
  if (why === 'sync' && same && !(tab === 'hadis' && !hBook)) return;   // ekranda değişen bir şey yok (hadis sayfasındaki "Kaldığın yer" ayrıca tazelenir)
  if (why === 'sync' && tab === 'hadis' && hBook) return;
  const ae = document.activeElement, typing = ae && (ae.tagName === 'TEXTAREA' || (ae.tagName === 'INPUT' && !/radio|checkbox|range|button/.test(ae.type)));   // yazı yazarken sayfayı yenileme
  if (sheetOpen) { viewStale = true; return; }
  if (!typing) render();
});
// Açıkken öbür cihazdaki değişiklikleri çek: yarım dakikada bir (okurken değil), sekme değişince ve uygulamaya dönünce hemen.
setInterval(() => { if (!document.hidden && !readerOpen) PR.syncSoon(20000); }, 30000);

function onboarding() {
  const o = document.createElement('div');
  o.className = 'onb';
  o.innerHTML = `<form class="box"><svg class="logo" viewBox="0 0 120 120" style="color:#fff"><use href="#logo"/></svg>
    <h1>db İslam</h1><p>Hoş geldin. Sana nasıl hitap edelim?</p>
    <input id="onbName" type="text" placeholder="Adın" autocomplete="given-name" required>
    <button class="btn" type="submit">Başla</button></form>`;
  document.body.append(o);
  o.querySelector('form').addEventListener('submit', ev => { ev.preventDefault(); S.name = $('#onbName').value.trim(); PR.set('name', S.name); saveS(); o.remove(); render(); });
  setTimeout(() => $('#onbName')?.focus(), 300);
}

// ================== BAŞLAT ==================
(async function init() {
  applyTheme(); setSizes();
  try { await loadQuran(); }
  catch (e) { view.innerHTML = '<p class="empty">Kuran verisi yüklenemedi.</p>'; return; }
  render();
  if (!S.name && !store.get('onb', false)) { store.set('onb', true); onboarding(); }
  setTimeout(() => scheduleNotifs(true), 3500);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) scheduleNotifs(); });
  // Selam ve geri sayımlar dakikada bir tazelensin
  setInterval(() => { if (!readerOpen && (tab === 'home' || tab === 'prayer') && !sheetOpen) render(); }, 60000);
})();
}
