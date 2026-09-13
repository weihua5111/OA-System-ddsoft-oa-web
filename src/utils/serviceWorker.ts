/**
 * Service Worker 注册工具
 * 用于注册和管理 Service Worker
 */

export function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    const swUrl = '/sw.js';

    navigator.serviceWorker
      .register(swUrl)
      .then(registration => {
        console.log('[Service Worker] 注册成功:', registration.scope);

        // 监听更新
        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing;
          if (newWorker) {
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                console.log('[Service Worker] 新版本可用，刷新页面生效');
                // 可以在这里提示用户刷新
              }
            });
          }
        });
      })
      .catch(error => {
        console.error('[Service Worker] 注册失败:', error);
      });
  } else {
    console.warn('[Service Worker] 浏览器不支持 Service Worker');
  }
}

/**
 * 手动清理缓存
 */
export function clearServiceWorkerCache() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.ready.then(registration => {
      registration.active?.postMessage({ type: 'CLEAR_CACHE' });
    });
  }
}

/**
 * 跳过等待，立即激活新的 Service Worker
 */
export function skipServiceWorkerWaiting() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.ready.then(registration => {
      registration.waiting?.postMessage({ type: 'SKIP_WAITING' });
    });
  }
}
