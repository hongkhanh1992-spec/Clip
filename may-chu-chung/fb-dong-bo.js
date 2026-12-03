// ===== Máy chủ chung Firebase (dự án so-dcat) cho đơn vị không có Google Sheet riêng =====
// Địa chỉ đồng bộ dạng "fb:<mã đơn vị>.<khoá bí mật>". Dữ liệu ở donvi/<mã.khoá> (+ các đoạn p/0..n),
// trang tra cứu tem công khai ở tem/<mã> (chỉ mã, loại, tên, cấp điện áp, đơn vị, BBTN, ngày TN, chu kỳ).
// Bản sao y hệt nằm trong dung-cu-an-toan/index.html và muon-tra-dcat/index.html (nguồn: may-chu-chung/fb-dong-bo.js).
const FBS = (() => {
  const P = "projects/so-dcat/databases/(default)/documents";
  const API = "https://firestore.googleapis.com/v1/" + P;
  const CH = 250000;   // ký tự mỗi đoạn (≤ 750 KB UTF-8, dưới giới hạn 1 MiB của Firestore)
  const parse = u => { const m = /^fb:([a-z0-9][a-z0-9-]{1,39})\.([A-Za-z0-9_-]{24,64})$/.exec(String(u || "").trim()); return m ? {id: m[1] + "." + m[2], ma: m[1], key: m[2]} : null; };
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
  async function req(method, path, body){
    let r;
    try { r = await fetch(API + path, {method, cache: "no-store", headers: body ? {"Content-Type": "application/json"} : {}, body: body ? JSON.stringify(body) : undefined}); }
    catch(e){ throw new Error(navigator.onLine === false ? "máy đang không có mạng" : "không kết nối được máy chủ chung (kiểm tra mạng)"); }
    let j = null; try { j = await r.json(); } catch(e){}
    return {s: r.status, j};
  }
  function fail(r){
    const er = (r.j && (Array.isArray(r.j) ? r.j[0] && r.j[0].error : r.j.error)) || {};
    const code = er.status || "";
    const e = new Error(r.s === 429 || code === "RESOURCE_EXHAUSTED" ? "máy chủ chung đã hết lượt miễn phí hôm nay, ngày mai tự chạy lại"
      : code === "PERMISSION_DENIED" ? "máy chủ chung từ chối (mã kết nối không đúng)" : "máy chủ chung báo lỗi " + (code || r.s));
    e.code = code; return e;
  }
  async function head(id){
    const r = await req("GET", "/donvi/" + id);
    if(r.s === 404) return null;
    if(r.s !== 200) throw fail(r);
    const f = r.j.fields || {};
    return {rev: gv(f.rev) || 0, n: gv(f.n) || 0, ten: gv(f.ten) || "", ut: r.j.updateTime};
  }
  async function body(id, n){
    if(!n) return {items: [], deleted: {}};
    const docs = Array.from({length: n}, (_, i) => P + "/donvi/" + id + "/p/" + i);
    const r = await req("POST", ":batchGet", {documents: docs});
    if(r.s !== 200 || !Array.isArray(r.j)) throw fail(r);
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
    if(parts.length > 40) throw new Error("dữ liệu quá lớn cho máy chủ chung");
    const rev = (h ? h.rev : 0) + 1, t = rnd(12), nm = ten || (h && h.ten) || "";
    const w = parts.map((s, i) => ({update: {name: P + "/donvi/" + c.id + "/p/" + i, fields: {s: sv(s)}}}));
    w.push({update: {name: P + "/donvi/" + c.id, fields: {rev: sv(rev), n: sv(parts.length), ten: sv(nm), ma: sv(c.ma), t: sv(Date.now())}},
      currentDocument: h ? {updateTime: h.ut} : {exists: false}});
    if(tem){
      w.push({update: {name: P + "/temw/" + c.ma, fields: {w: sv(c.key), t: sv(t)}}});
      w.push({update: {name: P + "/tem/" + c.ma, fields: {csv: sv(tagCsv(data)), t: sv(t), ten: sv(nm)}}});
    }
    const r = await req("POST", ":commit", {writes: w});
    if(r.s === 200) return rev;
    throw fail(r);
  }
  // Như một lần gọi Apps Script: send = null -> chỉ đọc (same nếu rev chưa đổi); send = dữ liệu -> gộp rồi ghi.
  async function call(url, send, rev){
    const c = parse(url); if(!c) throw new Error("mã kết nối máy chủ chung không đúng");
    let tem = true;
    for(let n = 0; n < 6; n++){
      try {
        const h = await head(c.id);
        if(!send){
          if(h && rev && h.rev === rev) return {ok: true, rev, same: true, ten: h.ten};
          return {ok: true, rev: h ? h.rev : 0, data: h ? await body(c.id, h.n) : {items: [], deleted: {}}, ten: h ? h.ten : ""};
        }
        const cur = h ? await body(c.id, h.n) : {items: [], deleted: {}};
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
  // Đăng ký đơn vị mới: giữ mã đơn vị, tạo kho trống. Trả về địa chỉ đồng bộ "fb:…".
  async function register(ma, ten){
    ma = String(ma || "").trim().toLowerCase();
    if(!/^[a-z0-9][a-z0-9-]{1,39}$/.test(ma)) throw new Error("Mã đơn vị chỉ gồm chữ thường không dấu, số, dấu gạch ngang (2–40 ký tự).");
    const c = parse("fb:" + ma + "." + rnd(32));
    try { await write(c, null, {items: [], deleted: {}}, ten, true); }
    catch(e){ if(e.code === "PERMISSION_DENIED" || e.code === "ALREADY_EXISTS" || e.code === "FAILED_PRECONDITION") throw new Error("Mã đơn vị \"" + ma + "\" đã có đơn vị khác dùng. Chọn mã khác."); throw e; }
    return "fb:" + c.id;
  }
  // Tra cứu tem công khai theo mã đơn vị -> chuỗi CSV ("" nếu chưa có)
  async function tem(ma){
    if(!/^[a-z0-9][a-z0-9-]{1,39}$/.test(String(ma || ""))) return "";
    const r = await req("GET", "/tem/" + ma);
    if(r.s === 404) return "";
    if(r.s !== 200) throw fail(r);
    return gv((r.j.fields || {}).csv) || "";
  }
  return {parse, call, register, tem, merge, canon};
})();
