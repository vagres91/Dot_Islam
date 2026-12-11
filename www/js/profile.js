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
  const now = () => Date.now();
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

  function merge(a, b) {          // a = yerel, b = sunucu; ikisinin birleşimi
    const out = { ...a };
    for (const k of Object.keys(b)) {
      if (k === 'notes') {
        const n = { ...(a.notes || {}) };
        for (const [r, x] of Object.entries(b.notes || {})) if (!n[r] || (x.t || 0) > (n[r].t || 0)) n[r] = x;
        out.notes = n;
      } else if (!a[k] || (b[k].t || 0) > (a[k].t || 0)) out[k] = b[k];
    }
    return out;
  }

  // remote öncelikli birleştirme: bir profil hesaba ilk bağlandığında hesaptaki hâli esas alınır
  function mergeLink(local, remote) {
    const out = merge(local, remote);
    for (const k of Object.keys(remote)) if (k !== 'notes' && remote[k] && remote[k].v != null) out[k] = remote[k];
    return out;
  }

  // ---------- Firestore (REST) ----------
  let curUid = null;
  const docUrl = uid => (CFG.fsBase || 'https://firestore.googleapis.com/v1') + `/projects/${CFG.projectId}/databases/(default)/documents/profiles/${encodeURIComponent(uid)}`;
  async function token() { const r = await FA().getIdToken(); if (!r?.token) throw new Error('token'); return r.token; }
  async function pull(uid) {        // → { data, ut } ya da { data: null }
    const r = await fetch(docUrl(uid), { headers: { Authorization: 'Bearer ' + await token() } });
    if (r.status === 404) {
      const e = await r.json().catch(() => ({}));
      if (/database/i.test(e?.error?.message || '')) throw new Error('nodb');
      return { data: null, ut: null };
    }
    if (!r.ok) throw new Error(r.status === 403 ? 'rules' : 'pull ' + r.status);
    const j = await r.json();
    let data = null; try { data = JSON.parse(j.fields?.data?.stringValue || 'null'); } catch {}
    return { data, ut: j.updateTime };
  }
  async function push(uid, data, ut) {   // ut: okunduğu andaki sürüm; arada başka cihaz yazdıysa false döner
    const q = ut ? 'currentDocument.updateTime=' + encodeURIComponent(ut) : 'currentDocument.exists=false';
    const r = await fetch(docUrl(uid) + '?' + q, {
      method: 'PATCH', headers: { Authorization: 'Bearer ' + await token(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: { data: { stringValue: JSON.stringify(data) }, name: { stringValue: String(data.name?.v || '') }, updated: { timestampValue: new Date().toISOString() } } })
    });
    if (r.status === 400 || r.status === 409 || r.status === 412) return false;
    if (!r.ok) throw new Error(r.status === 403 ? 'rules' : 'push ' + r.status);
    return true;
  }
  const linked = () => !!(P.acct && curUid && P.acct.uid === curUid);
  let busy = null, again = false, pushT = 0, lastErr = false;
  async function syncNow() {
    if (!canSync || !linked()) return false;
    if (busy) { again = true; return busy; }
    busy = (async () => {
      try {
        const id = P.id, uid = P.acct.uid;
        for (let n = 0; n < 4; n++) {
          const { data: remote, ut } = await pull(uid);
          if (P.id !== id) return false;
          const merged = remote ? (P.firstLink ? mergeLink(P.data, remote) : merge(P.data, remote)) : P.data;
          if (JSON.stringify(merged) !== JSON.stringify(P.data)) { P.data = merged; save(); emit('sync'); }
          if (remote && JSON.stringify(merged) === JSON.stringify(remote)) break;
          if (await push(uid, merged, ut)) break;
        }
        delete P.firstLink; P.synced = now(); save(); lastErr = false; emit('status'); return true;
      } catch (e) { lastErr = e instanceof TypeError ? 'net' : (e?.message || 'err'); console.warn('[sync]', e); emit('status'); return false; }
      finally { busy = null; if (again) { again = false; setTimeout(syncNow, 300); } }
    })();
    return busy;
  }
  const schedule = () => { if (!canSync || !P.acct) return; clearTimeout(pushT); pushT = setTimeout(syncNow, 2500); };
  const blank = name => ({ name: { v: name || '', t: 0 }, lastPage: { v: 1, t: 0 }, hadis: { v: null, t: 0 }, notes: {} });

  const API = {
    canSync,
    get id() { return P.id; },
    get account() { return P.acct ? { email: P.acct.email, name: P.acct.name } : null; },
    get needsLogin() { return !!(canSync && P.acct && !linked()); },
    get synced() { return P.synced || 0; },
    get syncError() { return lastErr; },
    on(f) { subs.push(f); },
    get(k, d) { const x = field(P, k).v; return x == null ? d : x; },
    set(k, v) { const x = field(P, k); if (JSON.stringify(x.v) === JSON.stringify(v)) return; P.data[k] = { v, t: now() }; save(); schedule(); },
    seed(k, v) { if (v == null || P.data[k]) return; P.data[k] = { v, t: 1 }; save(); schedule(); },   // yoksa düşük öncelikle yaz
    notes() { const o = {}; for (const [r, x] of Object.entries(P.data.notes || {})) if (x.v) o[r] = x.v; return o; },
    setNote(ref, text) { (P.data.notes ||= {})[ref] = { v: text || null, t: now() }; save(); schedule(); },
    list() { return ids.map(id => { const p = load(id); return { id, name: field(p, 'name').v || 'İsimsiz', email: p.acct?.email || null, cur: id === P.id }; }); },
    switchTo(id) { if (!ids.includes(id) || id === P.id) return; save(); P = load(id); curId = id; LS.set('profile', id); emit('switch'); syncNow(); },
    create(name) {
      const p = { id: rid(), data: blank(name) }; p.data.name.t = now();
      LS.set('prof.' + p.id, p); ids.push(p.id); LS.set('profiles', ids); API.switchTo(p.id); return p.id;
    },
    remove(id) {
      if (ids.length < 2 || !ids.includes(id)) return false;
      ids = ids.filter(x => x !== id); LS.set('profiles', ids); LS.del('prof.' + id);
      if (id === P.id) { P = load(ids[0]); curId = P.id; LS.set('profile', curId); emit('switch'); }
      return true;
    },
    // Google ile giriş: hesaba bağlı profil bu cihazda varsa ona geçer; yoksa açık profili (ya da yeni bir profili) hesaba bağlar.
    async signIn() {
      if (!canSync) return 'off';
      let u;
      try { u = (await FA().signInWithGoogle())?.user; } catch (e) { return /cancel|iptal|12501/i.test(String(e?.message || e?.code || e)) ? 'cancel' : 'err'; }
      if (!u?.uid) return 'err';
      curUid = u.uid;
      const acct = { uid: u.uid, email: u.email || '', name: u.displayName || '' };
      const have = ids.find(id => load(id)?.acct?.uid === u.uid);
      if (have) { if (have !== P.id) API.switchTo(have); else { P.acct = acct; save(); } }
      else if (!P.acct) { P.acct = acct; P.firstLink = true; if (!field(P, 'name').v) P.data.name = { v: acct.name.split(' ')[0], t: 1 }; save(); }
      else { const p = { id: rid(), acct, firstLink: true, data: blank(acct.name.split(' ')[0]) }; LS.set('prof.' + p.id, p); ids.push(p.id); LS.set('profiles', ids); API.switchTo(p.id); }
      const ok = await syncNow(); emit('sync'); return ok ? 'ok' : 'net';
    },
    // Bu cihazda hesaptan çık: profil ve verileri cihazda kalır, eşitleme durur.
    async signOut() { try { await FA()?.signOut(); } catch {} curUid = null; delete P.acct; delete P.synced; delete P.firstLink; save(); emit('sync'); },
    sync: syncNow,
    flush() { if (pushT) { clearTimeout(pushT); pushT = 0; syncNow(); } }
  };
  window.PROF = API;
  document.addEventListener('visibilitychange', () => { if (document.hidden) API.flush(); else syncNow(); });
  if (canSync) {
    setInterval(() => { if (!document.hidden) syncNow(); }, 15000);   // açıkken öbür cihazın değişikliklerini çek
    const setUid = u => { const was = curUid; curUid = u?.uid || null; if (curUid && curUid !== was) syncNow(); };
    try { FA().addListener?.('authStateChange', ch => setUid(ch?.user)); } catch {}
    Promise.resolve().then(() => FA().getCurrentUser()).then(r => setUid(r?.user)).catch(() => {});
  }
})();
