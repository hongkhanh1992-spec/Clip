// Lưu sẵn ứng dụng để chạy khi không có mạng. Đổi VERSION mỗi khi sửa file.
const VERSION = "dcat-v65";
const FILES = ["./", "./index.html", "./manifest.webmanifest", "./apple-touch-icon.png", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png", "./muon-tra.html", "./muon-tra.webmanifest"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Có mạng thì lấy bản mới nhất, mất mạng thì dùng bản đã lưu.
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    // no-cache: luôn hỏi máy chủ có bản mới không, không dùng bản cũ trong bộ nhớ đệm trình duyệt.
    (new URL(e.request.url).origin === location.origin ? fetch(e.request.url, {cache: "no-cache", credentials: "same-origin"}) : fetch(e.request)).then(r => {
      const copy = r.clone();
      caches.open(VERSION).then(c => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match(e.request, {ignoreSearch: true}))
  );
});
