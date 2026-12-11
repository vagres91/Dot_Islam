// Dot İslam ana uygulama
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
const saveS = () => store.set('settings', S);
let notes = store.get('notes', {});      // { "2:255": "metin" }
let lastPage = store.get('lastPage', 1);

// ---------- tema ----------
const mq = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const dark = S.theme === 'dark' || (S.theme === 'system' && mq.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('meta[name=theme-color]').content = readerOpen ? (dark ? '#16120b' : '#efe1bd') : '#0b6b3a';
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
  view.innerHTML = ({ home: vHome, daily: vDaily, quran: vQuran, prayer: vPrayer, settings: vSettings })[tab]();
  if (tab === 'settings') bindSettings();
  if (tab === 'quran') { const s = $('#q'); s && s.addEventListener('input', () => filterList(s.value)); }
}

function vHome() {
  const ev = upcomingDays(), first = ev[0], np = nextPrayer(), h = hijri(today0());
  const vi = ay(dailyIndex());
  const name = S.name ? ' ' + esc(S.name) : '';
  const friday = new Date().getDay() === 5 ? '<div class="count">Hayırlı cumalar</div>' : '';
  return `
  <section class="hero">
    <div class="brand"><svg class="logo" viewBox="0 0 120 120"><use href="#logo"/></svg>Dot İslam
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
        <div class="actions"><button class="btn ghost" data-go="daily">Aç</button><button class="btn" data-play="${vi.i}" data-one="1">${ic('play')}Dinle</button></div>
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
  const tzNote = S.loc.tz && S.loc.tz !== Intl.DateTimeFormat().resolvedOptions().timeZone ? ` · saatler ${esc(S.loc.name)} yerel saatiyle` : '';
  return `
  <header class="page-title"><h1>Namaz Vakitleri</h1><p>${esc(trDate(new Date(), { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' }))}</p></header>
  <div class="card"><div class="loc">${ic('pin')}<b>${esc(S.loc.name)}</b><button class="btn ghost" data-act="city">Değiştir</button></div></div>
  <div class="card" style="margin-top:14px">
    <div class="next" style="margin-bottom:10px"><span class="big">${dur(np.t - now)}</span><span class="lbl">${P.yon[np.k]} kaldı</span></div>
    <ul class="times">${KEYS.map(k => `<li class="${k === np.cur && t[k] <= now ? 'now' : t[k] < now ? 'past' : ''}"><span>${P.adlar[k]}</span><span class="tm">${fmtT(t[k])}</span></li>`).join('')}</ul>
  </div>
  <div class="card" style="margin-top:14px">
    <h2>${ic('cal')}Haftalık</h2>
    <div class="scroll"><table class="week"><thead><tr><th>Gün</th>${KEYS.map(k => `<th>${P.adlar[k]}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(([k, r]) => `<tr class="${k ? '' : 'today'}"><td>${esc(new Date(Date.now() + k * DAY).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', weekday: 'short' }))}</td>${KEYS.map(x => `<td>${fmtT(r[x])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <p class="note">Vakitler telefonda Diyanet yöntemiyle hesaplanır, internet gerekmez. Resmî takvimle 1-2 dakika fark olabilir${tzNote}.</p>
  </div>`;
}

function vSettings() {
  return `
  <header class="page-title"><h1>Ayarlar</h1></header>
  <div class="field"><label for="nm">Adın</label><input id="nm" type="text" value="${esc(S.name)}" placeholder="Selamlamada görünür" autocomplete="given-name"></div>
  <div class="field"><span class="lab">Tema</span><div class="radios">${[['system', 'Sistem'], ['light', 'Aydınlık'], ['dark', 'Koyu']].map(([k, t]) => `<label><input type="radio" name="th" value="${k}" ${S.theme === k ? 'checked' : ''}>${t}</label>`).join('')}</div></div>
  <div class="field"><span class="lab">Hafız</span><div class="opts">${M.hafizlar.map(h => `<label class="opt"><input type="radio" name="rc" value="${h.id}" ${S.reciter === h.id ? 'checked' : ''}><span>${esc(h.ad)}<small>${esc(h.not)}</small></span><button class="play" data-sample="${h.id}" aria-label="${esc(h.ad)} örnek dinle">${ic('play')}</button></label>`).join('')}</div></div>
  <div class="field"><label class="opt"><input type="checkbox" id="meal" ${S.meal ? 'checked' : ''}><span>Okurken Türkçe meali göster</span></label></div>
  <div class="field"><label for="ars">Arapça yazı boyutu: <span id="arsv">${S.arSize}</span></label><input id="ars" type="range" min="20" max="44" value="${S.arSize}"></div>
  <div class="field"><label for="trs">Meal yazı boyutu: <span id="trsv">${S.trSize}</span></label><input id="trs" type="range" min="14" max="26" value="${S.trSize}"></div>
  <div class="field"><span class="lab">Konum</span><div class="card loc" style="padding:10px 14px">${ic('pin')}<b>${esc(S.loc.name)}</b><button class="btn ghost" data-act="city">Değiştir</button></div></div>
  <p class="note">Dot İslam <span id="ver"></span> · Kuran metni ve meal: alquran.cloud (Diyanet İşleri meali) · Sesler: islamic.network</p>`;
}
function bindSettings() {
  fetch('version.json').then(r => r.json()).then(v => { const e = $('#ver'); if (e && v.build) e.textContent = 'sürüm 0.1.' + v.build; }).catch(() => {});
  $('#nm').addEventListener('input', e => { S.name = e.target.value.trim(); saveS(); });
  view.querySelectorAll('input[name=th]').forEach(r => r.addEventListener('change', () => { S.theme = r.value; saveS(); applyTheme(); }));
  view.querySelectorAll('input[name=rc]').forEach(r => r.addEventListener('change', () => { S.reciter = r.value; saveS(); urlCache.clear(); toast('Hafız seçildi'); }));
  $('#meal').addEventListener('change', e => { S.meal = e.target.checked; saveS(); });
  $('#ars').addEventListener('input', e => { S.arSize = +e.target.value; $('#arsv').textContent = S.arSize; saveS(); setSizes(); });
  $('#trs').addEventListener('input', e => { S.trSize = +e.target.value; $('#trsv').textContent = S.trSize; saveS(); setSizes(); });
}
function setSizes() {
  document.documentElement.style.setProperty('--ars', S.arSize + 'px');
  document.documentElement.style.setProperty('--trs', S.trSize + 'px');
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
    const c = cities[+b.dataset.city]; S.loc = { name: c.n, lat: c.lat, lng: c.lng, tz: c.tz }; saveS(); closeSheet(); render(); toast(c.n + ' seçildi');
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
      saveS(); closeSheet(); render(); toast('Konum güncellendi');
    }, () => toast('Konum izni verilmedi'), { enableHighAccuracy: false, timeout: 15000, maximumAge: 6e5 });
  });
}

// ================== ALT SAYFA ==================
function openSheet(html) {
  $('#sheet').innerHTML = '<div class="grip"></div>' + html;
  $('#scrim').hidden = false; $('#sheet').hidden = false;
  requestAnimationFrame(() => { $('#scrim').classList.add('on'); $('#sheet').classList.add('on'); });
  pushNav('sheet');
}
function closeSheet(fromPop) {
  if ($('#sheet').hidden) return;
  $('#scrim').classList.remove('on'); $('#sheet').classList.remove('on');
  setTimeout(() => { $('#scrim').hidden = true; $('#sheet').hidden = true; }, 250);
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
    store.set('notes', notes); closeSheet(); toast(t ? 'Not kaydedildi' : 'Not silindi'); refreshNotes();
  });
  $('#nd')?.addEventListener('click', () => { delete notes[v.ref]; store.set('notes', notes); closeSheet(); toast('Not silindi'); refreshNotes(); });
}
function refreshNotes() { if (readerOpen) showPage(curPage, true); else render(); }

// ================== NAVİGASYON (geri tuşu) ==================
const navStack = [];
function pushNav(k) { navStack.push(k); history.pushState({ k }, ''); }
function popNav(k) { const i = navStack.lastIndexOf(k); if (i >= 0) { navStack.splice(i, 1); ignorePop++; history.back(); } }
let ignorePop = 0;
addEventListener('popstate', () => {
  if (ignorePop) { ignorePop--; return; }
  const k = navStack.pop();
  if (k === 'sheet') closeSheet(true); else if (k === 'reader') closeReader(true);
});

// ================== KURAN OKUYUCU ==================
let readerOpen = false, curPage = 1, flipping = null;
const book = $('#book');

function pageHTML(p) {
  const ids = pages[p] || [];
  let h = '', flow = [];
  const flush = () => { if (flow.length) { h += `<p class="flow" style="font-size:var(--ars)">${flow.join(' ')}</p>`; flow = []; } };
  const meal = S.meal;
  for (const i of ids) {
    const v = ay(i), hn = notes[v.ref] ? `<svg class="nmark" aria-label="not var"><use href="#i-edit"/></svg>` : '';
    if (v.a === 1) {
      flush();
      const s = Q.surahs[v.s - 1];
      h += `<div class="sh"><span class="sa">${esc(s.ar)}</span><b>${esc(sname(v.s))} Suresi</b><small>${s.t} · ${s.c} ayet</small></div>`;
      if (v.s !== 1 && v.s !== 9) h += `<div class="bsm">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>`;
    }
    const cls = playing && playIdx === i ? ' playing' : '';
    if (meal) h += `<div class="ay blk${cls}" data-i="${i}">${hn}<p class="ar" style="font-size:var(--ars)">${esc(v.ar)} <span class="an">${arNum(v.a)}</span></p><p class="tr" style="font-size:var(--trs)"><b>${v.a}</b>${esc(v.tr)}</p></div>`;
    else flow.push(`<span class="ay${cls}" data-i="${i}">${esc(v.ar)} <span class="an">${arNum(v.a)}</span>${hn}</span>`);
  }
  flush();
  const first = ids.length ? ay(ids[0]) : null;
  return `<div class="pghead"><span>${first ? first.juz + '. Cüz' : ''}</span><span>${first ? esc(sname(first.s)) : ''}</span></div>${h}<div class="pgfoot">— ${p} —</div>`;
}
function pageEl(p, cls = '') {
  const d = document.createElement('div');
  d.className = 'page ' + cls;
  d.dataset.p = p;
  d.innerHTML = `<div class="pg">${pageHTML(p)}</div>`;
  return d;
}
const curEl = () => book.querySelector(':scope > .page.cur');
// Komşu sayfaları önceden hazırla (gizli): çevirme başlarken bekleme olmasın
function mountNeighbors() {
  book.querySelectorAll(':scope > .page.nb').forEach(e => e.remove());
  for (const d of [-1, 1]) { const p = curPage + d; if (validPage(p)) book.prepend(pageEl(p, 'nb')); }
}
function setHeader(p) {
  const f = pages[p] ? ay(pages[p][0]) : null;
  $('#rSurah').textContent = f ? sname(f.s) : '';
  $('#rInfo').textContent = f ? `Sayfa ${p} · ${f.juz}. Cüz` : '';
  $('#rRange').value = p; $('#rPn').textContent = p;
  lastPage = p; store.set('lastPage', p);
}
function showPage(p, keepScroll) {
  finishAnim();
  const old = book.querySelector('.page.cur .pg'), st = keepScroll && old ? old.scrollTop : 0;
  curPage = p; book.innerHTML = ''; book.append(pageEl(p, 'cur'));
  book.querySelector('.page.cur .pg').scrollTop = st;
  setHeader(p);
  (window.requestIdleCallback || setTimeout)(() => { if (curPage === p && !flipping) mountNeighbors(); });
}
function openReader(p, focusIdx) {
  readerOpen = true; $('#reader').hidden = false; applyTheme();
  $('#rMeal').setAttribute('aria-pressed', S.meal);
  $('#rRange').max = Q.maxPage; $('#rRange').min = pages.findIndex(Boolean);
  showPage(p);
  if (focusIdx != null) scrollToAyah(focusIdx);
  pushNav('reader');
}
function closeReader(fromPop) {
  finishAnim();
  readerOpen = false; $('#reader').hidden = true; applyTheme();
  if (!fromPop) popNav('reader');
  if (tab === 'quran') render();
}
function scrollToAyah(i, smooth) {
  const el = book.querySelector(`.page.cur .ay[data-i="${i}"]`);
  if (!el) return;
  const pg = el.closest('.pg');
  pg.scrollTo({ top: Math.max(0, el.offsetTop - pg.clientHeight / 3), behavior: smooth ? 'smooth' : 'auto' });
  if (!smooth) { el.classList.add('sel'); setTimeout(() => el.classList.remove('sel'), 1600); }
}
const validPage = p => p >= 1 && p <= Q.maxPage && pages[p];

/* ---------- Kağıt katlama ile sayfa çevirme ----------
 Mushaf sağdan ciltli: sonraki sayfa için sol kenar tutulup sağa (cilde) doğru katlanır.
 Katlama çizgisi parmağı izler; katlanan parça (kanat) çizginin öbür yanına aynalanır ve kağıdın arkası görünür.
 Her şey yalnızca transform ile çizilir (GPU), metin yeniden boyanmaz. */
let anim = null;
function mkClip(inner) {
  const c = document.createElement('div'); c.className = 'clip';
  c.append(inner); return c;
}
function beginFlip(dir, grabY) {
  if (flipping) finishAnim();
  if (flipping) return false;
  const target = curPage + dir;
  if (!validPage(target)) return false;
  const W = book.clientWidth, H = book.clientHeight, Mx = 2 * Math.max(W, H);
  const cur = curEl();
  let nb = book.querySelector(`:scope > .page.nb[data-p="${target}"]`) || pageEl(target, 'nb');
  if (!nb.isConnected) book.prepend(nb);
  let top, under;
  if (dir > 0) { under = nb; top = cur; } else { under = cur; top = nb; }
  const st = top.querySelector('.pg').scrollTop;
  under.className = 'page under';
  top.className = 'page top';
  top.style.width = W + 'px'; top.style.height = H + 'px';
  const clip = mkClip(top);
  const flap = document.createElement('div'); flap.className = 'flapin';
  flap.style.width = W + 'px'; flap.style.height = H + 'px';
  const fclip = mkClip(flap); fclip.classList.add('fc');
  const shade = document.createElement('div'); shade.className = 'shadeF';
  shade.innerHTML = '<i class="s1"></i><i class="s2"></i><i class="s3"></i>';
  for (const c of [clip, fclip]) { c.style.top = -Mx + 'px'; c.style.width = 2 * Mx + 'px'; c.style.height = 2 * Mx + 'px'; }
  shade.querySelectorAll('i').forEach(i => { i.style.top = -Mx + 'px'; i.style.height = 2 * Mx + 'px'; });
  book.append(clip, fclip, shade);
  top.querySelector('.pg').scrollTop = st;
  const gy = grabY ?? H * 0.62;
  // durum: katlama çizgisi bir noktadan (lx,ly) geçer, normali a açısında (0 = dikey çizgi)
  flipping = { dir, target, top, under, clip, fclip, flap, shade, W, H, Mx, gy, lx: dir > 0 ? 0 : W, ly: gy, a: 0 };
  flipping.goal = { lx: flipping.lx, ly: gy, a: 0 };
  drawFold();
  return true;
}
function drawFold() {
  const f = flipping; if (!f) return;
  const { W, H, Mx, lx, ly, a } = f;
  const deg = a * 180 / Math.PI;
  const frame = `translate(${lx}px,${ly}px) rotate(${deg}deg)`;
  const back = `rotate(${-deg}deg) translate(${-lx}px,${-ly}px)`;
  f.clip.style.transform = frame;
  f.top.style.transform = `translate(0px,${Mx}px) ${back}`;
  f.fclip.style.transform = frame;
  f.flap.style.transform = `translate(0px,${Mx}px) scale(-1,1) ${back}`;
  f.shade.style.transform = frame;
  // kanadın genişliği: katlanan köşelerin çizgiye en uzak mesafesi
  const nx = Math.cos(a), ny = Math.sin(a);
  let fw = 0;
  for (const [cx, cy] of [[0, 0], [0, H], [W, 0], [W, H]]) { const s = (cx - lx) * nx + (cy - ly) * ny; if (s < 0) fw = Math.max(fw, -s); }
  fw = Math.max(1, Math.min(fw, W * 1.5));
  const p = Math.max(0, Math.min(1, lx / W));
  const k = Math.sin(p * Math.PI);
  const [s1, s2, s3] = f.shade.children;
  s1.style.left = (-26 - 30 * k) + 'px'; s1.style.width = (26 + 30 * k) + 'px'; s1.style.opacity = 0.3 + 0.5 * k;
  s2.style.left = '0px'; s2.style.width = fw + 'px'; s2.style.opacity = 0.7 + 0.3 * k;
  s3.style.left = fw + 'px'; s3.style.width = (12 + 26 * k) + 'px'; s3.style.opacity = 0.25 + 0.55 * k;
}
// Sürüklerken hedefe yumuşakça yaklaş (parmağı takip et, sıçrama olmasın)
let follow = 0;
function followLoop() {
  const f = flipping;
  if (!f || !drag || !drag.on) { follow = 0; return; }
  const g = f.goal, k = 0.45;
  f.lx += (g.lx - f.lx) * k; f.ly += (g.ly - f.ly) * k; f.a += (g.a - f.a) * k;
  drawFold();
  follow = requestAnimationFrame(followLoop);
}
function animateTo(lxEnd, done) {
  const f = flipping; const s = { lx: f.lx, ly: f.ly, a: f.a }, t0 = performance.now();
  const dist = Math.abs(lxEnd - s.lx) / f.W, dur = 160 + 280 * Math.min(1, dist);
  anim = { done, lxEnd, raf: 0 };
  const step = now => {
    if (!anim) return;
    const t = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - t, 3);
    f.lx = s.lx + (lxEnd - s.lx) * e; f.a = s.a * (1 - e); drawFold();
    if (t < 1) anim.raf = requestAnimationFrame(step); else { const d = anim.done; anim = null; d(); }
  };
  anim.raf = requestAnimationFrame(step);
}
function finishAnim() { if (anim) { cancelAnimationFrame(anim.raf); const a = anim; anim = null; flipping.lx = a.lxEnd; flipping.a = 0; a.done(); } }
function settle(complete) {
  const f = flipping;
  cancelAnimationFrame(follow); follow = 0;
  const lxEnd = complete ? (f.dir > 0 ? f.W * 1.02 : 0) : (f.dir > 0 ? 0 : f.W * 1.02);
  animateTo(lxEnd, () => {
    const { top, under, clip, fclip, shade } = f;
    const turned = complete;
    const keep = (f.dir > 0) === turned ? under : top;  // ekranda kalacak sayfa
    const st = keep.querySelector('.pg').scrollTop;
    keep.className = 'page cur'; keep.style.cssText = '';
    book.append(keep);
    keep.querySelector('.pg').scrollTop = st;
    (keep === under ? top : under).remove();
    clip.remove(); fclip.remove(); shade.remove();
    flipping = null;
    if (turned) { curPage = f.target; setHeader(curPage); }
    (window.requestIdleCallback || setTimeout)(() => { if (!flipping) mountNeighbors(); });
    if (turned && f.onDone) f.onDone();
  });
}
function flip(dir, onDone) {
  if (beginFlip(dir)) { flipping.onDone = onDone; flipping.a = dir > 0 ? -0.08 : 0.08; settle(true); }
}

// sürükleme: sayfanın serbest kenarı (sol kenar) parmağın altına gelir
let drag = null, suppressClick = false;
book.addEventListener('pointerdown', e => {
  if (anim) finishAnim();
  suppressClick = false;
  const r = book.getBoundingClientRect();
  drag = { x: e.clientX, y: e.clientY, rx: r.left, ry: r.top, gy: e.clientY - r.top, gx: e.clientX - r.left, id: e.pointerId, on: false, hist: [[e.clientX, performance.now()]] };
});
book.addEventListener('pointermove', e => {
  if (!drag || drag.id !== e.pointerId) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (Math.abs(dx) > 8 || Math.abs(dy) > 8) suppressClick = true;
  if (!drag.on) {
    if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
      if (!beginFlip(dx > 0 ? 1 : -1, drag.gy)) { drag = null; return; }
      drag.on = true;
      try { book.setPointerCapture(e.pointerId); } catch {}
      follow = requestAnimationFrame(followLoop);
    } else return;
  }
  const f = flipping; if (!f) return;
  const fx = e.clientX - drag.rx, fy = e.clientY - drag.ry;
  // Kenar noktası E: sonraki sayfada sol kenar parmağa gelir; önceki sayfada cilt tarafından parmakla birlikte açılır
  const ex = f.dir > 0 ? Math.max(0, fx) : Math.max(0, Math.min(2 * f.W, 2 * f.W + (fx - drag.gx) * 2.1));
  const g = f.goal;
  g.lx = ex / 2;
  g.ly = (f.gy + fy) / 2;
  g.a = Math.max(-0.5, Math.min(0.5, Math.atan2(fy - f.gy, Math.max(30, ex))));
  drag.hist.push([e.clientX, performance.now()]); if (drag.hist.length > 6) drag.hist.shift();
  e.preventDefault();
}, { passive: false });
const upH = e => {
  if (!drag || drag.id !== e.pointerId) return;
  if (drag.on && flipping) {
    const f = flipping;
    f.lx = f.goal.lx; f.ly = f.goal.ly; f.a = f.goal.a;
    const h = drag.hist, a = h[0], b = h[h.length - 1];
    const v = (b[0] - a[0]) / Math.max(1, b[1] - a[1]);  // px/ms
    const prog = f.dir > 0 ? f.lx / f.W : 1 - f.lx / f.W;
    const flick = f.dir > 0 ? v > 0.3 : v < -0.3;
    const back = f.dir > 0 ? v < -0.3 : v > 0.3;
    drag.on = false;
    settle(!back && (prog > 0.28 || flick));
  }
  drag = null;
};
book.addEventListener('pointerup', upH);
book.addEventListener('pointercancel', upH);
book.addEventListener('click', e => {
  if (suppressClick || flipping) { suppressClick = false; return; }
  const el = e.target.closest('.page.cur .ay'); if (!el) return;
  el.classList.add('sel'); openAyah(+el.dataset.i);
});
addEventListener('keydown', e => {
  if (!readerOpen || !$('#sheet').hidden) return;
  if (e.key === 'ArrowLeft') flip(1); else if (e.key === 'ArrowRight') flip(-1);
});

// ================== SES ==================
const audio = $('#audio');
let playIdx = null, playing = false, oneShot = false;
const urlCache = new Map();
async function audioUrl(i, rc = S.reciter) {
  const n = globalNo(i), key = rc + n;
  if (urlCache.has(key)) return urlCache.get(key);
  let url = null;
  try {
    const r = await fetch(`https://api.alquran.cloud/v1/ayah/${n}/${rc}`);
    if (r.ok) { const j = await r.json(); url = j.data.audio || (j.data.audioSecondary || [])[0]; }
  } catch {}
  url ||= `https://cdn.islamic.network/quran/audio/128/${rc}/${n}.mp3`;
  urlCache.set(key, url);
  return url;
}
function hafizAd(id) { return (M.hafizlar.find(h => h.id === id) || M.hafizlar[0]).ad; }
async function play(i, one) {
  playIdx = i; oneShot = !!one; playing = true;
  updatePlayer(true); markPlaying();
  try {
    audio.src = await audioUrl(i);
    if (playIdx !== i) return;
    await audio.play();
    updatePlayer();
    if (!oneShot && i + 1 < Q.ayahs.length) audioUrl(i + 1).catch(() => {});
  } catch (e) {
    playing = false; updatePlayer(); markPlaying();
    toast(LAB ? 'Online önizlemede ses çalmıyor, APK\'da çalışır' : navigator.onLine === false ? 'Hafız sesi için internet bağlantısı gerekli' : 'Ses çalınamadı. İnternet bağlantını kontrol et.');
  }
}
function stopAudio() { audio.pause(); playing = false; playIdx = null; updatePlayer(); markPlaying(); }
audio.addEventListener('ended', () => {
  if (oneShot || playIdx == null || playIdx + 1 >= Q.ayahs.length) return stopAudio();
  const n = playIdx + 1, np = Q.ayahs[n][2];
  if (readerOpen && np !== curPage && !flipping) flip(np > curPage ? 1 : -1, () => scrollToAyah(n, true));
  play(n);
});
audio.addEventListener('pause', () => { if (playIdx != null) { playing = !audio.paused; updatePlayer(); } });
audio.addEventListener('play', () => { playing = true; updatePlayer(); });
function markPlaying() {
  document.querySelectorAll('.ay.playing').forEach(e => e.classList.remove('playing'));
  if (playIdx == null) return;
  const el = book.querySelector(`.page.cur .ay[data-i="${playIdx}"]`);
  if (el) { el.classList.add('playing'); if (readerOpen && !flipping) scrollToAyah(playIdx, true); }
}
function updatePlayer(loading) {
  const pl = $('#player');
  if (playIdx == null) { pl.hidden = true; return; }
  const v = ay(playIdx);
  pl.hidden = false;
  $('#plT').textContent = `${sname(v.s)} ${v.a}`;
  $('#plS').textContent = hafizAd(S.reciter);
  $('#plPP').innerHTML = loading ? ic('load').replace('class="i"', 'class="i spin"') : ic(playing && !audio.paused ? 'pause' : 'play');
}
$('#plPP').addEventListener('click', () => { if (audio.paused) audio.play().catch(() => play(playIdx, oneShot)); else audio.pause(); });
$('#plX').addEventListener('click', stopAudio);
$('#plGo').addEventListener('click', () => { if (playIdx == null) return; const p = Q.ayahs[playIdx][2]; if (readerOpen) { showPage(p); scrollToAyah(playIdx); } else openReader(p, playIdx); });

// ================== GENEL TIKLAMALAR ==================
document.addEventListener('click', async e => {
  const b = e.target.closest('button,[data-go]'); if (!b) return;
  const d = b.dataset;
  if (d.tab) { tab = d.tab; randomDaily = null; dailyOffset = 0; render(); scrollTo(0, 0); }
  else if (d.go) { tab = d.go; render(); scrollTo(0, 0); }
  else if (d.surah) { const i = byRef.get(d.surah + ':1'); openReader(Q.ayahs[i][2], i); }
  else if (d.page) openReader(+d.page);
  else if (d.open) { closeSheet(); const i = +d.open; openReader(Q.ayahs[i][2], i); }
  else if (d.mode) { listMode = d.mode; render(); }
  else if (d.play) { closeSheet(); play(+d.play, !!d.one); }
  else if (d.sample) { e.preventDefault(); const prev = S.reciter; S.reciter = d.sample; urlCache.clear(); await play(byRef.get('1:1'), true); S.reciter = prev; }
  else if (d.copy) { const v = ay(+d.copy); try { await navigator.clipboard.writeText(`${v.ar}\n\n${v.tr}\n(${sname(v.s)} ${v.a})`); toast('Kopyalandı'); } catch { toast('Kopyalanamadı'); } }
  else if (d.note) openAyah(+d.note);
  else if (d.daily) { if (d.daily === 'rand') randomDaily = Math.floor(Math.random() * Q.ayahs.length); else { randomDaily = null; dailyOffset = Math.min(0, dailyOffset + +d.daily); } render(); }
  else if (d.act === 'city') openCity();
});
$('#scrim').addEventListener('click', () => closeSheet());
$('#rBack').addEventListener('click', () => closeReader());
$('#rNext').addEventListener('click', () => flip(1));
$('#rPrev').addEventListener('click', () => flip(-1));
$('#rRange').addEventListener('input', e => { $('#rPn').textContent = e.target.value; });
$('#rRange').addEventListener('change', e => { let p = +e.target.value; while (!pages[p] && p > 1) p--; showPage(p); });
$('#rMeal').addEventListener('click', () => { S.meal = !S.meal; saveS(); $('#rMeal').setAttribute('aria-pressed', S.meal); showPage(curPage); });
$('#rTheme').addEventListener('click', () => {
  const dark = document.documentElement.dataset.theme === 'dark';
  S.theme = dark ? 'light' : 'dark'; saveS(); applyTheme();
});

// ================== İLK AÇILIŞ ==================
function onboarding() {
  const o = document.createElement('div');
  o.className = 'onb';
  o.innerHTML = `<form class="box"><svg class="logo" viewBox="0 0 120 120" style="color:#fff"><use href="#logo"/></svg>
    <h1>Dot İslam</h1><p>Hoş geldin. Sana nasıl hitap edelim?</p>
    <input id="onbName" type="text" placeholder="Adın" autocomplete="given-name" required>
    <button class="btn" type="submit">Başla</button></form>`;
  document.body.append(o);
  o.querySelector('form').addEventListener('submit', ev => { ev.preventDefault(); S.name = $('#onbName').value.trim(); saveS(); o.remove(); render(); });
  setTimeout(() => $('#onbName')?.focus(), 300);
}

// ================== BAŞLAT ==================
(async function init() {
  applyTheme(); setSizes();
  try { await loadQuran(); }
  catch (e) { view.innerHTML = '<p class="empty">Kuran verisi yüklenemedi.</p>'; return; }
  render();
  if (!S.name && !store.get('onb', false)) { store.set('onb', true); onboarding(); }
  // Selam ve geri sayımlar dakikada bir tazelensin
  setInterval(() => { if (!readerOpen && (tab === 'home' || tab === 'prayer') && $('#sheet').hidden) render(); }, 60000);
})();
}
