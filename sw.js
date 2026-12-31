// โหลดจากเน็ตก่อน ถ้าไม่ได้ค่อยใช้ไฟล์ที่เก็บไว้
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((res) => {
    const copy = res.clone();
    if (res.ok) caches.open('pos-v2').then((c) => c.put(e.request, copy));
    return res;
  }).catch(() => caches.match(e.request)));
});
