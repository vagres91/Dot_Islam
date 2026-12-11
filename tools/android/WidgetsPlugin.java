package com.dotislam.app;

import android.graphics.Color;
import android.os.Build;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.widget.FrameLayout;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Uygulamanın hesapladığı verileri (vakitler, günün ayeti/hadisi, mübarek günler) widget'lara aktarır.
 * setBars: durum çubuğu ve gezinme çubuğunun arkasını o anki ekranın rengine boyar.
 */
@CapacitorPlugin(name = "Widgets")
public class WidgetsPlugin extends Plugin {
    private View topBar;
    private int topColor = Color.parseColor("#0b6b3a");

    @PluginMethod
    public void setData(PluginCall call) {
        String json = call.getString("json");
        if (json == null) { call.reject("json yok"); return; }
        getContext().getSharedPreferences(DotWidgets.PREF, 0).edit().putString(DotWidgets.KEY, json).apply();
        DotWidgets.refresh(getContext());
        call.resolve();
    }

    @PluginMethod
    public void setBars(PluginCall call) {
        final int top, bottom;
        try {
            top = Color.parseColor(call.getString("top", "#0b6b3a"));
            bottom = Color.parseColor(call.getString("bottom", "#ffffff"));
        } catch (Exception e) { call.reject("renk"); return; }
        final boolean lightTop = Boolean.TRUE.equals(call.getBoolean("lightTop", false));
        final boolean lightBottom = Boolean.TRUE.equals(call.getBoolean("lightBottom", false));
        getActivity().runOnUiThread(() -> {
            try {
                Window w = getActivity().getWindow();
                View decor = w.getDecorView();
                topColor = top;
                // Kenar boşluklu (edge-to-edge) düzende çubukların arkasında pencere zemini görünür
                decor.setBackgroundColor(bottom);
                if (Build.VERSION.SDK_INT < 35) { w.setStatusBarColor(top); w.setNavigationBarColor(bottom); }
                if (decor instanceof ViewGroup) {
                    if (topBar == null) {
                        topBar = new View(getContext());
                        ((ViewGroup) decor).addView(topBar, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, Gravity.TOP));
                        ViewCompat.setOnApplyWindowInsetsListener(topBar, (v, ins) -> { sizeTop(ins); return ins; });
                    }
                    topBar.setBackgroundColor(top);
                    WindowInsetsCompat ins = ViewCompat.getRootWindowInsets(decor);
                    if (ins != null) sizeTop(ins);
                    topBar.bringToFront();
                }
                WindowInsetsControllerCompat c = WindowCompat.getInsetsController(w, decor);
                c.setAppearanceLightStatusBars(lightTop);
                c.setAppearanceLightNavigationBars(lightBottom);
            } catch (Exception ignored) {}
        });
        call.resolve();
    }

    private void sizeTop(WindowInsetsCompat ins) {
        Insets s = ins.getInsets(WindowInsetsCompat.Type.statusBars() | WindowInsetsCompat.Type.displayCutout());
        ViewGroup.LayoutParams lp = topBar.getLayoutParams();
        if (lp != null && lp.height != s.top) { lp.height = s.top; topBar.setLayoutParams(lp); }
    }
}
