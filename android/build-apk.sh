#!/usr/bin/env bash
# Đóng gói APK không cần Android Studio (Ubuntu):
#   sudo apt-get install android-sdk-platform-23 aapt apksigner zipalign dalvik-exchange
#   ./build-apk.sh
set -euo pipefail
cd "$(dirname "$0")"
SDK_JAR=/usr/lib/android-sdk/platforms/android-23/android.jar
OUT=build
APK_NAME=DungCuAnToanDien.apk
rm -rf "$OUT"; mkdir -p "$OUT/gen" "$OUT/classes" "$OUT/assets" "$OUT/dex"

cp ../dung-cu-an-toan/index.html "$OUT/assets/index.html"

aapt package -f -m -J "$OUT/gen" -M AndroidManifest.xml -S res -I "$SDK_JAR"
javac -nowarn -Xlint:-options --release 8 -classpath "$SDK_JAR" -d "$OUT/classes" \
  $(find src "$OUT/gen" -name '*.java')
dalvik-exchange --dex --output="$OUT/dex/classes.dex" "$OUT/classes"

aapt package -f -M AndroidManifest.xml -S res -A "$OUT/assets" -I "$SDK_JAR" -F "$OUT/unsigned.apk"
(cd "$OUT/dex" && aapt add ../unsigned.apk classes.dex >/dev/null)
zipalign -f -p 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"

# Khoá ký cố định để các bản cập nhật cài đè được lên bản cũ (giữ nguyên dữ liệu).
if [ ! -f app.keystore ]; then
  keytool -genkeypair -keystore app.keystore -storepass android -keypass android \
    -alias app -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Dung cu an toan dien"
fi
apksigner sign --ks app.keystore --ks-pass pass:android --key-pass pass:android \
  --ks-key-alias app --min-sdk-version 21 --out "$APK_NAME" "$OUT/aligned.apk"
apksigner verify "$APK_NAME" && echo "OK: $(pwd)/$APK_NAME"
