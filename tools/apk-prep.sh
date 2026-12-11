#!/usr/bin/env bash
# Dijalankan di GitHub Actions setelah "npx cap add android".
# Memasang ikon ZPost, ikon notifikasi, izin, dan konfigurasi Firebase.
set -euo pipefail
RES=android/app/src/main/res
MAN=android/app/src/main/AndroidManifest.xml

# 1) Firebase
cp android-config/google-services.json android/app/google-services.json

# 2) Ikon aplikasi (launcher). Foreground adaptif = ikon maskable; latar = warna gelap ZPost.
mk() { # ukuran folder
  mkdir -p "$RES/mipmap-$2"
  convert icon-512.png -resize "$1x$1" "$RES/mipmap-$2/ic_launcher.png"
  convert icon-512.png -resize "$1x$1" "$RES/mipmap-$2/ic_launcher_round.png"
}
mk 48 mdpi; mk 72 hdpi; mk 96 xhdpi; mk 144 xxhdpi; mk 192 xxxhdpi
fg() { convert icon-maskable.png -resize "$1x$1" "$RES/mipmap-$2/ic_launcher_foreground.png"; }
fg 108 mdpi; fg 162 hdpi; fg 216 xhdpi; fg 324 xxhdpi; fg 432 xxxhdpi
mkdir -p "$RES/values"
cat > "$RES/values/ic_launcher_background.xml" <<'XML'
<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#141416</color>
</resources>
XML

# 3) Ikon kecil notifikasi (putih, huruf Z) dan warna
mkdir -p "$RES/drawable"
cat > "$RES/drawable/ic_stat_zpost.xml" <<'XML'
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp" android:height="24dp"
    android:viewportWidth="24" android:viewportHeight="24">
    <path android:fillColor="#FFFFFFFF"
        android:pathData="M5,4h14v3l-9,10h9v3H5v-3l9,-10H5z"/>
</vector>
XML
if grep -q "default_notification_icon" "$MAN"; then :; else
  sed -i 's#</application>#    <meta-data android:name="com.google.firebase.messaging.default_notification_icon" android:resource="@drawable/ic_stat_zpost" />\n    </application>#' "$MAN"
fi

# 4) Izin notifikasi (Android 13+)
if ! grep -q "POST_NOTIFICATIONS" "$MAN"; then
  sed -i 's#<application#<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />\n    <application#' "$MAN"
fi

# 5) Kontrol warna bilah status/navigasi (mengikuti tema ZPost)
JAVA=android/app/src/main/java/com/zstudio/zpost
mkdir -p "$JAVA"
cp android-config/MainActivity.java "$JAVA/MainActivity.java"
cp android-config/ZPostBarsPlugin.java "$JAVA/ZPostBarsPlugin.java"
echo "apk-prep selesai"
