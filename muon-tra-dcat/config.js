// Cấu hình máy chủ Firebase cho bản 2.0 (đăng nhập thật). Dùng chung cho Sổ dụng cụ và Mượn trả DCAT.
// apiKey: Firebase console → Project settings (bánh răng) → General → "Web API Key" (khoá này công khai, không phải mật khẩu;
// quyền thật nằm ở may-chu-chung/firestore.rules). Để trống apiKey thì app chỉ chạy trên máy, không đăng nhập máy chủ chung.
window.DCAT_FB = {
  projectId: "so-dcat",
  apiKey: "",
  authDomain: "so-dcat.firebaseapp.com",
  appId: ""
};
