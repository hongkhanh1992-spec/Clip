// Kiểm thử luật firestore.rules + mô-đun fb-dong-bo.js trên Firebase Emulator (KHÔNG chạm vào máy chủ thật).
// Chạy: firebase emulators:start --only auth,firestore --project demo-dcat   (firebase.json trỏ rules tới ../firestore.rules)
//       node may-chu-chung/kiem-thu/kiem-thu-luat.mjs
import fs from "node:fs"; import vm from "node:vm"; import path from "node:path"; import {fileURLToPath} from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(path.join(here, "..", "fb-dong-bo.js"), "utf8") + "\n;globalThis.FBS = FBS;";
const CFG = {projectId: "demo-dcat", apiKey: "fake-key", emuAuth: "http://127.0.0.1:9099", emuFs: "http://127.0.0.1:8080"};
// Mỗi "máy" có localStorage riêng
function device(){
  const store = new Map();
  const localStorage = {getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k)};
  const ctx = {fetch, crypto, URLSearchParams, localStorage, navigator: {onLine: true}, setTimeout, console, window: {DCAT_FB: CFG}};
  vm.createContext(ctx); vm.runInContext(src, ctx);
  const F = ctx.FBS; F.__tok = () => (JSON.parse(store.get("dcat-fbauth") || "null") || {}).it; F.__expire = () => { const s = JSON.parse(store.get("dcat-fbauth")); s.exp = 0; store.set("dcat-fbauth", JSON.stringify(s)); }; return F;
}
let ok = 0, bad = 0;
async function t(name, fn){ try { await fn(); ok++; console.log("  ✓ " + name); } catch(e){ bad++; console.log("  ✗ " + name + ": " + (e.stack || e)); } }
const eq = (a, b, m) => { if(JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || "") + " mong " + JSON.stringify(b) + " nhận " + JSON.stringify(a)); };
const throws = async (p, re) => { try { await p; } catch(e){ if(re && !re.test(e.message + " " + e.code)) throw new Error("lỗi khác mong đợi: " + e.message + " " + e.code); return; } throw new Error("lẽ ra phải bị chặn"); };
await fetch("http://127.0.0.1:8080/emulator/v1/projects/demo-dcat/databases/(default)/documents", {method: "DELETE"});
await fetch("http://127.0.0.1:9099/emulator/v1/projects/demo-dcat/accounts", {method: "DELETE"});

const A = device(), B = device(), V = device(), V2 = device(), X = device();
const DATA = {items: [{id: "i1", code: "GC-01", type: "Găng cách điện", date: "2026-01-01", cycle: 6, u: 1}], deleted: {}, users: {}, su: 1};
const DOC = "projects/demo-dcat/databases/(default)/documents";
const commitAs = async (F, writes) => (await fetch("http://127.0.0.1:8080/v1/" + DOC + ":commit", {method: "POST", headers: {"Content-Type": "application/json", Authorization: "Bearer " + F.__tok()}, body: JSON.stringify({writes})})).status;
const sv = s => ({stringValue: s});

console.log("Chủ máy chủ và tạo đơn vị");
await t("A tạo tài khoản email và nhận làm chủ", async () => { await A.signUp("a@dcat.vn", "matkhau1"); eq(await A.claimOwner(), true); });
await t("B (email khác) không nhận làm chủ được", async () => { await B.signUp("b@dcat.vn", "matkhau2"); await throws(B.claimOwner(), /đã có chủ|PERMISSION/); });
await t("B không tạo được đơn vị", async () => { await throws(B.createUnit("laivung", "Lai Vung", {n: "B"}, DATA), /chủ máy chủ/); });
await t("A tạo đơn vị laivung kèm dữ liệu sổ", async () => { eq(await A.createUnit("laivung", "Điện lực Lai Vung", {n: "Anh A"}, DATA), "fb2:laivung"); });
await t("A tạo trùng mã laivung bị chặn", async () => { await throws(A.createUnit("laivung", "x", {n: "A"}, DATA), /đã có|chủ/); });
await t("A đọc sổ: thấy 1 dụng cụ, vai trò ql", async () => { const j = await A.call("fb2:laivung", null, 0); eq(j.data.items.length, 1); eq(j.vt, "ql"); });
await t("Tem công khai đọc được khi chưa đăng nhập", async () => { const csv = await X.tem("laivung"); if(!/GC-01/.test(csv)) throw new Error(csv); });

console.log("Người xem (ẩn danh + mã QR cho phép xem)");
let codes;
await t("A đọc mã mời", async () => { codes = await A.codes("laivung"); if(!codes.xem || !codes.ql) throw new Error("thiếu mã"); });
await t("V quét mã sai bị từ chối", async () => { await throws(V.join("laivung", "sai-ma-sai-ma-1234", {n: "Chị V"}), /không đúng/); });
await t("V quét đúng mã: thành người xem, đọc được sổ", async () => {
  eq(await V.join("laivung", codes.xem, {n: "Chị V", dv: "Tổ QLVH", sdt: "0912"}), "xem");
  eq(V.user().anon, true);
  const j = await V.call("fb2:laivung", null, 0); eq(j.data.items.length, 1); eq(j.vt, "xem");
});
await t("V gửi sửa dụng cụ: sổ KHÔNG đổi", async () => {
  await V.call("fb2:laivung", {items: [{id: "i1", code: "HACK", u: 99}], deleted: {}, users: {}}, 0);
  const j = await A.call("fb2:laivung", null, 0); eq(j.data.items[0].code, "GC-01");
});
await t("V tự lên quản lý bằng mã mời quản lý bị chặn (ẩn danh)", async () => { await throws(V.join("laivung", codes.ql, {n: "V"}, true), /email/); });
await t("V không đọc được danh sách thành viên / mã mời", async () => {
  await throws(V.members("laivung"), /PERMISSION|từ chối/); await throws(V.codes("laivung"), /PERMISSION|từ chối/);
});
await t("V không tự đổi vai trò mình thành ql", async () => { await throws(V.setRole("laivung", V.user().uid, "ql"), /PERMISSION|từ chối/); });

await t("V ghi thẳng vào sổ / đầu kho / tem / mã mời bằng REST: bị chặn", async () => {
  eq(await commitAs(V, [{update: {name: DOC + "/donvi/laivung/p/0", fields: {s: sv("{}")}}}]), 403);
  eq(await commitAs(V, [{update: {name: DOC + "/donvi/laivung", fields: {rev: {integerValue: "9"}, n: {integerValue: "0"}, ten: sv("x"), ma: sv("laivung"), t: {integerValue: "1"}}}}]), 403);
  eq(await commitAs(V, [{update: {name: DOC + "/tem/laivung", fields: {csv: sv("x"), t: sv("y"), ten: sv("z")}}}]), 403);
  eq(await commitAs(V, [{update: {name: DOC + "/donvi/laivung/kin/ma", fields: {xem: sv("aaaaaaaaaaaaaaaa"), ql: sv("bbbbbbbbbbbbbbbb")}}}]), 403);
  eq(await commitAs(V, [{update: {name: DOC + "/donvi/laivung/hop/someone-else", fields: {s: sv("{}"), t: sv("1")}}}]), 403);
});
await t("Phiên hết hạn tự làm mới token", async () => { V.__expire(); eq((await V.call("fb2:laivung", null, 0)).vt, "xem"); });

console.log("Mượn trả qua hộp gửi");
await t("V gửi lượt mượn (kèm tự duyệt giả mq): vào hộp gửi, phần duyệt bị bỏ", async () => {
  const rec = {k: "mt", n: "Chị V", c: "GC-01", b: 1000, t: 1000, mq: 1001, mqn: "Tự duyệt"};
  const j = await V.call("fb2:laivung", {items: [], deleted: {}, users: {mt1: rec}}, 0);
  eq(!!j.data.users.mt1, true); eq(j.data.users.mt1.mq, undefined);
});
await t("Người xem khác cũng thấy lượt mượn đang chờ", async () => {
  await V2.join("laivung", codes.xem, {n: "Anh V2"}); const j = await V2.call("fb2:laivung", null, 0); eq(!!j.data.users.mt1, true);
});
await t("A đồng bộ: gộp vào sổ và xoá hộp gửi", async () => {
  const j = await A.call("fb2:laivung", null, 0); eq(j.data.users.mt1.n, "Chị V"); eq(j.data.users.mt1.mq, undefined);
  const k = await V.call("fb2:laivung", null, 0); eq(String(k.rev).includes("|"), false, "hộp gửi còn");
});
await t("A duyệt mượn (ghi sổ), V gửi lại bản cũ cũng không ghi đè phần duyệt", async () => {
  const cur = (await A.call("fb2:laivung", null, 0)).data.users.mt1;
  await A.call("fb2:laivung", {items: [], deleted: {}, users: {mt1: {...cur, mq: 2000, mqn: "Anh A", t: 2000}}}, 0);
  await V.call("fb2:laivung", {items: [], deleted: {}, users: {mt1: {...cur, r: 3000, t: 3000}}}, 0);
  const j = await A.call("fb2:laivung", null, 0); eq([j.data.users.mt1.mq, j.data.users.mt1.r], [2000, 3000]);
});
await t("Bản ghi không phải mượn trả trong hộp gửi bị bỏ", async () => {
  await V.call("fb2:laivung", {items: [], deleted: {}, users: {u123: {n: "giả", t: 9e12}, mt9: {k: "x", t: 9e12}}}, 0);
  const j = await A.call("fb2:laivung", null, 0); eq([!!j.data.users.u123, !!j.data.users.mt9], [false, false]);
});

console.log("Quản lý thứ hai, thu hồi, đổi mã");
await t("B (email) vào làm quản lý bằng mã mời quản lý, sửa được sổ", async () => {
  eq(await B.join("laivung", codes.ql, {n: "Anh B"}, true), "ql");
  await B.call("fb2:laivung", {items: [{id: "i2", code: "SA-02", u: 5}], deleted: {}, users: {}}, 0);
  const j = await A.call("fb2:laivung", null, 0); eq(j.data.items.length, 2);
});
await t("A thấy danh sách 4 thành viên", async () => { const m = await A.members("laivung"); eq(m.length, 4); });
await t("A thu hồi V: V không đọc được nữa", async () => {
  await A.revoke("laivung", V.user().uid);
  await throws(V.call("fb2:laivung", null, 0), /NOT_MEMBER|thu hồi/);
});
await t("A đổi mã xem: mã cũ hết tác dụng, mã mới vào được", async () => {
  const c2 = await A.newCode("laivung", "xem");
  const V3 = device(); await throws(V3.join("laivung", codes.xem, {n: "V3"}), /không đúng/);
  eq(await V3.join("laivung", c2.xem, {n: "V3"}), "xem");
  eq((await V2.call("fb2:laivung", null, 0)).vt, "xem");   // người cũ vẫn xem được
});

console.log("Truy cập trái phép");
await t("Chưa đăng nhập: không đọc được sổ", async () => { const r = await fetch("http://127.0.0.1:8080/v1/" + DOC + "/donvi/laivung"); eq(r.status, 403); });
await t("Chưa đăng nhập: không liệt kê đơn vị", async () => { const r = await fetch("http://127.0.0.1:8080/v1/" + DOC + "/donvi"); eq(r.status, 403); });
await t("Ẩn danh không là thành viên: không đọc được sổ", async () => { const Z = device(); await Z.signInAnon(); await throws(Z.call("fb2:laivung", null, 0), /NOT_MEMBER|PERMISSION|thu hồi/); });
await t("Kho kiểu cũ donvi/{mã.khoá} và temw bị chặn", async () => {
  const r = await fetch("http://127.0.0.1:8080/v1/" + DOC + ":commit", {method: "POST", headers: {"Content-Type": "application/json"},
    body: JSON.stringify({writes: [{update: {name: DOC + "/donvi/laivung.AAAAAAAAAAAAAAAAAAAAAAAAAAAA", fields: {rev: {integerValue: "1"}}}}]})});
  eq(r.status, 403);
  const r2 = await fetch("http://127.0.0.1:8080/v1/" + DOC + "/temw/laivung"); eq(r2.status, 403);
});
await t("Không ai ghi được tem khi không là quản lý", async () => { const Z = device(); await Z.signUp("z@x.vn", "zzzzzz"); await throws(Z.createUnit("khac", "x", {n: "z"}, DATA), /chủ/); });
await t("Đổi chủ không được nếu không phải chủ", async () => { await throws(B.claimOwner(), /đã có chủ/); });
await t("Đăng nhập sai mật khẩu báo lỗi tiếng Việt", async () => { const Y = device(); await throws(Y.signIn("a@dcat.vn", "sai"), /sai email hoặc mật khẩu/); });
await t("Đăng nhập lại bằng email trên máy mới: vẫn là ql", async () => { const A2 = device(); await A2.signIn("a@dcat.vn", "matkhau1"); eq((await A2.call("fb2:laivung", null, 0)).vt, "ql"); });

console.log(`\n${ok} đạt, ${bad} lỗi`); process.exit(bad ? 1 : 0);
