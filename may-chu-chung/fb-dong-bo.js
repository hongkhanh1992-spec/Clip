// ===== Máy chủ Firebase: chung (dự án so-dcat) hoặc riêng của đơn vị (dự án Firebase trên tài khoản Google của đơn vị) =====
// Địa chỉ đồng bộ dạng "fb:<mã đơn vị>.<khoá bí mật>" (máy chủ chung so-dcat)
// hoặc "fb:<mã đơn vị>.<khoá bí mật>@<Project ID>" (máy chủ riêng của đơn vị, dán cùng luật may-chu-chung/firestore.rules).
// Dữ liệu ở donvi/<mã.khoá> (+ các đoạn p/0..n),
// trang tra cứu tem công khai ở tem/<mã> (chỉ mã, loại, tên, cấp điện áp, đơn vị, BBTN, ngày TN, chu kỳ).
// Khoá xem / khoá sửa (2026-12): kho đã "bảo vệ" (đầu kho k=1) chỉ ghi được phần chính khi có khoá sửa W
// (ghi/<mã.khoá> = {w: W}, không ai đọc được; mỗi lần ghi đổi t và đầu kho mang g = t mới). Người chỉ có địa chỉ
// (khoá xem) ghi được bản ghi mượn trả / đăng ký (users) vào donvi/<mã.khoá>/v/<id>, đếm thay đổi ở c/n.
// W nằm trong pw của sổ, mã hoá bằng tài khoản + mật khẩu admin (pw.v = 2, pw.h = sha256("wk|" + W)).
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
    return {rev: gv(f.rev) || 0, n: gv(f.n) || 0, ten: gv(f.ten) || "", ut: r.j.updateTime, k: gv(f.k) || 0, g: gv(f.g) || ""};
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
  // Kho bảo vệ: số lần người xem ghi (c/n) và các bản ghi users của người xem (v/<id>)
  async function vcount(c){
    const r = await req(c.pj, "GET", "/donvi/" + c.id + "/c/n");
    if(missing(r)) return 0;
    if(r.s !== 200) throw fail(r, c.pj);
    return gv((r.j.fields || {}).n) || 0;
  }
  async function vlist(c){
    const out = [];
    let tok = "";
    for(let k = 0; k < 20; k++){
      const r = await req(c.pj, "GET", "/donvi/" + c.id + "/v?pageSize=300" + (tok ? "&pageToken=" + encodeURIComponent(tok) : ""));
      if(missing(r)) break;
      if(r.s !== 200) throw fail(r, c.pj);
      for(const d of r.j.documents || []){
        let x = null; try { x = JSON.parse(gv((d.fields || {}).s) || "null"); } catch(e){}
        out.push({name: d.name, id: d.name.split("/").pop(), ut: d.updateTime, x});
      }
      tok = r.j.nextPageToken || ""; if(!tok) break;
    }
    return out;
  }
  // Gộp bản ghi người xem vào dữ liệu: mới hơn (t) thắng; dấu thu hồi (x) admin đặt trong kho chính thì giữ.
  function withV(d, vs){
    const users = {...(d.users || {})};
    for(const v of vs){
      const x = v.x; if(!x || typeof x !== "object") continue;
      const cur = users[v.id];
      if(!cur || (x.t || 0) > (cur.t || 0)) users[v.id] = cur && cur.x && !x.x ? {...x, x: cur.x} : x;
    }
    return {...d, users};
  }
  // Mã hoá khoá sửa W bằng tài khoản + mật khẩu admin -> pw v2 để lưu trong sổ
  const b64e = a => btoa(String.fromCharCode(...a)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const b64d = s => Uint8Array.from(atob(String(s).replace(/-/g, "+").replace(/_/g, "/")), ch => ch.charCodeAt(0));
  async function pk(u, p, salt, n, use){
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(String(u || "").trim().toLowerCase() + "\n" + p), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({name: "PBKDF2", hash: "SHA-256", salt, iterations: n}, base, {name: "AES-GCM", length: 256}, false, [use]);
  }
  async function wkHash(w){ return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("wk|" + w))), b => b.toString(16).padStart(2, "0")).join(""); }
  async function sealPw(u, p, w, s){
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), n = 310000;
    const ct = new Uint8Array(await crypto.subtle.encrypt({name: "AES-GCM", iv}, await pk(u, p, salt, n, "encrypt"), new TextEncoder().encode(JSON.stringify({w}))));
    const o = {v: 2, s: s || rnd(12), n, ks: b64e(salt), iv: b64e(iv), c: b64e(ct), h: await wkHash(w)};
    u = String(u || "").trim(); if(u) o.u = u;
    return o;
  }
  async function openPw(pw, u, p){
    if(!pw || pw.v !== 2) return null;
    if(pw.u && String(pw.u).trim().toLowerCase() !== String(u || "").trim().toLowerCase()) return null;
    try {
      const d = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name: "AES-GCM", iv: b64d(pw.iv)}, await pk(pw.u || u, p, b64d(pw.ks), pw.n, "decrypt"), b64d(pw.c))));
      return d && typeof d.w === "string" && await wkHash(d.w) === pw.h ? d.w : null;
    } catch(e){ return null; }
  }
  // Trang tra cứu tem công khai (cùng cột với trang "Tra cứu tem" của Google Sheet)
  function tagCsv(d){
    const q = s => { s = String(s == null ? "" : s); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const bb = note => { let r = ""; String(note || "").split(/;\s*/).forEach(p => { const m = p.match(/^\s*(Số BBTN|Số biên bản)\s*:\s*(.*)$/i); if(m) r = m[2].trim(); }); return r; };
    const rows = [["Mã số", "Loại", "Tên", "Cấp điện áp", "Đơn vị", "BBTN", "Ngày TN", "Chu kỳ"]];
    for(const x of d.items || []) if(x && x.code) rows.push([x.code, x.type || "", x.name || "", x.volt || "", x.owner || "", bb(x.note), x.date || "", String(Number(x.cycle) || 12)]);
    return rows.map(r => r.map(q).join(",")).join("\n");
  }
  async function write(c, h, data, ten, tem, wk, vs, protect){
    const json = JSON.stringify(data), parts = [];
    for(let i = 0; i < json.length; i += CH) parts.push(json.slice(i, i + CH));
    if(parts.length > 40) throw new Error("dữ liệu quá lớn cho " + c.where);
    const P = Pof(c.pj);
    const rev = (h ? h.rev : 0) + 1, t = rnd(12), nm = ten || (h && h.ten) || "";
    const prot = !!wk && (protect || !!(h && h.k)), g = rnd(16);
    const w = parts.map((s, i) => ({update: {name: P + "/donvi/" + c.id + "/p/" + i, fields: {s: sv(s)}}}));
    const hf = {rev: sv(rev), n: sv(parts.length), ten: sv(nm), ma: sv(c.ma), t: sv(Date.now())};
    if(prot){
      hf.k = sv(1); hf.g = sv(g);
      // Khoá sửa: tạo mới (lần bảo vệ đầu) hoặc chứng minh biết W (giữ nguyên w, đổi t)
      w.unshift({update: {name: P + "/ghi/" + c.id, fields: {w: sv(wk), t: sv(g)}}, currentDocument: {exists: !protect}});
      // Bản ghi người xem đã gộp vào kho chính: xoá (nếu vừa bị sửa thì cả lần ghi thất bại, đọc lại)
      for(const v of (vs || []).slice(0, 400)) w.push({delete: v.name, currentDocument: {updateTime: v.ut}});
    }
    w.push({update: {name: P + "/donvi/" + c.id, fields: hf}, currentDocument: h ? {updateTime: h.ut} : {exists: false}});
    if(tem){
      // Kho bảo vệ: giữ chỗ tem bằng khoá sửa (temx); kho cũ: bằng khoá kho (temw)
      w.push(prot ? {update: {name: P + "/temx/" + c.ma, fields: {w: sv(wk), t: sv(t)}}} : {update: {name: P + "/temw/" + c.ma, fields: {w: sv(c.key), t: sv(t)}}});
      w.push({update: {name: P + "/tem/" + c.ma, fields: {csv: sv(tagCsv(data)), t: sv(t), ten: sv(nm)}}});
    }
    const r = await req(c.pj, "POST", ":commit", {writes: w});
    if(r.s === 200) return rev;
    throw fail(r, c.pj);
  }
  // Người chỉ có khoá xem ghi vào kho bảo vệ: chỉ các bản ghi users mới hơn (mượn trả, đăng ký)
  async function writeV(c, cur, send){
    const P = Pof(c.pj), w = [], got = {};
    for(const [id, x] of Object.entries((send && send.users) || {})){
      if(!x || typeof x !== "object" || !/^[A-Za-z0-9_-]{1,64}$/.test(id)) continue;
      const o = (cur.users || {})[id];
      if(o && (x.t || 0) <= (o.t || 0)) continue;
      w.push({update: {name: P + "/donvi/" + c.id + "/v/" + id, fields: {s: sv(JSON.stringify(x)), t: sv(Number(x.t) || Date.now())}}});
      got[id] = x;
      if(w.length >= 400) break;
    }
    if(!w.length) return null;
    w.push({transform: {document: P + "/donvi/" + c.id + "/c/n", fieldTransforms: [{fieldPath: "n", increment: {integerValue: "1"}}]}});
    const r = await req(c.pj, "POST", ":commit", {writes: w});
    if(r.s !== 200) throw fail(r, c.pj);
    return got;
  }
  // Như một lần gọi Apps Script: send = null -> chỉ đọc (same nếu rev chưa đổi); send = dữ liệu -> gộp rồi ghi.
  // wk = khoá sửa (admin đã đăng nhập) hoặc "". protect = true: chuyển kho cũ sang kho bảo vệ bằng khoá wk mới.
  // Trả thêm prot (kho đã bảo vệ) và ro (máy này chỉ ghi được phần mượn trả / đăng ký).
  async function call(url, send, rev, wk, protect){
    const c = parse(url); if(!c) throw new Error("mã kết nối máy chủ Firebase không đúng");
    wk = typeof wk === "string" && wk.length >= 24 ? wk : "";
    let tem = true;
    for(let n = 0; n < 6; n++){
      try {
        const h = await head(c);
        const prot = !!(h && h.k), cn = prot ? await vcount(c) : 0, R = h ? h.rev * 1000000 + cn : 0;
        const ro = prot && !wk;
        if(!send || (ro && !(send.users && Object.keys(send.users).length))){
          if(h && rev && R === rev) return {ok: true, rev, same: true, ten: h.ten, prot, ro};
          const d = h ? await body(c, h.n) : {items: [], deleted: {}};
          return {ok: true, rev: R, data: prot ? withV(d, await vlist(c)) : d, ten: h ? h.ten : "", prot, ro};
        }
        let cur = h ? await body(c, h.n) : {items: [], deleted: {}}, vs = [];
        if(prot){ vs = await vlist(c); cur = withV(cur, vs); }
        if(ro){
          const got = await writeV(c, cur, send);
          const d = got ? withV(cur, Object.entries(got).map(([id, x]) => ({id, x}))) : cur;
          return {ok: true, rev: got ? 0 : R, data: d, ten: h.ten, prot, ro};
        }
        if(protect && prot) throw Object.assign(new Error("kho đã được bảo vệ"), {code: "PROTECTED"});
        if(protect && !h) throw new Error("kho chưa có dữ liệu");
        const m = merge(cur, send);
        if(h && !protect && !vs.length && canon(m) === canon(cur)) return {ok: true, rev: R, data: cur, ten: h.ten, prot, ro};
        const nr = await write(c, h, m, "", tem, wk, vs, protect);
        return {ok: true, rev: nr * 1000000 + cn, data: m, ten: h ? h.ten : "", prot: prot || !!protect, ro: false};
      } catch(e){
        if(protect && ["FAILED_PRECONDITION", "ALREADY_EXISTS"].includes(e.code) && n >= 1) throw Object.assign(new Error("không bảo vệ được kho: khoá sửa đã có"), {code: "PROTECTED"});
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
  async function register(ma, ten, pj, wk){
    ma = String(ma || "").trim().toLowerCase();
    pj = String(pj || "").trim().toLowerCase();
    if(!/^[a-z0-9][a-z0-9-]{1,39}$/.test(ma)) throw new Error("Mã đơn vị chỉ gồm chữ thường không dấu, số, dấu gạch ngang (2–40 ký tự).");
    if(pj && !PJ.test(pj)) throw new Error("Project ID không đúng (6–30 ký tự: chữ thường không dấu, số, dấu gạch ngang).");
    const url = "fb:" + ma + "." + rnd(32) + (pj && pj !== DEF ? "@" + pj : "");
    const c = parse(url);
    try { await write(c, null, {items: [], deleted: {}}, ten, true, wk || "", [], !!wk); }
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
  return {parse, call, register, check, tem, merge, canon, PJ, sealPw, openPw, wkHash, rnd};
})();
