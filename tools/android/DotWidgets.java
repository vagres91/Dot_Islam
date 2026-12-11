package com.dotislam.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.SystemClock;
import android.view.View;
import android.widget.RemoteViews;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/** Ana ekran (ve izin veren cihazlarda kilit ekranı) widget'ları + kilit ekranı vakit bildirimi. */
public class DotWidgets {
    static final String PREF = "dot_widgets", KEY = "data", CH_LOCK = "kilit_v1";
    static final int LOCK_ID = 7001;

    static JSONObject data(Context c) {
        try {
            String s = c.getSharedPreferences(PREF, 0).getString(KEY, null);
            return s == null ? null : new JSONObject(s);
        } catch (Exception e) { return null; }
    }

    static String today() { return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date()); }

    static long noonOf(String ymd) {
        try {
            String[] p = ymd.split("-");
            Calendar c = Calendar.getInstance();
            c.set(Integer.parseInt(p[0]), Integer.parseInt(p[1]) - 1, Integer.parseInt(p[2]), 12, 0, 0);
            c.set(Calendar.MILLISECOND, 0);
            return c.getTimeInMillis();
        } catch (Exception e) { return 0; }
    }

    static int daysUntil(String ymd) { return Math.round((noonOf(ymd) - noonOf(today())) / 86400000f); }

    static PendingIntent openApp(Context c) {
        Intent i = new Intent(c, MainActivity.class);
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Günlük listeden bugünün kaydı (yoksa ilki). */
    static JSONObject forToday(JSONArray arr) throws Exception {
        String t = today();
        for (int i = 0; i < arr.length(); i++) if (t.equals(arr.getJSONObject(i).optString("ymd"))) return arr.getJSONObject(i);
        return arr.length() > 0 ? arr.getJSONObject(arr.length() - 1) : null;
    }

    /** Sıradaki vakit: {gün indeksi, vakit indeksi} */
    static int[] next(JSONObject d) throws Exception {
        JSONArray days = d.getJSONArray("days");
        long now = System.currentTimeMillis();
        for (int i = 0; i < days.length(); i++) {
            JSONArray t = days.getJSONObject(i).getJSONArray("t");
            for (int k = 0; k < 6; k++) if (t.getLong(k) > now) return new int[]{i, k};
        }
        return null;
    }

    static void countdown(RemoteViews v, int chrono, int text, long target, String fallback) {
        if (Build.VERSION.SDK_INT >= 24) {
            long base = SystemClock.elapsedRealtime() + (target - System.currentTimeMillis());
            v.setChronometer(chrono, base, null, true);
            v.setChronometerCountDown(chrono, true);
            v.setViewVisibility(chrono, View.VISIBLE);
            v.setViewVisibility(text, View.GONE);
        } else {
            v.setViewVisibility(chrono, View.GONE);
            v.setViewVisibility(text, View.VISIBLE);
            v.setTextViewText(text, fallback);
        }
    }

    static final Class<?>[] ALL = {Vakitler.class, Siradaki.class, Ayet.class, Hadis.class, Gunler.class};

    /** Bütün widget'ları ve kilit ekranı bildirimini yenile, bir sonraki yenilemeyi planla. */
    static void refresh(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        for (Class<?> k : ALL) {
            int[] ids = m.getAppWidgetIds(new ComponentName(c, k));
            if (ids != null && ids.length > 0) {
                Intent i = new Intent(c, k);
                i.setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE);
                i.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids);
                c.sendBroadcast(i);
            }
        }
        JSONObject d = data(c);
        lockNotification(c, d);
        schedule(c, d);
    }

    /** Sıradaki vakitte ve gece yarısında tekrar yenile. */
    static void schedule(Context c, JSONObject d) {
        try {
            Calendar mid = Calendar.getInstance();
            mid.add(Calendar.DAY_OF_YEAR, 1);
            mid.set(Calendar.HOUR_OF_DAY, 0); mid.set(Calendar.MINUTE, 0); mid.set(Calendar.SECOND, 5);
            long at = mid.getTimeInMillis();
            if (d != null) {
                int[] n = next(d);
                if (n != null) at = Math.min(at, d.getJSONArray("days").getJSONObject(n[0]).getJSONArray("t").getLong(n[1]) + 1000);
            }
            AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
            PendingIntent pi = PendingIntent.getBroadcast(c, 1, new Intent(c, Tick.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            am.setWindow(AlarmManager.RTC, at, 60000, pi);
        } catch (Exception ignored) { }
    }

    /** Kilit ekranında görünen sabit "sıradaki vakit" bildirimi (geri sayımlı). */
    static void lockNotification(Context c, JSONObject d) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        try {
            if (d == null || !d.optBoolean("lock", false)) { nm.cancel(LOCK_ID); return; }
            int[] n = next(d);
            if (n == null) { nm.cancel(LOCK_ID); return; }
            JSONObject day = d.getJSONArray("days").getJSONObject(n[0]);
            long target = day.getJSONArray("t").getLong(n[1]);
            String title = d.getJSONArray("names").getString(n[1]) + " " + day.getJSONArray("s").getString(n[1]) + " · " + d.optString("city");
            String text = d.getJSONArray("yon").getString(n[1]) + " kalan süre";
            Notification.Builder b;
            if (Build.VERSION.SDK_INT >= 26) {
                NotificationChannel ch = new NotificationChannel(CH_LOCK, "Kilit ekranında sıradaki vakit", NotificationManager.IMPORTANCE_LOW);
                ch.setShowBadge(false);
                ch.setSound(null, null);
                ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                nm.createNotificationChannel(ch);
                b = new Notification.Builder(c, CH_LOCK);
            } else {
                b = new Notification.Builder(c);
                b.setPriority(Notification.PRIORITY_LOW);
            }
            b.setSmallIcon(R.drawable.ic_stat_name)
                .setContentTitle(title)
                .setContentText(text)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setShowWhen(true)
                .setWhen(target)
                .setUsesChronometer(true)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setColor(0xFF0B6B3A)
                .setContentIntent(openApp(c));
            if (Build.VERSION.SDK_INT >= 24) b.setChronometerCountDown(true);
            nm.notify(LOCK_ID, b.build());
        } catch (Exception ignored) { }
    }

    public static class Tick extends BroadcastReceiver {
        @Override public void onReceive(Context c, Intent i) { refresh(c); }
    }

    abstract static class Base extends AppWidgetProvider {
        abstract RemoteViews build(Context c, JSONObject d) throws Exception;

        @Override
        public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
            JSONObject d = data(c);
            for (int id : ids) {
                RemoteViews v = null;
                try { if (d != null) v = build(c, d); } catch (Exception ignored) { v = null; }
                if (v == null) v = new RemoteViews(c.getPackageName(), R.layout.widget_empty);
                v.setOnClickPendingIntent(R.id.w_root, openApp(c));
                m.updateAppWidget(id, v);
            }
            schedule(c, d);
        }

        @Override public void onEnabled(Context c) { schedule(c, data(c)); }
    }

    static final int[] COL = {R.id.w_c0, R.id.w_c1, R.id.w_c2, R.id.w_c3, R.id.w_c4, R.id.w_c5};
    static final int[] NAM = {R.id.w_n0, R.id.w_n1, R.id.w_n2, R.id.w_n3, R.id.w_n4, R.id.w_n5};
    static final int[] TIM = {R.id.w_t0, R.id.w_t1, R.id.w_t2, R.id.w_t3, R.id.w_t4, R.id.w_t5};

    public static class Vakitler extends Base {
        RemoteViews build(Context c, JSONObject d) throws Exception {
            int[] n = next(d);
            if (n == null) return null;
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_vakitler);
            JSONObject day = d.getJSONArray("days").getJSONObject(n[0]);
            JSONArray s = day.getJSONArray("s"), names = d.getJSONArray("names");
            for (int k = 0; k < 6; k++) {
                v.setTextViewText(NAM[k], names.getString(k));
                v.setTextViewText(TIM[k], s.getString(k));
                v.setInt(COL[k], "setBackgroundResource", k == n[1] ? R.drawable.widget_pill : 0);
            }
            v.setTextViewText(R.id.w_city, d.optString("city"));
            v.setTextViewText(R.id.w_label, d.getJSONArray("yon").getString(n[1]) + " kalan");
            countdown(v, R.id.w_count, R.id.w_count_txt, day.getJSONArray("t").getLong(n[1]), s.getString(n[1]));
            return v;
        }
    }

    public static class Siradaki extends Base {
        RemoteViews build(Context c, JSONObject d) throws Exception {
            int[] n = next(d);
            if (n == null) return null;
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_siradaki);
            JSONObject day = d.getJSONArray("days").getJSONObject(n[0]);
            String hm = day.getJSONArray("s").getString(n[1]);
            v.setTextViewText(R.id.w_label, d.getJSONArray("yon").getString(n[1]) + " kalan");
            v.setTextViewText(R.id.w_time, d.getJSONArray("names").getString(n[1]) + " " + hm + " · " + d.optString("city"));
            countdown(v, R.id.w_count, R.id.w_count_txt, day.getJSONArray("t").getLong(n[1]), hm);
            return v;
        }
    }

    public static class Ayet extends Base {
        RemoteViews build(Context c, JSONObject d) throws Exception {
            JSONObject a = forToday(d.getJSONArray("daily"));
            if (a == null) return null;
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_ayet);
            v.setTextViewText(R.id.w_ar, a.optString("ar"));
            v.setTextViewText(R.id.w_tr, a.optString("tr"));
            v.setTextViewText(R.id.w_ref, a.optString("ref"));
            return v;
        }
    }

    public static class Hadis extends Base {
        RemoteViews build(Context c, JSONObject d) throws Exception {
            JSONObject h = forToday(d.getJSONArray("hadis"));
            if (h == null) return null;
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_hadis);
            v.setTextViewText(R.id.w_tr, h.optString("t"));
            v.setTextViewText(R.id.w_ref, h.optString("k"));
            return v;
        }
    }

    static final int[] ROW = {R.id.w_r0, R.id.w_r1, R.id.w_r2, R.id.w_r3};
    static final int[] EAD = {R.id.w_e0, R.id.w_e1, R.id.w_e2, R.id.w_e3};
    static final int[] ETR = {R.id.w_s0, R.id.w_s1, R.id.w_s2, R.id.w_s3};
    static final int[] EGN = {R.id.w_g0, R.id.w_g1, R.id.w_g2, R.id.w_g3};

    public static class Gunler extends Base {
        RemoteViews build(Context c, JSONObject d) throws Exception {
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_gunler);
            JSONArray ev = d.getJSONArray("events");
            int r = 0;
            for (int i = 0; i < ev.length() && r < 4; i++) {
                JSONObject e = ev.getJSONObject(i);
                int g = daysUntil(e.optString("ymd"));
                if (g < 0) continue;
                v.setViewVisibility(ROW[r], View.VISIBLE);
                v.setTextViewText(EAD[r], e.optString("ad"));
                v.setTextViewText(ETR[r], e.optString("tarih"));
                v.setTextViewText(EGN[r], g == 0 ? "Bugün" : g == 1 ? "Yarın" : g + " gün");
                r++;
            }
            for (; r < 4; r++) v.setViewVisibility(ROW[r], View.GONE);
            return v;
        }
    }
}
