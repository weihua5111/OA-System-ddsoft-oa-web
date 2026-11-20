import type { App } from 'vue';
import {
  type RouterHistory,
  createMemoryHistory,
  createRouter,
  createWebHashHistory,
  createWebHistory
} from 'vue-router';
import { createBuiltinVueRoutes } from './routes/builtin';
import { createRouterGuard } from './guard';
import { setupSmartPreload } from './preload';

const { VITE_ROUTER_HISTORY_MODE = 'history', VITE_BASE_URL } = import.meta.env;

const historyCreatorMap: Record<Env.RouterHistoryMode, (base?: string) => RouterHistory> = {
  hash: createWebHashHistory,
  history: createWebHistory,
  memory: createMemoryHistory
};

/**
 * 旧 index.html 引用了已下线的带 hash chunk，或 Service Worker 缓存了被 SPA fallback
 * 成 HTML 的模块响应时，动态 import 会失败。刷新一次可拿到最新 index.html 自愈；
 * 用 sessionStorage 做节流，避免部署确实缺文件时陷入无限刷新。
 */
const CHUNK_RELOAD_KEY = 'oa_chunk_load_reload_at';
const CHUNK_RELOAD_THROTTLE = 10_000;

function isChunkLoadError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Expected a JavaScript-or-Wasm module script/i.test(
    msg
  );
}

function reloadOnceForStaleChunk() {
  try {
    const now = Date.now();
    const last = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) || 0);
    if (now - last < CHUNK_RELOAD_THROTTLE) {
      console.warn('[router] 刷新后资源仍不可用，已跳过重复刷新');
      return;
    }
    sessionStorage.setItem(CHUNK_RELOAD_KEY, String(now));
  } catch {
    // sessionStorage 不可用时直接放弃刷新，避免异常打断路由
    return;
  }
  window.location.reload();
}

function clearChunkReloadMark() {
  try {
    sessionStorage.removeItem(CHUNK_RELOAD_KEY);
  } catch {
    // 忽略隐私模式下的存储异常
  }
}

export const router = createRouter({
  history: historyCreatorMap[VITE_ROUTER_HISTORY_MODE](VITE_BASE_URL),
  routes: createBuiltinVueRoutes()
});

/** Getter to avoid circular dependency — returns router after it is fully constructed */
export function getVueRouter() {
  return router;
}

/** Setup Vue Router */
export function setupRouter(app: App) {
  app.use(router);
  createRouterGuard(router);
  // 【2026-08-08 性能优化】路由切换时显示 NProgress
  // beforeResolve 比 beforeEach 晚一帧，但能保证 lazy chunk 开始下载时才显示进度条，
  // 避免"立即跳转"场景下的进度条一闪而逝
  router.beforeResolve((to, from, next) => {
    if (to.path !== from.path) {
      (window as any).NProgress?.start?.();
    }
    next();
  });

  router.afterEach(() => {
    // 【2026-08-08 性能优化】结束进度条（500ms 内完成路由切换就快速收尾，避免进度条残留）
    (window as any).NProgress?.done?.();
    clearChunkReloadMark();
  });

  router.onError(err => {
    // 【2026-08-08 性能优化】路由加载失败时也要关闭进度条，否则会一直显示
    (window as any).NProgress?.done?.();
    console.error('[router] navigation error:', err);
    if (isChunkLoadError(err)) reloadOnceForStaleChunk();
  });

  // 【2026-08-08 性能优化】注册智能预加载：菜单 hover → preload；路由空闲 → preload；
  // 链接进入视口 → preload，点击瞬间已下载好，比 navigation 才开始下载快 200-500ms
  setupSmartPreload(router);

  // 20261118-chenweihua：页面级耗时采集（慢页面监控的数据来源）。
  // 动态 import 而不是静态：router/index 在首屏关键路径上，采集器属于旁路能力，
  // 必须让首屏先渲染完再异步加载，不能为统计多付一次同步解析成本。
  // 失败只留 warn：采集不到数据不该影响任何页面。
  import('@/service/request/page-metric')
    .then(({ startPageMetricCollector, notifyPageChanged }) => {
      startPageMetricCollector();
      router.afterEach(to => {
        notifyPageChanged(to.path, to.meta?.title ? String(to.meta.title) : undefined);
      });
    })
    .catch(error => {
      console.warn('[page-metric] 采集器加载失败，慢页面监控将缺少前端数据:', error);
    });

  // 不再 await router.isReady()，让 Vue 先挂载，路由在后端解析
  // 浏览器能更快渲染 loading 面板，用户看到加载动画，而不是白屏
  router.isReady();
}
