# Kiểm thử bản 2.0 (đăng nhập thật) — chỉ chạy trên Firebase Emulator, không chạm máy chủ thật

Cần: Node 18+, Java 11+, `npm i -g firebase-tools`, Playwright (cho bài chạy trong trình duyệt).

```
cd may-chu-chung/kiem-thu
firebase emulators:start --only auth,firestore --project demo-dcat      # cửa sổ 1

node kiem-thu-luat.mjs                                                  # cửa sổ 2: 33 bài kiểm luật + mô-đun
```

Chạy thử hai trang trong trình duyệt: chép `dung-cu-an-toan/` và `muon-tra-dcat/` sang một thư mục tạm,
thay `config.js` ở cả hai bằng

```
window.DCAT_FB = {projectId: "demo-dcat", apiKey: "fake-key", emuAuth: "http://127.0.0.1:9099", emuFs: "http://127.0.0.1:8080"};
```

rồi `python3 -m http.server 8765` trong thư mục tạm đó và `node chay-thu-trinh-duyet.js`.
Bài này đi đủ đường: máy quản lý cũ (fb:mã.khoá) lên 2.0 → đăng nhập email → tạo sổ trên máy chủ với dữ liệu trên máy →
lấy mã QR cho phép xem → điện thoại đăng ký → người xem không ghi được sổ → Mượn trả gửi lượt mượn (phần tự duyệt bị bỏ) →
quản lý thu hồi → điện thoại bị chặn và xoá bản sao sổ → quản lý đăng nhập trên máy mới.
