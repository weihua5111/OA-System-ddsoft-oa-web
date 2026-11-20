/**
 * 全站 Service Worker（P2-T35-02 / 文档 11 §18.13）。
 * 合法纯 JS（旧版含 TS 注解导致注册失败）。
 * 策略：静态 CacheFirst；导航 NetworkFirst→index.html；API 不落盘。
 * 20260923-chenweihua
 */

/* eslint-disable no-restricted-globals */

// 20261006-chenweihua：v2 → v3。activate 会删掉所有不在 keep 名单里的缓存，
// 提升版本即一次性清掉旧策略留下的脏缓存（旧版把 /studio/* 动态数据缓存进 PAGE，
// 且把源码模块当静态资源 cacheFirst —— 表现为「同一项目在自己浏览器是旧数据、
// 换个浏览器却是新的」）。
// 2026-11-09：v3 → v4。旧版 cacheFirst 只判断 res.ok，服务器把缺失的带 hash chunk
// 回落成 index.html 时会返回 200 + text/html，被当成静态资源长期缓存；此后动态 import
// 永远拿到 HTML（强刷也修不好）。提升版本号让 activate 一次性清掉这批脏缓存。
const CACHE_VERSION = 'studio-pwa-v4';
const PRECACHE = `precache-${CACHE_VERSION}`;
const STATIC = `static-${CACHE_VERSION}`;
const PAGE = `page-${CACHE_VERSION}`;

const PRECACHE_URLS = ['/', '/index.html', '/favicon.svg', '/manifest.webmanifest'];

function isApiPath(pathname) {
  return (
    pathname.startsWith('/api/') ||
    pathname.startsWith('/dev-api') ||
    pathname.startsWith('/prod-api')
  );
}

function isStaticPath(pathname) {
  return /\.(?:js|css|mjs|map|woff2?|ttf|eot|svg|png|jpe?g|gif|webp|ico)$/i.test(pathname);
}

function isModuleAsset(pathname) {
  return /\.(?:m?js|wasm)$/i.test(pathname);
}

/**
 * 静态资源响应能否进缓存。
 * 服务器把缺失的 chunk 回落到 index.html 时是 200 + text/html，旧逻辑只判 res.ok
 * 就把 HTML 存进 STATIC；cacheFirst 之后不再回源，模块脚本会一直因 MIME 不符而失败。
 * 因此模块资源必须校验 Content-Type，其余资源至少不能是 HTML。
 */
function isCacheableAsset(response, pathname) {
  if (!response.ok) return false;
  const type = response.headers.get('content-type') || '';
  if (isModuleAsset(pathname)) return /\b(?:javascript|ecmascript|wasm)\b/i.test(type);
  return !/text\/html/i.test(type);
}

/**
 * 应用外壳（HTML）导航路径。
 * 20261006-chenweihua：/studio/* 已改为一律放行（见 fetch 监听器），不再由 SW 处理，
 * 故这里只保留根路径 —— 外壳走 NetworkFirst，离线时回落 index.html。
 */
function isShellNavigate(pathname) {
  return pathname === '/' || pathname === '/index.html';
}

self.addEventListener('install', event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(PRECACHE);
      await Promise.all(
        PRECACHE_URLS.map(async url => {
          try {
            const res = await fetch(url, { cache: 'reload' });
            if (res.ok) await cache.put(url, res);
          } catch {
            // 预缓存单项失败不阻断安装
          }
        })
      );
      // 不在此 skipWaiting：等页面点「更新」再激活，避免无提示硬切。20260923-chenweihua
    })()
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      const keep = new Set([PRECACHE, STATIC, PAGE]);
      const names = await caches.keys();
      await Promise.all(names.filter(n => !keep.has(n)).map(n => caches.delete(n)));
      await self.clients.claim();
    })()
  );
});

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const pathname = new URL(request.url).pathname;
  const hit = await cache.match(request);
  if (hit && isCacheableAsset(hit, pathname)) return hit;
  // 命中但类型不对（历史脏缓存），删掉再回源，让已污染的浏览器也能自愈
  if (hit) await cache.delete(request);
  const res = await fetch(request);
  if (isCacheableAsset(res, pathname)) await cache.put(request, res.clone());
  return res;
}

async function networkFirstPage(request) {
  const cache = await caches.open(PAGE);
  try {
    const res = await fetch(request);
    if (res.ok) await cache.put(request, res.clone());
    return res;
  } catch {
    const hit = await cache.match(request);
    if (hit) return hit;
    const shell = (await caches.open(PRECACHE)).match('/index.html');
    return (await shell) || new Response('Offline', { status: 503, statusText: 'Offline' });
  }
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' && request.method !== 'HEAD') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // API / WebSocket 升级路径：绝不缓存，交给网络
  if (isApiPath(url.pathname) || url.pathname.startsWith('/ws-')) return;

  // Studio 动态文档数据（项目 / 页面 / 画布 / 偏好）：一律放行，绝不缓存。
  // 20261006-chenweihua：此前 /studio/* 走 networkFirstPage 落进 PAGE 缓存，网络一旦
  // 抖动就回吐旧快照；而画布背景、组件库这些正是「同一项目在两台浏览器不一致」的来源。
  // 必须放在 navigate 判断之前 —— 编辑器外壳（/studio/editor/...）也一并走网络。
  if (url.pathname.startsWith('/studio/')) return;

  // 20261112-chenweihua：登录态媒体资源（IM 图片/头像/附件等）绝不进长缓存（审计 L8）——
  // cacheFirst 无 TTL，共享设备上登出后私有图片仍残留；这些路径交给网络
  const MEDIA_PREFIXES = ['/im/', '/filemanager/', '/avatar/', '/userfiles/', '/workflow/', '/community/', '/cms/', '/meeting/', '/personnel/', '/wiki/'];
  if (MEDIA_PREFIXES.some(p => url.pathname.startsWith(p))) return;

  if (request.mode === 'navigate' || isShellNavigate(url.pathname)) {
    event.respondWith(networkFirstPage(request));
    return;
  }

  if (isStaticPath(url.pathname) || url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(request, STATIC));
  }
});

self.addEventListener('message', event => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;
  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (data.type === 'CLEAR_CACHE') {
    event.waitUntil(
      caches.keys().then(names => Promise.all(names.map(n => caches.delete(n))))
    );
  }
  // 页面空闲后把首屏已加载的静态资源回填缓存；URL 由页面从 performance 里取，
  // 这里只读不发起新路由请求，失败项静默跳过，不影响缓存里的其它资源。
  if (data.type === 'WARM_STATIC' && Array.isArray(data.urls)) {
    event.waitUntil(
      (async () => {
        const cache = await caches.open(STATIC);
        await Promise.all(
          data.urls.slice(0, 60).map(async url => {
            try {
              const res = await fetch(url, { cache: 'force-cache' });
              if (isCacheableAsset(res, new URL(url).pathname)) await cache.put(url, res.clone());
            } catch {
              // 单项失败不影响其它资源
            }
          })
        );
      })()
    );
  }
});
