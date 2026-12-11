Thử luật Firestore + mã đồng bộ trên máy chủ giả (Firestore emulator), không đụng dữ liệu thật.
1. npm i firebase-tools (ở thư mục tạm), rồi trong thư mục này:
   npx firebase emulators:exec --only firestore --project so-dcat "node thu-luat-emulator.js"
2. Thử cả luồng trên trình duyệt: chạy emulator (emulators:start, cổng 8085), phục vụ web ở http://localhost:8765
   (/ = don-vi-web/bo-cai, /so/ = dung-cu-an-toan-trang, /muon-tra/ = muon-tra-dcat-trang), rồi node thu-trinh-duyet-e2e.js
