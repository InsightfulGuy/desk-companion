// Minimal service worker: keeps the app shell (HTML, JS, CSS) available offline.
// API calls (Supabase, transit, weather) are never cached here, so the app
// never shows stale live data. It shows "No live data" instead.
const CACHE = 'desk-companion-shell-v1';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  // Only handle GET requests to our own origin (the app shell).
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;

  // Network first, cache as fallback: always fresh when online, still works offline.
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        return response;
      })
      .catch(() =>
        caches.match(event.request).then((hit) => hit || caches.match(new URL('./', self.registration.scope).href)),
      ),
  );
});
