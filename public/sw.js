/**
 * 全站 Service Worker（P2-T35-02 / 文档 11 §18.13）。
 * 合法纯 JS（旧版含 TS 注解导致注册失败）。
 * 策略：静态 CacheFirst；导航 NetworkFirst→index.html；API 不落盘。
 * 20260923-chenweihua
 */

/* eslint-disable no-restricted-globals */

const CACHE_VERSION = 'studio-pwa-v2';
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

function isStudioNavigate(pathname) {
  return pathname === '/' || pathname === '/index.html' || pathname.startsWith('/studio');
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
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) await cache.put(request, res.clone());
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

  if (request.mode === 'navigate' || isStudioNavigate(url.pathname)) {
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
});
