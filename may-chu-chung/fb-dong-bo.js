// ===== Máy chủ chung Firebase: đăng nhập thật (Firebase Authentication) + Firestore (REST, không cần thư viện) =====
// Nguồn: may-chu-chung/fb-dong-bo.js. Bản sao y hệt nằm trong dung-cu-an-toan/index.html và muon-tra-dcat/index.html
// (chạy: python3 may-chu-chung/chep-fb.py để chép lại vào hai trang sau khi sửa file này). Luật: may-chu-chung/firestore.rules.
//
// Cấu hình Firebase (một chỗ): window.DCAT_FB = {projectId, apiKey, authDomain, appId} lấy từ config.js (cạnh index.html),
// nếu không có thì lấy ở localStorage "<tiền tố>-fb" (dán ở màn hình cài đặt; tiền tố mặc định "dcat"). Thử nghiệm với Firebase Emulator: thêm
// emuAuth: "http://127.0.0.1:9099", emuFs: "http://127.0.0.1:8080".
// Địa chỉ đồng bộ dạng "fb2:<mã đơn vị>" (không còn khoá bí mật). Địa chỉ kiểu cũ "fb:<mã>.<khoá>" được hiểu là
// cùng mã đơn vị trên máy chủ mới (để chuyển dữ liệu), khoá cũ không còn tác dụng.
const FBS = (() => {
  // Bản trắng dùng khoá lưu riêng (window.DCAT_PREFIX = "dcatw" đặt trước mô-đun) để không lẫn với bản chính khi cùng địa chỉ web.
  const PFX = (typeof window !== "undefined" && window.DCAT_PREFIX) || "dcat";
  const AUTH_KEY = PFX + "-fbauth", CFG_KEY = PFX + "-fb";
  const CH = 250000;   // ký tự mỗi đoạn (≤ 750 KB UTF-8, dưới giới hạn 1 MiB của Firestore)
  const MA_RE = /^[a-z0-9][a-z0-9-]{1,39}$/;
  const ls = {
    get(k){ try { return JSON.parse(localStorage.getItem(k)); } catch(e){ return null; } },
    set(k, v){ try { if(v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch(e){} }
  };
  // ---------- Cấu hình ----------
  function cfg(){
    const w = typeof window !== "undefined" ? window.DCAT_FB : null;
    if(w && w.projectId && w.apiKey) return w;
    const c = ls.get(CFG_KEY);
    return c && c.projectId && c.apiKey ? c : null;
  }
  // Nhận đoạn "const firebaseConfig = { apiKey: "...", ... }" dán từ Firebase console (hoặc JSON)
  function readCfg(text){
    const o = {};
    for(const k of ["apiKey", "authDomain", "projectId", "appId", "emuAuth", "emuFs"]){
      const m = new RegExp("[\"']?" + k + "[\"']?\\s*:\\s*[\"']([^\"']+)[\"']").exec(String(text || ""));
      if(m) o[k] = m[1].trim();
    }
    return o.projectId && o.apiKey ? o : null;
  }
  function saveCfg(c){ ls.set(CFG_KEY, c ? {projectId: c.projectId, apiKey: c.apiKey, authDomain: c.authDomain || "", appId: c.appId || "", ...(c.emuAuth ? {emuAuth: c.emuAuth, emuFs: c.emuFs} : {})} : null); }
  function need(){ const c = cfg(); if(!c) throw Object.assign(new Error("chưa có cấu hình máy chủ Firebase"), {code: "NO_CONFIG"}); return c; }
  const docs = c => (c.emuFs ? c.emuFs.replace(/\/$/, "") + "/v1/" : "https://firestore.googleapis.com/v1/") + "projects/" + c.projectId + "/databases/(default)/documents";
  const P = () => "projects/" + need().projectId + "/databases/(default)/documents";
  const gapi = (c, host) => c.emuAuth ? c.emuAuth.replace(/\/$/, "") + "/" + host : "https://" + host;

  // ---------- Đăng nhập ----------
  function sess(){ const s = ls.get(AUTH_KEY), c = cfg(); return s && c && s.p === c.projectId && s.uid ? s : null; }
  function user(){ const s = sess(); return s ? {uid: s.uid, email: s.email || "", anon: !!s.anon} : null; }
  function keep(j, anon){
    const s = {p: need().projectId, uid: j.localId || j.user_id, email: j.email || "", anon: !!anon,
      rt: j.refreshToken || j.refresh_token, it: j.idToken || j.id_token, exp: Date.now() + (Number(j.expiresIn || j.expires_in) || 3600) * 1000 - 120000};
    ls.set(AUTH_KEY, s); role = null; return user();
  }
  const AUTH_ERR = {
    EMAIL_NOT_FOUND: "sai email hoặc mật khẩu", INVALID_PASSWORD: "sai email hoặc mật khẩu", INVALID_LOGIN_CREDENTIALS: "sai email hoặc mật khẩu",
    INVALID_EMAIL: "email không đúng dạng", MISSING_PASSWORD: "chưa nhập mật khẩu", USER_DISABLED: "tài khoản đã bị khoá",
    TOO_MANY_ATTEMPTS_TRY_LATER: "nhập sai quá nhiều lần, thử lại sau ít phút",
    OPERATION_NOT_ALLOWED: "máy chủ chưa bật kiểu đăng nhập này (Firebase console → Authentication → Sign-in method)",
    ADMIN_ONLY_OPERATION: "máy chủ chưa bật đăng nhập ẩn danh (Firebase console → Authentication → Sign-in method → Anonymous)",
    TOKEN_EXPIRED: "phiên đăng nhập đã hết hạn, hãy đăng nhập lại", USER_NOT_FOUND: "tài khoản không còn trên máy chủ, hãy đăng nhập lại",
    INVALID_REFRESH_TOKEN: "phiên đăng nhập đã hết hạn, hãy đăng nhập lại"
  };
  async function authPost(url, body, form){
    let r, j = null;
    try {
      r = await fetch(url, {method: "POST", cache: "no-store",
        headers: {"Content-Type": form ? "application/x-www-form-urlencoded" : "application/json"},
        body: form ? new URLSearchParams(body).toString() : JSON.stringify(body)});
    } catch(e){ throw new Error(typeof navigator !== "undefined" && navigator.onLine === false ? "máy đang không có mạng" : "không kết nối được máy chủ đăng nhập (kiểm tra mạng)"); }
    try { j = await r.json(); } catch(e){}
    if(r.ok && j) return j;
    const msg = String((j && j.error && j.error.message) || r.status), code = msg.split(/[ :]/)[0];
    const e = new Error(AUTH_ERR[code] || (/API key|API_KEY/i.test(msg) ? "cấu hình Firebase (apiKey) không đúng" : "máy chủ đăng nhập báo lỗi " + msg));
    e.code = code; throw e;
  }
  async function signIn(email, pw){
    const c = need();
    return keep(await authPost(gapi(c, "identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=") + encodeURIComponent(c.apiKey),
      {email: String(email || "").trim(), password: String(pw || ""), returnSecureToken: true}), false);
  }
  async function signInAnon(){
    const c = need();
    return keep(await authPost(gapi(c, "identitytoolkit.googleapis.com/v1/accounts:signUp?key=") + encodeURIComponent(c.apiKey), {returnSecureToken: true}), true);
  }
  // Chỉ dùng để thử nghiệm / người chủ tạo tài khoản quản lý đầu tiên trên dự án riêng
  async function signUp(email, pw){
    const c = need();
    return keep(await authPost(gapi(c, "identitytoolkit.googleapis.com/v1/accounts:signUp?key=") + encodeURIComponent(c.apiKey),
      {email: String(email || "").trim(), password: String(pw || ""), returnSecureToken: true}), false);
  }
  function signOut(){ ls.set(AUTH_KEY, null); role = null; }
  async function token(){
    const s = sess(); if(!s) return null;
    if(Date.now() < s.exp && s.it) return s.it;
    const c = need();
    try {
      const j = await authPost(gapi(c, "securetoken.googleapis.com/v1/token?key=") + encodeURIComponent(c.apiKey), {grant_type: "refresh_token", refresh_token: s.rt}, true);
      keep({...j, email: s.email}, s.anon);
      return j.id_token;
    } catch(e){
      if(["TOKEN_EXPIRED", "USER_NOT_FOUND", "USER_DISABLED", "INVALID_REFRESH_TOKEN", "INVALID_GRANT_TYPE", "MISSING_REFRESH_TOKEN"].includes(e.code)){ signOut(); e.code = "UNAUTHENTICATED"; }
      throw e;
    }
  }

  // ---------- Firestore REST ----------
  const sv = v => typeof v === "number" ? {integerValue: String(Math.round(v))} : {stringValue: String(v == null ? "" : v)};
  const gv = f => !f ? null : f.integerValue !== undefined ? Number(f.integerValue) : f.stringValue !== undefined ? f.stringValue : null;
  const flds = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => [k, sv(v)]));
  const obj = d => Object.fromEntries(Object.entries((d && d.fields) || {}).map(([k, f]) => [k, gv(f)]));
  const rnd = n => { const a = new Uint8Array(n); crypto.getRandomValues(a); return Array.from(a, b => "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"[b & 63]).join(""); };
  async function req(method, path, body, noAuth){
    const c = need(), t = noAuth ? null : await token();
    const h = body ? {"Content-Type": "application/json"} : {};
    if(t) h.Authorization = "Bearer " + t;
    let r;
    try { r = await fetch(docs(c) + path, {method, cache: "no-store", headers: h, body: body ? JSON.stringify(body) : undefined}); }
    catch(e){ throw new Error(typeof navigator !== "undefined" && navigator.onLine === false ? "máy đang không có mạng" : "không kết nối được máy chủ chung (kiểm tra mạng)"); }
    let j = null; try { j = await r.json(); } catch(e){}
    return {s: r.status, j};
  }
  function fail(r){
    const er = (r.j && (Array.isArray(r.j) ? r.j[0] && r.j[0].error : r.j.error)) || {};
    const code = er.status || "";
    const e = new Error(r.s === 429 || code === "RESOURCE_EXHAUSTED" ? "máy chủ chung đã hết lượt miễn phí hôm nay, ngày mai tự chạy lại"
      : code === "PERMISSION_DENIED" ? "máy chủ chung từ chối: tài khoản này không có quyền (chưa đăng ký hoặc đã bị thu hồi)"
      : code === "UNAUTHENTICATED" ? "phiên đăng nhập không hợp lệ, hãy đăng nhập lại" : "máy chủ chung báo lỗi " + (code || r.s));
    e.code = code; return e;
  }
  async function commit(writes){ const r = await req("POST", ":commit", {writes}); if(r.s !== 200) throw fail(r); return r.j; }
  async function getDoc(path){ const r = await req("GET", path); if(r.s === 404) return null; if(r.s !== 200) throw fail(r); return r.j; }
  const parse = u => {
    u = String(u || "").trim();
    let m = /^fb2:([a-z0-9][a-z0-9-]{1,39})$/.exec(u); if(m) return {ma: m[1], id: m[1]};
    m = /^fb:([a-z0-9][a-z0-9-]{1,39})\.([A-Za-z0-9_-]{24,64})$/.exec(u); if(m) return {ma: m[1], id: m[1], old: true};
    return null;
  };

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
  // Hộp gửi của người xem chỉ được mang bản ghi mượn trả ("mt…", k = "mt"); phần duyệt mượn / xác nhận trả
  // do người quản lý ghi trong sổ nên luôn lấy theo sổ, người xem không tự duyệt được.
  const LOCK = ["mq", "mx", "mqn", "mqs", "mqsr", "q", "qn", "qt", "qs", "qsr"];
  function loansOnly(us){ const o = {}; for(const [id, x] of Object.entries(us || {})) if(x && x.k === "mt" && /^mt/.test(id)) o[id] = x; return o; }
  function fromHop(base, hu){
    const out = {};
    for(const [id, x] of Object.entries(loansOnly(hu))){
      const b = (base || {})[id], y = {...x};
      for(const k of LOCK){ if(b && b[k] !== undefined) y[k] = b[k]; else delete y[k]; }
      out[id] = y;
    }
    return out;
  }
  function tagCsv(d){
    const q = s => { s = String(s == null ? "" : s); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const bb = note => { let r = ""; String(note || "").split(/;\s*/).forEach(p => { const m = p.match(/^\s*(Số BBTN|Số biên bản)\s*:\s*(.*)$/i); if(m) r = m[2].trim(); }); return r; };
    const rows = [["Mã số", "Loại", "Tên", "Cấp điện áp", "Đơn vị", "BBTN", "Ngày TN", "Chu kỳ"]];
    for(const x of d.items || []) if(x && x.code) rows.push([x.code, x.type || "", x.name || "", x.volt || "", x.owner || "", bb(x.note), x.date || "", String(Number(x.cycle) || 12)]);
    return rows.map(r => r.map(q).join(",")).join("\n");
  }

  // ---------- Kho dữ liệu của đơn vị ----------
  async function head(ma){
    const d = await getDoc("/donvi/" + ma);
    if(!d) return null;
    const f = obj(d);
    return {rev: f.rev || 0, n: f.n || 0, ten: f.ten || "", ut: d.updateTime};
  }
  async function body(ma, n){
    if(!n) return {items: [], deleted: {}};
    const p = P(), names = Array.from({length: n}, (_, i) => p + "/donvi/" + ma + "/p/" + i);
    const r = await req("POST", ":batchGet", {documents: names});
    if(r.s !== 200 || !Array.isArray(r.j)) throw fail(r);
    const parts = new Array(n).fill(null);
    r.j.forEach(x => { if(x.found){ const i = names.indexOf(x.found.name); if(i >= 0) parts[i] = gv((x.found.fields || {}).s); } });
    if(parts.some(p => p == null)) throw Object.assign(new Error("dữ liệu chung đang được ghi"), {code: "ABORTED"});
    try { return JSON.parse(parts.join("")); } catch(e){ throw Object.assign(new Error("dữ liệu chung đang được ghi"), {code: "ABORTED"}); }
  }
  async function hops(ma){
    const r = await req("GET", "/donvi/" + ma + "/hop?pageSize=300");
    if(r.s !== 200) throw fail(r);
    return ((r.j && r.j.documents) || []).map(d => {
      let u = {}; try { u = JSON.parse(gv((d.fields || {}).s) || "{}") || {}; } catch(e){}
      return {uid: d.name.split("/").pop(), name: d.name, ut: d.updateTime, u};
    });
  }
  // Vai trò của tài khoản đang đăng nhập trong đơn vị: "ql" | "xem" | null (không phải thành viên / đã bị thu hồi)
  let role = null;
  async function me(ma, fresh){
    const u = user(); if(!u) return null;
    if(!fresh && role && role.ma === ma && role.uid === u.uid && Date.now() - role.at < 300000) return role.tv;
    const d = await getDoc("/donvi/" + ma + "/tv/" + u.uid);
    const tv = d ? obj(d) : null;
    role = {ma, uid: u.uid, at: Date.now(), tv};
    return tv;
  }
  function writes(ma, h, data, ten, tem, rev){
    const p = P(), json = JSON.stringify(data), parts = [];
    for(let i = 0; i < json.length; i += CH) parts.push(json.slice(i, i + CH));
    if(parts.length > 40) throw new Error("dữ liệu quá lớn cho máy chủ chung");
    const nm = ten || (h && h.ten) || "";
    const w = parts.map((s, i) => ({update: {name: p + "/donvi/" + ma + "/p/" + i, fields: {s: sv(s)}}}));
    w.push({update: {name: p + "/donvi/" + ma, fields: flds({rev, n: parts.length, ten: nm, ma, t: Date.now()})},
      currentDocument: h ? {updateTime: h.ut} : {exists: false}});
    if(tem) w.push({update: {name: p + "/tem/" + ma, fields: {csv: sv(tagCsv(data)), t: sv(rnd(12)), ten: sv(nm)}}});
    return w;
  }
  const sig = hp => hp.map(x => x.uid + "@" + x.ut).sort().join(",");
  // Như một lần gọi Apps Script: send = null -> chỉ đọc (same nếu chưa có gì mới); send = dữ liệu -> gộp rồi ghi.
  // Người quản lý ghi thẳng vào sổ (kèm gộp và xoá các hộp gửi); người xem chỉ gửi bản ghi mượn trả vào hộp gửi của mình.
  async function call(url, send, rev){
    const c = parse(url); if(!c) throw new Error("mã kết nối máy chủ chung không đúng");
    const ma = c.ma, u = user();
    if(!u) throw Object.assign(new Error("máy này chưa đăng nhập máy chủ chung"), {code: "UNAUTHENTICATED"});
    let tem = true;
    for(let n = 0; n < 6; n++){
      try {
        const tv = await me(ma, n > 0);
        if(!tv) throw Object.assign(new Error("tài khoản này chưa được cho phép xem sổ của đơn vị, hoặc đã bị thu hồi"), {code: "NOT_MEMBER"});
        const h = await head(ma);
        if(!h) throw Object.assign(new Error("chưa có sổ của đơn vị \"" + ma + "\" trên máy chủ"), {code: "NO_UNIT"});
        let hp = await hops(ma);
        const mine = send ? loansOnly(send.users) : {};
        if(tv.vt !== "ql"){
          if(Object.keys(mine).length){
            const my = hp.find(x => x.uid === u.uid), cur = my ? my.u : {};
            const nu = merge({users: cur}, {users: mine}).users;
            if(JSON.stringify(nu) !== JSON.stringify(cur)){
              const j = await commit([{update: {name: P() + "/donvi/" + ma + "/hop/" + u.uid, fields: {s: sv(JSON.stringify(nu)), t: sv(Date.now())}},
                currentDocument: my ? {updateTime: my.ut} : {exists: false}}]);
              hp = hp.filter(x => x !== my).concat([{uid: u.uid, ut: j.commitTime, u: nu}]);
            }
          }
          const key = hp.length ? h.rev + "|" + sig(hp) : h.rev;
          if(rev && key === rev) return {ok: true, rev, same: true, ten: h.ten, vt: tv.vt};
          const d = await body(ma, h.n);
          for(const x of hp) d.users = merge({users: d.users}, {users: fromHop(d.users, x.u)}).users;
          return {ok: true, rev: key, data: d, ten: h.ten, vt: tv.vt};
        }
        const cur = await body(ma, h.n);
        let m = cur;
        for(const x of hp) m = merge(m, {users: fromHop(m.users, x.u)});
        if(send) m = merge(m, send);
        if(!hp.length && canon(m) === canon(cur)) return {ok: true, rev: h.rev, data: cur, ten: h.ten, vt: tv.vt};
        const w = writes(ma, h, m, "", tem, h.rev + 1);
        for(const x of hp) w.push({delete: x.name, currentDocument: {updateTime: x.ut}});
        await commit(w);
        return {ok: true, rev: h.rev + 1, data: m, ten: h.ten, vt: tv.vt};
      } catch(e){
        if(e.code === "PERMISSION_DENIED" && n === 0){ role = null; continue; }   // vai trò có thể vừa đổi: đọc lại
        if(e.code === "PERMISSION_DENIED" && tem){ tem = false; continue; }
        if(["FAILED_PRECONDITION", "ABORTED", "ALREADY_EXISTS", "NOT_FOUND"].includes(e.code) && n < 5){ await new Promise(r => setTimeout(r, 400 + Math.random() * 800)); continue; }
        throw e;
      }
    }
    throw new Error("nhiều máy đang ghi cùng lúc, thử lại sau");
  }

  // ---------- Chủ máy chủ, tạo đơn vị, thành viên ----------
  async function owner(){ const d = await getDoc("/chu/may-chu"); return d ? obj(d) : null; }
  async function claimOwner(){
    const u = user(); if(!u || u.anon) throw new Error("hãy đăng nhập bằng email trước");
    const cur = await owner();
    if(cur) { if(cur.uid === u.uid) return true; throw new Error("máy chủ này đã có chủ (" + (cur.email || "tài khoản khác") + ")"); }
    await commit([{update: {name: P() + "/chu/may-chu", fields: flds({uid: u.uid, email: u.email, t: Date.now()})}, currentDocument: {exists: false}}]);
    return true;
  }
  const info = (o, vt, mm) => flds({vt, mm: mm || "", n: String(o.n || "").slice(0, 100), dv: String(o.dv || "").slice(0, 100), sdt: String(o.sdt || "").slice(0, 30),
    ...(user().email ? {email: user().email} : {}), t: Date.now()});
  // Chủ máy chủ tạo đơn vị mới (hoặc chuyển sổ cũ lên): người tạo là quản lý đầu tiên; data = dữ liệu sổ trên máy này.
  async function createUnit(ma, ten, who, data){
    ma = String(ma || "").trim().toLowerCase();
    if(!MA_RE.test(ma)) throw new Error("Mã đơn vị chỉ gồm chữ thường không dấu, số, dấu gạch ngang (2–40 ký tự).");
    const u = user(); if(!u || u.anon) throw new Error("hãy đăng nhập bằng email trước");
    const p = P();
    const w = [{update: {name: p + "/donvi/" + ma + "/tv/" + u.uid, fields: info(who || {}, "ql", "")}}];
    w.push({update: {name: p + "/donvi/" + ma + "/kin/ma", fields: flds({xem: rnd(16), ql: rnd(16), t: Date.now()})}, currentDocument: {exists: false}});
    w.push(...writes(ma, null, data || {items: [], deleted: {}}, ten, true, 1));
    try { await commit(w); }
    catch(e){
      if(e.code === "FAILED_PRECONDITION" || e.code === "ALREADY_EXISTS") throw new Error("Mã đơn vị \"" + ma + "\" đã có trên máy chủ.");
      if(e.code === "PERMISSION_DENIED") throw new Error("Chỉ chủ máy chủ mới tạo được đơn vị mới.");
      throw e;
    }
    role = null;
    return "fb2:" + ma;
  }
  // Tham gia đơn vị bằng mã mời: người xem (đăng nhập ẩn danh nếu chưa đăng nhập) hoặc quản lý (cần email).
  async function join(ma, mm, who, asQl){
    if(!MA_RE.test(String(ma || ""))) throw new Error("mã đơn vị không đúng");
    if(!user()){ if(asQl) throw new Error("hãy đăng nhập bằng email trước"); await signInAnon(); }
    const u = user();
    if(asQl && u.anon) throw new Error("hãy đăng nhập bằng email trước");
    const cur = await me(ma, true);
    if(cur && (cur.vt === "ql" || !asQl)) return cur.vt;
    if(cur) await commit([{delete: P() + "/donvi/" + ma + "/tv/" + u.uid}]);   // đang là người xem, lên quản lý
    try {
      await commit([{update: {name: P() + "/donvi/" + ma + "/tv/" + u.uid, fields: info(who || {}, asQl ? "ql" : "xem", mm)}, currentDocument: {exists: false}}]);
    } catch(e){
      if(e.code === "PERMISSION_DENIED") throw new Error(asQl ? "mã mời quản lý không đúng hoặc đã đổi" : "mã QR cho phép xem không đúng hoặc đã được đổi mã mới, xin mã mới ở người quản lý");
      throw e;
    }
    role = null;
    return asQl ? "ql" : "xem";
  }
  async function updateMe(ma, who){
    const u = user(); if(!u) return;
    const f = flds({n: String(who.n || "").slice(0, 100), dv: String(who.dv || "").slice(0, 100), sdt: String(who.sdt || "").slice(0, 30), t: Date.now()});
    await commit([{update: {name: P() + "/donvi/" + ma + "/tv/" + u.uid, fields: f}, updateMask: {fieldPaths: Object.keys(f)}, currentDocument: {exists: true}}]);
  }
  async function members(ma){
    const r = await req("GET", "/donvi/" + ma + "/tv?pageSize=300");
    if(r.s !== 200) throw fail(r);
    return ((r.j && r.j.documents) || []).map(d => ({uid: d.name.split("/").pop(), ...obj(d)}));
  }
  async function revoke(ma, uid){
    await commit([{delete: P() + "/donvi/" + ma + "/tv/" + uid}, {delete: P() + "/donvi/" + ma + "/hop/" + uid}]);
  }
  async function setRole(ma, uid, vt){
    await commit([{update: {name: P() + "/donvi/" + ma + "/tv/" + uid, fields: flds({vt, t: Date.now()})}, updateMask: {fieldPaths: ["vt", "t"]}, currentDocument: {exists: true}}]);
  }
  async function codes(ma){ const d = await getDoc("/donvi/" + ma + "/kin/ma"); return d ? obj(d) : null; }
  async function newCode(ma, which){
    const cur = await codes(ma) || {xem: rnd(16), ql: rnd(16)};
    cur[which === "ql" ? "ql" : "xem"] = rnd(16);
    await commit([{update: {name: P() + "/donvi/" + ma + "/kin/ma", fields: flds({xem: cur.xem, ql: cur.ql, t: Date.now()})}}]);
    return cur;
  }
  // Tra cứu tem công khai theo mã đơn vị -> chuỗi CSV ("" nếu chưa có). Không cần đăng nhập.
  async function tem(ma){
    if(!MA_RE.test(String(ma || "")) || !cfg()) return "";
    const r = await req("GET", "/tem/" + ma, null, true);
    if(r.s === 404) return "";
    if(r.s !== 200) throw fail(r);
    return gv((r.j.fields || {}).csv) || "";
  }
  // Kiểm tra cấu hình vừa dán: thử đăng nhập ẩn danh rồi đọc một tài liệu công khai
  async function test(c){
    const old = ls.get(CFG_KEY), oldS = ls.get(AUTH_KEY);
    saveCfg(c);
    try {
      if(!user()) await signInAnon();
      const r = await req("GET", "/tem/khong-co");
      if(r.s !== 404 && r.s !== 200) throw fail(r);
      return true;
    } catch(e){ saveCfg(old); ls.set(AUTH_KEY, oldS); throw e; }
  }
  return {cfg, readCfg, saveCfg, user, signIn, signInAnon, signUp, signOut, parse, call, me, owner, claimOwner, createUnit, join, updateMe,
    members, revoke, setRole, codes, newCode, tem, test, merge, canon, fromHop};
})();
