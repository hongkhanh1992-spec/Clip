#!/usr/bin/env bash
# Dựng "bản trắng" của Sổ dụng cụ an toàn điện cho đơn vị / người khác tự dùng:
#  - không có dữ liệu, không có địa chỉ đồng bộ, không mật khẩu, không thông tin đơn vị;
#  - lưu dữ liệu ở chỗ riêng (khoá localStorage "dcatw-", thư mục Windows riêng, gói Android riêng)
#    nên cài/chạy cạnh bản đang dùng trên cùng máy cũng không lẫn dữ liệu.
# Sinh ra:
#   ../dung-cu-an-toan-trang/            bản web (GitHub Pages: .../Clip/dung-cu-an-toan-trang/)
#   SoDungCuAnToan-BanTrang.exe          Windows
#   SoDungCuAnToan-BanTrang.apk          Android (ký bằng ../android/app.keystore nếu có)
# Chạy lại script này mỗi khi sửa ../dung-cu-an-toan/index.html để bản trắng cập nhật theo.
set -euo pipefail
cd "$(dirname "$0")"
HERE=$(pwd)
SRC=../dung-cu-an-toan
WEB=../dung-cu-an-toan-trang
URL="https://hongkhanh1992-spec.github.io/Clip/dung-cu-an-toan-trang/"

# ---------- 1. Bản web ----------
rm -rf "$WEB"; mkdir -p "$WEB"
cp "$SRC"/*.png "$SRC"/manifest.webmanifest "$SRC"/dong-bo-google-sheets.gs "$WEB"/
python3 - "$SRC" "$WEB" "$URL" <<'PY'
import sys, re
src, web, url = sys.argv[1:]
h = open(f"{src}/index.html", encoding="utf-8").read()
def sub(old, new, count=None):
    global h
    n = h.count(old)
    if n == 0 or (count and n != count): sys.exit(f"Không thấy (hoặc số lần khác) '{old}': {n}")
    h = h.replace(old, new)
# Khoá lưu trữ riêng: cùng tên miền với bản đang dùng nên phải khác khoá.
# Mọi khoá dạng "dcat-..." (kể cả khoá mới thêm sau này) đều đổi sang "dcatw-...".
h, n = re.subn(r"([\x22\x27\x60])dcat-([A-Za-z0-9_-]+)\1", r"\1dcatw-\2\1", h)
if n < 5: sys.exit(f"Chỉ thấy {n} khoá lưu trữ dcat-")
assert not re.search(r"[\x22\x27\x60]dcat-", h), "Còn khoá dcat- chưa đổi"
sub("https://hongkhanh1992-spec.github.io/Clip/dung-cu-an-toan/", url)
sub('const PRESET_SYNC_URL = "";', 'const PRESET_SYNC_URL = "";', 1)   # phải để trống
sub('const PRESET_REPORT = null;', 'const PRESET_REPORT = null;', 1)  # phải để trống
# Bản trắng: tắt bắt buộc đăng nhập (máy mới cài chưa có người quản lý nên sẽ bị kẹt ở màn hình đăng ký).
if "const REQUIRE_LOGIN = true;" in h: sub("const REQUIRE_LOGIN = true;", "const REQUIRE_LOGIN = false;", 1)
assert not re.search(r"macros/s/[A-Za-z0-9_-]{20,}", h), "Có địa chỉ đồng bộ trong mã!"
open(f"{web}/index.html", "w", encoding="utf-8").write(h)
m = open(f"{src}/manifest.webmanifest", encoding="utf-8").read()
m = m.replace('"short_name": "DC an toàn"', '"short_name": "Sổ DC an toàn"')
open(f"{web}/manifest.webmanifest", "w", encoding="utf-8").write(m)
s = open(f"{src}/sw.js", encoding="utf-8").read()
v = re.search(r'const VERSION = "dcat-v(\d+)"', s).group(1)
s = s.replace(f'"dcat-v{v}"', f'"dcatw-v{v}"')
# Chỉ xoá bộ nhớ đệm của chính bản trắng, không đụng bản đang dùng.
s = s.replace("ks.filter(k => k !== VERSION)", 'ks.filter(k => k !== VERSION && k.startsWith("dcatw-"))')
assert "dcatw-" in s and 'startsWith("dcatw-")' in s
open(f"{web}/sw.js", "w", encoding="utf-8").write(s)
PY

# ---------- 2. Windows ----------
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
mkdir -p "$T/windows" "$T/dung-cu-an-toan"
cp ../windows/main.c ../windows/app.rc ../windows/build-exe.sh "$T/windows/"
cp "$WEB"/* "$T/dung-cu-an-toan/"
sed -i 's/#define APP_DIR_NAME L"DungCuAnToanDien"/#define APP_DIR_NAME L"SoDungCuAnToan-BanTrang"/' "$T/windows/main.c"
grep -q 'L"SoDungCuAnToan-BanTrang"' "$T/windows/main.c"
sed -i 's/DungCuAnToanDien.exe/SoDungCuAnToan-BanTrang.exe/' "$T/windows/app.rc" "$T/windows/build-exe.sh"
bash "$T/windows/build-exe.sh"
cp "$T/windows/SoDungCuAnToan-BanTrang.exe" "$HERE/"

# ---------- 3. Android ----------
mkdir -p "$T/android"
cp -r ../android/AndroidManifest.xml ../android/res ../android/src ../android/build-apk.sh "$T/android/"
[ -f ../android/app.keystore ] && cp ../android/app.keystore "$T/android/"
sed -i 's|<string name="app_name">.*</string>|<string name="app_name">Sổ DC an toàn</string>|' "$T/android/res/values/strings.xml"
# Gói riêng (com.dungcuantoandien.trang) để cài song song với bản đang dùng.
sed -i 's|aapt package -f -M AndroidManifest.xml|aapt package -f --rename-manifest-package com.dungcuantoandien.trang -M AndroidManifest.xml|' "$T/android/build-apk.sh"
sed -i 's|APK_NAME=DungCuAnToanDien.apk|APK_NAME=SoDungCuAnToan-BanTrang.apk|' "$T/android/build-apk.sh"
grep -q rename-manifest-package "$T/android/build-apk.sh"
bash "$T/android/build-apk.sh"
cp "$T/android/SoDungCuAnToan-BanTrang.apk" "$HERE/"
echo "Xong: $WEB, $HERE/SoDungCuAnToan-BanTrang.exe, $HERE/SoDungCuAnToan-BanTrang.apk"
