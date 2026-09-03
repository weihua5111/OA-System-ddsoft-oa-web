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

// 【2026-08-08 性能优化】smart-preload：浏览器空闲时预下载下一个可能访问的路由组件
// 当用户鼠标 hover 到菜单项时立即触发预加载（点击瞬间已经下载好），比 navigation 才开始下载快 200-500ms
import { setupSmartPreload } from './preload';

const { VITE_ROUTER_HISTORY_MODE = 'history', VITE_BASE_URL } = import.meta.env;

const historyCreatorMap: Record<Env.RouterHistoryMode, (base?: string) => RouterHistory> = {
  hash: createWebHashHistory,
  history: createWebHistory,
  memory: createMemoryHistory
};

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

  router.afterEach((to, from) => {
    // 【2026-08-08 性能优化】结束进度条（500ms 内完成路由切换就快速收尾，避免进度条残留）
    (window as any).NProgress?.done?.();
  });

  router.onError((err) => {
    // 【2026-08-08 性能优化】路由加载失败时也要关闭进度条，否则会一直显示
    (window as any).NProgress?.done?.();
    console.error('[router] navigation error:', err);
  });

  // 【2026-08-08 性能优化】注册智能预加载（菜单 hover → preload；路由空闲 → preload；链接进入视口 → preload）
  setupSmartPreload(router);
  // 不再 await router.isReady()，让 Vue 先挂载，路由在后端解析
  // 浏览器能更快渲染 loading 面板，用户看到加载动画，而不是白屏
  router.isReady();
}
