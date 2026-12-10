// ===== Máy chủ Firebase: chung (dự án so-dcat) hoặc riêng của đơn vị (dự án Firebase trên tài khoản Google của đơn vị) =====
// Địa chỉ đồng bộ dạng "fb:<mã đơn vị>.<khoá bí mật>" (máy chủ chung so-dcat)
// hoặc "fb:<mã đơn vị>.<khoá bí mật>@<Project ID>" (máy chủ riêng của đơn vị, dán cùng luật may-chu-chung/firestore.rules).
// Dữ liệu ở donvi/<mã.khoá> (+ các đoạn p/0..n),
// trang tra cứu tem công khai ở tem/<mã> (chỉ mã, loại, tên, cấp điện áp, đơn vị, BBTN, ngày TN, chu kỳ).
// Bản sao y hệt nằm trong dung-cu-an-toan/index.html và muon-tra-dcat/index.html (nguồn: may-chu-chung/fb-dong-bo.js).
const FBS = (() => {
  const DEF = "so-dcat";
  const PJ = /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/;
  const Pof = pj => "projects/" + (pj || DEF) + "/databases/(default)/documents";
  const CH = 250000;   // ký tự mỗi đoạn (≤ 750 KB UTF-8, dưới giới hạn 1 MiB của Firestore)
  const parse = u => {
    const m = /^fb:([a-z0-9][a-z0-9-]{1,39})\.([A-Za-z0-9_-]{24,64})(?:@([a-z][a-z0-9-]{4,28}[a-z0-9]))?$/.exec(String(u || "").trim());
    if(!m) return null;
    const pj = m[3] && m[3] !== DEF ? m[3] : "";
    return {id: m[1] + "." + m[2], ma: m[1], key: m[2], pj, own: !!pj, where: pj ? "máy chủ của đơn vị" : "máy chủ chung"};
  };
  const sv = v => typeof v === "number" ? {integerValue: String(Math.round(v))} : {stringValue: String(v == null ? "" : v)};
  const gv = f => !f ? null : f.integerValue !== undefined ? Number(f.integerValue) : f.stringValue !== undefined ? f.stringValue : null;
  const rnd = n => { const a = new Uint8Array(n); crypto.getRandomValues(a); return Array.from(a, b => "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"[b & 63]).join(""); };
  // Gộp giống hệt mergeData() của Sổ và gopDuLieu() của Apps Script
  function merge(a, b){
    a = a || {}; b = b || {};
    const del = {};
    for(const d of [a.deleted || {}, b.deleted || {}]) for(const id of Object.keys(d)) if(!(del[id] >= d[id])) del[id] = d[id];
    const map = new Map();
    for(const it of [...(a.items || []), ...(b.items || [])]){
      if(!it || !it.id) continue;
      const cur = map.get(it.id);
      if(!cur || (it.u || 0) > (cur.u || 0)) map.set(it.id, it);
    }
    const items = [...map.values()].filter(it => !(del[it.id] >= (it.u || 0)));
    const st = (b.su || 0) > (a.su || 0) ? b : a;
    const users = {};
    for(const m of [a.users || {}, b.users || {}]) for(const id of Object.keys(m)){ const x = m[id]; if(x && (!users[id] || (x.t || 0) > (users[id].t || 0))) users[id] = x; }
    return {items, deleted: del, types: st.types || a.types || b.types || null, warnDays: st.warnDays || 30, qrBase: st.qrBase || "", pw: st.pw || null, acc: st.acc || null, users, su: st.su || 0};
  }
  function canon(d){
    d = d || {};
    const items = (d.items || []).slice().sort((x, y) => x.id < y.id ? -1 : x.id > y.id ? 1 : 0);
    const del = Object.keys(d.deleted || {}).sort().map(k => [k, d.deleted[k]]);
    const us = Object.keys(d.users || {}).sort().map(k => [k, d.users[k]]);
    return JSON.stringify([items, del, d.types || null, d.warnDays || 30, d.qrBase || "", d.su || 0, d.pw || null, d.acc || null, us]);
  }
  async function req(pj, method, path, body){
    let r;
    try { r = await fetch("https://firestore.googleapis.com/v1/" + Pof(pj) + path, {method, cache: "no-store", headers: body ? {"Content-Type": "application/json"} : {}, body: body ? JSON.stringify(body) : undefined}); }
    catch(e){ throw new Error(navigator.onLine === false ? "máy đang không có mạng" : "không kết nối được " + (pj ? "máy chủ của đơn vị" : "máy chủ chung") + " (kiểm tra mạng)"); }
    let j = null; try { j = await r.json(); } catch(e){}
    return {s: r.status, j};
  }
  // Lỗi dễ hiểu. Với máy chủ riêng của đơn vị, phân biệt: sai Project ID, chưa tạo Firestore, chưa dán luật.
  function fail(r, pj){
    const er = (r.j && (Array.isArray(r.j) ? r.j[0] && r.j[0].error : r.j.error)) || {};
    const code = er.status || "", txt = String(er.message || ""), w = pj ? "máy chủ của đơn vị" : "máy chủ chung";
    let m = r.s === 429 || code === "RESOURCE_EXHAUSTED" ? w + " đã hết lượt miễn phí hôm nay, ngày mai tự chạy lại"
      : code === "PERMISSION_DENIED" ? w + " từ chối (mã kết nối không đúng)" : w + " báo lỗi " + (code || r.s);
    let kind = "";
    if(pj){
      if(code === "PERMISSION_DENIED" && /on the service|has not been used|is disabled|does not exist|not found/i.test(txt)){ kind = "project"; m = "không tìm thấy dự án Firebase \"" + pj + "\" hoặc dự án chưa bật Firestore (kiểm tra lại Project ID)"; }
      else if(code === "PERMISSION_DENIED"){ kind = "rules"; m = "máy chủ của đơn vị từ chối: chưa dán luật Firestore (bước Rules) hoặc mã kết nối không đúng"; }
      else if(code === "NOT_FOUND" && /database/i.test(txt) && !/document/i.test(txt)){ kind = "db"; m = "dự án \"" + pj + "\" chưa tạo Firestore Database"; }
      else if(code === "FAILED_PRECONDITION" && /datastore mode|database/i.test(txt)){ kind = "db"; m = "dự án \"" + pj + "\" chưa có Firestore Database đúng loại (chọn Firestore Native, Standard)"; }
    }
    const e = new Error(m);
    e.code = kind === "db" ? "NO_DB" : code; e.kind = kind; return e;
  }
  const missing = r => r.s === 404 && !/database/i.test(String(((r.j || {}).error || {}).message || "").replace(/projects\/[^"]*/g, ""));
  async function head(c){
    const id = c.id, pj = c.pj;
    const r = await req(pj, "GET", "/donvi/" + id);
    if(missing(r)) return null;
    if(r.s !== 200) throw fail(r, pj);
    const f = r.j.fields || {};
    return {rev: gv(f.rev) || 0, n: gv(f.n) || 0, ten: gv(f.ten) || "", ut: r.j.updateTime};
  }
  async function body(c, n){
    if(!n) return {items: [], deleted: {}};
    const id = c.id, pj = c.pj;
    const docs = Array.from({length: n}, (_, i) => Pof(pj) + "/donvi/" + id + "/p/" + i);
    const r = await req(pj, "POST", ":batchGet", {documents: docs});
    if(r.s !== 200 || !Array.isArray(r.j)) throw fail(r, pj);
    const parts = new Array(n).fill(null);
    r.j.forEach(x => { if(x.found){ const i = docs.indexOf(x.found.name); if(i >= 0) parts[i] = gv((x.found.fields || {}).s); } });
    if(parts.some(p => p == null)) throw Object.assign(new Error("dữ liệu chung đang được ghi"), {code: "ABORTED"});
    try { return JSON.parse(parts.join("")); } catch(e){ throw Object.assign(new Error("dữ liệu chung đang được ghi"), {code: "ABORTED"}); }
  }
  // Trang tra cứu tem công khai (cùng cột với trang "Tra cứu tem" của Google Sheet)
  function tagCsv(d){
    const q = s => { s = String(s == null ? "" : s); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const bb = note => { let r = ""; String(note || "").split(/;\s*/).forEach(p => { const m = p.match(/^\s*(Số BBTN|Số biên bản)\s*:\s*(.*)$/i); if(m) r = m[2].trim(); }); return r; };
    const rows = [["Mã số", "Loại", "Tên", "Cấp điện áp", "Đơn vị", "BBTN", "Ngày TN", "Chu kỳ"]];
    for(const x of d.items || []) if(x && x.code) rows.push([x.code, x.type || "", x.name || "", x.volt || "", x.owner || "", bb(x.note), x.date || "", String(Number(x.cycle) || 12)]);
    return rows.map(r => r.map(q).join(",")).join("\n");
  }
  async function write(c, h, data, ten, tem){
    const json = JSON.stringify(data), parts = [];
    for(let i = 0; i < json.length; i += CH) parts.push(json.slice(i, i + CH));
    if(parts.length > 40) throw new Error("dữ liệu quá lớn cho " + c.where);
    const P = Pof(c.pj);
    const rev = (h ? h.rev : 0) + 1, t = rnd(12), nm = ten || (h && h.ten) || "";
    const w = parts.map((s, i) => ({update: {name: P + "/donvi/" + c.id + "/p/" + i, fields: {s: sv(s)}}}));
    w.push({update: {name: P + "/donvi/" + c.id, fields: {rev: sv(rev), n: sv(parts.length), ten: sv(nm), ma: sv(c.ma), t: sv(Date.now())}},
      currentDocument: h ? {updateTime: h.ut} : {exists: false}});
    if(tem){
      w.push({update: {name: P + "/temw/" + c.ma, fields: {w: sv(c.key), t: sv(t)}}});
      w.push({update: {name: P + "/tem/" + c.ma, fields: {csv: sv(tagCsv(data)), t: sv(t), ten: sv(nm)}}});
    }
    const r = await req(c.pj, "POST", ":commit", {writes: w});
    if(r.s === 200) return rev;
    throw fail(r, c.pj);
  }
  // Như một lần gọi Apps Script: send = null -> chỉ đọc (same nếu rev chưa đổi); send = dữ liệu -> gộp rồi ghi.
  async function call(url, send, rev){
    const c = parse(url); if(!c) throw new Error("mã kết nối máy chủ Firebase không đúng");
    let tem = true;
    for(let n = 0; n < 6; n++){
      try {
        const h = await head(c);
        if(!send){
          if(h && rev && h.rev === rev) return {ok: true, rev, same: true, ten: h.ten};
          return {ok: true, rev: h ? h.rev : 0, data: h ? await body(c, h.n) : {items: [], deleted: {}}, ten: h ? h.ten : ""};
        }
        const cur = h ? await body(c, h.n) : {items: [], deleted: {}};
        const m = merge(cur, send);
        if(h && canon(m) === canon(cur)) return {ok: true, rev: h.rev, data: cur, ten: h.ten};
        return {ok: true, rev: await write(c, h, m, "", tem), data: m, ten: h ? h.ten : ""};
      } catch(e){
        if(e.code === "PERMISSION_DENIED" && tem){ tem = false; continue; }   // mã đơn vị trên tem do kho khác giữ: vẫn lưu dữ liệu
        if(["FAILED_PRECONDITION", "ABORTED", "ALREADY_EXISTS", "NOT_FOUND"].includes(e.code) && n < 5){ await new Promise(r => setTimeout(r, 400 + Math.random() * 800)); continue; }
        throw e;
      }
    }
    throw new Error("nhiều máy đang ghi cùng lúc, thử lại sau");
  }
  // Kiểm tra máy chủ riêng của đơn vị (Project ID) đã sẵn sàng: có dự án, có Firestore, đã dán luật.
  // Trả về "" nếu được, hoặc câu báo lỗi dễ hiểu.
  async function check(pj){
    pj = String(pj || "").trim().toLowerCase();
    if(!PJ.test(pj)) return "Project ID gồm 6–30 ký tự: chữ thường không dấu, số, dấu gạch ngang (VD: so-dcat-dienluc-abc).";
    try {
      const r = await req(pj, "GET", "/tem/zz-kiem-tra");
      if(missing(r) || r.s === 200) return "";
      return fail(r, pj).message;
    } catch(e){ return e.message; }
  }
  // Đăng ký đơn vị mới: giữ mã đơn vị, tạo kho trống. pj = Project ID Firebase riêng của đơn vị ("" = máy chủ chung).
  // Trả về địa chỉ đồng bộ "fb:…" (thêm "@<Project ID>" khi dùng máy chủ riêng).
  async function register(ma, ten, pj){
    ma = String(ma || "").trim().toLowerCase();
    pj = String(pj || "").trim().toLowerCase();
    if(!/^[a-z0-9][a-z0-9-]{1,39}$/.test(ma)) throw new Error("Mã đơn vị chỉ gồm chữ thường không dấu, số, dấu gạch ngang (2–40 ký tự).");
    if(pj && !PJ.test(pj)) throw new Error("Project ID không đúng (6–30 ký tự: chữ thường không dấu, số, dấu gạch ngang).");
    const url = "fb:" + ma + "." + rnd(32) + (pj && pj !== DEF ? "@" + pj : "");
    const c = parse(url);
    try { await write(c, null, {items: [], deleted: {}}, ten, true); }
    catch(e){
      if(e.kind === "rules" && !(await check(c.pj))) e.kind = "";   // luật đã dán: bị từ chối vì mã đơn vị đã có kho khác giữ
      if(e.kind) throw new Error(e.message.charAt(0).toUpperCase() + e.message.slice(1) + ".");
      if(e.code === "PERMISSION_DENIED" || e.code === "ALREADY_EXISTS" || e.code === "FAILED_PRECONDITION") throw new Error("Mã đơn vị \"" + ma + "\" đã có đơn vị khác dùng" + (c.own ? " trên máy chủ này" : "") + ". Chọn mã khác.");
      throw e;
    }
    return url;
  }
  // Tra cứu tem công khai theo mã đơn vị (+ Project ID nếu máy chủ riêng) -> chuỗi CSV ("" nếu chưa có)
  async function tem(ma, pj){
    if(!/^[a-z0-9][a-z0-9-]{1,39}$/.test(String(ma || ""))) return "";
    pj = PJ.test(String(pj || "")) && pj !== DEF ? pj : "";
    const r = await req(pj, "GET", "/tem/" + ma);
    if(missing(r)) return "";
    if(r.s !== 200) throw fail(r, pj);
    return gv((r.j.fields || {}).csv) || "";
  }
  return {parse, call, register, check, tem, merge, canon, PJ};
})();
