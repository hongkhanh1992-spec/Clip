# Chuyển máy chủ chung sang bản 2.0 (đăng nhập thật)

## Bản 2.0 thay đổi gì

| | Trước (1.x) | Bản 2.0 |
|---|---|---|
| Ai đọc / sửa được sổ | Ai có địa chỉ `fb:mã.khoá` (nằm trong mã QR kết nối, file exe cũ) đều đọc, sửa, xoá được | Máy chủ tự kiểm tra tài khoản: chỉ **thành viên** đọc được, chỉ **người quản lý** sửa được |
| Người quản lý | Mật khẩu chỉnh sửa (chỉ chặn trên giao diện) | Đăng nhập **email + mật khẩu** (Firebase Authentication) |
| Người xem | Nhập họ tên + quét mã QR cho phép xem | Như cũ, máy được cấp một tài khoản ẩn danh riêng |
| Thu hồi | Chỉ ẩn trên giao diện | Xoá thành viên trên máy chủ: máy đó không đọc được nữa, bản sao sổ trên máy đó bị xoá khi mở app |
| Mượn trả DCAT | Ghi thẳng vào sổ | Lượt mượn / trả của người xem vào "hộp gửi", máy người quản lý gộp vào sổ. Người xem không tự duyệt mượn được |
| Tra cứu tem qua Zalo | Công khai | Vẫn công khai (chỉ mã, loại, tên, cấp điện áp, đơn vị, BBTN, ngày TN, chu kỳ) |

Luật máy chủ: `may-chu-chung/firestore.rules`. Cấu hình: `dung-cu-an-toan/config.js`, `muon-tra-dcat/config.js`.

## Việc cần làm trước (trong Firebase console của dự án so-dcat, khoảng 15 phút)

1. **Firestore Database → Rules**: chép toàn bộ luật đang dùng, lưu lại (để quay lại nếu cần) và gửi cho Claude.
2. **Authentication → Get started → Sign-in method**: bật **Email/Password** và **Anonymous**.
3. **Authentication → Users → Add user**: tạo tài khoản email + mật khẩu cho người quản lý (mỗi người một tài khoản).
4. **Project settings (bánh răng) → General → Web API Key**: chép khoá này dán vào ô `apiKey` trong hai file `config.js` (hoặc gửi cho Claude). Khoá này công khai, không phải mật khẩu.

Làm xong 4 bước này mà chưa đổi luật thì các máy cũ vẫn chạy bình thường.

## Lúc chuyển (chọn giờ ít người dùng)

1. Đưa bản web 2.0 lên (gộp PR, GitHub Pages tự cập nhật trong vài phút).
2. **Firestore Database → Rules**: xoá luật cũ, dán toàn bộ `may-chu-chung/firestore.rules`, bấm **Publish**.
3. **Ngay sau đó**, trên máy có dữ liệu đầy đủ nhất (máy người quản lý đang đồng bộ): mở app web → **Tôi là người quản lý** (hoặc nút 🔒) → đăng nhập email → mã đơn vị điền sẵn → **Tạo sổ đơn vị này trên máy chủ**. Dữ liệu trên máy được đưa lên, tài khoản này thành **chủ máy chủ** (người duy nhất tạo được đơn vị mới). Làm bước này trước tiên: ai đăng nhập email và bấm tạo đầu tiên sẽ là chủ.
4. Cá nhân › **Thành viên đăng ký** › **Mã QR cho phép xem**: gửi mã / đường dẫn MỚI cho mọi người (Zalo). Người xem mở đường dẫn, nhập họ tên, bấm Đăng ký. Mượn trả DCAT: Cài đặt › Quét mã QR kết nối, quét cùng mã này.
5. Người quản lý khác: đưa họ **mã đơn vị** và **Mã mời quản lý** (cùng mục Thành viên đăng ký). Họ đăng nhập email của mình rồi nhập mã mời.

## Sau khi chuyển, những thứ ngừng đồng bộ

- File Windows cũ (1.8, bản WPF 2.0 trước khi cập nhật), app điện thoại cũ (APK / bản cài), Mượn trả cũ, bộ cài "Tạo Sổ DCAT cho đơn vị" (`don-vi-web`), các bản trắng `-trang`: vẫn mở được, dữ liệu trên máy vẫn còn, nhưng không gửi / nhận được với máy chủ. Cần cập nhật lên cách đăng nhập mới.
- Dữ liệu kiểu cũ `donvi/{mã.khoá}` và `temw/*` vẫn nằm trong Firestore nhưng không ai đọc được nữa; xoá được bằng tay trong console sau khi đã kiểm tra sổ mới đủ.

## Quay lại bản cũ (nếu cần)

Dán lại luật cũ đã lưu ở bước chuẩn bị 1 → Publish, và đưa lại bản web trước. Sổ trên máy chủ mới (`donvi/{mã}`) không ảnh hưởng tới kho cũ.

## Kiểm thử

`may-chu-chung/kiem-thu/` (chỉ chạy trên Firebase Emulator): 33 bài kiểm luật + một bài chạy thử cả hai trang trong trình duyệt (máy tính và điện thoại).
