// cap add android sonrası: izinler, güncelleme eklentisi, sürüm bilgisi
import { readFileSync, writeFileSync, copyFileSync, existsSync, mkdirSync } from 'node:fs';
const run = process.env.GITHUB_RUN_NUMBER || '1';

const mf = 'android/app/src/main/AndroidManifest.xml';
let x = readFileSync(mf, 'utf8');
const perms = ['ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION', 'REQUEST_INSTALL_PACKAGES']
  .filter(p => !x.includes(p))
  .map(p => `    <uses-permission android:name="android.permission.${p}" />`).join('\n');
if (perms) x = x.replace('</manifest>', perms + '\n</manifest>');
writeFileSync(mf, x);

// FileProvider yolları (önbellekteki update.apk paylaşılabilsin)
mkdirSync('android/app/src/main/res/xml', { recursive: true });
writeFileSync('android/app/src/main/res/xml/file_paths.xml',
  '<?xml version="1.0" encoding="utf-8"?>\n<paths xmlns:android="http://schemas.android.com/apk/res/android">\n' +
  '    <external-path name="my_images" path="." />\n    <cache-path name="my_cache_images" path="." />\n</paths>\n');
if (!x.includes('androidx.core.content.FileProvider')) throw new Error('Manifestte FileProvider yok');

// Eklenti
const pkgDir = 'android/app/src/main/java/com/dotislam/app';
copyFileSync('tools/android/AppUpdaterPlugin.java', pkgDir + '/AppUpdaterPlugin.java');
writeFileSync(pkgDir + '/MainActivity.java', `package com.dotislam.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AppUpdaterPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
`);

const gr = 'android/app/build.gradle';
let g = readFileSync(gr, 'utf8');
g = g.replace(/versionCode \d+/, 'versionCode ' + run).replace(/versionName "[^"]*"/, `versionName "0.1.${run}"`);
writeFileSync(gr, g);
writeFileSync('www/version.json', JSON.stringify({ build: +run }));
console.log('android yamalandı, build', run);
