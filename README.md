# Phát thanh Măng non – "Em yêu văn hóa Việt Nam – Tự hào bản sắc dân tộc"

Video có lời đọc hưởng ứng Ngày Văn hóa Việt Nam 24/11.

- Video: `output/phat_thanh_mang_non_van_hoa_viet_nam.mp4` (1920×1080, ~5 phút)
- Phụ đề rời: `output/phu_de.srt`
- Kịch bản lời đọc (sửa được): `script.txt`

## Dựng lại video
```
pip install piper-tts numpy soundfile pillow
# tải giọng đọc tiếng Việt (vi_VN-vais1000-medium) và giải nén vào thư mục voice/
curl -L https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-vi_VN-vais1000-medium.tar.bz2 | tar xj
mv vits-piper-vi_VN-vais1000-medium voice
python3 build.py
```
Giọng đọc là giọng nữ tổng hợp (offline); nhạc nền do chương trình tự tạo (không dùng bài hát có bản quyền).

---

# Sổ theo dõi dụng cụ an toàn điện

Ứng dụng web 1 file: `dung-cu-an-toan/index.html` — mở trực tiếp bằng trình duyệt (máy tính hoặc điện thoại), không cần cài đặt, không cần mạng.

- Tra cứu nhanh hạn thí nghiệm lại theo loại dụng cụ và ngày thí nghiệm gần nhất.
- Lập sổ dụng cụ (loại, mã số, cấp điện áp, đơn vị quản lý, ngày thí nghiệm, chu kỳ), tự tính ngày hết hạn.
- Cảnh báo Quá hạn / Sắp hết hạn (mặc định trước 30 ngày), lọc, tìm kiếm, nút "Đã TN lại" để cập nhật ngày thí nghiệm mới.
- Xuất Excel (.xlsx) theo mẫu "Bản ghi kết quả kiểm tra, thử nghiệm": mỗi dụng cụ một khối 3 dòng (Stt, tên, đơn vị, mã hiệu, nước SX, năm SX, ngày cấp phát, số BBTN, ngày TN, hạn TN, ô thông tin) kèm tem QR; thông tin đơn vị, số văn bản, thành viên sửa trong Cài đặt → Mẫu xuất Excel. Ngoài ra còn xuất CSV, sao lưu/nhập JSON, in danh sách.
- Chu kỳ thí nghiệm mặc định chỉ để tham khảo — hãy sửa trong phần "Cài đặt chu kỳ" cho đúng quy định của đơn vị.
- Dữ liệu lưu trên từng máy; có thể đồng bộ giữa các máy qua Google Sheets (xem bên dưới). Nên xuất file sao lưu định kỳ.

## Đồng bộ giữa các máy (Google Sheets)

Mọi bản app (Windows, iPhone, Android, web) dùng chung một dữ liệu: sửa ở máy nào thì máy khác tự cập nhật khi có mạng (khi mở app, mỗi phút, khi quay lại app). Mất mạng vẫn dùng bình thường, thay đổi được gửi khi có mạng lại.

Cài đặt một lần (miễn phí, cần tài khoản Google):
1. Tạo một Google Sheet mới (sheets.google.com), đặt tên tuỳ ý.
2. **Tiện ích mở rộng → Apps Script**, xoá nội dung có sẵn, dán toàn bộ file `dung-cu-an-toan/dong-bo-google-sheets.gs`, bấm **Lưu**.
3. **Triển khai → Tùy chọn triển khai mới** → biểu tượng bánh răng → **Ứng dụng web**. "Thực thi dưới dạng": **Tôi**; "Người có quyền truy cập": **Bất kỳ ai** → **Triển khai** → cấp quyền cho tài khoản của bạn (nếu hiện "Google chưa xác minh ứng dụng này": Nâng cao → Đi tới …).
4. Chép **URL ứng dụng web** (kết thúc bằng `/exec`).
5. Trên máy có dữ liệu đầy đủ nhất (thường là máy Windows): app → Cài đặt → **Đồng bộ giữa các máy** → dán địa chỉ → **Kết nối**.
6. Máy khác: trên máy đã kết nối bấm **Mã QR để kết nối máy khác**, rồi trên máy mới dùng ô **Kiểm tra bằng mã QR** để quét (hoặc dán địa chỉ vào ô gõ mã số / ô địa chỉ trong Cài đặt).

- Dữ liệu trên máy mới được gộp vào dữ liệu chung, không bị mất. Sửa cùng một dụng cụ ở hai máy thì bản sửa sau cùng được giữ; xoá cũng được đồng bộ.
- Trang **Danh sách dụng cụ** trong Google Sheet tự cập nhật để xem / in; sửa trên trang đó không được đưa ngược vào app.
- Giữ kín địa chỉ `/exec`: ai có địa chỉ này đều đọc/sửa được dữ liệu. Muốn chặt hơn, đặt `MA_BAO_VE` trong Apps Script và nhập cùng mã ở mọi máy.
- Khi sửa file `.gs`, phải **Triển khai → Quản lý triển khai → Sửa → Phiên bản mới** thì mới có hiệu lực (địa chỉ giữ nguyên).

## Kiểm tra bằng mã QR

- **Công cụ in tem QR** (nút trên danh sách, hoặc "In tem này" trong cửa sổ QR):
  - Khổ có sẵn: decal A4 24 tem 70×37, 16 tem 105×37, 21 tem 63,5×38,1, 14 tem 105×42,3, 40 tem 48,5×25,4, 65 tem 38,1×21,2 mm; máy in tem nhiệt 40×30, 50×30, 60×40, 70×50 mm; hoặc tự nhập kích thước, số cột/hàng, lề.
  - Chọn dụng cụ (tìm, lọc theo trạng thái), số tem mỗi dụng cụ, in tiếp từ ô số N trên tờ decal dùng dở, chỉnh lệch ngang/dọc theo máy in.
  - Chọn nội dung tem: dòng tiêu đề (tên đơn vị), loại, mã số, cấp điện áp, đơn vị, ngày thí nghiệm, hạn, đường cắt. Xem trước đúng tỉ lệ; khi in đặt tỉ lệ 100%, không co giãn.
- **Kiểm tra:** ô **Kiểm tra bằng mã QR** ở đầu trang → **Quét bằng camera**, **Chọn ảnh tem QR**, hoặc gõ mã số. Kết quả hiện rõ: CÒN HẠN / SẮP HẾT HẠN / QUÁ HẠN – KHÔNG ĐƯỢC SỬ DỤNG.
- Tem chứa sẵn thông tin dụng cụ nên máy chưa có sổ vẫn kiểm tra được (và có nút thêm vào sổ). Nếu sổ có ngày thí nghiệm mới hơn tem, app dùng ngày trong sổ và nhắc in lại tem.
- Tem chứa địa chỉ web của app (đặt trong Cài đặt → Tem mã QR): khi đã đưa app lên web, quét bằng camera thường của điện thoại sẽ mở thẳng kết quả.
- Thư viện nhúng sẵn: qrcode-generator 1.4.4 (MIT), jsQR 1.4.0 (Apache-2.0).

## Bản Android (APK)

- File cài đặt: `android/DungCuAnToanDien.apk` (Android 5.0 trở lên). Chép vào điện thoại, mở file và cho phép "Cài ứng dụng không rõ nguồn gốc".
- Trong app: "Xuất Excel/ sao lưu" sẽ hỏi nơi lưu file; "Nhập file sao lưu" mở trình chọn file; "In danh sách" dùng chức năng in/lưu PDF của Android.
- Dựng lại APK sau khi sửa `dung-cu-an-toan/index.html`: chạy `android/build-apk.sh` (hướng dẫn cài công cụ ở đầu file).
- Bản cập nhật phải được ký bằng cùng file khoá `android/app.keystore` (không đưa lên git) thì mới cài đè được mà không mất dữ liệu.
- Bản 1.6 ký bằng khoá mới (khoá cũ đã mất): phải gỡ bản cũ trước khi cài. Nếu đã bật đồng bộ thì dữ liệu tự tải lại từ Google Sheets sau khi cài.

## Bản iPhone / iPad (ứng dụng web cài lên màn hình chính)

Thư mục `dung-cu-an-toan/` là ứng dụng web cài được (PWA), chạy cả khi không có mạng.
1. Mở địa chỉ trang bằng **Safari** trên iPhone.
2. Bấm nút **Chia sẻ** → **Thêm vào MH chính** → **Thêm**.
3. Mở app từ biểu tượng trên màn hình chính (dữ liệu của app này tách riêng với dữ liệu trong Safari).
- "Xuất Excel / sao lưu" mở bảng Chia sẻ của iOS → chọn **Lưu vào Tệp**, Zalo, Mail…
- Khi sửa file, tăng `VERSION` trong `sw.js` để máy tải bản mới.

## Bản iOS (file cài .ipa)

- File: `ios/DungCuAnToan.ipa` (iPhone/iPad, iOS 14 trở lên). File **chưa ký**: iPhone chỉ cài được sau khi ký bằng Apple ID, ví dụ dùng **Sideloadly** (Windows/Mac) hoặc **AltStore**.
  - Apple ID miễn phí: app chạy 7 ngày, sau đó cắm máy ký lại (dữ liệu vẫn giữ nếu không gỡ app).
  - Tài khoản Apple Developer (99 USD/năm): 1 năm.
- Lần đầu mở app: Cài đặt → Cài đặt chung → Quản lý VPN & thiết bị → tin cậy Apple ID của bạn. iOS 16 trở lên còn phải bật Cài đặt → Quyền riêng tư & Bảo mật → **Chế độ nhà phát triển**.
- Dựng lại: `ios/build-ipa.sh` (chạy trên Linux, cần clang + lld; không cần Xcode).

## Project Xcode (dựng và ký bản iOS trên máy Mac)

Thư mục `ios/Xcode/` (Swift, iOS 14+, iPhone và iPad). Giao diện lấy trực tiếp từ `dung-cu-an-toan/index.html`, nên sửa file đó là app iOS cũng được cập nhật khi dựng lại.

1. Cài **Xcode** (App Store) trên máy Mac. Mở `ios/Xcode/DungCuAnToan.xcodeproj`.
2. Xcode → Settings → Accounts: thêm Apple ID.
3. Chọn target **DungCuAnToan** → tab **Signing & Capabilities** → **Team**: chọn Apple ID của bạn. Nếu báo trùng mã gói, đổi **Bundle Identifier** (ví dụ `com.tenban.dungcuantoan`).
4. Cắm iPhone, chọn iPhone ở thanh trên cùng, bấm ▶ (Run). Lần đầu: trên iPhone vào Cài đặt → Cài đặt chung → Quản lý VPN & thiết bị → tin cậy; iOS 16+ bật **Chế độ nhà phát triển**.
- Apple ID miễn phí: app chạy 7 ngày, bấm Run lại để gia hạn. Tài khoản Apple Developer: 1 năm, có thể đưa lên TestFlight / App Store (Product → Archive).

## Bản Windows 10/11

- File: `windows/DungCuAnToanDien.exe` (khoảng 110 KB, không cần cài đặt). Chép vào máy và bấm đúp để chạy.
- Chương trình mở giao diện trong cửa sổ riêng bằng Microsoft Edge có sẵn trên Windows 10 (hoặc Google Chrome); không có Edge/Chrome thì mở bằng trình duyệt mặc định.
- Dữ liệu lưu tại `%LOCALAPPDATA%\DungCuAnToanDien\profile` — thay file .exe bản mới vẫn giữ nguyên dữ liệu.
- Lần đầu chạy, nếu Windows báo "Windows đã bảo vệ máy tính của bạn": bấm **Thông tin thêm → Vẫn chạy**.
- Dựng lại: `windows/build-exe.sh` (Linux + MinGW).
