const CACHE_NAME = 'cxc-station-v1';

self.addEventListener('install', (event) => {
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
        ).then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    if (event.request.method !== 'GET') return;

    const url = new URL(event.request.url);
    // Bỏ qua mọi kết nối ngoài (Firebase, Google Fonts...) để không ảnh hưởng tốc độ & dữ liệu thật
    if (url.origin !== self.location.origin) return;

    // Ưu tiên lấy từ bộ nhớ đệm cho hình ảnh & âm thanh để mở tức thì
    if (url.pathname.includes('/assets/images/') || url.pathname.includes('/assets/audio/')) {
        event.respondWith(
            caches.match(event.request).then((cached) => {
                if (cached) return cached;
                return fetch(event.request).then((res) => {
                    if (res && res.status === 200) {
                        const clone = res.clone();
                        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
                    }
                    return res;
                });
            })
        );
        return;
    }

    // HTML/CSS/JS luôn ưu tiên bản mới nhất từ mạng (để mỗi lần bạn push code mới là web cập nhật ngay)
    event.respondWith(
        fetch(event.request)
            .then((res) => {
                if (res && res.status === 200) {
                    const clone = res.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
                }
                return res;
            })
            .catch(() => caches.match(event.request))
    );
});