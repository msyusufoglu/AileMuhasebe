// Aile Muhasebesi PWA - Service Worker
const CACHE_NAME = 'aile-muhasebesi-v1';
const STATIC_CACHE = 'static-v1';
const DYNAMIC_CACHE = 'dynamic-v1';

// Önbelleğe alınacak dosyalar
const STATIC_FILES = [
    '/',
    '/aile-muhasebesi.html',
    '/manifest.json',
    '/icons/icon-192.png',
    '/icons/icon-512.png',
    'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',
    'https://cdn.jsdelivr.net/npm/chart.js',
    'https://cdnjs.cloudflare.com/ajax/libs/lz-string/1.4.4/lz-string.min.js'
];

// Service Worker Kurulumu
self.addEventListener('install', (event) => {
    console.log('[Service Worker] Kuruluyor...');
    
    event.waitUntil(
        caches.open(STATIC_CACHE)
            .then((cache) => {
                console.log('[Service Worker] Statik dosyalar önbelleğe alınıyor');
                return cache.addAll(STATIC_FILES);
            })
            .then(() => {
                console.log('[Service Worker] Kurulum tamamlandı');
                return self.skipWaiting();
            })
            .catch((error) => {
                console.error('[Service Worker] Kurulum hatası:', error);
            })
    );
});

// Service Worker Aktivasyonu
self.addEventListener('activate', (event) => {
    console.log('[Service Worker] Aktifleştiriliyor...');
    
    event.waitUntil(
        caches.keys()
            .then((cacheNames) => {
                return Promise.all(
                    cacheNames
                        .filter((name) => name !== STATIC_CACHE && name !== DYNAMIC_CACHE)
                        .map((name) => {
                            console.log('[Service Worker] Eski önbellek siliniyor:', name);
                            return caches.delete(name);
                        })
                );
            })
            .then(() => {
                console.log('[Service Worker] Aktivasyon tamamlandı');
                return self.clients.claim();
            })
    );
});

// Ağ İsteklerini Yönetme (Cache First, then Network)
self.addEventListener('fetch', (event) => {
    const request = event.request;
    
    // Sadece GET isteklerini önbelleğe al
    if (request.method !== 'GET') {
        return;
    }
    
    event.respondWith(
        caches.match(request)
            .then((cachedResponse) => {
                if (cachedResponse) {
                    // Önbellekte var, önbellekten döndür
                    // Arka planda güncelle (stale-while-revalidate)
                    fetchAndCache(request);
                    return cachedResponse;
                }
                
                // Önbellekte yok, ağdan al ve önbelleğe ekle
                return fetchAndCache(request);
            })
            .catch(() => {
                // Hem önbellek hem ağ başarısız, offline sayfası göster
                if (request.destination === 'document') {
                    return caches.match('/aile-muhasebesi.html');
                }
                return new Response('Çevrimdışı - İçerik yüklenemedi', {
                    status: 503,
                    statusText: 'Service Unavailable'
                });
            })
    );
});

// Ağdan al ve önbelleğe kaydet
async function fetchAndCache(request) {
    try {
        const response = await fetch(request);
        
        // Geçerli bir yanıt mı kontrol et
        if (!response || response.status !== 200 || response.type !== 'basic') {
            // CDN yanıtlarını da önbelleğe al (opaque response)
            if (response && response.type === 'opaque') {
                const cache = await caches.open(DYNAMIC_CACHE);
                cache.put(request, response.clone());
            }
            return response;
        }
        
        // Önbelleğe kaydet
        const cache = await caches.open(DYNAMIC_CACHE);
        cache.put(request, response.clone());
        
        return response;
    } catch (error) {
        console.error('[Service Worker] Fetch hatası:', error);
        throw error;
    }
}

// Push Bildirimleri (gelecekte kullanılabilir)
self.addEventListener('push', (event) => {
    if (event.data) {
        const data = event.data.json();
        
        const options = {
            body: data.body || 'Yeni bildirim',
            icon: '/icons/icon-192.png',
            badge: '/icons/icon-72.png',
            vibrate: [100, 50, 100],
            data: {
                url: data.url || '/'
            }
        };
        
        event.waitUntil(
            self.registration.showNotification(data.title || 'Aile Muhasebesi', options)
        );
    }
});

// Bildirime tıklama
self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    
    event.waitUntil(
        clients.openWindow(event.notification.data.url || '/')
    );
});

// Arka plan senkronizasyonu (gelecekte kullanılabilir)
self.addEventListener('sync', (event) => {
    if (event.tag === 'sync-data') {
        console.log('[Service Worker] Arka plan senkronizasyonu');
        // Burada veri senkronizasyonu yapılabilir
    }
});
