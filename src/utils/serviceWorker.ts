/**
 * Service Worker 注册工具
 * 用于注册和管理 Service Worker
 * @author chenweihua
 * @date 2026-09-13
 */

export function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    const swUrl = '/sw.js';

    navigator.serviceWorker
      .register(swUrl)
      .then(registration => {
        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing;
          if (newWorker) {
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                // 新版本可用
              }
            });
          }
        });
      })
      .catch(() => {
        // 注册失败，静默处理
      });
  }
}

export function clearServiceWorkerCache() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.ready.then(registration => {
      registration.active?.postMessage({ type: 'CLEAR_CACHE' });
    });
  }
}

export function skipServiceWorkerWaiting() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.ready.then(registration => {
      registration.waiting?.postMessage({ type: 'SKIP_WAITING' });
    });
  }
}
