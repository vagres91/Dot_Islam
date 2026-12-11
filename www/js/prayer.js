// Namaz vakti hesaplama (internetsiz). Diyanet yöntemi: imsak 18°, yatsı 17°, ikindi Şafii gölge 1,
// temkin düzeltmeleri: güneş -7, öğle +5, ikindi +4, akşam +7 dakika.
(function () {
  const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
  const sin = d => Math.sin(rad(d)), cos = d => Math.cos(rad(d)), tan = d => Math.tan(rad(d));
  const asin = x => deg(Math.asin(x)), acos = x => deg(Math.acos(x)), atan2 = (y, x) => deg(Math.atan2(y, x));
  const acot = x => deg(Math.atan(1 / x));
  const fix = (a, b) => { a = a - b * Math.floor(a / b); return a < 0 ? a + b : a; };

  function julian(y, m, d) {
    if (m <= 2) { y -= 1; m += 12; }
    const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
  }
  function sun(jd) {
    const D = jd - 2451545.0;
    const g = fix(357.529 + 0.98560028 * D, 360), q = fix(280.459 + 0.98564736 * D, 360);
    const L = fix(q + 1.915 * sin(g) + 0.020 * sin(2 * g), 360);
    const e = 23.439 - 0.00000036 * D;
    const RA = atan2(cos(e) * sin(L), cos(L)) / 15;
    return { decl: asin(sin(e) * sin(L)), eqt: q / 15 - fix(RA, 24) };
  }

  const ADJ = { imsak: 0, gunes: -7, ogle: 5, ikindi: 4, aksam: 7, yatsi: 0 };

  // y,m,d yerel tarih; dönüş: her vakit için UTC milisaniye (NaN olabilir: kutup bölgeleri)
  function vakitler(y, m, d, lat, lng) {
    const jd = julian(y, m, d) - lng / (15 * 24);
    const mid = t => fix(12 - sun(jd + t).eqt, 24);
    const angleTime = (angle, t, ccw) => {
      const s = sun(jd + t), noon = mid(t);
      const T = acos((-sin(angle) - sin(s.decl) * sin(lat)) / (cos(s.decl) * cos(lat))) / 15;
      return noon + (ccw ? -T : T);
    };
    const asr = (f, t) => { const s = sun(jd + t); return angleTime(-acot(f + tan(Math.abs(lat - s.decl))), t); };
    let t = { imsak: 5, gunes: 6, ogle: 12, ikindi: 13, aksam: 18, yatsi: 18 };
    for (let i = 0; i < 2; i++) {
      const f = {}; for (const k in t) f[k] = t[k] / 24;
      t = {
        imsak: angleTime(18, f.imsak, true), gunes: angleTime(0.833, f.gunes, true), ogle: mid(f.ogle),
        ikindi: asr(1, f.ikindi), aksam: angleTime(0.833, f.aksam), yatsi: angleTime(17, f.yatsi)
      };
    }
    const base = Date.UTC(y, m - 1, d), out = {};
    for (const k in t) {
      const h = t[k] - lng / 15 + ADJ[k] / 60;
      out[k] = isFinite(h) ? base + Math.round(h * 60) * 60000 : NaN;
    }
    return out;
  }
  window.PRAYER = {
    vakitler,
    adlar: { imsak: "İmsak", gunes: "Güneş", ogle: "Öğle", ikindi: "İkindi", aksam: "Akşam", yatsi: "Yatsı" },
    yon: { imsak: "İmsak'a", gunes: "Güneş'e", ogle: "Öğle'ye", ikindi: "İkindi'ye", aksam: "Akşam'a", yatsi: "Yatsı'ya" }
  };
})();
