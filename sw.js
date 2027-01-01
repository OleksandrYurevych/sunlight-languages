const CACHE = 'sunlight-languages-global-v121-vocabulary-packs';
const ROOT = new URL('./', self.location.href).href;
const ASSETS = ['./', './index.html', './sunlight-Education.mp3', './manifest.webmanifest', './icon-192.png', './icon-512.png', './languages-icon-192-661.png', './languages-icon-512-661.png', './apple-touch-icon-661.png', './vocabulary-manifest.js', './vocabulary-loader.js', './game.js', './game-locales.js', './language-flag-picker.js', './certificate.js', './certificate-template.jpg', './alpine-landscape.webp', './discount-certificate-art.jpg', './discount-telegram-qr.png', './grand-certificate-art.jpg'].map(path => new URL(path, ROOT).href);

const MAX_AUDIO_PACKS=100;
let writes=Promise.resolve();
function safeStore(cache,key,response){if(response.status!==200||response.redirected||/\b(?:private|no-store)\b/i.test(response.headers.get('cache-control')||''))return Promise.resolve();const copy=response.clone();const job=writes.catch(()=>{}).then(async()=>{await cache.put(key,copy);const dynamic=(await cache.keys()).filter(req=>!ASSETS.includes(req.url));for(const req of dynamic.slice(0,Math.max(0,dynamic.length-MAX_AUDIO_PACKS)))await cache.delete(req)});writes=job;return job;}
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
    const old=keys.filter(key => key.startsWith('sunlight-languages-') && key !== CACHE);
    // The previous app cached every language in one public file. Preserve that existing offline copy.
    const legacyKey=new URL('./languages.js',ROOT).href;
    try{const legacyCache=await caches.open('sunlight-vocabulary-legacy');if(!(await legacyCache.match(legacyKey))){for(const key of old){const previous=await caches.open(key),data=await previous.match(legacyKey);if(data){await legacyCache.put(legacyKey,data);break;}}}}catch(error){console.warn('Sunlight legacy vocabulary migration:',error);old.length=0;}
    await Promise.all(old.map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.headers.has('authorization') || request.headers.has('range') || request.cache==='no-store') return;
  const url = new URL(request.url);
  if ([...url.searchParams.keys()].some(key=>key!=='v')) return;
  const canonical = url.origin + url.pathname;
  const audioPack = canonical.startsWith(new URL('starter-audio/', ROOT).href) && /\.json$/.test(url.pathname);
  if (!ASSETS.includes(canonical) && !audioPack) return;
  const key = request.mode === 'navigate' ? ROOT : canonical;
  event.respondWith((async () => {
    try {
      const response = await fetch(request, { cache: 'no-cache' });
      if (response.ok) {
        try {
          const cache = await caches.open(CACHE);
          await safeStore(cache,key,response);
        } catch (error) { console.warn('Sunlight cache write:', error); }
      }
      return response;
    } catch (error) {
      const cache = await caches.open(CACHE);
      return (await cache.match(key)) || Response.error();
    }
  })());
});
