#!/usr/bin/env bash
# Dijalankan di GitHub Actions setelah "npx cap add android".
# Memasang ikon ZPost (2 tema), ikon notifikasi, izin, kontrol bilah sistem, dan konfigurasi Firebase.
set -euo pipefail
RES=android/app/src/main/res
MAN=android/app/src/main/AndroidManifest.xml
JAVA=android/app/src/main/java/com/zstudio/zpost

# 1) Firebase
cp android-config/google-services.json android/app/google-services.json

# 2) Ikon (Gelap + Terang), ikon notifikasi, warna
cp -r android-config/res/. "$RES"/

# 3) Kode Android: aktivitas utama + plugin pengatur bilah sistem & ikon
mkdir -p "$JAVA"
cp android-config/MainActivity.java "$JAVA/MainActivity.java"
cp android-config/ZPostBarsPlugin.java "$JAVA/ZPostBarsPlugin.java"

# 4) AndroidManifest: ikon bawaan, dua alias peluncur, ikon notifikasi, izin
python3 tools/patch_manifest.py "$MAN"

echo "apk-prep selesai"
