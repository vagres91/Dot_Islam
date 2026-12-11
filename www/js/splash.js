// Açılış animasyonu (~2 sn) ve GitHub'dan güncelleme kontrolü (yalnızca APK'da, en fazla ~3 sn)
(function () {
  const REPO = 'vagres91/Dot_Islam';
  const el = document.getElementById('splash');
  if (!el) return;
  const $s = s => el.querySelector(s);
  const native = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const T = reduce ? 0.3 : 1;
  const A = (sel, kf, o) => $s(sel).animate(kf, Object.assign({ fill: 'both', easing: 'cubic-bezier(.5,0,.2,1)' }, o, { duration: o.duration * T, delay: (o.delay || 0) * T }));

  // 1) beyaz daire noktaya küçülür  2) halka çizilir  3) kaseler açılır  4) minare yükselir
  A('#spDisc', [{ transform: 'scale(1)' }, { transform: 'scale(.107)' }], { duration: 420, easing: 'cubic-bezier(.7,0,.3,1)' });
  const ring = A('#spRing', [{ strokeDashoffset: 142, opacity: 1 }, { strokeDashoffset: 0, opacity: 1 }], { duration: 480, delay: 380 });
  A('#spL', [{ transform: 'translateX(22px) scale(.4)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: 820 });
  A('#spR', [{ transform: 'translateX(-22px) scale(.4)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: 820 });
  A('#spM', [{ transform: 'translateY(26px) scaleY(.2)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: 1000, easing: 'cubic-bezier(.2,.9,.3,1.2)' });
  A('.sp-name', [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 360, delay: 1250 });

  let updating = false;
  const msg = t => { $s('.sp-msg').textContent = t; };
  function hide() {
    if (updating) return;
    const f = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320 * T, fill: 'both' });
    f.onfinish = () => { el.remove(); dispatchEvent(new Event('splashdone')); };
  }

  // null: güncel; false: kontrol edilemedi; {n,url}: yeni sürüm var
  async function checkUpdate(ms = 2600) {
    if (!native) return null;
    const ctl = new AbortController(); setTimeout(() => ctl.abort(), ms);
    try {
      const [mine, rel] = await Promise.all([
        fetch('version.json').then(r => r.json()).catch(() => ({ build: 0 })),
        fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { signal: ctl.signal, headers: { Accept: 'application/vnd.github+json' } }).then(r => r.ok ? r.json() : null)
      ]);
      if (!rel) return false;
      const n = parseInt(String(rel.tag_name).replace(/\D+/g, ''), 10);
      const apk = (rel.assets || []).find(a => /\.apk$/i.test(a.name));
      if (apk && n > (mine.build || 0)) return { n, url: apk.browser_download_url };
    } catch { return false; }
    return null;
  }
  // Ayarlar'daki "Güncellemeleri kontrol et" düğmesi için
  window.diUpdate = {
    check: ms => checkUpdate(ms),
    install: async (u, onPct) => {
      const P = window.Capacitor.Plugins.AppUpdater;
      const h = await P.addListener('progress', e => { if (e.pct >= 0) onPct?.(e.pct); });
      try { return await P.install({ url: u.url }); } finally { h && h.remove && h.remove(); }
    }
  };

  async function runUpdate(u) {
    updating = true;
    // halka dönmeye devam etsin
    // halka: önce yerinde döner, indirme başlayınca yüzdeye göre dolar
    const rg = $s('#spRing');
    ring.cancel();
    $s('#spTrack').setAttribute('opacity', '.25');
    rg.classList.add('spin-ring');
    const setPct = p => {
      if (rg.classList.contains('spin-ring')) { rg.classList.remove('spin-ring'); rg.classList.add('prog'); rg.style.strokeDashoffset = 142; rg.getBoundingClientRect(); }
      rg.style.strokeDashoffset = (142 * (1 - Math.max(0, Math.min(100, p)) / 100)).toFixed(1);
      if (p >= 100) showParts();
    };
    // İndirirken yalnızca halka ve nokta kalsın: kaseler ve minare içeri çekilir, bitince geri gelir
    const parts = [['#spL', 'translateX(22px) scale(.4)'], ['#spR', 'translateX(-22px) scale(.4)'], ['#spM', 'translateY(26px) scaleY(.2)']];
    const hideParts = () => parts.forEach(([s, t]) => $s(s).animate([{ transform: 'none', opacity: 1 }, { transform: t, opacity: 0 }], { duration: 380 * T, fill: 'forwards', easing: 'cubic-bezier(.5,0,.75,0)' }));
    let shown = false;
    const showParts = () => { if (shown) return; shown = true;
      parts.forEach(([s, t], k) => $s(s).animate([{ transform: t, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 460 * T, delay: (k === 2 ? 160 : 0) * T, fill: 'forwards', easing: 'cubic-bezier(.2,.9,.3,1.2)' })); };
    hideParts();
    msg('Güncelleme var, indiriliyor…');
    const P = window.Capacitor.Plugins.AppUpdater;
    try {
      const h = await P.addListener('progress', e => { if (e.pct >= 0) { setPct(e.pct); msg(`Güncelleme indiriliyor… %${e.pct}`); } });
      const r = await P.install({ url: u.url });
      h && h.remove && h.remove();
      if (r.status === 'installing') setPct(100); else showParts();
      if (r.status === 'permission') msg('Güncelleme için "bilinmeyen uygulamaları yükle" iznini ver, sonra uygulamayı yeniden aç.');
      else msg('Kurulum ekranı açılıyor…');
      setTimeout(() => { updating = false; hide(); }, 4000);
    } catch (e) {
      showParts(); msg('Güncelleme indirilemedi, sonra tekrar denenecek.');
      setTimeout(() => { updating = false; hide(); }, 1500);
    }
  }

  const start = performance.now();
  const check = checkUpdate();
  const minTime = new Promise(r => setTimeout(r, 1900 * T));
  Promise.all([check, minTime]).then(([u]) => {
    if (u && window.Capacitor.Plugins.AppUpdater) runUpdate(u); else hide();
  });
  // her durumda 3 saniyede uygulama açılsın (güncelleme yoksa)
  setTimeout(() => { if (!updating && el.isConnected && performance.now() - start > 2900) hide(); }, 3000);
})();
