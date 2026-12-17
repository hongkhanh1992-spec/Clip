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
# Bản trắng chạy thẳng ở https://dcat-vn.github.io/so/ (tổ chức GitHub DCAT-VN, kho dcat-vn.github.io tự chép từ đây).
# Địa chỉ cũ .../Clip/dung-cu-an-toan-trang/ (cùng file) tự chuyển sang, mang theo sổ của máy; tem cũ vẫn quét được.
URL="https://dcat-vn.github.io/so/"
OLD_URL="https://hongkhanh1992-spec.github.io/Clip/dung-cu-an-toan-trang/"
MT_URL="https://dcat-vn.github.io/muon-tra/"
OLD_MT_URL="https://hongkhanh1992-spec.github.io/Clip/muon-tra-dcat-trang/"

# ---------- 1. Bản web ----------
rm -rf "$WEB"; mkdir -p "$WEB"
cp "$SRC"/*.png "$SRC"/manifest.webmanifest "$SRC"/dong-bo-google-sheets.gs "$WEB"/
python3 - "$SRC" "$WEB" "$URL" "$OLD_URL" <<'PY'
import sys, re
src, web, url, old_url = sys.argv[1:]
UNIT_HTML = """<section class="card set edit-only" id="unitCard">
          <h2>Địa chỉ đơn vị trên tem QR</h2>
          <label>Tên địa chỉ của đơn vị (VD: laivung-D11)
            <input id="qrUnit" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="laivung-D11"></label>
          <input id="qrBase" type="hidden">
          <p class="muted" id="qrUnitShow" style="margin:6px 0 0;font-size:14px"></p>
          <div class="row" style="margin-top:8px">
            <button type="button" id="btnUnitPage">Tải trang chuyển tiếp (index.html)</button>
            <button type="button" id="btnUnitTest">Thử mở địa chỉ</button>
          </div>
          <details style="margin-top:8px"><summary>Cách tạo địa chỉ riêng cho đơn vị (miễn phí, làm 1 lần)</summary>
            <ol style="margin:6px 0 0;padding-left:20px;font-size:14px;line-height:1.5">
              <li>Vào <b>github.com</b>, đăng nhập (chưa có thì bấm Sign up tạo tài khoản miễn phí).</li>
              <li>Tạo tổ chức miễn phí: mở <b>github.com/account/organizations/new?plan=free</b>, ô Organization name gõ đúng tên ở trên (VD <b>laivung-D11</b>), bấm Next.</li>
              <li>Trong tổ chức vừa tạo bấm <b>New repository</b>, tên kho gõ <b><span class="unitRepo">laivung-D11.github.io</span></b>, chọn <b>Public</b>, bấm Create repository.</li>
              <li>Bấm nút <b>Tải trang chuyển tiếp</b> ở trên để lấy file index.html, rồi trong kho bấm <b>uploading an existing file</b> (hoặc Add file → Upload files), kéo file vào, bấm Commit changes.</li>
              <li>Đợi 1–2 phút rồi bấm <b>Thử mở địa chỉ</b>: mở ra sổ này là xong, in tem mới sẽ mang địa chỉ của đơn vị.</li>
            </ol>
            <p class="muted" style="margin:6px 0 0;font-size:14px">Chưa làm các bước trên thì để trống ô này: tem in địa chỉ mặc định của bản trắng và vẫn quét được. Có thể gõ cả địa chỉ web đầy đủ (bắt đầu bằng https://) nếu đơn vị có trang riêng. Tem đã in vẫn đọc được trong ứng dụng dù đổi địa chỉ.</p>
          </details>
        </section>"""
UNIT_JS = r"""
// Bản trắng: ô "Địa chỉ đơn vị" -> state.qrBase = https://<tên>.github.io/ (đồng bộ sang máy khác như trước).
(function(){
  const box = $("qrUnit"), hid = $("qrBase"), show = $("qrUnitShow");
  if(!box || !hid) return;
  const toBase = v => {
    v = String(v || "").trim().replace(/\s+/g, "");
    if(!v) return "";
    if(/^https?:\/\//i.test(v)) return v;
    v = v.replace(/^\/+|\/+$/g, "").replace(/\.github\.io$/i, "");
    return "https://" + v + ".github.io/";
  };
  const toName = b => { const m = /^https:\/\/([A-Za-z0-9-]+)\.github\.io\/?$/i.exec(String(b || "").trim()); return m ? m[1] : String(b || "").trim(); };
  const okName = v => /^https?:\/\//i.test(v) || /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(v.replace(/\.github\.io$/i, ""));
  function paint(){
    const v = box.value.trim(), b = toBase(v);
    const nm = /^https?:/i.test(v) ? "" : v.replace(/\.github\.io$/i, "");
    document.querySelectorAll(".unitRepo").forEach(e => e.textContent = (nm || "laivung-D11") + ".github.io");
    if(v && !okName(v)){ show.textContent = "Tên chỉ gồm chữ không dấu, số và dấu gạch ngang (-), VD: laivung-D11."; show.style.color = "var(--bad, #c00)"; return; }
    show.style.color = "";
    show.textContent = "Tem mới sẽ in: " + (b || PUBLIC_BASE) + "?q=…" + (b ? "" : "  (địa chỉ mặc định của bản trắng)");
  }
  // Ứng dụng gán $("qrBase").value khi mở / khi nhận dữ liệu đồng bộ -> hiện lại ở ô tên.
  const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  Object.defineProperty(hid, "value", {configurable: true, get(){ return d.get.call(hid); },
    set(x){ d.set.call(hid, x); if(document.activeElement !== box) box.value = toName(x); paint(); }});
  box.value = toName(state.qrBase || ""); paint();
  box.oninput = () => {
    paint();
    const v = box.value.trim(); if(v && !okName(v)) return;
    state.qrBase = toBase(v); d.set.call(hid, state.qrBase); save();
  };
  box.onchange = () => { if(okName(box.value.trim())) box.value = toName(state.qrBase || ""); paint(); };
  $("btnUnitPage").onclick = () => {
    const nm = toName(state.qrBase || "");
    const title = (nm && !/^https?:/i.test(nm) ? nm : "Đơn vị") + " · Sổ dụng cụ an toàn điện";
    const page = '<!doctype html>\n<html lang="vi"><head><meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<title>' + title + '</title>\n<script>\n// Tem QR mở địa chỉ này, chuyển ngay về sổ, giữ nguyên ?q=… / #join=…\nlocation.replace("' + PUBLIC_BASE + '" + location.search + location.hash);\n</scr' + 'ipt>\n</head><body style="font-family:system-ui,sans-serif;text-align:center;padding:40px 16px">\n<p>Đang mở Sổ dụng cụ an toàn điện…</p>\n<p><a id="go" href="' + PUBLIC_BASE + '">Bấm vào đây nếu không tự mở</a></p>\n<script>document.getElementById("go").href += location.search + location.hash;</scr' + 'ipt>\n</body></html>\n';
    download("index.html", page, "text/html");
  };
  $("btnUnitTest").onclick = () => {
    const b = toBase(box.value) || PUBLIC_BASE;
    if(window.Android){ alert("Mở trình duyệt (Chrome) trên điện thoại và gõ địa chỉ:\n" + b + "\nMở ra sổ này là được."); return; }
    window.open(b, "_blank");
  };
})();
"""
h = open(f"{src}/index.html", encoding="utf-8").read()
def sub(old, new, count=None):
    global h
    n = h.count(old)
    if n == 0 or (count and n != count): sys.exit(f"Không thấy (hoặc số lần khác) '{old}': {n}")
    h = h.replace(old, new)
# Bản trắng giữ nguyên đăng nhập như bản chính, chỉ thêm lối "Lần đầu dùng" cho máy đầu tiên
# của đơn vị (chưa có người quản lý, chưa có dữ liệu chung) để khỏi kẹt ở màn hình đăng ký.
sub("if(!state.acc) return state.items.length > 0 ||",
    'if(!state.acc) return (function(){ try { return localStorage.getItem("dcat-setup") === "1"; } catch(e){ return false; } })() || state.items.length > 0 ||', 1)
sub('id="btnGateAdmin"', 'id="btnGateAdmin"', 1)
h = re.sub(r'(<p[^>]*><button type="button" id="btnGateAdmin"[^\n]*?</p>)',
    lambda m: m.group(1) + '\n      <p id="gateSetupRow" style="margin:6px 0 0;text-align:center"><button type="button" id="btnGateSetup" style="border:0;background:none;color:var(--accent);min-height:0;padding:4px">Lần đầu dùng: thiết lập sổ mới cho đơn vị</button></p>', h, count=1)
assert 'id="btnGateSetup"' in h
setup_js = """
// Bản trắng: máy đầu tiên của đơn vị vào thẳng để nhập dữ liệu, đặt mật khẩu quản lý, bật đồng bộ và bắt buộc đăng ký.
(function(){
  const row = $("gateSetupRow"), b = $("btnGateSetup");
  const fresh = () => !state.acc && !syncCfg.url && !(state.pw && state.pw.h) && !state.items.length;
  if(row && !fresh()) row.hidden = true;
  if(b) b.onclick = () => {
    if(!fresh()){ row.hidden = true; return; }
    if(!confirm("Thiết lập sổ mới cho đơn vị trên máy này?\\nSau khi vào: nhập dụng cụ, đặt Mật khẩu chỉnh sửa (người quản lý), Địa chỉ đơn vị trên tem QR, bật đồng bộ Google Sheet và bật bắt buộc đăng ký trong Cài đặt.")) return;
    try { localStorage.setItem("dcat-setup", "1"); } catch(e){}
    location.reload();
  };
})();
"""
i = h.rindex("</script>")
h = h[:i] + setup_js + h[i:]
# Khoá lưu trữ riêng: cùng tên miền với bản đang dùng nên phải khác khoá.
# Mọi khoá dạng "dcat-..." (kể cả khoá mới thêm sau này) đều đổi sang "dcatw-...".
h, n = re.subn(r"([\x22\x27\x60])dcat-([A-Za-z0-9_-]+)\1", r"\1dcatw-\2\1", h)
if n < 5: sys.exit(f"Chỉ thấy {n} khoá lưu trữ dcat-")
assert not re.search(r"[\x22\x27\x60]dcat-", h), "Còn khoá dcat- chưa đổi"
sub('var MOVE_FROM = "https://hongkhanh1992-spec.github.io/Clip/dung-cu-an-toan/";', 'var MOVE_FROM = "' + old_url + '";', 1)
sub("https://hongkhanh1992-spec.github.io/Clip/dung-cu-an-toan/", url)
# Bản trắng in tem bằng địa chỉ của chính nó, không dùng trang Laivung-D11 của bản chính.
sub('const QR_BASE = "https://Laivung-D11.github.io/";', "const QR_BASE = PUBLIC_BASE;", 1)
# ...và không tự chuyển sang địa chỉ Laivung-D11.
sub('var MOVE_TO = "https://Laivung-D11.github.io/";', 'var MOVE_TO = "' + url + '";', 1)
# Mang sang địa chỉ mới các khoá của bản trắng (dcatw-…)
h, n = re.subn(r"/\^dcat-/\.test\(k\)", "/^dcatw-/.test(k)", h)
if n != 2: sys.exit(f"MOVE: thấy {n} chỗ /^dcat-/")
sub('const PRESET_SYNC_URL = "";', 'const PRESET_SYNC_URL = "";', 1)   # phải để trống
sub('const PRESET_REPORT = null;', 'const PRESET_REPORT = null;', 1)  # phải để trống
# Tài khoản admin chính của Lai Vung (địa chỉ dữ liệu đã mã hoá) -> bản trắng không có.
h, n = re.subn(r'const ADMIN_LOGIN = [^;\n]*;', 'const ADMIN_LOGIN = null;', h)
if n != 1: sys.exit("Không thấy ADMIN_LOGIN")
h, n = re.subn(r'const ADMIN_MA = "[^"]*";', 'const ADMIN_MA = "";', h)
if n != 1: sys.exit("Không thấy ADMIN_MA")
# Web dcat-vn: máy chưa vào được sổ thì về trang chủ Đăng ký / Đăng nhập (app Windows / Android không đổi).
h, n = re.subn(r'const HOME_LOGIN = "[^"]*";', 'const HOME_LOGIN = "https://dcat-vn.github.io/";', h)
if n != 1: sys.exit("Không thấy HOME_LOGIN")
# Tra cứu tem công khai trỏ vào dữ liệu của bản chính -> bản trắng tắt.
h, n = re.subn(r'const TAG_LOOKUP_MA = "[^"]*";', 'const TAG_LOOKUP_MA = "";', h)
if n != 1: sys.exit("Không thấy TAG_LOOKUP_MA")
h, n = re.subn(r'const TAG_LOOKUP_URL = "[^"]*";', 'const TAG_LOOKUP_URL = "";', h)
if n != 1: sys.exit("Không thấy TAG_LOOKUP_URL")
# Ô "Địa chỉ đơn vị": mỗi đơn vị tự đặt tên (VD laivung-D11) -> tem in https://<tên>.github.io/?q=…
# Trang <tên>.github.io do đơn vị tự tạo (tổ chức GitHub miễn phí), chỉ chuyển tiếp về bản trắng.
h, n = re.subn(r'<section class="card set edit-only">\s*<h2>Địa chỉ trên tem QR</h2>.*?</section>', lambda m: UNIT_HTML, h, count=1, flags=re.S)
if n != 1: sys.exit("Không thấy mục Địa chỉ trên tem QR")
i = h.rindex("</script>")
h = h[:i] + UNIT_JS + h[i:]
# Mẫu dây an toàn: bỏ tên cơ quan / số văn bản / nơi lập của bản chính
sub('dOrg: "CÔNG TY\\nĐIỆN LỰC ĐỒNG THÁP\\nĐIỆN LỰC LAI VUNG", dDocNo: "Số: 06/BG-ĐLLV", dCity: "Hòa Long",',
    'dOrg: "CÔNG TY\\n", dDocNo: "Số: …", dCity: "",', 1)
assert not re.search(r"macros/s/[A-Za-z0-9_-]{20,}", h), "Có địa chỉ đồng bộ trong mã!"
open(f"{web}/index.html", "w", encoding="utf-8").write(h)
m = open(f"{src}/manifest.webmanifest", encoding="utf-8").read()
m = m.replace('"short_name": "DC an toàn"', '"short_name": "Sổ DC an toàn"')
open(f"{web}/manifest.webmanifest", "w", encoding="utf-8").write(m)
s = open(f"{src}/sw.js", encoding="utf-8").read()
v = re.search(r'const VERSION = "dcat-v(\d+)"', s).group(1)
s = s.replace(f'"dcat-v{v}"', f'"dcatw-v{v}"')
# Trang Mượn trả của Lai Vung (muon-tra.html) không có ở bản trắng
s = s.replace(', "./muon-tra.html", "./muon-tra.webmanifest"', "")
assert "muon-tra" not in s
# Chỉ xoá bộ nhớ đệm của chính bản trắng, không đụng bản đang dùng.
s = s.replace("ks.filter(k => k !== VERSION)", 'ks.filter(k => k !== VERSION && k.startsWith("dcatw-"))')
assert "dcatw-" in s and 'startsWith("dcatw-")' in s
open(f"{web}/sw.js", "w", encoding="utf-8").write(s)
PY

# ---------- 1b. Trang Mượn trả DCAT riêng cho bản trắng ----------
if [ -d ../muon-tra-dcat ]; then
  MT=../muon-tra-dcat-trang
  rm -rf "$MT"; mkdir -p "$MT"; cp ../muon-tra-dcat/* "$MT"/
  python3 - "$MT" "$WEB" "$MT_URL" "$OLD_MT_URL" "$URL" <<'PY2'
import sys, re
mt, web, mt_url, old_mt, app_url = sys.argv[1:]
h = open(f"{mt}/index.html", encoding="utf-8").read()
h, n = re.subn(r'(["\x27\x60])mtdc-', r'\1mtdcw-', h)
assert n >= 4, n
h = h.replace('["dcat", "dcatw"]', '["dcatw"]')
assert '"dcat"' not in h
assert not re.search(r"macros/s/[A-Za-z0-9_-]{20,}", h)
h = h.replace("https://hongkhanh1992-spec.github.io/Clip/dung-cu-an-toan/", app_url)
assert "hongkhanh1992-spec.github.io/Clip/dung-cu-an-toan" not in h
# Địa chỉ cũ của trang Mượn trả (bản trắng) tự chuyển sang địa chỉ mới
h = h.replace("<head>", '<head>\n<script>if(location.href.toLowerCase().indexOf(' + repr(old_mt.lower()) + ') === 0) location.replace(' + repr(mt_url) + ' + location.search + location.hash.replace(/^#move=.*/, ""));</script>', 1)
h = h.replace(" Lai Vung", "")
h, n = re.subn(r'var MOVE_TO = "[^"]*";', 'var MOVE_TO = "";', h)
assert n == 1, "MOVE_TO"
h, n = re.subn(r'const ADMIN_LOGIN = [^;\n]*;', 'const ADMIN_LOGIN = null;', h)
assert n == 1, "ADMIN_LOGIN"
h, n = re.subn(r'const ADMIN_MA = "[^"]*";', 'const ADMIN_MA = "";', h)
assert n == 1, "ADMIN_MA"
open(f"{mt}/index.html", "w", encoding="utf-8").write(h)
s = open(f"{mt}/sw.js", encoding="utf-8").read()
s = re.sub(r'"mtdc-v(\d+)"', r'"mtdcw-v\1"', s)
s = s.replace("ks.filter(k => k !== VERSION)", 'ks.filter(k => k !== VERSION && k.startsWith("mtdcw-"))')
assert 'startsWith("mtdcw-")' in s
open(f"{mt}/sw.js", "w", encoding="utf-8").write(s)
w = open(f"{web}/index.html", encoding="utf-8").read()
w = w.replace("https://Laivung-D11.github.io/muon-tra.html", mt_url)
assert "muon-tra.html" not in w and "Clip/muon-tra-dcat" not in w
open(f"{web}/index.html", "w", encoding="utf-8").write(w)
PY2
fi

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
