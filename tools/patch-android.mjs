// cap add android sonrası: konum izinleri ve sürüm bilgisi
import { readFileSync, writeFileSync } from 'node:fs';
const mf = 'android/app/src/main/AndroidManifest.xml';
let x = readFileSync(mf, 'utf8');
const perms = ['ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION']
  .map(p => `    <uses-permission android:name="android.permission.${p}" />`).join('\n');
if (!x.includes('ACCESS_FINE_LOCATION')) x = x.replace('</manifest>', perms + '\n</manifest>');
writeFileSync(mf, x);
const gr = 'android/app/build.gradle';
let g = readFileSync(gr, 'utf8');
const run = process.env.GITHUB_RUN_NUMBER || '1';
g = g.replace(/versionCode \d+/, 'versionCode ' + run).replace(/versionName "[^"]*"/, `versionName "0.1.${run}"`);
writeFileSync(gr, g);
console.log('android yamalandı');
