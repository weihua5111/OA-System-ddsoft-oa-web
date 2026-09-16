/**
 * 设计器模块 / 数据预加载
 * 同标签：内存缓存；新窗口：sessionStorage 交接（同源可共享）
 *
 * 2026-09-16 chenweihua：主站登录后「闲时暖机」只拉 JS/插件 chunk，不拉 getDesignData，
 * 且延后到菜单/工作台高峰之后，避免一登录就抢带宽。
 */

const SS_PREFIX = 'design:preload:';

type IdleDeadlineLike = { timeRemaining: () => number; didTimeout: boolean };

function scheduleBrowserIdle(cb: (deadline: IdleDeadlineLike) => void, timeoutMs: number) {
  const win = window as unknown as {
    requestIdleCallback?: (cb: (d: IdleDeadlineLike) => void, opts?: { timeout?: number }) => number;
  };
  if (typeof win.requestIdleCallback === 'function') {
    win.requestIdleCallback(cb, { timeout: timeoutMs });
  } else {
    setTimeout(() => cb({ timeRemaining: () => 50, didTimeout: true }), Math.min(timeoutMs, 8000));
  }
}

/** 是否正处在设计器真实使用路径（留给正式加载，闲时暖机让开） */
function isOnDesignEditorPath(): boolean {
  const path = location.pathname || '';
  return path.startsWith('/design/editor') || path.startsWith('/design/preview');
}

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
          // 点击路径可稍催；闲时暖机走 scheduleIdleDesignerWarmup，不会靠这个短 timeout 抢跑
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

/**
 * 主站登录后闲时暖设计器资源（仅 chunk / 插件注册，不请求画板业务数据）。
 * - 不在登录瞬间执行：先等 minDelay，再等 requestIdleCallback
 * - 已在 /design/editor 则让开，避免与正式加载互抢
 * - 分批执行，批间再挂 idle，降低对菜单/工作台请求的干扰
 */
export function scheduleIdleDesignerWarmup(options?: { minDelayMs?: number; idleTimeoutMs?: number }) {
  if (typeof window === 'undefined') return;
  if (window.__DESIGNER_WARMUP_SCHEDULED__) return;
  window.__DESIGNER_WARMUP_SCHEDULED__ = true;

  const minDelayMs = options?.minDelayMs ?? 12000;
  const idleTimeoutMs = options?.idleTimeoutMs ?? 45000;

  // 省流模式不主动暖
  try {
    const conn = (navigator as any).connection;
    if (conn?.saveData) return;
  } catch {
    /* ignore */
  }

  setTimeout(() => {
    const onIdle = (deadline: IdleDeadlineLike) => {
      if (isOnDesignEditorPath()) {
        return;
      }
      if (window.__DESIGNER_IDLE_WARM_DONE__) {
        return;
      }
      // 仍忙：再等一轮，不硬开大包
      if (!deadline.didTimeout && deadline.timeRemaining() < 15) {
        scheduleBrowserIdle(onIdle, idleTimeoutMs);
        return;
      }
      void runIdleWarmBatches();
    };
    scheduleBrowserIdle(onIdle, idleTimeoutMs);
  }, minDelayMs);
}

/** 分批暖机：先 vue chunk，再插件注册，再 fabric extension */
async function runIdleWarmBatches() {
  if (window.__DESIGNER_IDLE_WARM_DONE__ || isOnDesignEditorPath()) {
    return;
  }

  try {
    await preloadDesignerModule({ immediate: true });
  } catch {
    /* ignore */
  }

  await new Promise<void>(resolve => {
    scheduleBrowserIdle(() => resolve(), 20000);
  });
  if (isOnDesignEditorPath()) return;

  try {
    const { preloadDesignModules } = await import('@/router/guard/design');
    preloadDesignModules();
  } catch {
    /* ignore */
  }

  // extension 已在 loadDesignerModules 一并暖过
  window.__DESIGNER_IDLE_WARM_DONE__ = true;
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
    /** 已安排登录后闲时暖机（幂等） */
    __DESIGNER_WARMUP_SCHEDULED__?: boolean;
    /** 闲时暖机三批跑完 */
    __DESIGNER_IDLE_WARM_DONE__?: boolean;
  }
}
