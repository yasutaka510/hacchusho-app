/* sw.js
 * 発注書作成アプリを電波の悪い場所でも起動・使用できるようにするための
 * オフラインキャッシュ（アプリ本体とテンプレートを保持する）。
 */

const CACHE_NAME = 'hacchusho-app-v1';
const CACHE_FILES = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './js/app.js',
  './js/order-builder.js',
  './js/share.js',
  './lib/exceljs.min.js',
  './template/order-template.xlsx',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CACHE_FILES))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

// stale-while-revalidate: キャッシュがあれば即座にそれを返して表示を速くしつつ、
// 裏で必ずネットワークから最新版を取りに行ってキャッシュを更新する。
// これにより、アプリを更新するたびにキャッシュ名を上げなくても次回アクセス時に反映される。
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(event.request);
      const networkFetch = fetch(event.request)
        .then((response) => {
          if (response && response.ok) {
            cache.put(event.request, response.clone());
          }
          return response;
        })
        .catch(() => null);

      if (cached) {
        networkFetch;
        return cached;
      }
      return (await networkFetch) || Response.error();
    })
  );
});
