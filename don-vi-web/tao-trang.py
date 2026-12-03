#!/usr/bin/env python3
"""Dựng web riêng của một đơn vị (https://<địa chỉ>.github.io/) từ bản trắng.

Chạy trong GitHub Actions của kho <địa chỉ>.github.io (workflow cap-nhat-app.yml do bộ cài
"Tạo hệ thống Sổ DCAT cho đơn vị" tạo ra), mỗi giờ một lần:
    python3 clip/don-vi-web/tao-trang.py <thư mục Clip> <don-vi.json> <thư mục ra>
don-vi.json: {"ten": "Điện lực ABC", "diaChi": "dienluc-abc", "traCuuTem": "<link CSV công bố, có thể trống>"}

Kết quả:
    /            app Sổ dụng cụ an toàn điện (từ dung-cu-an-toan-trang/)
    /muon-tra/   trang Mượn trả DCAT (từ muon-tra-dcat-trang/), cùng tên miền nên dùng chung kết nối
    404.html     đường dẫn lạ -> về app, giữ ?q=… / #join=…
    phien-ban.txt  mã băm nội dung, để workflow biết có gì mới
Không có dữ liệu, địa chỉ đồng bộ hay thông tin của đơn vị nào khác.
"""
import hashlib, html, json, os, re, shutil, sys

clip, cfg_path, out = sys.argv[1:4]
cfg = json.load(open(cfg_path, encoding="utf-8"))
ten = re.sub(r"\s+", " ", str(cfg.get("ten") or "")).strip()[:120]
dia = str(cfg.get("diaChi") or "").strip().lower()
dia = re.sub(r"\.github\.io/?$", "", dia)
if not re.fullmatch(r"[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?", dia):
    sys.exit(f"diaChi không hợp lệ: {dia!r}")
tra = str(cfg.get("traCuuTem") or "").strip()
if tra and not re.fullmatch(r"https://(docs\.google\.com/spreadsheets|script\.google\.com/macros/s)/[A-Za-z0-9_\-/?=&.%]+", tra):
    print(f"Bỏ qua traCuuTem không hợp lệ: {tra!r}")
    tra = ""
# Mặc định web riêng https://<địa chỉ>.github.io/. "base" (VD https://so-dcat.github.io/dienluc-abc/) = nhiều đơn vị
# chung một tên miền -> đổi tiền tố khoá lưu trữ theo đơn vị để một máy dùng 2 đơn vị không lẫn dữ liệu.
BASE = str(cfg.get("base") or f"https://{dia}.github.io/").strip()
if not re.fullmatch(r"https://[a-z0-9-]+\.github\.io/(?:[a-z0-9-]+/)*", BASE):
    sys.exit(f"base không hợp lệ: {BASE!r}")
CHUNG = BASE != f"https://{dia}.github.io/"
def tien_to(h):
    if not CHUNG: return h
    return h.replace("mtdcw", "mtw_" + dia).replace("dcatw", "dcw_" + dia)
OLD_APP = "https://hongkhanh1992-spec.github.io/Clip/dung-cu-an-toan-trang/"
OLD_MT = "https://hongkhanh1992-spec.github.io/Clip/muon-tra-dcat-trang/"
js = lambda s: json.dumps(s, ensure_ascii=False)

def need(h, old, new, count=None):
    n = h.count(old)
    if n == 0 or (count and n != count):
        sys.exit(f"Không thấy (hoặc số lần khác) {old[:60]!r}: {n}")
    return h.replace(old, new)

shutil.rmtree(out, ignore_errors=True)
os.makedirs(out)

# ---------- App Sổ ----------
src = os.path.join(clip, "dung-cu-an-toan-trang")
for f in os.listdir(src):
    if f.endswith(".gs"):
        continue
    shutil.copy(os.path.join(src, f), out)
sw = os.path.join(out, "sw.js")
open(sw, "w", encoding="utf-8").write(tien_to(open(sw, encoding="utf-8").read()))
h = open(os.path.join(src, "index.html"), encoding="utf-8").read()
h = need(h, OLD_MT, BASE + "muon-tra/")
h = need(h, OLD_APP, BASE)
h, n = re.subn(r'const TAG_LOOKUP_URL = "[^"]*";', "const TAG_LOOKUP_URL = " + js(tra) + ";", h)
if n != 1: sys.exit("Không thấy TAG_LOOKUP_URL")
# Tem in thẳng địa chỉ của đơn vị -> ẩn mục "Địa chỉ đơn vị trên tem QR" (chỉ dùng khi chạy ở bản trắng chung).
h = need(h, '<section class="card set edit-only" id="unitCard">', '<section class="card set edit-only" id="unitCard" style="display:none">', 1)
if ten:
    h = need(h, "const PRESET_REPORT = null;", "const PRESET_REPORT = " + js({"dv": ten}) + ";", 1)
    h = need(h, 'const DAY_DEFAULT = {dOrg: "CÔNG TY\\n",', "const DAY_DEFAULT = {dOrg: " + js("CÔNG TY\n" + ten.upper()) + ",", 1)
    h = need(h, "<title>Sổ dụng cụ an toàn điện</title>", f"<title>{html.escape(ten)} · Sổ dụng cụ an toàn điện</title>", 1)
h = h.replace('placeholder="Số: 06/BG-ĐLLV"', 'placeholder="Số: …/BG-…"')
h = h.replace("Laivung-D11.github.io", f"{dia}.github.io").replace("Laivung-D11", dia)
if re.search(r"macros/s/[A-Za-z0-9_-]{20,}|Lai Vung|ĐLLV|Laivung", h):
    sys.exit("App còn thông tin không được có")
h = tien_to(h)
open(os.path.join(out, "index.html"), "w", encoding="utf-8").write(h)
m = json.load(open(os.path.join(src, "manifest.webmanifest"), encoding="utf-8"))
if ten:
    m["name"] = f"Sổ dụng cụ an toàn điện · {ten}"
json.dump(m, open(os.path.join(out, "manifest.webmanifest"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)

# ---------- Mượn trả ----------
mt_src = os.path.join(clip, "muon-tra-dcat-trang")
mt = os.path.join(out, "muon-tra")
if os.path.isdir(mt_src):
    os.makedirs(mt)
    for f in os.listdir(mt_src):
        shutil.copy(os.path.join(mt_src, f), mt)
    sw = os.path.join(mt, "sw.js")
    open(sw, "w", encoding="utf-8").write(tien_to(open(sw, encoding="utf-8").read()))
    h = open(os.path.join(mt_src, "index.html"), encoding="utf-8").read()
    h = h.replace(OLD_APP, BASE).replace(OLD_MT, BASE + "muon-tra/")
    if ten:
        h = h.replace('<small id="hdrSub">Dụng cụ an toàn điện</small>', f'<small id="hdrSub">{html.escape(ten)}</small>')
    if re.search(r"macros/s/[A-Za-z0-9_-]{20,}|Lai Vung|ĐLLV", h):
        sys.exit("Trang mượn trả còn thông tin không được có")
    h = tien_to(h)
    open(os.path.join(mt, "index.html"), "w", encoding="utf-8").write(h)

# ---------- 404 + .nojekyll (web chung: trang 404 do kho chung lo) ----------
t = html.escape(ten or dia)
if not CHUNG: open(os.path.join(out, "404.html"), "w", encoding="utf-8").write(f"""<!doctype html>
<html lang="vi"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{t} · Sổ dụng cụ an toàn điện</title>
<script>location.replace("/" + location.search + location.hash);</script>
</head><body style="font-family:system-ui,sans-serif;text-align:center;padding:40px 16px">
<p>Đang mở Sổ dụng cụ an toàn điện… <a href="/">Bấm vào đây nếu không tự mở</a></p>
</body></html>
""")
if not CHUNG: open(os.path.join(out, ".nojekyll"), "w").close()

# ---------- Mã phiên bản ----------
hs = hashlib.sha256()
for root, _, files in sorted(os.walk(out)):
    for f in sorted(files):
        p = os.path.join(root, f)
        hs.update(os.path.relpath(p, out).encode()); hs.update(open(p, "rb").read())
open(os.path.join(out, "phien-ban.txt"), "w").write(hs.hexdigest()[:16] + "\n")
print(f"Xong: {BASE} ({hs.hexdigest()[:16]})")
