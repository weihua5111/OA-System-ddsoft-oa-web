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

/**
 * 清空全部 Service Worker 缓存（运维/排障用的逃生舱）。
 *
 * <p>20261019-审计复核：此函数此前被记为「说过修了实际没修」，本次回源码确认
 * **它不该被接线**，理由如下——</p>
 * <ul>
 *   <li>{@code public/sw.js} 的缓存名带版本号（{@code precache-/static-/page-studio-pwa-vN}），
 *       且 {@code activate} 事件会删除所有不在 keep 名单内的缓存。
 *       也就是说「发新版本即自动清掉旧缓存」这条主路径<b>本来就通</b>，
 *       常规发版不需要手工清理；</li>
 *   <li>把它接进 UI 会在<b>没有明确触发条件</b>的情况下静默清空全部缓存，
 *       换来一次全站重新下载 —— 是拿确定的性能回退换一个并不存在的问题；</li>
 *   <li>真正需要它的是「同一版本内缓存被污染、需要人工恢复」的场景，
 *       属于运维动作，由人决定何时执行，而不是由代码自动决定。</li>
 * </ul>
 *
 * <p>因此保留为导出的运维工具，但<b>刻意不在应用流程中调用</b>。
 * 下次审计若再看到「零调用点」，这是预期行为，不是漏修。</p>
 */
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
