package com.dotislam.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.os.Build;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Uygulama kapalıyken de birkaç saatte bir GitHub'da yeni sürüm var mı bakar, varsa bildirim atar. */
public class UpdateWorker extends Worker {
    static final String REPO = "vagres91/Dot_Islam";
    static final int BASE_RUN = 11;
    public static final int NOTIF_ID = 7301;   // 7001 kilit ekranı vakit bildirimi (DotWidgets.LOCK_ID), çakışmasın
    public static final String CHANNEL = "update_v1";

    public UpdateWorker(@NonNull Context c, @NonNull WorkerParameters p) { super(c, p); }

    public static void schedule(Context ctx) {
        Constraints c = new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
        PeriodicWorkRequest r = new PeriodicWorkRequest.Builder(UpdateWorker.class, 6, TimeUnit.HOURS)
            .setConstraints(c).setInitialDelay(1, TimeUnit.HOURS).build();
        WorkManager.getInstance(ctx).enqueueUniquePeriodicWork("di-update", ExistingPeriodicWorkPolicy.KEEP, r);
    }

    static String versionName(int run) {
        int n = Math.max(0, run - BASE_RUN);
        return "1." + (n / 10) + "." + (n % 10);
    }

    @NonNull @Override
    public Result doWork() {
        Context ctx = getApplicationContext();
        try {
            HttpURLConnection con = (HttpURLConnection) new URL("https://api.github.com/repos/" + REPO + "/releases/latest").openConnection();
            con.setRequestProperty("Accept", "application/vnd.github+json");
            con.setConnectTimeout(15000); con.setReadTimeout(15000);
            if (con.getResponseCode() != 200) return Result.success();
            StringBuilder sb = new StringBuilder();
            try (BufferedReader br = new BufferedReader(new InputStreamReader(con.getInputStream(), "UTF-8"))) {
                String l; while ((l = br.readLine()) != null) sb.append(l);
            }
            Matcher m = Pattern.compile("\"tag_name\"\\s*:\\s*\"[^\"0-9]*(\\d+)").matcher(sb);
            if (!m.find()) return Result.success();
            int latest = Integer.parseInt(m.group(1));
            PackageInfo pi = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0);
            long mine = Build.VERSION.SDK_INT >= 28 ? pi.getLongVersionCode() : pi.versionCode;
            SharedPreferences sp = ctx.getSharedPreferences("di_update", Context.MODE_PRIVATE);
            if (latest > mine && sp.getInt("notified", 0) < latest) {
                notify(ctx, versionName(latest));
                sp.edit().putInt("notified", latest).apply();
            }
        } catch (Exception e) { return Result.retry(); }
        return Result.success();
    }

    static void notify(Context ctx, String name) {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Güncellemeler", NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription("Yeni sürüm çıkınca haber verir");
            ctx.getSystemService(NotificationManager.class).createNotificationChannel(ch);
        }
        Intent open = new Intent(ctx, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(ctx, NOTIF_ID, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        int icon = ctx.getResources().getIdentifier("ic_stat_name", "drawable", ctx.getPackageName());
        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, CHANNEL)
            .setSmallIcon(icon != 0 ? icon : ctx.getApplicationInfo().icon)
            .setColor(0xFF0B6B3A)
            .setContentTitle("Güncelleme var")
            .setContentText("db İslam " + name + " hazır. Dokun, güncelle.")
            .setContentIntent(pi).setAutoCancel(true);
        try { NotificationManagerCompat.from(ctx).notify(NOTIF_ID, b.build()); } catch (SecurityException ignored) {}
    }
}
