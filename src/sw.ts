/**
 * Service Worker - 原生实现（无 Workbox 依赖）
 * 基于 Vue3 前端开发手册A.7章节约
 * 缓存策略：
 *   - API 响应：NetworkFirst（秒级超时）
 *   - 静态资源：CacheFirst
 *   - 图片：CacheFirst（30天过期）
 *   - 前端页面：StaleWhileRevalidate
 */

/// <reference lib="webworker" />

declare const self: ServiceWorkerGlobalScope;

// ==================== 类型定义 ====================

interface CacheConfig {
  name: string;
  maxEntries?: number;
  maxAgeSeconds?: number;
}

interface StrategyOptions {
  cacheName: string;
  networkTimeoutMs?: number;
  maxEntries?: number;
  maxAgeSeconds?: number;
}

// ==================== 常量配置 ====================

/**
 * 缓存版本。**任何缓存策略变更都必须提升此值** —— activate 会删掉所有不在
 * 当前 CACHE_CONFIGS 名单里的缓存，提升版本即等于一次性清掉旧策略留下的脏缓存。
 * 20261006-chenweihua：v1.0.0 → v1.1.0，清掉早期把 /studio/* 动态文档数据
 * 缓存进 precache 的那批脏响应（表现为「同一项目在自己浏览器是旧数据、换个浏览器却是新的」）。
 *
 * 20261016-安全修复：v1.1.0 → v1.2.0。v1.1.0 及更早版本会把携带 Authorization 的
 * 登录态 API 响应写进 api-cache 并保留 1 小时；本版起该类响应一律透传不缓存，
 * 提升版本号让 activate 清掉已落盘的旧缓存。
 */
const CACHE_VERSION = 'v1.2.0';

const PRECACHE_URLS: string[] = ['/', '/index.html', '/favicon.ico'];

const CACHE_CONFIGS: Record<string, CacheConfig> = {
  precache: {
    name: `precache-${CACHE_VERSION}`,
    maxEntries: 100,
    maxAgeSeconds: 7 * 24 * 60 * 60
  },
  api: {
    name: `api-cache-${CACHE_VERSION}`,
    maxEntries: 100,
    maxAgeSeconds: 60 * 60
  },
  static: {
    name: `static-cache-${CACHE_VERSION}`,
    maxEntries: 500,
    maxAgeSeconds: 30 * 24 * 60 * 60
  },
  image: {
    name: `image-cache-${CACHE_VERSION}`,
    maxEntries: 1000,
    maxAgeSeconds: 30 * 24 * 60 * 60
  },
  page: {
    name: `page-cache-${CACHE_VERSION}`,
    maxEntries: 50,
    maxAgeSeconds: 5 * 60 * 60
  }
};

// ==================== 工具函数 ====================

/**
 * 打开指定名称的缓存
 */
async function openCache(cacheName: string): Promise<Cache> {
  return await caches.open(cacheName);
}

/**
 * 检查缓存是否过期
 */
function isExpired(entry: Cache): boolean {
  const dateHeader = entry.headers.get('date');
  if (!dateHeader) return true;

  const cachedDate = new Date(dateHeader).getTime();
  const now = Date.now();
  return now - cachedDate > CACHE_CONFIGS.precache.maxAgeSeconds! * 1000;
}

/**
 * 删除过期条目
 */
async function cleanExpiredEntries(cache: Cache, maxEntries: number): Promise<void> {
  const keys = await cache.keys();
  if (keys.length >= maxEntries) {
    await cache.delete(keys[0]);
  }
}

/**
 * 判断请求是否为 API
 *
 * 20261006-chenweihua：除 /api/ 外，/studio/ 也是动态数据（项目/页面/画布内容）。
 * 之前只认 /api/，导致 /studio/* 的 GET 落进「其他资源 NetworkFirst」分支被缓存进
 * precache —— 网络一旦超过 3 秒超时就回吐旧响应，于是同一个项目在 A 浏览器读到旧
 * 数据、在 B 浏览器读到新数据。Studio 数据必须永远走网络（见 fetch 监听器的直接放行）。
 */
function isApiRequest(url: URL): boolean {
  return url.pathname.startsWith('/api/') || url.pathname.startsWith('/studio/');
}

/**
 * 判断请求是否为图片
 */
function isImageRequest(request: Request): boolean {
  return request.destination === 'image';
}

/**
 * 判断请求是否为静态资源
 */
function isStaticResource(url: URL): boolean {
  const staticExtensions = ['.js', '.css', '.woff', '.woff2', '.ttf', '.eot', '.map'];
  return staticExtensions.some(ext => url.pathname.endsWith(ext));
}

/**
 * 判断请求是否为前端页面
 */
function isPageRequest(request: Request, url: URL): boolean {
  return request.mode === 'navigate' && !url.pathname.startsWith('/api/') && !url.pathname.startsWith('/static/');
}

// ==================== 缓存策略实现 ====================

/**
 * NetworkFirst - 网络优先（API 响应）
 * 超时后返回缓存
 */
async function networkFirst(request: Request, options: StrategyOptions): Promise<Response> {
  const { cacheName, networkTimeoutMs = 3000 } = options;

  // 20261016-安全修复：携带 Authorization 的请求，其响应属于登录态业务数据
  // （用户信息、列表数据等），不落 CacheStorage —— 共享设备/离职交接场景下
  // 后续使用者可读缓存；SW 缓存也是 XSS 持久化的常见寄生位置。
  // 透传不缓存，由 NetworkFirst 退化为纯网络请求。
  const cache = request.headers.has('authorization') ? null : await openCache(cacheName);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), networkTimeoutMs);

  try {
    const networkResponse = await fetch(request, {
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (cache && networkResponse.ok) {
      const responseToCache = networkResponse.clone();
      cache.put(request, responseToCache);
    }

    return networkResponse;
  } catch {
    clearTimeout(timeoutId);

    const cachedResponse = cache ? await cache.match(request) : null;
    if (cachedResponse) {
      return cachedResponse;
    }

    return new Response(JSON.stringify({ error: 'Network error' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

/**
 * CacheFirst - 缓存优先（静态资源、图片）
 */
async function cacheFirst(request: Request, options: StrategyOptions): Promise<Response> {
  const { cacheName, maxEntries, maxAgeSeconds } = options;

  const cache = await openCache(cacheName);
  const cachedResponse = await cache.match(request);

  if (cachedResponse) {
    if (maxAgeSeconds) {
      const dateHeader = cachedResponse.headers.get('date');
      if (dateHeader) {
        const cachedTime = new Date(dateHeader).getTime();
        const now = Date.now();
        if (now - cachedTime < maxAgeSeconds * 1000) {
          return cachedResponse;
        }
      }
    } else {
      return cachedResponse;
    }
  }

  try {
    const networkResponse = await fetch(request);

    if (networkResponse.ok) {
      if (maxEntries) {
        await cleanExpiredEntries(cache, maxEntries);
      }
      cache.put(request, networkResponse.clone());
    }

    return networkResponse;
  } catch {
    return (
      cachedResponse ||
      new Response('Resource not available', {
        status: 503,
        statusText: 'Service Unavailable'
      })
    );
  }
}

/**
 * StaleWhileRevalidate - 返回缓存同时更新（前端页面）
 */
async function staleWhileRevalidate(request: Request, options: StrategyOptions): Promise<Response> {
  const { cacheName } = options;

  const cache = await openCache(cacheName);
  const cachedResponse = await cache.match(request);

  const fetchPromise = fetch(request)
    .then(async networkResponse => {
      if (networkResponse.ok) {
        cache.put(request, networkResponse.clone());
      }
      return networkResponse;
    })
    .catch(() => null);

  return (
    cachedResponse ||
    (await fetchPromise) ||
    new Response('Page not available', {
      status: 503,
      statusText: 'Service Unavailable'
    })
  );
}

// ==================== 事件处理 ====================

/**
 * 安装事件 - 预缓存关键资源
 */
self.addEventListener('install', (event: ExtendableEvent) => {
  event.waitUntil(
    (async () => {
      const cache = await openCache(CACHE_CONFIGS.precache.name);

      const results = await Promise.allSettled(
        PRECACHE_URLS.map(async url => {
          try {
            const response = await fetch(url);
            if (response.ok) {
              await cache.put(url, response);
            }
          } catch {
            console.warn(`[SW] Failed to precache: ${url}`);
          }
        })
      );

      const failedCount = results.filter(r => r.status === 'rejected').length;
      if (failedCount > 0) {
        console.warn(`[SW] ${failedCount}/${PRECACHE_URLS.length} URLs failed to precache`);
      }

      await self.skipWaiting();
    })()
  );
});

/**
 * 激活事件 - 清理旧缓存
 */
self.addEventListener('activate', (event: ExtendableEvent) => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();
      const currentCacheNames = Object.values(CACHE_CONFIGS).map(c => c.name);

      const deletePromises = cacheNames
        .filter(name => !currentCacheNames.includes(name))
        .map(name => caches.delete(name));

      await Promise.all(deletePromises);

      await self.clients.claim();
    })()
  );
});

/**
 * 请求拦截 - 根据类型选择缓存策略
 */
self.addEventListener('fetch', (event: FetchEvent) => {
  const { request } = event;
  const url = new URL(request.url);

  // 跳过非同源请求
  if (url.origin !== self.location.origin) {
    return;
  }

  // 20261006-chenweihua：Studio 是动态文档数据（项目/页面/画布/偏好），一律不拦截、
  // 不缓存，交给浏览器原生网络。放进任何缓存策略都会让「刷新后看到的是旧快照」，
  // 且与别的浏览器不一致。必须放在 method 判断之前 —— GET 也要放行。
  if (url.pathname.startsWith('/studio/')) {
    return;
  }

  // 跳过 POST、PUT、DELETE 等非幂等请求
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return;
  }

  let strategy: (req: Request) => Promise<Response>;

  if (isApiRequest(url)) {
    // API 响应：NetworkFirst（秒级超时）
    strategy = req =>
      networkFirst(req, {
        cacheName: CACHE_CONFIGS.api.name,
        networkTimeoutMs: 3000,
        maxEntries: CACHE_CONFIGS.api.maxEntries,
        maxAgeSeconds: CACHE_CONFIGS.api.maxAgeSeconds
      });
  } else if (isImageRequest(request)) {
    // 图片：CacheFirst（30天过期）
    strategy = req =>
      cacheFirst(req, {
        cacheName: CACHE_CONFIGS.image.name,
        maxEntries: CACHE_CONFIGS.image.maxEntries,
        maxAgeSeconds: CACHE_CONFIGS.image.maxAgeSeconds
      });
  } else if (isStaticResource(url)) {
    // 静态资源：CacheFirst
    strategy = req =>
      cacheFirst(req, {
        cacheName: CACHE_CONFIGS.static.name,
        maxEntries: CACHE_CONFIGS.static.maxEntries,
        maxAgeSeconds: CACHE_CONFIGS.static.maxAgeSeconds
      });
  } else if (isPageRequest(request, url)) {
    // 前端页面：StaleWhileRevalidate
    strategy = req =>
      staleWhileRevalidate(req, {
        cacheName: CACHE_CONFIGS.page.name,
        maxEntries: CACHE_CONFIGS.page.maxEntries
      });
  } else {
    // 其他资源：使用 NetworkFirst
    strategy = req =>
      networkFirst(req, {
        cacheName: CACHE_CONFIGS.precache.name,
        networkTimeoutMs: 3000
      });
  }

  event.respondWith(strategy(request));
});

/**
 * 消息处理 - 支持手动刷新缓存
 */
self.addEventListener('message', (event: ExtendableMessageEvent) => {
  const { type, payload } = event.data as { type: string; payload?: unknown };

  switch (type) {
    case 'SKIP_WAITING':
      self.skipWaiting();
      break;

    case 'CLEAR_CACHE':
      event.waitUntil(
        (async () => {
          const cacheNames = Object.values(CACHE_CONFIGS).map(c => c.name);
          await Promise.all(cacheNames.map(name => caches.delete(name)));
          return true;
        })()
      );
      event.ports[0]?.postMessage({ success: true });
      break;

    case 'GET_VERSION':
      event.ports[0]?.postMessage({ version: CACHE_VERSION });
      break;

    default:
      console.warn(`[SW] Unknown message type: ${type}`);
  }
});

// ==================== 导出类型供外部使用 ====================

export type { CacheConfig, StrategyOptions };
export {
  CACHE_VERSION,
  CACHE_CONFIGS,
  openCache,
  isApiRequest,
  isImageRequest,
  isStaticResource,
  isPageRequest,
  networkFirst,
  cacheFirst,
  staleWhileRevalidate
};
