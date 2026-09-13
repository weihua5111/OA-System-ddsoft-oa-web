/**
 * 设计器模块 / 数据预加载
 * 同标签：内存缓存；新窗口：sessionStorage 交接（同源可共享）
 * @author chenweihua
 * @date 2026-09-13
 */

const SS_PREFIX = 'design:preload:';

/**
 * 空闲预拉取设计器相关 chunk
 */
export async function preloadDesignerModule() {
  if (window.__DESIGNER_PRELOADED__) {
    return;
  }

  try {
    if ('requestIdleCallback' in window) {
      await new Promise<void>(resolve => {
        requestIdleCallback(
          async () => {
            try {
              await loadDesignerModules();
            } finally {
              resolve();
            }
          },
          { timeout: 3000 }
        );
      });
    } else {
      await loadDesignerModules();
    }
  } catch {
    window.__DESIGNER_PRELOADED__ = false;
  }
}

async function loadDesignerModules() {
  await Promise.all([
    import('@/views/design/views/Editor/computer.vue').catch(() => {}),
    import('@/views/design/views/Editor/mobile.vue').catch(() => {}),
    import('@/views/design/plugins/component').catch(() => {}),
    import('@/views/design/plugins/directive').catch(() => {}),
    import('@/plugins/designIcons').catch(() => {}),
    import('@/store').catch(() => {}),
    import('@/views/design/api/design').catch(() => {}),
    import('@/views/design/store/modules/template').catch(() => {})
  ]);

  window.__DESIGNER_PRELOADED__ = true;
}

let latestPreloadProjectId: string | null = null;

/**
 * 按 projectId 预取 getDesignData（写内存；同标签命中）
 */
export async function preloadDesignerData(projectId?: string) {
  const key = projectId ?? '';
  if (window.__DESIGNER_DATA_CACHE__ != null && window.__DESIGNER_DATA_CACHE_PROJECT_ID__ === key) {
    return;
  }

  latestPreloadProjectId = key;

  try {
    const { getDesignData } = await import('@/views/design/api/design');
    const response = await getDesignData(projectId);
    if (latestPreloadProjectId !== key) {
      return;
    }
    if (response && response.data != null && response.data !== '') {
      window.__DESIGNER_DATA_CACHE__ = response.data;
      window.__DESIGNER_DATA_CACHE_PROJECT_ID__ = key;
      window.__DESIGNER_DATA_PRELOADED__ = true;
    }
  } catch {
    if (latestPreloadProjectId === key) {
      window.__DESIGNER_DATA_PRELOADED__ = false;
    }
  }
}

/**
 * 20260913-chenweihua-新窗口打开前：把当前页已预取的数据写入 sessionStorage，供子窗口 loadFromServer 命中
 */
export function stashDesignerDataForNewWindow(projectId: string) {
  const key = projectId ?? '';
  if (window.__DESIGNER_DATA_CACHE__ == null || window.__DESIGNER_DATA_CACHE_PROJECT_ID__ !== key) {
    return;
  }
  try {
    const raw = window.__DESIGNER_DATA_CACHE__;
    sessionStorage.setItem(SS_PREFIX + key, typeof raw === 'string' ? raw : JSON.stringify(raw));
  } catch {
    // quota / 隐私模式：忽略，子窗口走网络
  }
}

/**
 * 20260913-chenweihua-新窗口读取并清除 sessionStorage 预取（一次性）
 */
export function takeDesignerDataFromSession(projectId: string): unknown | null {
  const key = SS_PREFIX + (projectId ?? '');
  try {
    const s = sessionStorage.getItem(key);
    if (s == null || s === '') {
      return null;
    }
    sessionStorage.removeItem(key);
    try {
      return JSON.parse(s);
    } catch {
      return s;
    }
  } catch {
    return null;
  }
}

declare global {
  interface Window {
    __DESIGNER_PRELOADED__?: boolean;
    __DESIGNER_DATA_PRELOADED__?: boolean;
    __DESIGNER_DATA_CACHE_PROJECT_ID__?: string;
    __DESIGNER_DATA_CACHE__?: unknown;
  }
}
