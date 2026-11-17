/**
 * 设计器模块 / 数据预加载
 * 同标签：内存缓存；新窗口：sessionStorage 交接（同源可共享）
 *
 * 2026-09-16 chenweihua：主站登录后「闲时暖机」只拉 JS/插件 chunk，不拉 getDesignData，
 * 且延后到菜单/工作台高峰之后，避免一登录就抢带宽。
 */

const SS_PREFIX = 'design:preload:';

/**
 * 空闲预拉取设计器相关 chunk（可被点击/悬停立刻调用）
 * @param options.immediate 跳过内部 idle，由外层已判定空闲时使用
 */
export async function preloadDesignerModule(options?: { immediate?: boolean }) {
  if (window.__DESIGNER_PRELOADED__) {
    return;
  }

  try {
    if (!options?.immediate && 'requestIdleCallback' in window) {
      await new Promise<void>(resolve => {
        requestIdleCallback(
          async () => {
            try {
              await loadDesignerModules();
            } finally {
              resolve();
            }
          },
          // 点击路径可稍催；闲时暖机走全局调度器（@/utils/idle-preload）的 immediate 调用，不会靠这个短 timeout 抢跑
          { timeout: 8000 }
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
  if (window.__DESIGNER_PRELOADED__) {
    return;
  }
  // 2026-09-16 chenweihua：暖机同时拉真正卡首开的 Center/Left/Header/extension，
  // 仅 computer.vue 不够（其子面板仍是 async，不会被带上）
  await Promise.all([
    import('@/views/design/views/Editor/computer.vue').catch(() => {}),
    import('@/views/design/views/Editor/mobile.vue').catch(() => {}),
    import('@/views/design/views/Editor/CanvasCenter/index.vue').catch(() => {}),
    import('@/views/design/views/Editor/CanvasLeft/index.vue').catch(() => {}),
    import('@/views/design/views/Editor/CanvasHeader/index.vue').catch(() => {}),
    import('@/extension/index').catch(() => {}),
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
    // 20260913-chenweihua-预取与编辑器一致走 meta，避免悬停就把全项目 objects 拉完
    const response = await getDesignData(projectId, 'meta');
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
 * 新窗口打开前：把当前页已预取的数据写入 sessionStorage，供子窗口 loadFromServer 命中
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
 * 新窗口读取并清除 sessionStorage 预取（一次性）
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

/**
 * 20260914-chenweihua-丢弃内存/session 预取，避免 forceReload 仍吃到过期快照
 */
export function discardDesignerDataPreload(projectId?: string) {
  const key = projectId ?? '';
  if (window.__DESIGNER_DATA_CACHE_PROJECT_ID__ == null || window.__DESIGNER_DATA_CACHE_PROJECT_ID__ === key) {
    window.__DESIGNER_DATA_PRELOADED__ = false;
    window.__DESIGNER_DATA_CACHE__ = undefined;
    window.__DESIGNER_DATA_CACHE_PROJECT_ID__ = undefined;
  }
  try {
    sessionStorage.removeItem(SS_PREFIX + key);
  } catch {
    /* ignore */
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
