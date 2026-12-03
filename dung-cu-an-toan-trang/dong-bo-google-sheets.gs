// =====================================================================
//  ĐỒNG BỘ "SỔ DỤNG CỤ AN TOÀN ĐIỆN" QUA GOOGLE SHEETS
//  Dán TOÀN BỘ nội dung file này vào: Google Sheet → Tiện ích mở rộng
//  → Apps Script (xoá hết nội dung cũ trước khi dán), rồi bấm Lưu.
//  Sau đó: Triển khai → Tùy chọn triển khai mới → Ứng dụng web,
//    "Thực thi dưới dạng": Tôi;  "Người có quyền truy cập": Bất kỳ ai.
//  Chép "URL ứng dụng web" (…/exec) vào app: Cài đặt → Đồng bộ giữa các máy.
// =====================================================================

// Mã bảo vệ (tuỳ chọn). Nếu đặt, ví dụ "dien2026", thì phải nhập đúng mã
// này trong app ở mọi máy. Để "" nếu không dùng.
const MA_BAO_VE = "";

const TRANG_DU_LIEU = "_dong_bo";            // trang ẩn, app đọc/ghi
const TRANG_XEM = "Danh sách dụng cụ";       // trang để xem / in, tự cập nhật
const CANH_BAO_NGAY = 30;

function doGet(e) {
  return xuLy_((e && e.parameter) || {}, null);
}

function doPost(e) {
  let body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return ra_({ ok: false, error: "Dữ liệu gửi lên không hợp lệ" }); }
  return xuLy_(Object.assign({}, (e && e.parameter) || {}, body), body.data || null);
}

// Khi dữ liệu đã chuyển sang máy chủ chung Firebase: điền địa chỉ "fb:<mã>.<khoá>" (giữ kín, KHÔNG đưa lên GitHub).
// App bản mới nhận "moved" sẽ tự đổi sang địa chỉ này; Sheet giữ nguyên làm bản sao lưu, không ghi thêm.
const DA_CHUYEN = "";

function xuLy_(p, guiLen) {
  if (DA_CHUYEN) return ra_({ ok: false, moved: DA_CHUYEN, error: "Dữ liệu chung đã chuyển sang máy chủ mới nhanh hơn. Hãy tải lại app (hoặc cài bản mới) rồi mở lại" });
  if (MA_BAO_VE && String(p.key || "") !== MA_BAO_VE) return ra_({ ok: false, error: "Sai mã bảo vệ" });
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const kho = docKho_();
    if (guiLen) {
      const gop = gopDuLieu(kho.data, guiLen);
      if (chuan(gop) !== chuan(kho.data)) {
        kho.rev += 1; kho.data = gop;
        ghiKho_(kho);
        try { ghiTrangXem_(gop); } catch (err) { /* trang xem lỗi không ảnh hưởng đồng bộ */ }
        try { ghiTrangTem_(gop); } catch (err) { /* trang tra cứu tem lỗi không ảnh hưởng đồng bộ */ }
      }
    } else if (p.rev && Number(p.rev) === kho.rev) {
      return ra_({ ok: true, rev: kho.rev, same: true });
    }
    return ra_({ ok: true, rev: kho.rev, data: kho.data });
  } finally {
    lock.releaseLock();
  }
}

function ra_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// ---- Gộp dữ liệu (giống hệt hàm trong app) ----
// Mỗi dụng cụ có u = thời điểm sửa gần nhất; bản mới hơn thắng.
// deleted = {id: thời điểm xoá}; xoá thắng nếu xoá sau lần sửa cuối.
function gopDuLieu(a, b) {
  a = a || {}; b = b || {};
  const del = {};
  [a.deleted || {}, b.deleted || {}].forEach(function (d) {
    Object.keys(d).forEach(function (id) { if (!(del[id] >= d[id])) del[id] = d[id]; });
  });
  const map = {}, order = [];
  (a.items || []).concat(b.items || []).forEach(function (it) {
    if (!it || !it.id) return;
    if (!(it.id in map)) { order.push(it.id); map[it.id] = it; }
    else if ((it.u || 0) > (map[it.id].u || 0)) map[it.id] = it;
  });
  const items = order.map(function (id) { return map[id]; }).filter(function (it) { return !(del[it.id] >= (it.u || 0)); });
  const s = (b.su || 0) > (a.su || 0) ? b : a;
  const users = {};
  [a.users || {}, b.users || {}].forEach(function (m) {
    Object.keys(m).forEach(function (id) { const x = m[id]; if (x && (!users[id] || (x.t || 0) > (users[id].t || 0))) users[id] = x; });
  });
  return { items: items, deleted: del, types: s.types || a.types || b.types || null, warnDays: s.warnDays || 30, qrBase: s.qrBase || "", pw: s.pw || null, acc: s.acc || null, users: users, su: s.su || 0 };
}

function chuan(d) {
  d = d || {};
  const items = (d.items || []).slice().sort(function (x, y) { return x.id < y.id ? -1 : x.id > y.id ? 1 : 0; });
  const del = Object.keys(d.deleted || {}).sort().map(function (k) { return [k, d.deleted[k]]; });
  const us = Object.keys(d.users || {}).sort().map(function (k) { return [k, d.users[k]]; });
  return JSON.stringify([items, del, d.types || null, d.warnDays || 30, d.qrBase || "", d.su || 0, d.pw || null, d.acc || null, us]);
}

// ---- Lưu trữ: trang ẩn, ô A1 = số phiên bản, A2… = các đoạn JSON ----
function trang_(ten, an) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(ten);
  if (!sh) { sh = ss.insertSheet(ten); if (an) sh.hideSheet(); }
  return sh;
}

function docKho_() {
  const sh = trang_(TRANG_DU_LIEU, true);
  const n = sh.getLastRow();
  if (n < 2) return { rev: Number(sh.getRange(1, 1).getValue()) || 0, data: { items: [], deleted: {} } };
  const v = sh.getRange(1, 1, n, 1).getValues();
  const json = v.slice(1).map(function (r) { return String(r[0]).replace(/^~/, ""); }).join("");
  let data;
  try { data = JSON.parse(json); } catch (err) { data = { items: [], deleted: {} }; }
  return { rev: Number(v[0][0]) || 0, data: data };
}

function ghiKho_(kho) {
  const sh = trang_(TRANG_DU_LIEU, true);
  const json = JSON.stringify(kho.data), CHUNK = 40000, rows = [[kho.rev]];
  for (let i = 0; i < json.length; i += CHUNK) rows.push(["~" + json.slice(i, i + CHUNK)]);
  sh.clearContents();
  sh.getRange(1, 1, rows.length, 1).setValues(rows);
}

// ---- Trang xem (chỉ để xem / in; sửa ở đây KHÔNG được đưa ngược vào app) ----
function themThang_(d, n) {
  const r = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const last = new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate();
  r.setDate(Math.min(d.getDate(), last));
  return r;
}

function ghiTrangXem_(data) {
  const sh = trang_(TRANG_XEM, false);
  const txt = function (s) { s = String(s == null ? "" : s); return /^[=+\-@]/.test(s) ? "'" + s : s; };
  const head = ["Đơn vị", "Loại", "Tên", "Mã số", "Cấp điện áp", "Ngày thí nghiệm", "Chu kỳ (tháng)", "Hạn thí nghiệm lại", "Trạng thái", "Ghi chú"];
  const items = (data.items || []).slice().sort(function (a, b) {
    return String(a.owner || "").localeCompare(String(b.owner || ""), "vi") || String(a.type || "").localeCompare(String(b.type || ""), "vi") ||
      String(a.code || "").localeCompare(String(b.code || ""), "vi", { numeric: true });
  });
  const warn = data.warnDays || CANH_BAO_NGAY;
  const rows = items.map(function (x, i) {
    const p = String(x.date || "").split("-").map(Number);
    const d = p.length === 3 ? new Date(p[0], p[1] - 1, p[2]) : "";
    const due = d ? themThang_(d, Number(x.cycle) || 12) : "";
    const r = i + 2;
    return [txt(x.owner), txt(x.type), txt(x.name), txt(x.code), txt(x.volt), d, Number(x.cycle) || "", due,
      due ? '=IF(H' + r + '<TODAY(),"Quá hạn",IF(H' + r + '-TODAY()<=' + warn + ',"Sắp hết hạn","Còn hạn"))' : "", txt(x.note)];
  });
  sh.clear();
  sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight("bold").setBackground("#e8eef9");
  sh.setFrozenRows(1);
  sh.getRange(1, 1).setNote("Trang này do app tự ghi mỗi lần đồng bộ, chỉ để xem / in. Sửa dữ liệu trong app.");
  if (rows.length) {
    sh.getRange(2, 1, rows.length, head.length).setValues(rows);
    sh.getRange(2, 6, rows.length, 1).setNumberFormat("dd/MM/yyyy");
    sh.getRange(2, 8, rows.length, 1).setNumberFormat("dd/MM/yyyy");
  }
  sh.autoResizeColumns(1, head.length);
}

// ---- Trang "Tra cứu tem" (công bố lên web dạng CSV): chỉ các trường hiện khi quét tem ----
// Máy chưa đăng nhập quét tem gọn sẽ đọc trang này để hiện tên, BBTN, đơn vị. Không có ghi chú, thành viên, mã kết nối.
const TRANG_TEM = "Tra cứu tem";
function ghiTrangTem_(data) {
  const sh = trang_(TRANG_TEM, false);
  const head = ["Mã số", "Loại", "Tên", "Cấp điện áp", "Đơn vị", "BBTN", "Ngày TN", "Chu kỳ"];
  const bb = function (note) { let r = ""; String(note || "").split(/;\s*/).forEach(function (p) { const m = p.match(/^\s*(Số BBTN|Số biên bản)\s*:\s*(.*)$/i); if (m) r = m[2].trim(); }); return r; };
  const rows = (data.items || []).filter(function (x) { return x && x.code; }).map(function (x) {
    return [x.code, x.type || "", x.name || "", x.volt || "", x.owner || "", bb(x.note), x.date || "", String(Number(x.cycle) || 12)].map(String);
  });
  sh.clear();
  const all = [head].concat(rows);
  sh.getRange(1, 1, all.length, head.length).setNumberFormat("@").setValues(all);
}
function capNhatTrangTem() { ghiTrangTem_(docKho_().data); }
