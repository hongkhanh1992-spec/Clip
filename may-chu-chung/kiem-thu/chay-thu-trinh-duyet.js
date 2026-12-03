const {chromium, devices} = require('playwright');
// Chạy thử hai trang thật trong trình duyệt (Playwright) với Firebase Emulator. Cách chạy: xem README.md cùng thư mục.
const S = process.env.S || ".", B = process.env.B || "http://127.0.0.1:8765/dung-cu-an-toan/";
(async () => {
  await fetch("http://127.0.0.1:8080/emulator/v1/projects/demo-dcat/databases/(default)/documents", {method: "DELETE"});
  await fetch("http://127.0.0.1:9099/emulator/v1/projects/demo-dcat/accounts", {method: "DELETE"});
  await fetch("http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=x", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({email: "ql@dcat.vn", password: "matkhau1", returnSecureToken: true})});
  const br = await chromium.launch();
  const errs = [];
  const mk = async (opt, name) => { const c = await br.newContext(opt); const p = await c.newPage(); p.on("dialog", d => { console.log(`  [${name} hộp thoại] ${d.message().slice(0, 140).replace(/\n/g, " / ")}`); d.type() === "prompt" ? d.accept(/Họ và tên/.test(d.message()) ? "Trần Thị Mượn" : "XOA") : d.accept(); });
    p.on("pageerror", e => errs.push(name + ": " + e.message)); p.on("console", m => { if(m.type() === "error" && !/config\.js|favicon|404/.test(m.text())) errs.push(name + " console: " + m.text()); }); return p; };
  // --- Máy người quản lý: máy cũ đang nối kiểu fb:mã.khoá, có dữ liệu ---
  const Q = await mk({viewport: {width: 1280, height: 860}}, "QL");
  await Q.goto(B);
  await Q.evaluate(() => {
    localStorage.setItem("dcat-v1", JSON.stringify({items: [{id: "i1", code: "GC-01", type: "Găng cách điện hạ thế", name: "Găng cách điện hạ thế", owner: "Tổ QLVH", date: "2026-06-01", cycle: 6, u: 1}, {id: "i2", code: "SA-02", type: "Sào cách điện", name: "Sào cách điện", date: "2025-01-01", cycle: 12, u: 1}], deleted: {}, warnDays: 30}));
    localStorage.setItem("dcat-sync", JSON.stringify({url: "fb:laivung.AAAAAAAAAAAAAAAAAAAAAAAAAAAA", ten: "Điện lực Lai Vung"}));
  });
  await Q.reload(); await Q.waitForTimeout(1500);
  console.log("1. Máy QL cũ sau khi lên 2.0: bị chặn =", await Q.evaluate(() => document.body.classList.contains("gated")), "| thông báo:", (await Q.textContent("#gateMsg")).slice(0, 90));
  await Q.screenshot({path: S + "/01-ql-chuyen-doi.png"});
  await Q.click("#btnGateAdmin");
  await Q.fill("#fbEmail", "ql@dcat.vn"); await Q.fill("#fbPw", "matkhau1");
  console.log("   mã đơn vị điền sẵn:", await Q.inputValue("#fbMa"));
  await Q.click("#fbForm button[type=submit]");
  await Q.waitForSelector("#btnFbCreate:not(.hide)", {timeout: 10000});
  console.log("   sau đăng nhập:", await Q.textContent("#fbMsg"));
  await Q.screenshot({path: S + "/02-ql-dang-nhap.png"});
  await Q.click("#btnFbCreate");
  await Q.waitForFunction(() => /Quản lý/.test(document.getElementById("lockChip").textContent), null, {timeout: 15000});
  await Q.waitForTimeout(1500);
  console.log("2. QL đã tạo sổ trên máy chủ: chip =", await Q.textContent("#lockChip"), "| đồng bộ:", await Q.textContent("#syncStatus"));
  // Mã QR cho phép xem
  await Q.evaluate(() => { setTab("settings"); });
  await Q.click("#btnAccQr"); await Q.waitForSelector("#accLink", {timeout: 10000});
  const link = (await Q.inputValue("#accLink")).replace(/^[^#]*/, B);   // app trỏ địa chỉ web thật, thử nghiệm dùng máy cục bộ
  console.log("3. Link cho phép xem:", link.slice(0, 80) + "…");
  await Q.locator("#accCard").screenshot({path: S + "/03-ql-thanh-vien.png"});
  // --- Máy người xem (điện thoại) ---
  const V = await mk({...devices["iPhone 13"]}, "XEM");
  await V.goto(link); await V.waitForTimeout(1500);
  console.log("4. Điện thoại mở link:", (await V.textContent("#gateMsg")).slice(0, 90));
  await V.fill("#gName", "Nguyễn Văn Xem"); await V.fill("#gUnit", "Tổ QLVH"); await V.fill("#gPhone", "0912345678");
  await V.screenshot({path: S + "/04-xem-dang-ky.png"});
  await V.click("#btnGateReg");
  await V.waitForFunction(() => !document.body.classList.contains("gated"), null, {timeout: 15000}); await V.waitForTimeout(800);
  console.log("5. Người xem vào được: số dòng sổ =", await V.locator("#list tr[data-id], #list tr").count(), "| khoá sửa =", await V.evaluate(() => document.body.classList.contains("locked")), "| chip:", await V.textContent("#lockChip"));
  await V.screenshot({path: S + "/05-xem-so.png"});
  // Người xem thử sửa qua bảng điều khiển: dữ liệu máy chủ không đổi
  const r = await V.evaluate(async () => { try { await FBS.call(syncCfg.url, {items: [{id: "i1", code: "HACK", u: 9e12}], deleted: {}, users: {}}, 0); } catch(e){ return "lỗi " + e.message; } const j = await FBS.call(syncCfg.url, null, 0); return j.data.items.map(x => x.code).join(","); });
  console.log("6. Người xem cố ghi đè mã dụng cụ, máy chủ vẫn là:", r);
  // Mượn trả trên một điện thoại khác: mở link cho phép xem ở trang Mượn trả, gửi một lượt mượn
  const M = await mk({...devices["Pixel 7"]}, "MUONTRA");
  await M.goto(link.replace("/dung-cu-an-toan/", "/muon-tra-dcat/"));
  await M.waitForFunction(() => typeof FBS !== "undefined" && FBS.user() && sync && sync.url, null, {timeout: 15000}); await M.waitForTimeout(1500);
  console.log("6b. Mượn trả đã đăng ký:", await M.evaluate(() => JSON.stringify({u: FBS.user().anon ? "ẩn danh" : FBS.user().email, url: sync.url, sl: data.items.length})));
  await M.evaluate(async () => { const t = Date.now(); pending["mtE2E"] = {k: "mt", n: me.n, c: "GC-01", y: "Găng cách điện hạ thế", b: t, t, d: 1, x: 1, mq: t, mqn: "tự duyệt"}; ls.set(K.pend, pending); await syncNow(); });
  console.log("    chip Mượn trả:", await M.textContent("#syncChip"), "| hàng chờ còn:", await M.evaluate(() => Object.keys(pending).length));
  await M.screenshot({path: S + "/07-muon-tra.png"});
  const mt = await Q.evaluate(async () => { await syncNow(); const r = state.users.mtE2E; return r ? r.n + " / tự duyệt bị bỏ: " + (r.mq === undefined) : "không thấy"; });
  console.log("6c. Sổ của QL nhận lượt mượn:", mt);
  // QL thu hồi
  await Q.evaluate(() => fbAccLoad(true)); await Q.waitForTimeout(1500);
  console.log("7. QL thấy thành viên:", (await Q.locator("#accList tr").allTextContents()).map(t => t.replace(/\s+/g, " ").trim().slice(0, 70)));
  await Q.locator("#accList tr", {hasText: "Nguyễn Văn Xem"}).locator("button[data-fbdel]").click(); await Q.waitForTimeout(2000);
  console.log("   sau thu hồi còn:", await Q.locator("#accList tr").count(), "dòng");
  await V.reload(); await V.waitForTimeout(3000);
  console.log("8. Điện thoại sau thu hồi: bị chặn =", await V.evaluate(() => document.body.classList.contains("gated")), "| dụng cụ còn trên máy =", await V.evaluate(() => state.items.length), "|", (await V.textContent("#gateMsg")).slice(0, 80));
  await V.screenshot({path: S + "/06-xem-bi-thu-hoi.png"});
  // QL đăng xuất rồi đăng nhập lại trên máy khác
  const Q2 = await mk({viewport: {width: 1280, height: 860}}, "QL2");
  await Q2.goto(B); await Q2.waitForTimeout(800);
  await Q2.click("#btnGateAdmin"); await Q2.fill("#fbEmail", "ql@dcat.vn"); await Q2.fill("#fbPw", "matkhau1"); await Q2.fill("#fbMa", "laivung");
  await Q2.click("#fbForm button[type=submit]");
  await Q2.waitForFunction(() => state.items.length === 2, null, {timeout: 15000});
  console.log("9. QL đăng nhập trên máy mới: thấy", await Q2.evaluate(() => state.items.length), "dụng cụ, chip:", await Q2.textContent("#lockChip"));
  console.log("\nLỗi JS:", errs.length ? errs : "không có");
  await br.close();
})().catch(e => { console.error("HỎNG:", e); process.exit(1); });
