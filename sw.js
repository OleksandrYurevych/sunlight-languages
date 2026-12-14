const CACHE = 'sunlight-languages-global-v114-ls-global-status';
const ROOT = new URL('./', self.location.href).href;
const ASSETS = ['./', './index.html', './sunlight-Education.mp3', './manifest.webmanifest', './icon-192.png', './icon-512.png', './languages-icon-192-661.png', './languages-icon-512-661.png', './apple-touch-icon-661.png', './languages.js', './game.js', './certificate.js', './certificate-template.jpg', './alpine-landscape.webp', './discount-certificate-art.jpg', './discount-telegram-qr.png', './grand-certificate-art.jpg'].map(path => new URL(path, ROOT).href);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(ASSETS.map(url => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('sunlight-languages-') && key !== CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const canonical = url.origin + url.pathname;
  const audioPack = canonical.startsWith(new URL('starter-audio/', ROOT).href) && /\.json$/.test(url.pathname);
  if (!ASSETS.includes(canonical) && !audioPack) return;
  const key = request.mode === 'navigate' ? ROOT : canonical;
  event.respondWith((async () => {
    try {
      const response = await fetch(request, { cache: 'no-store' });
      if (response.ok) {
        try {
          const cache = await caches.open(CACHE);
          await cache.put(key, response.clone());
        } catch (error) { console.warn('Sunlight cache write:', error); }
      }
      return response;
    } catch (error) {
      const cache = await caches.open(CACHE);
      return (await cache.match(key)) || Response.error();
    }
  })());
});
