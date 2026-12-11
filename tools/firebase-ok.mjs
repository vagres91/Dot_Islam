// firebase/google-services.json bu uygulama için kullanılabilir mi? (paket adı eşleşmeli, Google giriş anahtarı olmalı)
import { readFileSync, existsSync } from 'node:fs';
const f = 'firebase/google-services.json';
if (!existsSync(f)) process.exit(1);
const app = JSON.parse(readFileSync('capacitor.config.json', 'utf8')).appId;
const gs = JSON.parse(readFileSync(f, 'utf8'));
const c = (gs.client || []).find(x => x.client_info?.android_client_info?.package_name === app);
if (!c) { console.log(`Firebase: ${app} için kayıt yok, Google girişi kapalı derleniyor`); process.exit(1); }
if (!(c.oauth_client || []).some(o => o.client_type === 3)) { console.log('Firebase: Google giriş anahtarı yok (Google girişi açıp json tekrar indirilmeli), kapalı derleniyor'); process.exit(1); }
console.log('Firebase hazır:', gs.project_info.project_id);
