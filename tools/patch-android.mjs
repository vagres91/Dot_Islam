// cap add android sonrası: izinler, güncelleme eklentisi, sürüm bilgisi
import { readFileSync, writeFileSync, copyFileSync, existsSync, mkdirSync, cpSync, readdirSync } from 'node:fs';
const run = process.env.GITHUB_RUN_NUMBER || '1';
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const [maj, min, pat] = pkg.version.split('.').map(Number);
// her 10 derlemede ara sürüm artar: 1.0.9 → 1.1.0 → … → 1.1.9 → 1.2.0
const n = pat + Math.max(0, +run - pkg.dotislam.baseRun);
const name = `${maj}.${min + Math.floor(n / 10)}.${n % 10}`;

const mf = 'android/app/src/main/AndroidManifest.xml';
let x = readFileSync(mf, 'utf8');
const perms = ['ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION', 'REQUEST_INSTALL_PACKAGES', 'POST_NOTIFICATIONS', 'SCHEDULE_EXACT_ALARM', 'USE_EXACT_ALARM', 'RECEIVE_BOOT_COMPLETED', 'VIBRATE', 'WAKE_LOCK']
  .filter(p => !x.includes(p))
  .map(p => `    <uses-permission android:name="android.permission.${p}" />`).join('\n');
if (perms) x = x.replace('</manifest>', perms + '\n</manifest>');
// Widget'lar (ana ekran + izin veren cihazlarda kilit ekranı) ve yenileme alıcısı
const W = [['Vakitler', 'Namaz Vakitleri', 'vakitler', 'wi_vakit'], ['Siradaki', 'Vakit Sayacı', 'siradaki', 'wi_sayac'], ['Ayet', 'Günün Ayeti', 'ayet', 'wi_ayet'], ['Hadis', 'Günün Hadisi', 'hadis', 'wi_hadis'], ['Gunler', 'Mübarek Günler ve Bayramlar', 'gunler', 'wi_gunler']];
if (!x.includes('DotWidgets$')) {
  const rc = W.map(([c, l, r, i]) => `        <receiver android:name=".DotWidgets$${c}" android:exported="false" android:label="${l}" android:icon="@drawable/${i}">
            <intent-filter><action android:name="android.appwidget.action.APPWIDGET_UPDATE" /></intent-filter>
            <meta-data android:name="android.appwidget.provider" android:resource="@xml/widget_${r}_info" />
        </receiver>`).join('\n') + `\n        <receiver android:name=".DotWidgets$Tick" android:exported="false" />\n`;
  x = x.replace('</application>', rc + '    </application>');
}
writeFileSync(mf, x);
cpSync('tools/android/res', 'android/app/src/main/res', { recursive: true });

// FileProvider yolları (önbellekteki update.apk paylaşılabilsin)
mkdirSync('android/app/src/main/res/xml', { recursive: true });
writeFileSync('android/app/src/main/res/xml/file_paths.xml',
  '<?xml version="1.0" encoding="utf-8"?>\n<paths xmlns:android="http://schemas.android.com/apk/res/android">\n' +
  '    <external-path name="my_images" path="." />\n    <cache-path name="my_cache_images" path="." />\n</paths>\n');
if (!x.includes('androidx.core.content.FileProvider')) throw new Error('Manifestte FileProvider yok');

// Eklenti
const pkgDir = 'android/app/src/main/java/com/dotislam/app';
copyFileSync('tools/android/AppUpdaterPlugin.java', pkgDir + '/AppUpdaterPlugin.java');
for (const f of ['WidgetsPlugin.java', 'DotWidgets.java', 'UpdateWorker.java']) copyFileSync('tools/android/' + f, pkgDir + '/' + f);
writeFileSync(pkgDir + '/MainActivity.java', `package com.dotislam.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AppUpdaterPlugin.class);
        registerPlugin(WidgetsPlugin.class);
        super.onCreate(savedInstanceState);
        try { UpdateWorker.schedule(this); } catch (Exception ignored) {}
    }
}
`);

const gr = 'android/app/build.gradle';
let g = readFileSync(gr, 'utf8');
g = g.replace(/versionCode \d+/, 'versionCode ' + run).replace(/versionName "[^"]*"/, `versionName "${name}"`);
// Sabit imza: her derleme aynı anahtarla imzalanmazsa Android güncellemeyi kurmaz
// Arka planda güncelleme kontrolü (UpdateWorker)
if (!g.includes('androidx.work:work-runtime')) g += `
dependencies {
    implementation 'androidx.work:work-runtime:2.9.1'
}
`;
if (!g.includes('signingConfigs.dotislam')) g += `
android {
    signingConfigs {
        dotislam {
            storeFile file(System.getenv('DI_KEYSTORE') ?: (System.getProperty('user.home') + '/.android/debug.keystore'))
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }
    buildTypes {
        debug { signingConfig signingConfigs.dotislam }
        release { signingConfig signingConfigs.dotislam }
    }
}
`;
writeFileSync(gr, g);
writeFileSync('www/version.json', JSON.stringify({ build: +run, name }));
// Google ile giriş (profil eşitleme): firebase/google-services.json varsa Firebase'i bağla
if (existsSync('node_modules/@capacitor-firebase/authentication') && existsSync('firebase/google-services.json')) {
  copyFileSync('firebase/google-services.json', 'android/app/google-services.json');
  const gs = JSON.parse(readFileSync('firebase/google-services.json', 'utf8'));
  const vg = 'android/variables.gradle';
  if (existsSync(vg) && !readFileSync(vg, 'utf8').includes('rgcfaIncludeGoogle')) writeFileSync(vg, readFileSync(vg, 'utf8') + '\next {\n    rgcfaIncludeGoogle = true\n}\n');
  writeFileSync('www/js/sync-config.js', `window.DI_SYNC = { projectId: ${JSON.stringify(gs.project_info.project_id)} };\n`);
  const hasClient = (gs.client || []).some(c => (c.oauth_client || []).some(o => o.client_type === 3));
  console.log('Firebase bağlandı:', gs.project_info.project_id, hasClient ? '' : '(UYARI: web client yok, Google girişi açıkken json tekrar indirilmeli)');
}
// Bildirim ikonu (beyaz, transparan)
for (const d of ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi']) {
  mkdirSync(`android/app/src/main/res/drawable-${d}`, { recursive: true });
  copyFileSync(`assets/notif/ic_stat_name-${d}.png`, `android/app/src/main/res/drawable-${d}/ic_stat_name.png`);
}
// Bildirim sesi
mkdirSync('android/app/src/main/res/raw', { recursive: true });
if (existsSync('assets/ezan.ogg')) copyFileSync('assets/ezan.ogg', 'android/app/src/main/res/raw/ezan.ogg');
else console.warn('UYARI: assets/ezan.ogg yok');
if (existsSync('assets/ezanlar')) for (const f of readdirSync('assets/ezanlar')) if (/^ezan_\d+\.ogg$/.test(f)) copyFileSync('assets/ezanlar/' + f, 'android/app/src/main/res/raw/' + f);
console.log('android yamalandı, build', run, name);
