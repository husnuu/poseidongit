/**
 * Poseidon Onboard service worker (/onboard/sw.js, kapsam /onboard/). Denizde bağlantı zayıf:
 *  - Portal sayfaları ve /api/onboard/live: önce ağ (4–6 sn), yanıt yoksa son kopya.
 *  - /_next/static: önbellekten (dosya adları sürümlü).
 *  - Sanity görselleri: önbellekteki hemen, arkada yenilenir (en fazla 60 görsel).
 * Sipariş, ödeme, concierge, takip sayfaları/uçları ve canlı harita hiçbir zaman önbelleğe alınmaz.
 */
export const dynamic = 'force-static'

const SW = `
const V = 'onboard-v2';
const PAGES = V + '-pages', API = V + '-api', STATIC = V + '-static', IMG = V + '-img';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('onboard-') && !k.startsWith(V + '-')).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

function timeout(ms) { return new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms)); }

async function networkFirst(req, cacheName, key, ms) {
  const cache = await caches.open(cacheName);
  try {
    const res = await Promise.race([fetch(req), timeout(ms)]);
    if (res && res.ok) cache.put(key, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(key);
    if (hit) return hit;
    throw err;
  }
}

async function cacheFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res && res.ok) cache.put(req, res.clone());
  return res;
}

async function trim(cache, max) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

async function staleWhileRevalidate(req, cacheName, max) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req);
  const update = fetch(req).then((res) => {
    if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()).then(() => trim(cache, max));
    return res;
  }).catch(() => hit);
  return hit || update;
}

// Yalnızca portalın kendisi: /onboard ve /onboard/<kod> (takip sayfaları gizli anahtar taşır, saklanmaz;
// /onboard/harita canlı VesselFinder haritasıdır, saklanmaz).
function isPortalPage(p) { return p === '/onboard' || (p !== '/onboard/harita' && /^\\/onboard\\/[a-z0-9]{6,16}\\/?$/.test(p)); }

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (req.mode === 'navigate' && isPortalPage(url.pathname)) {
      // Anahtar: yol + dil (görünüm ?v= farkı önemli değil, içerik aynı).
      const key = url.pathname + (url.searchParams.get('lang') === 'en' ? '?lang=en' : '');
      e.respondWith(networkFirst(req, PAGES, key, 4000));
      return;
    }
    if (url.pathname === '/api/onboard/live') {
      e.respondWith(networkFirst(req, API, url.pathname + url.search, 6000));
      return;
    }
    if (url.pathname.startsWith('/_next/static/')) {
      e.respondWith(cacheFirst(req, STATIC));
      return;
    }
    if (url.pathname.startsWith('/menu/') && /\\.(jpe?g|png|webp|avif)$/.test(url.pathname)) {
      e.respondWith(staleWhileRevalidate(req, IMG, 60));
    }
    return;
  }
  if (url.hostname === 'cdn.sanity.io' && url.pathname.startsWith('/images/')) {
    e.respondWith(staleWhileRevalidate(req, IMG, 60));
  }
});
`

export function GET() {
  return new Response(SW, {
    headers: {
      'Content-Type': 'application/javascript; charset=utf-8',
      'Cache-Control': 'no-cache, max-age=0',
      'Service-Worker-Allowed': '/onboard/',
    },
  })
}
