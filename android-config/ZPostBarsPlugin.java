package com.zstudio.zpost;

import android.app.Activity;
import android.content.ComponentName;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Build;
import android.view.View;
import android.view.ViewParent;
import android.view.Window;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Mengatur warna latar di balik bilah status/navigasi dan warna ikonnya agar sama dengan tema ZPost. */
@CapacitorPlugin(name = "ZPostBars")
public class ZPostBarsPlugin extends Plugin {

    @PluginMethod
    @SuppressWarnings("deprecation")
    public void setBars(final PluginCall call) {
        final String hex = call.getString("color", "#000000");
        final boolean lightBg = Boolean.TRUE.equals(call.getBoolean("light", false));
        final Activity act = getActivity();
        act.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                try {
                    int c = Color.parseColor(hex);
                    Window w = act.getWindow();
                    w.getDecorView().setBackgroundColor(c);
                    View content = act.findViewById(android.R.id.content);
                    if (content != null) content.setBackgroundColor(c);
                    View wv = getBridge().getWebView();
                    if (wv != null) {
                        ViewParent p = wv.getParent();
                        if (p instanceof View) ((View) p).setBackgroundColor(c);
                    }
                    w.setStatusBarColor(Color.TRANSPARENT);
                    w.setNavigationBarColor(Color.TRANSPARENT);
                    if (Build.VERSION.SDK_INT >= 29) {
                        w.setNavigationBarContrastEnforced(false);
                        w.setStatusBarContrastEnforced(false);
                    }
                    WindowInsetsControllerCompat ctl = WindowCompat.getInsetsController(w, w.getDecorView());
                    ctl.setAppearanceLightStatusBars(lightBg);
                    ctl.setAppearanceLightNavigationBars(lightBg);
                    call.resolve();
                } catch (Exception e) {
                    call.reject(String.valueOf(e.getMessage()));
                }
            }
        });
    }

    /** Ganti ikon di layar utama: name = "dark" atau "light". */
    @PluginMethod
    public void setIcon(final PluginCall call) {
        String name = call.getString("name", "dark");
        try {
            Activity act = getActivity();
            PackageManager pm = act.getPackageManager();
            String pkg = act.getPackageName();
            ComponentName dark = new ComponentName(pkg, "com.zstudio.zpost.IconDark");
            ComponentName light = new ComponentName(pkg, "com.zstudio.zpost.IconLight");
            boolean wantLight = "light".equals(name);
            ComponentName on = wantLight ? light : dark;
            ComponentName off = wantLight ? dark : light;
            // nyalakan yang baru dulu, baru matikan yang lama, supaya selalu ada satu ikon
            pm.setComponentEnabledSetting(on, PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP);
            pm.setComponentEnabledSetting(off, PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP);
            call.resolve();
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()));
        }
    }

    /** Ikon yang sedang aktif: {"name": "dark" | "light"}. */
    @PluginMethod
    public void getIcon(final PluginCall call) {
        try {
            Activity act = getActivity();
            PackageManager pm = act.getPackageManager();
            ComponentName light = new ComponentName(act.getPackageName(), "com.zstudio.zpost.IconLight");
            int st = pm.getComponentEnabledSetting(light);
            com.getcapacitor.JSObject r = new com.getcapacitor.JSObject();
            r.put("name", st == PackageManager.COMPONENT_ENABLED_STATE_ENABLED ? "light" : "dark");
            call.resolve(r);
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()));
        }
    }
}
