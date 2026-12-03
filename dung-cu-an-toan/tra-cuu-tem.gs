// =====================================================================
//  TRA CỨU TEM CÔNG KHAI cho "Sổ dụng cụ an toàn điện"
//  Dự án Apps Script RIÊNG (không dán vào script đồng bộ). Chỉ trả về
//  các trường in trên kết quả quét tem của ĐÚNG MỘT mã dụng cụ:
//  tên, loại, mã số, BBTN, cấp điện áp, đơn vị, ngày TN, chu kỳ.
//  Không trả danh sách, thành viên, mã kết nối hay ghi chú khác.
//  Triển khai: Ứng dụng web, Thực thi: Tôi, Quyền truy cập: Bất kỳ ai.
//  Dán URL …/exec vào hằng TAG_LOOKUP_URL trong dung-cu-an-toan/index.html.
// =====================================================================

// ID của Google Sheet "Sổ dụng cụ an toàn điện - dữ liệu chung"
// (đoạn giữa /d/ và /edit trong địa chỉ trang tính).
const ID_SHEET = "";
const TRANG_DU_LIEU = "_dong_bo";

function doGet(e) {
  const c = String((e && e.parameter && e.parameter.c) || "").trim().toLowerCase();
  if (!c || c.length > 40) return ra_({ ok: false });
  const it = bang_()[c];
  return ra_(it ? { ok: true, it: it } : { ok: true, it: null });
}

function ra_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// Bảng mã -> thông tin công khai, giữ trong bộ nhớ đệm theo số phiên bản dữ liệu.
function bang_() {
  const sh = SpreadsheetApp.openById(ID_SHEET).getSheetByName(TRANG_DU_LIEU);
  const rev = String(sh.getRange(1, 1).getValue());
  const cache = CacheService.getScriptCache(), key = "tem-" + rev;
  const hit = cache.get(key);
  if (hit) try { return JSON.parse(hit); } catch (err) { }
  const n = sh.getLastRow(), map = {};
  if (n >= 2) {
    const json = sh.getRange(2, 1, n - 1, 1).getValues().map(function (r) { return String(r[0]).replace(/^~/, ""); }).join("");
    let data = {};
    try { data = JSON.parse(json); } catch (err) { }
    (data.items || []).forEach(function (x) {
      if (!x || !x.code) return;
      const o = { c: x.code, t: x.type || "", n: x.name || "", u: x.volt || "", o: x.owner || "", d: x.date || "", k: Number(x.cycle) || 12, b: bbtn_(x.note) };
      Object.keys(o).forEach(function (k) { if (o[k] === "") delete o[k]; });
      map[String(x.code).toLowerCase()] = o;
    });
  }
  const s = JSON.stringify(map);
  if (s.length < 95000) try { cache.put(key, s, 600); } catch (err) { }
  return map;
}

function bbtn_(note) {
  let r = "";
  String(note || "").split(/;\s*/).forEach(function (p) {
    const m = p.match(/^\s*(Số BBTN|Số biên bản)\s*:\s*(.*)$/i);
    if (m) r = m[2].trim();
  });
  return r;
}
