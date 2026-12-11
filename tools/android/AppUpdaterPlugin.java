package com.dotislam.app;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/**
 * GitHub release'teki yeni APK'yı indirir ve Android kurulum ekranını açar.
 * Aynı sürüm daha önce tam indirildiyse (kullanıcı kurulumu iptal ettiyse) yeniden indirmez.
 * İndirilen dosya gerçekten bu uygulamanın daha yeni bir APK'sı değilse kurulum ekranını açmaz.
 */
@CapacitorPlugin(name = "AppUpdater")
public class AppUpdaterPlugin extends Plugin {

    @PluginMethod
    public void install(PluginCall call) {
        final String url = call.getString("url");
        if (url == null) { call.reject("url yok"); return; }
        new Thread(() -> {
            try {
                Context ctx = getContext();
                if (Build.VERSION.SDK_INT >= 26 && !ctx.getPackageManager().canRequestPackageInstalls()) {
                    Intent s = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + ctx.getPackageName()));
                    s.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    ctx.startActivity(s);
                    JSObject r = new JSObject(); r.put("status", "permission"); call.resolve(r);
                    return;
                }
                File dir = new File(ctx.getCacheDir(), "updates");
                dir.mkdirs();
                File out = new File(dir, "update.apk"), part = new File(dir, "update.apk.part"), tag = new File(dir, "update.url");
                if (!(out.length() > 0 && url.equals(read(tag)) && newerApk(ctx, out))) {
                    out.delete(); tag.delete();
                    download(url, part);
                    if (!part.renameTo(out)) throw new Exception("dosya kaydedilemedi");
                    if (!newerApk(ctx, out)) { out.delete(); throw new Exception("indirilen dosya geçerli bir güncelleme değil"); }
                    try (FileOutputStream fo = new FileOutputStream(tag)) { fo.write(url.getBytes(StandardCharsets.UTF_8)); }
                }
                progress(100);
                Uri uri = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".fileprovider", out);
                Intent i = new Intent(Intent.ACTION_VIEW);
                i.setDataAndType(uri, "application/vnd.android.package-archive");
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(i);
                JSObject r = new JSObject(); r.put("status", "installing"); call.resolve(r);
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        }).start();
    }

    private void progress(int pct) { JSObject p = new JSObject(); p.put("pct", pct); notifyListeners("progress", p); }

    private void download(String url, File part) throws Exception {
        String u = url;
        HttpURLConnection c = null;
        int code = 0;
        for (int i = 0; i < 8; i++) { // yönlendirmeleri elle izle
            c = (HttpURLConnection) new URL(u).openConnection();
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(15000); c.setReadTimeout(30000);
            code = c.getResponseCode();
            if (code >= 300 && code < 400 && c.getHeaderField("Location") != null) {
                u = new URL(new URL(u), c.getHeaderField("Location")).toString(); c.disconnect(); continue;
            }
            break;
        }
        if (code != 200) { c.disconnect(); throw new Exception("HTTP " + code); }
        long total = c.getContentLength(), done = 0;   // getContentLengthLong API 24 ister; APK 2 GB altında
        try (InputStream in = c.getInputStream(); FileOutputStream fo = new FileOutputStream(part)) {
            byte[] buf = new byte[65536];
            int n, last = -1;
            while ((n = in.read(buf)) > 0) {
                fo.write(buf, 0, n); done += n;
                if (total > 0) {
                    int pct = (int) Math.min(99, done * 100 / total);
                    if (pct != last) { last = pct; progress(pct); }
                }
            }
        } finally { c.disconnect(); }
        if (total > 0 && done != total) { part.delete(); throw new Exception("indirme yarım kaldı"); }
    }

    /** Dosya bu uygulamanın, şu an kurulu olandan daha yeni bir APK'sı mı? */
    private static boolean newerApk(Context ctx, File f) {
        try {
            byte[] m = new byte[2];
            try (FileInputStream in = new FileInputStream(f)) { if (in.read(m) != 2 || m[0] != 'P' || m[1] != 'K') return false; }
            PackageInfo a = ctx.getPackageManager().getPackageArchiveInfo(f.getPath(), 0);
            PackageInfo me = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0);
            if (a == null || !ctx.getPackageName().equals(a.packageName)) return false;
            long va = Build.VERSION.SDK_INT >= 28 ? a.getLongVersionCode() : a.versionCode;
            long vm = Build.VERSION.SDK_INT >= 28 ? me.getLongVersionCode() : me.versionCode;
            return va > vm;
        } catch (Exception e) { return false; }
    }

    private static String read(File f) {
        try (FileInputStream in = new FileInputStream(f)) {
            byte[] b = new byte[(int) Math.min(f.length(), 4096)];
            int n = in.read(b);
            return n > 0 ? new String(b, 0, n, StandardCharsets.UTF_8) : null;
        } catch (Exception e) { return null; }
    }
}
