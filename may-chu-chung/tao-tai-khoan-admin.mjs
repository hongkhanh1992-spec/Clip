// Sinh hằng ADMIN_LOGIN (địa chỉ dữ liệu chung mã hoá bằng tài khoản + mật khẩu admin) và state.pw tương ứng.
// Dùng: node may-chu-chung/tao-tai-khoan-admin.mjs <tài khoản> <mật khẩu> <địa chỉ fb:…>
// In ra JSON {login, pw}. KHÔNG đưa mật khẩu hay địa chỉ fb lên repo; chỉ "login" (đã mã hoá) được dán vào trang.
import {webcrypto as C, createHash} from "node:crypto";
const [u, p, url] = process.argv.slice(2);
if(!u || !p || !url){ console.error("Thiếu tham số"); process.exit(1); }
const b = a => Buffer.from(a).toString("base64url");
const salt = C.getRandomValues(new Uint8Array(16)), iv = C.getRandomValues(new Uint8Array(12)), n = 310000;
const base = await C.subtle.importKey("raw", new TextEncoder().encode(u.trim().toLowerCase() + "\n" + p), "PBKDF2", false, ["deriveKey"]);
const key = await C.subtle.deriveKey({name: "PBKDF2", hash: "SHA-256", salt, iterations: n}, base, {name: "AES-GCM", length: 256}, false, ["encrypt"]);
const c = new Uint8Array(await C.subtle.encrypt({name: "AES-GCM", iv}, key, new TextEncoder().encode(url)));
// state.pw giống app Sổ: h = sha256(s + "|" + mật khẩu), thêm u = tài khoản
const s = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const h = createHash("sha256").update(s + "|" + p, "utf8").digest("hex");
console.log(JSON.stringify({login: {n, s: b(salt), iv: b(iv), c: b(c)}, pw: {u: u.trim(), s, h}}));
