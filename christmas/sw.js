/* 메이마을 서비스워커 — v32 (PWA 홈 화면 앱 · TV 재생 안내 문구)
   · 범위: christmas/ (./) 안에서만 동작 — 같은 저장소의 jihoon-magazine/ 등에는 관여하지 않는다.
   · API(Supabase 등 다른 출처)는 절대 캐시하지 않고 그대로 통과시킨다(network-only).
   · HTML/JS/CSS/manifest: network-first — 최신을 먼저 받고, 오프라인일 때만 캐시로 연다.
   · 이미지/오디오/동영상: cache-first — 한 번 받은 정적 파일은 바로 캐시에서 연다.
*/
var CACHE = 'may-village-v32';
var SCOPE_PATH = new URL('./', self.location.href).pathname; // 예: /may-gacha/christmas/

var PRECACHE = [
  './', './index.html', './manifest.webmanifest',
  './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png',
  './css/style.css?v=32', './css/sosimi.css?v=32', './css/popupbook.css?v=32', './css/town.css?v=32',
  './css/cutgame.css?v=32', './css/binder.css?v=32', './css/v15.css?v=32', './css/v17.css?v=32',
  './js/data.js?v=32', './js/poca_data.js?v=32', './js/util.js?v=32', './js/sfx.js?v=32',
  './js/store.js?v=32', './js/poca.js?v=32', './js/music.js?v=32', './js/ui.js?v=32',
  './js/sosimi.js?v=32', './js/share.js?v=32', './js/pz.js?v=32', './js/intro.js?v=32',
  './js/flow.js?v=32', './js/village.js?v=32', './js/cabin.js?v=32', './js/popupbook.js?v=32',
  './js/market.js?v=32', './js/town.js?v=32', './js/cutgame.js?v=32', './js/shopui.js?v=32',
  './js/roombooks.js?v=32', './js/restore.js?v=32', './js/binder.js?v=32', './js/admin.js?v=32',
  './js/app.js?v=32'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (cache) {
      // 한 파일이 실패해도 설치 자체는 계속 진행한다
      return Promise.all(PRECACHE.map(function (u) {
        return cache.add(new Request(u, { cache: 'reload' })).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) {
        return k.indexOf('may-village-') === 0 && k !== CACHE;
      }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('message', function (e) {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (err) { return; }

  // 다른 출처(Supabase API, YouTube, 외부 이미지 등)는 캐시하지 않고 그대로 통과
  if (url.origin !== self.location.origin) return;

  // christmas/ 범위 밖(같은 저장소의 jihoon-magazine/ 등)은 건드리지 않는다
  if (url.pathname.indexOf(SCOPE_PATH) !== 0) return;

  // API 경로는 통과
  if (url.pathname.indexOf('/rest/v1/') !== -1 || url.pathname.indexOf('/auth/v1/') !== -1) return;

  // Range 요청(동영상 탐색 등)은 캐시를 거치지 않고 브라우저에 맡긴다
  if (req.headers.get('range')) return;

  var dest = req.destination || '';
  var ext = (url.pathname.match(/\.([a-z0-9]+)$/i) || [0, ''])[1].toLowerCase();
  var isStatic = dest === 'image' || dest === 'audio' || dest === 'video' || dest === 'font' ||
                 /^(webp|png|jpe?g|gif|svg|ico|mp4|webm|mp3|ogg|wav|m4a|woff2?|ttf)$/.test(ext);

  if (isStatic) {
    e.respondWith(cacheFirst(req));
  } else {
    e.respondWith(networkFirst(req));
  }
});

function cacheFirst(req) {
  return caches.open(CACHE).then(function (cache) {
    return cache.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok && res.status === 200) {
          cache.put(req, res.clone()).catch(function () {});
        }
        return res;
      });
    });
  });
}

function networkFirst(req) {
  return caches.open(CACHE).then(function (cache) {
    return fetch(req, { cache: 'no-store' }).then(function (res) {
      if (res && res.ok && res.status === 200) {
        cache.put(req, res.clone()).catch(function () {});
      }
      return res;
    }).catch(function () {
      return cache.match(req).then(function (hit) {
        if (hit) return hit;
        // 버전 쿼리가 달라도 같은 파일이 캐시에 있으면 그걸로
        return cache.match(req, { ignoreSearch: true }).then(function (hit2) {
          if (hit2) return hit2;
          if (req.mode === 'navigate') {
            return cache.match('./index.html').then(function (idx) {
              return idx || cache.match('./') || Response.error();
            });
          }
          return Response.error();
        });
      });
    });
  });
}
