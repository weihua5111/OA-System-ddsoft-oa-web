import type { App } from 'vue';
import {
  type Router,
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

/**
 * 20261216-修复「左侧菜单偶发空白 / ReferenceError: Cannot access 'builtinRoutes' before initialization」。
 *
 * 原来这里在模块顶层就 createRouter({ routes: createBuiltinVueRoutes() })，是 router 侧唯一
 * 的顶层副作用，叠加下面这条 ESM 环就能把 TDZ 打出来：
 *   router/index.ts → routes/builtin.ts → elegant/imports.ts（静态 import BaseLayout）
 *   → layouts/base-layout → store/modules/app（静态 import { router } from '@/router'）→ 回到起点
 * 冷启动从 main.ts 进入时，深度优先顺序恰好让 builtin.ts 先求值完，所以看不出问题；
 * 但只要重入点落进环里就翻车 —— 典型场景是 dev 热更新：改动 builtin.ts / extended-views.ts，
 * 或 views/** 增删让 elegant-router 重新生成 imports.ts，Vite 会以「新的模块实例」重新求值这条链。
 * 此时 base-layout 作为异步组件 loader 被重新 import，它牵出的 @/router 是全新实例，
 * 顶层立刻调 createBuiltinVueRoutes()，而同一轮里 builtin.ts 还停在 import 阶段（L910 的
 * const builtinRoutes 尚未执行）→ TDZ → loader reject → 菜单整块空白，已渲染的页面不动，刷新自愈。
 *
 * 修法是把创建时机从「模块求值期」挪到「首次访问期」：已逐个核实，全仓 5 处
 * import { router } 都只在函数体内取值，首次访问必然晚于所有模块求值完成，环怎么绕都读不到未初始化的绑定。
 *
 * 仍保留 `export const router` 是为了不动那 5 个调用方和它们的测试 mock（改不动的地方越少越安全）；
 * ESM 具名导出无法惰性取值，只能挂一层转发代理。所有 trap 一律转发到 ensureRouter()，
 * 让读写落在同一个真实例上 —— 否则 vue-router install 期间对 router 自身的写入会落到代理空壳上，
 * 和 get 读到的实例对不上。
 */
let routerInstance: Router | null = null;

function ensureRouter(): Router {
  if (!routerInstance) {
    routerInstance = createRouter({
      // VITE_ROUTER_HISTORY_MODE 来自 ImportMetaEnv 索引签名（any），这里收窄为路由模式联合；
      // 仅类型断言，运行时取值与原来一致。
      history: historyCreatorMap[VITE_ROUTER_HISTORY_MODE as Env.RouterHistoryMode](VITE_BASE_URL),
      routes: createBuiltinVueRoutes()
    });
  }
  return routerInstance;
}

export const router: Router = new Proxy({} as Router, {
  get: (_target, prop) => Reflect.get(ensureRouter(), prop),
  set: (_target, prop, value) => Reflect.set(ensureRouter(), prop, value),
  has: (_target, prop) => Reflect.has(ensureRouter(), prop),
  deleteProperty: (_target, prop) => Reflect.deleteProperty(ensureRouter(), prop),
  defineProperty: (_target, prop, descriptor) => Reflect.defineProperty(ensureRouter(), prop, descriptor),
  getOwnPropertyDescriptor: (_target, prop) => Reflect.getOwnPropertyDescriptor(ensureRouter(), prop),
  ownKeys: () => Reflect.ownKeys(ensureRouter()),
  getPrototypeOf: () => Object.getPrototypeOf(ensureRouter())
});

/** Getter to avoid circular dependency — returns router after it is fully constructed */
export function getVueRouter() {
  return ensureRouter();
}

/** Setup Vue Router */
export function setupRouter(app: App) {
  // 用真实例（而不是上面的转发代理）挂载：app.use 会把 router 注入给组件，
  // useRouter() 拿到的应是 vue-router 原生对象，代理只给历史静态导入兜底，不进渲染路径。
  const vueRouter = ensureRouter();
  app.use(vueRouter);
  createRouterGuard(vueRouter);
  // 【2026-08-08 性能优化】路由切换时显示 NProgress
  // beforeResolve 比 beforeEach 晚一帧，但能保证 lazy chunk 开始下载时才显示进度条，
  // 避免"立即跳转"场景下的进度条一闪而逝
  vueRouter.beforeResolve((to, from, next) => {
    if (to.path !== from.path) {
      (window as any).NProgress?.start?.();
    }
    next();
  });

  vueRouter.afterEach(() => {
    // 【2026-08-08 性能优化】结束进度条（500ms 内完成路由切换就快速收尾，避免进度条残留）
    (window as any).NProgress?.done?.();
    clearChunkReloadMark();
  });

  vueRouter.onError(err => {
    // 【2026-08-08 性能优化】路由加载失败时也要关闭进度条，否则会一直显示
    (window as any).NProgress?.done?.();
    console.error('[router] navigation error:', err);
    if (isChunkLoadError(err)) reloadOnceForStaleChunk();
  });

  // 【2026-08-08 性能优化】注册智能预加载：菜单 hover → preload；路由空闲 → preload；
  // 链接进入视口 → preload，点击瞬间已下载好，比 navigation 才开始下载快 200-500ms
  setupSmartPreload(vueRouter);

  // 20261118-chenweihua：页面级耗时采集（慢页面监控的数据来源）。
  // 动态 import 而不是静态：router/index 在首屏关键路径上，采集器属于旁路能力，
  // 必须让首屏先渲染完再异步加载，不能为统计多付一次同步解析成本。
  // 失败只留 warn：采集不到数据不该影响任何页面。
  import('@/service/request/page-metric')
    .then(({ startPageMetricCollector, notifyPageChanged }) => {
      startPageMetricCollector();
      vueRouter.afterEach(to => {
        notifyPageChanged(to.path, to.meta?.title ? String(to.meta.title) : undefined);
      });
    })
    .catch(error => {
      console.warn('[page-metric] 采集器加载失败，慢页面监控将缺少前端数据:', error);
    });

  // 不再 await router.isReady()，让 Vue 先挂载，路由在后端解析
  // 浏览器能更快渲染 loading 面板，用户看到加载动画，而不是白屏
  vueRouter.isReady();
}
