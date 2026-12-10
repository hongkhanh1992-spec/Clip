#!/bin/bash
# Sinh trang Mượn trả cho địa chỉ chính https://Laivung-D11.github.io/muon-tra.html
# từ nguồn muon-tra-dcat/ (đặt vào dung-cu-an-toan/ để workflow của repo Laivung-D11 tự chép sang).
# Chạy lại mỗi khi sửa muon-tra-dcat/index.html.
set -euo pipefail
cd "$(dirname "$0")/.."
python3 - <<'PY'
import json, re
h = open("muon-tra-dcat/index.html", encoding="utf-8").read()
assert h.count('href="manifest.webmanifest"') == 1
h = h.replace('href="manifest.webmanifest"', 'href="muon-tra.webmanifest"')
assert 'var MOVE_TO = "https://Laivung-D11.github.io/muon-tra.html";' in h
open("dung-cu-an-toan/muon-tra.html", "w", encoding="utf-8").write(h)
m = json.load(open("muon-tra-dcat/manifest.webmanifest", encoding="utf-8"))
m["id"] = "./muon-tra.html"; m["start_url"] = "./muon-tra.html"
open("dung-cu-an-toan/muon-tra.webmanifest", "w", encoding="utf-8").write(json.dumps(m, ensure_ascii=False, indent=2) + "\n")
PY
echo "Đã tạo dung-cu-an-toan/muon-tra.html"
