package com.zstudio.zpost;

import android.app.Activity;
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
}
