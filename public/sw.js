/**
 * Service Worker for Design Editor
 * 实现资源离线缓存，提升加载速度
 */

const CACHE_NAME = 'design-editor-v1.0.0';
const DESIGN_CACHE_NAME = 'design-resources-v1.0.0';

// 需要缓存的静态资源
const STATIC_CACHE_URLS = [
  '/',
  '/ai-project',
  '/favicon.ico'
];

// 需要缓存的设计器资源
const DESIGN_CACHE_URLS = [
  // Design 核心文件
  '/design-editor',
  // 第三方库（如果托管在本地）
  // '/assets/fabric.js',
  // '/assets/element-plus.css'
];

// 安装事件
self.addEventListener('install', (event: ExtendableEvent) => {
  console.log('[Service Worker] 安装中...');
  
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[Service Worker] 缓存静态资源');
      return cache.addAll(STATIC_CACHE_URLS);
    })
  );
  
  // 立即激活新的 Service Worker
  self.skipWaiting();
});

// 激活事件
self.addEventListener('activate', (event: ExtendableEvent) => {
  console.log('[Service Worker] 激活中...');
  
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          // 删除旧版本的缓存
          if (cacheName !== CACHE_NAME && cacheName !== DESIGN_CACHE_NAME) {
            console.log('[Service Worker] 删除旧缓存:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  
  // 立即控制所有页面
  return self.clients.claim();
});

// 拦截网络请求
self.addEventListener('fetch', (event: FetchEvent) => {
  const { request } = event;
  const url = new URL(request.url);
  
  // 只处理同源请求
  if (url.origin !== self.location.origin) {
    return;
  }
  
  // 1. 设计器资源缓存策略（Cache First）
  if (url.pathname.startsWith('/design') || 
      url.pathname.includes('design-editor') ||
      url.pathname.includes('fabric') ||
      url.pathname.includes('element-plus')) {
    event.respondWith(
      caches.open(DESIGN_CACHE_NAME).then((cache) => {
        return cache.match(request).then((cachedResponse) => {
          if (cachedResponse) {
            console.log('[Service Worker] 设计器资源缓存命中:', url.pathname);
            return cachedResponse;
          }
          
          // 缓存未命中，从网络获取并缓存
          return fetch(request).then((networkResponse) => {
            // 只缓存成功的响应
            if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
              return networkResponse;
            }
            
            // 克隆响应，因为响应是流式对象，只能消费一次
            const responseToCache = networkResponse.clone();
            
            cache.put(request, responseToCache);
            console.log('[Service Worker] 设计器资源已缓存:', url.pathname);
            
            return networkResponse;
          });
        });
      })
    );
    return;
  }
  
  // 2. 静态资源缓存策略（Cache First）
  if (STATIC_CACHE_URLS.some(cacheUrl => url.pathname === cacheUrl)) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) => {
        return cache.match(request).then((cachedResponse) => {
          if (cachedResponse) {
            console.log('[Service Worker] 静态资源缓存命中:', url.pathname);
            return cachedResponse;
          }
          
          return fetch(request).then((networkResponse) => {
            if (!networkResponse || networkResponse.status !== 200) {
              return networkResponse;
            }
            
            const responseToCache = networkResponse.clone();
            cache.put(request, responseToCache);
            
            return networkResponse;
          });
        });
      })
    );
    return;
  }
  
  // 3. API 请求（Network First，实时性要求高）
  if (url.pathname.startsWith('/dev-api') || url.pathname.startsWith('/api')) {
    event.respondWith(
      fetch(request).then((networkResponse) => {
        // 可选：缓存 API 响应（对于不经常变化的数据）
        if (networkResponse.status === 200) {
          const responseToCache = networkResponse.clone();
          caches.open(DESIGN_CACHE_NAME).then((cache) => {
            cache.put(request, responseToCache);
          });
        }
        
        return networkResponse;
      }).catch(() => {
        // 网络失败时尝试从缓存读取
        return caches.match(request).then((cachedResponse) => {
          if (cachedResponse) {
            console.log('[Service Worker] API 缓存命中（离线模式）:', url.pathname);
            return cachedResponse;
          }
          return new Response('Network error', { status: 503 });
        });
      })
    );
    return;
  }
  
  // 4. 其他请求（Network First）
  event.respondWith(
    fetch(request).catch(() => {
      return caches.match(request);
    })
  );
});

// 消息处理（用于手动清理缓存等）
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  
  if (event.data && event.data.type === 'CLEAR_CACHE') {
    caches.keys().then((cacheNames) => {
      cacheNames.forEach((cacheName) => {
        caches.delete(cacheName);
      });
    });
  }
});