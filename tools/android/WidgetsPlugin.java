package com.dotislam.app;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Uygulamanın hesapladığı verileri (vakitler, günün ayeti/hadisi, mübarek günler) widget'lara aktarır. */
@CapacitorPlugin(name = "Widgets")
public class WidgetsPlugin extends Plugin {
    @PluginMethod
    public void setData(PluginCall call) {
        String json = call.getString("json");
        if (json == null) { call.reject("json yok"); return; }
        getContext().getSharedPreferences(DotWidgets.PREF, 0).edit().putString(DotWidgets.KEY, json).apply();
        DotWidgets.refresh(getContext());
        call.resolve();
    }
}
