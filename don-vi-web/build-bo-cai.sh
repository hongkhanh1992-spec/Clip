#!/usr/bin/env bash
# Dựng bộ cài "Tạo Sổ DCAT cho đơn vị" (máy chủ Firebase riêng trên Google của đơn vị, hoặc máy chủ chung so-dcat):
#   bo-cai/index.html      trình hướng dẫn (bản web, GitHub Pages: .../Clip/don-vi-web/bo-cai/)
#   SoDCAT-DonVi.exe       bộ cài Windows (chứa trình hướng dẫn, mở bằng Edge/Chrome)
# Cần: gcc-mingw-w64-x86-64, binutils-mingw-w64-x86-64, python3 + Pillow.
# Sửa trinh-cai.html, ../may-chu-chung/fb-dong-bo.js hoặc firestore.rules thì chạy lại script này.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p bo-cai
python3 - <<'PY'
import shutil
h = open("trinh-cai.html", encoding="utf-8").read()
m = open("../may-chu-chung/fb-dong-bo.js", encoding="utf-8").read()
assert h.count("/*FBS*/") == 1
h = h.replace("/*FBS*/", m)
import json
assert h.count('/*RULES*/""') == 1
h = h.replace('/*RULES*/""', json.dumps(open("../may-chu-chung/firestore.rules", encoding="utf-8").read(), ensure_ascii=False))
open("bo-cai/index.html", "w", encoding="utf-8").write(h)
shutil.copy("../dung-cu-an-toan/icon-192.png", "bo-cai/icon-192.png")
shutil.copy("bao-mat.html", "bo-cai/bao-mat.html")
# Trang quản lý của chủ hệ thống (đăng nhập Google chủ dự án so-dcat)
q = open("quan-ly.html", encoding="utf-8").read()
assert q.count("/*FBS*/") == 1
open("bo-cai/quan-ly.html", "w", encoding="utf-8").write(q.replace("/*FBS*/", m))
PY
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
mkdir -p "$T/windows" "$T/dung-cu-an-toan"
cp windows/main.c windows/app.rc ../windows/build-exe.sh "$T/windows/"
cp bo-cai/index.html bo-cai/icon-192.png ../dung-cu-an-toan/icon-512.png ../dung-cu-an-toan/manifest.webmanifest "$T/dung-cu-an-toan/"
sed -i 's/DungCuAnToanDien.exe/SoDCAT-DonVi.exe/; s/-lshell32 -ladvapi32/-lshell32 -ladvapi32 -lole32 -luuid/' "$T/windows/build-exe.sh"
bash "$T/windows/build-exe.sh"
cp "$T/windows/SoDCAT-DonVi.exe" .
echo "Xong: $(pwd)/SoDCAT-DonVi.exe, $(pwd)/bo-cai/index.html"
