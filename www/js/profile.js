// Profiller: her profilin kendi adı, kaldığı yerleri ve notları olur.
// Profil Google hesabına bağlanırsa veriler Firestore'da profiles/{uid} belgesinde tutulur;
// aynı hesapla giriş yapan her cihaz aynı profili görür.
// Her alan {v, t} biçiminde saklanır (t = değişiklik zamanı); eşitlemede yeni olan kazanır.
(function () {
  'use strict';
  const LS = {
    get(k, d) { try { const v = localStorage.getItem('di.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('di.' + k, JSON.stringify(v)); } catch {} },
    del(k) { try { localStorage.removeItem('di.' + k); } catch {} }
  };
  const CFG = window.DI_SYNC || {};
  const FA = () => CFG.mockAuth || (window.Capacitor?.isPluginAvailable?.('FirebaseAuthentication') ? window.Capacitor.Plugins.FirebaseAuthentication : null);
  const canSync = !!(CFG.projectId && FA());
  let skew = +LS.get('skew', 0) || 0;            // sunucu saati - cihaz saati (ms)
  const now = () => Date.now() + skew;
  const rid = () => Math.random().toString(36).slice(2, 10) + now().toString(36);

  let ids = LS.get('profiles', null), curId = LS.get('profile', null);
  const subs = [];
  const emit = why => subs.forEach(f => { try { f(why); } catch (e) { console.error(e); } });

  // İlk açılış: eski tek kişilik verileri ilk profile taşı.
  if (!Array.isArray(ids) || !ids.length) {
    const S0 = LS.get('settings', {}), t = now();
    const notes = {}; for (const [k, v] of Object.entries(LS.get('notes', {}))) notes[k] = { v, t };
    const p = { id: rid(), data: { name: { v: S0.name || '', t }, lastPage: { v: LS.get('lastPage', 1), t }, hadis: { v: null, t: 0 }, notes } };
    LS.set('prof.' + p.id, p); ids = [p.id]; curId = p.id;
    LS.set('profiles', ids); LS.set('profile', curId);
  }
  if (!ids.includes(curId)) { curId = ids[0]; LS.set('profile', curId); }

  const load = id => LS.get('prof.' + id, null);
  let P = load(curId);
  const save = () => LS.set('prof.' + P.id, P);
  const field = (p, k) => p.data[k] || { v: null, t: 0 };

  // y, x'ten yeni mi? Zamanlar eşitse iki cihaz da aynı sonuca varsın diye değere bakılır (yoksa ikisi de kendi değerinde direnip sürekli yazışır).
  const newer = (y, x) => {
    if (!y) return false; if (!x) return true;
    const ty = +y.t || 0, tx = +x.t || 0;
    return ty > tx || (ty === tx && String(JSON.stringify(y.v)) > String(JSON.stringify(x.v)));
  };
  function merge(a, b) {          // a = yerel, b = sunucu; ikisinin birleşimi
    const out = { ...a };
    for (const k of Object.keys(b || {})) {
      if (k === 'notes') {
        const n = { ...(a.notes || {}) };
        for (const [r, x] of Object.entries(b.notes || {})) if (newer(x, n[r])) n[r] = x;
        out.notes = n;
      } else if (newer(b[k], a[k])) out[k] = b[k];
    }
    return out;
  }

  // Profil hesaba ilk bağlanınca: bağlanmadan önceki yerel değerler yerine hesaptaki hâli esas alınır,
  // bağlandıktan sonra bu cihazda değişenlerde (at'den yeni) normal kural geçerli: yeni olan kazanır.
  // at yoksa (eski sürümde bağlanmış profil) her alanda yeni olan kazanır.
  function mergeLink(local, remote, at) {
    const out = merge(local, remote);
    if (!at) return out;
    for (const k of Object.keys(remote)) if (k !== 'notes' && remote[k] && remote[k].v != null && !((+local[k]?.t || 0) > at)) out[k] = remote[k];
    return out;
  }

  // ---------- Firestore (REST) ----------
  let curUid = null;
  const docUrl = uid => (CFG.fsBase || 'https://firestore.googleapis.com/v1') + `/projects/${CFG.projectId}/databases/(default)/documents/profiles/${encodeURIComponent(uid)}`;
  let lastTok = null, lastUt = undefined;         // son kimlik jetonu ve belgenin bilinen son sürümü (çıkarken hızlı gönderim için)
  async function token() {
    let r; try { r = await FA().getIdToken(); } catch { throw new Error('token'); }
    if (!r?.token) throw new Error('token');
    lastTok = { t: r.token, at: Date.now() }; return r.token;
  }
  function learnClock(ut) {
    const d = Date.parse(ut) - Date.now();
    if (isFinite(d)) { skew = Math.abs(d) > 3000 ? d : 0; LS.set('skew', skew); }
  }
  async function pull(uid) {        // → { data, ut } ya da { data: null }
    const r = await fetch(docUrl(uid), { headers: { Authorization: 'Bearer ' + await token() } });
    if (r.status === 404) {
      const e = await r.json().catch(() => ({}));
      if (/does not exist/i.test(e?.error?.message || '')) throw new Error('nodb');   // eksik belge: 'Document ... not found'; eksik veritabanı: 'The database (default) does not exist ...'
      lastUt = null;
      return { data: null, ut: null };
    }
    if (!r.ok) throw await fsErr(r, 'pull');
    const j = await r.json();
    let data = null; try { data = JSON.parse(j.fields?.data?.stringValue || 'null'); } catch {}
    lastUt = j.updateTime || undefined;
    return { data, ut: j.updateTime };
  }
  async function push(uid, data, ut) {   // ut: okunduğu andaki sürüm; arada başka cihaz yazdıysa false döner
    const q = ut ? 'currentDocument.updateTime=' + encodeURIComponent(ut) : 'currentDocument.exists=false';
    const r = await fetch(docUrl(uid) + '?' + q, {
      method: 'PATCH', headers: { Authorization: 'Bearer ' + await token(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: { data: { stringValue: JSON.stringify(data) }, name: { stringValue: String(data.name?.v || '') }, updated: { timestampValue: new Date(now()).toISOString() } } })
    });
    if (r.ok) { const j = await r.json().catch(() => ({})); if (j.updateTime) { lastUt = j.updateTime; learnClock(j.updateTime); } return true; }
    const e = await r.json().catch(() => ({})), st = e?.error?.status || '';
    if (r.status === 409 || r.status === 412 || st === 'FAILED_PRECONDITION' || st === 'ALREADY_EXISTS' || st === 'ABORTED') return false;   // arada başka cihaz yazdı
    throw errOf(r.status, e, 'push');
  }
  // Sunucu hatasını kullanıcıya gösterilecek türe çevir
  function errOf(status, e, what) {
    const m = String(e?.error?.message || ''), st = String(e?.error?.status || '');
    if (/does not exist|has not been used|is disabled|SERVICE_DISABLED/i.test(m + ' ' + st)) return new Error('nodb');   // veritabanı kurulmamış
    if (status === 403) return new Error('rules');
    if (status === 401) return new Error('token');
    return new Error(what + ' ' + status + (st ? ' ' + st : ''));
  }
  const fsErr = async (r, what) => errOf(r.status, await r.json().catch(() => ({})), what);
  const linked = () => !!(P.acct && curUid && P.acct.uid === curUid);
  let busy = null, again = false, pushT = 0, lastErr = false, lastSignErr = '';
  async function syncNow() {
    if (!canSync || !linked()) return false;
    if (busy) { again = true; return busy; }
    lastTry = Date.now();
    busy = (async () => {
      try {
        const id = P.id, uid = P.acct.uid;
        let done = false;
        for (let n = 0; n < 4 && !done; n++) {
          const { data: remote, ut } = await pull(uid);
          if (P.id !== id || !P.acct || P.acct.uid !== uid) return false;
          const merged = remote ? (P.firstLink ? mergeLink(P.data, remote, P.linkedAt) : merge(P.data, remote)) : P.data;
          if (JSON.stringify(merged) !== JSON.stringify(P.data)) { P.data = merged; save(); emit('sync'); }
          if (remote && JSON.stringify(merged) === JSON.stringify(remote)) done = true;
          else done = await push(uid, merged, ut);
        }
        if (!done) throw new Error('conflict');
        delete P.firstLink; delete P.linkedAt; P.synced = now(); save(); lastErr = false; emit('status'); return true;
      } catch (e) { lastErr = e instanceof TypeError ? 'net' : (e?.message || 'err'); console.warn('[sync]', e); emit('status'); return false; }
      finally { busy = null; if (again) { again = false; setTimeout(syncNow, 300); } }
    })();
    return busy;
  }
  const schedule = () => { if (!canSync || !P.acct) return; clearTimeout(pushT); pushT = setTimeout(() => { pushT = 0; syncNow(); }, 2500); };
  let lastTry = 0;
  const syncSoon = gap => { if (Date.now() - lastTry > gap) syncNow(); };
  // Uygulama arka plana geçerken bekleyen değişikliği hemen gönder (JS duraklatılabilir, beklemeden yola çıkmalı).
  // Arada başka cihaz yazdıysa sürüm koşulu tutmaz, sunucu reddeder; uygulamaya dönünce normal eşitleme birleştirir.
  function flushNow() {
    if (!pushT) return; clearTimeout(pushT); pushT = 0;
    if (!linked() || !lastTok || Date.now() - lastTok.at > 30 * 60e3 || lastUt === undefined || busy) { syncNow(); return; }
    const q = lastUt ? 'currentDocument.updateTime=' + encodeURIComponent(lastUt) : 'currentDocument.exists=false';
    try {
      fetch(docUrl(P.acct.uid) + '?' + q, { method: 'PATCH', keepalive: true, headers: { Authorization: 'Bearer ' + lastTok.t, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: { data: { stringValue: JSON.stringify(P.data) }, name: { stringValue: String(P.data.name?.v || '') }, updated: { timestampValue: new Date(now()).toISOString() } } }) })
        .then(r => { if (!r.ok) throw new Error('flush ' + r.status); return r.json(); })
        .then(j => { if (j?.updateTime) lastUt = j.updateTime; })
        .catch(() => syncNow());      // olmadıysa (arada başka cihaz yazdı, veri çok büyük, ağ) normal eşitlemeyle dene
    } catch { syncNow(); }
  }
  const blank = name => ({ name: { v: name || '', t: 0 }, lastPage: { v: 1, t: 0 }, hadis: { v: null, t: 0 }, notes: {} });

  const API = {
    canSync,
    get id() { return P.id; },
    get account() { return P.acct ? { email: P.acct.email, name: P.acct.name } : null; },
    get needsLogin() { return !!(canSync && P.acct && !linked()); },
    get synced() { return P.synced || 0; },
    get syncError() { return lastErr; },
    get signInError() { return lastSignErr; },
    on(f) { subs.push(f); },
    get(k, d) { const x = field(P, k).v; return x == null ? d : x; },
    set(k, v) { const x = field(P, k); if (JSON.stringify(x.v) === JSON.stringify(v)) return; P.data[k] = { v, t: now() }; save(); schedule(); },
    seed(k, v) { if (v == null || P.data[k]) return; P.data[k] = { v, t: 1 }; save(); schedule(); },   // yoksa düşük öncelikle yaz
    notes() { const o = {}; for (const [r, x] of Object.entries(P.data.notes || {})) if (x.v) o[r] = x.v; return o; },
    setNote(ref, text) { (P.data.notes ||= {})[ref] = { v: text || null, t: now() }; save(); schedule(); },
    list() { return ids.map(id => { const p = load(id); return { id, name: field(p, 'name').v || 'İsimsiz', email: p.acct?.email || null, cur: id === P.id }; }); },
    switchTo(id) { if (!ids.includes(id) || id === P.id) return; flushNow(); save(); P = load(id); curId = id; lastUt = undefined; LS.set('profile', id); emit('switch'); syncNow(); },
    create(name) {
      const p = { id: rid(), data: blank(name) }; p.data.name.t = now();
      LS.set('prof.' + p.id, p); ids.push(p.id); LS.set('profiles', ids); API.switchTo(p.id); return p.id;
    },
    remove(id) {
      if (ids.length < 2 || !ids.includes(id)) return false;
      ids = ids.filter(x => x !== id); LS.set('profiles', ids); LS.del('prof.' + id);
      if (id === P.id) { clearTimeout(pushT); pushT = 0; P = load(ids[0]); curId = P.id; lastUt = undefined; LS.set('profile', curId); emit('switch'); syncNow(); }
      return true;
    },
    // Google ile giriş: hesaba bağlı profil bu cihazda varsa ona geçer; yoksa açık profili (ya da yeni bir profili) hesaba bağlar.
    async signIn() {
      if (!canSync) return 'off';
      let u;
      // Önce Android'in yeni hesap seçicisi (Credential Manager); bazı cihazlarda (HyperOS, eski Play Hizmetleri)
      // "No credentials available" ya da pencere hiç açılmadan "iptal" hatasıyla düşer; her hatada klasik Google giriş penceresiyle bir kez daha dene.
      const msgOf = e => String(e?.code ? e.code + ' ' : '') + String(e?.message || e || '');
      const isCancel = m => /cancel|iptal|12501|16:|user.?closed/i.test(m);
      lastSignErr = '';
      try { u = (await FA().signInWithGoogle({ useCredentialManager: true }))?.user; }
      catch (e1) {
        const m1 = msgOf(e1); console.warn('[signIn] credential manager', m1);
        try { u = (await FA().signInWithGoogle({ useCredentialManager: false }))?.user; }
        catch (e2) { const m2 = msgOf(e2); console.warn('[signIn] legacy', m2); if (isCancel(m2)) return 'cancel'; lastSignErr = m2 || m1; return 'err'; }
      }
      if (!u?.uid) { lastSignErr = 'kullanıcı bilgisi gelmedi'; return 'err'; }
      curUid = u.uid;
      const acct = { uid: u.uid, email: u.email || '', name: u.displayName || '' };
      const have = ids.find(id => load(id)?.acct?.uid === u.uid);
      if (have) { if (have !== P.id) API.switchTo(have); else { P.acct = acct; save(); } }
      else if (!P.acct) { P.acct = acct; P.firstLink = true; P.linkedAt = now(); if (!field(P, 'name').v) P.data.name = { v: acct.name.split(' ')[0], t: 1 }; save(); }
      else { const p = { id: rid(), acct, firstLink: true, linkedAt: now(), data: blank(acct.name.split(' ')[0]) }; LS.set('prof.' + p.id, p); ids.push(p.id); LS.set('profiles', ids); API.switchTo(p.id); }
      const ok = await syncNow(); emit('sync'); return ok ? 'ok' : 'net';
    },
    // Bu cihazda hesaptan çık: profil ve verileri cihazda kalır, eşitleme durur.
    async signOut() { flushNow(); try { await FA()?.signOut(); } catch {} curUid = null; lastUt = undefined; delete P.acct; delete P.synced; delete P.firstLink; delete P.linkedAt; save(); emit('sync'); },
    sync: syncNow,
    syncSoon,                 // son denemeden bu yana gap ms geçtiyse eşitle
    flush: flushNow
  };
  window.PROF = API;
  document.addEventListener('visibilitychange', () => { if (document.hidden) flushNow(); else syncSoon(3000); });
  addEventListener('pagehide', flushNow);
  if (canSync) {
    const setUid = u => { const was = curUid; curUid = u?.uid || null; if (curUid && curUid !== was) syncNow(); };
    try { FA().addListener?.('authStateChange', ch => setUid(ch?.user)); } catch {}
    Promise.resolve().then(() => FA().getCurrentUser()).then(r => setUid(r?.user)).catch(() => {});
  }
})();
