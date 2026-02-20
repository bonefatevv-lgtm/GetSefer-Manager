const CACHE_NAME = 'bookstore-v1';
const ASSETS = [
    './',
    './index.html',
    './styles.css',
    './script.js',
    './advanced.css',
    './stats.css',
    './icon.png',
    'https://unpkg.com/lucide@latest',
    'https://fonts.googleapis.com/css2?family=Rubik:wght@400;500;600;700&display=swap',
    'https://www.gstatic.com/firebasejs/9.22.0/firebase-app-compat.js',
    'https://www.gstatic.com/firebasejs/9.22.0/firebase-auth-compat.js',
    'https://www.gstatic.com/firebasejs/9.22.0/firebase-firestore-compat.js'
];

// Install Event
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => {
                return cache.addAll(ASSETS);
            })
    );
});

// Fetch Event
self.addEventListener('fetch', (event) => {
    event.respondWith(
        caches.match(event.request)
            .then((response) => {
                return response || fetch(event.request);
            })
    );
});
