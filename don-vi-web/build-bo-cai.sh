#!/usr/bin/env bash
# Dựng bộ cài "Tạo hệ thống Sổ DCAT cho đơn vị":
#   bo-cai/index.html      trình hướng dẫn (bản web, GitHub Pages: .../Clip/don-vi-web/bo-cai/)
#   SoDCAT-DonVi.exe       bộ cài Windows (chứa trình hướng dẫn, mở bằng Edge/Chrome)
# Cần: gcc-mingw-w64-x86-64, binutils-mingw-w64-x86-64, python3 + Pillow.
# Sửa trinh-cai.html hoặc cap-nhat-app.yml thì chạy lại script này.
set -euo pipefail
cd "$(dirname "$0")"
TEMPLATE_ID=$(cat mau-google-sheet-id.txt 2>/dev/null | tr -d '[:space:]' || true)
mkdir -p bo-cai
python3 - "$TEMPLATE_ID" <<'PY'
import json, re, sys, shutil
tid = sys.argv[1]
h = open("trinh-cai.html", encoding="utf-8").read()
y = open("cap-nhat-app.yml", encoding="utf-8").read()
assert h.count('/*YML*/""') == 1
h = h.replace('/*YML*/""', json.dumps(y, ensure_ascii=False))
if tid:
    assert re.fullmatch(r"[A-Za-z0-9_-]{20,}", tid)
    h = h.replace("__TEMPLATE_ID__", tid)
else:
    print("CẢNH BÁO: chưa có mau-google-sheet-id.txt")
open("bo-cai/index.html", "w", encoding="utf-8").write(h)
shutil.copy("../dung-cu-an-toan/icon-192.png", "bo-cai/icon-192.png")
PY
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
mkdir -p "$T/windows" "$T/dung-cu-an-toan"
cp windows/main.c windows/app.rc ../windows/build-exe.sh "$T/windows/"
cp bo-cai/index.html bo-cai/icon-192.png ../dung-cu-an-toan/icon-512.png ../dung-cu-an-toan/manifest.webmanifest "$T/dung-cu-an-toan/"
sed -i 's/DungCuAnToanDien.exe/SoDCAT-DonVi.exe/; s/-lshell32 -ladvapi32/-lshell32 -ladvapi32 -lole32 -luuid/' "$T/windows/build-exe.sh"
bash "$T/windows/build-exe.sh"
cp "$T/windows/SoDCAT-DonVi.exe" .
echo "Xong: $(pwd)/SoDCAT-DonVi.exe, $(pwd)/bo-cai/index.html"
