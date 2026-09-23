/**
 * Service Worker 注册与更新提示（P2-T35-02）。
 * 生产环境注册 /sw.js；新版本 waiting 时通知订阅方。
 * @author chenweihua
 * @date 2026-09-13
 * @updated 20260923-chenweihua 补更新回调；waiting 守卫（审计 P1）
 */

type UpdateListener = () => void;

const updateListeners = new Set<UpdateListener>();
let updateAvailable = false;

function notifyUpdate() {
  updateAvailable = true;
  updateListeners.forEach(fn => {
    try {
      fn();
    } catch {
      // 订阅方异常不拖垮 SW
    }
  });
}

export function isServiceWorkerUpdateAvailable(): boolean {
  return updateAvailable;
}

/** 订阅「有新 SW 可激活」；返回取消订阅 */
export function onServiceWorkerUpdate(listener: UpdateListener): () => void {
  updateListeners.add(listener);
  if (updateAvailable) listener();
  return () => {
    updateListeners.delete(listener);
  };
}

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;

  const swUrl = '/sw.js';

  navigator.serviceWorker
    .register(swUrl)
    .then(registration => {
      if (registration.waiting && navigator.serviceWorker.controller) {
        notifyUpdate();
      }
      registration.addEventListener('updatefound', () => {
        const newWorker = registration.installing;
        if (!newWorker) return;
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            notifyUpdate();
          }
        });
      });
    })
    .catch(() => {
      // 注册失败静默（开发/非 HTTPS）
    });
}

export function clearServiceWorkerCache() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.ready.then(registration => {
    registration.active?.postMessage({ type: 'CLEAR_CACHE' });
  });
}

/**
 * 激活等待中的 SW 并刷新。
 * @returns 是否发出了 SKIP_WAITING（无 waiting 则为 false，不挂 reload 监听）
 */
export function skipServiceWorkerWaiting(): Promise<boolean> {
  if (!('serviceWorker' in navigator)) return Promise.resolve(false);
  return navigator.serviceWorker.ready.then(registration => {
    if (!registration.waiting) return false;
    navigator.serviceWorker.addEventListener(
      'controllerchange',
      () => {
        window.location.reload();
      },
      { once: true }
    );
    registration.waiting.postMessage({ type: 'SKIP_WAITING' });
    return true;
  });
}
