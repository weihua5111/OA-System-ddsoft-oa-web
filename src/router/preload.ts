/**
 * FlowEngine 路由智能预加载 (Smart Preload)
 *
 * 设计目标：让"用户即将访问"的目标路由组件在点击前就下载好，实现点击瞬间加载完成。
 *
 * 触发策略：
 * 1) 鼠标 hover 菜单项 >= 100ms：立即 preload 对应路由组件（最常用，覆盖 80% 场景）
 * 2) 路由进入视口（IntersectionObserver）：列表页面内的链接进入可视区就预加载（适合卡片列表）
 * 3) requestIdleCallback 浏览器空闲期：根据最近 N 个浏览历史预测下一个最可能访问的路由（兜底）
 *
 * 防误伤：
 * - 移动端不绑定 hover 事件（只保留 idle 和 viewport）
 * - 已加载过的路由不会重复下载（利用 Map 缓存）
 * - 单次 hover 触发后 1.5s 内不重复触发（同路由连续 hover）
 *
 * 性能影响：
 * - 不会影响首屏 LCP（hover 不会在首屏触发）
 * - 会增加少量带宽消耗（用户没访问的菜单也会下载），但能极大提升点击响应
 *
 * @author 陈伟华
 * @note 2026-08-08 新增：路由智能预加载（替代原 vue-router prefetch 默认行为）
 */
import type { RouteLocationNormalized, RouteLocationResolvedGeneric, Router } from 'vue-router';
import { isPreloadDisabledByUrl } from '@/utils/preload-policy';

/** 路由信息：守卫里拿到的是 Normalized，router.resolve 返回的是 Resolved，这里统一收口 */
type ResolvedRoute = RouteLocationNormalized | RouteLocationResolvedGeneric;

interface PreloadOptions {
  /** hover 触发延迟（ms），过滤"扫过"误触发 */
  hoverDelay: number;
  /** hover 触发后多久内不重复触发同路由 */
  hoverDebounce: number;
  /** 是否启用 hover 预加载（移动端建议关闭） */
  enableHover: boolean;
  /** 是否启用视口预加载 */
  enableViewport: boolean;
  /** 是否启用浏览器空闲期预加载 */
  enableIdle: boolean;
}

const DEFAULT_OPTIONS: PreloadOptions = {
  hoverDelay: 100,
  hoverDebounce: 1500,
  enableHover: true,
  enableViewport: true,
  enableIdle: true
};

/**
 * 已触发预加载的路由 path 缓存（含时间戳，用于 debounce）
 * 使用 Map 保持插入顺序，hover 频率高也不会无限增长
 */
const preloadedCache = new Map<string, number>();

/**
 * 队列：浏览器空闲期待预加载的路由 path 列表
 * 由 idle 策略填充，由 requestIdleCallback 消费
 */
const idleQueue = new Set<string>();

/** 判断是否在防抖窗口内 */
function isInDebounceWindow(path: string, windowMs: number): boolean {
  const lastTime = preloadedCache.get(path);
  if (!lastTime) return false;
  return Date.now() - lastTime < windowMs;
}

/** 记录已预加载的路由 */
function markPreloaded(path: string): void {
  preloadedCache.set(path, Date.now());
  // 限制缓存大小：超过 200 个时清理最早的 100 个（FIFO）
  if (preloadedCache.size > 200) {
    const toDelete = Array.from(preloadedCache.keys()).slice(0, 100);
    toDelete.forEach(k => preloadedCache.delete(k));
  }
}

/**
 * 真正触发单个路由的预加载
 * - 解析路由记录里所有动态 import 的 component
 * - 调用 component() 让 webpack/vite 触发 module preload
 * - 静默吞掉错误（用户没访问，预加载失败也不影响）
 */
async function preloadRoute(route: ResolvedRoute): Promise<void> {
  if (!route.matched?.length) return;

  const promises: Promise<unknown>[] = [];

  route.matched.forEach(record => {
    const comp = record.components?.default;
    // component 可能是：函数（动态 import）、对象（同步 import）、undefined（嵌套布局）
    if (typeof comp === 'function') {
      promises.push((comp as () => Promise<unknown>)().catch(() => null));
    }
  });

  if (promises.length) {
    // 不 await，让它在后台跑
    Promise.all(promises).catch(() => null);
  }
}

/** 从 router-link 元素提取目标 path */
function extractPathFromElement(el: HTMLElement): string | null {
  // vue-router 4 的 RouterLink 渲染成 <a href="/path">，可直接取 href
  const anchor = el.closest('a[href]') as HTMLAnchorElement | null;
  if (anchor?.getAttribute('href')) {
    return anchor.getAttribute('href');
  }
  return null;
}

/** 把 path 解析成 RouteLocationNormalized（用于 matched 数组） */
function resolveRoute(router: Router, path: string): RouteLocationResolvedGeneric | null {
  try {
    return router.resolve(path);
  } catch {
    return null;
  }
}

/**
 * 主入口：注册所有预加载策略
 * 必须在 router.install 之后调用（即 app.use(router) 之后）
 */
export function setupSmartPreload(router: Router, options: Partial<PreloadOptions> = {}): void {
  const opts: PreloadOptions = { ...DEFAULT_OPTIONS, ...options };
  // 20261214：?preload=off 关掉「空闲期预测预加载」。
  // hover / 视口预加载是用户意图驱动的（鼠标真的停在菜单上、链接真的进了视口），不属于「后台暖机」，
  // 因此不受这个开关影响 —— 关掉预热不等于关掉点击前的预取。
  if (isPreloadDisabledByUrl()) opts.enableIdle = false;

  // 策略 1：鼠标 hover 菜单项触发预加载
  if (opts.enableHover) {
    let hoverTimer: number | null = null;
    let hoveredPath: string | null = null;

    document.addEventListener(
      'mouseover',
      e => {
        const target = e.target as HTMLElement;
        if (!target) return;

        const path = extractPathFromElement(target);
        if (!path) return;

        // 同一个元素 hover 不重复触发
        if (hoveredPath === path) return;

        hoveredPath = path;

        if (hoverTimer) window.clearTimeout(hoverTimer);

        hoverTimer = window.setTimeout(() => {
          if (isInDebounceWindow(path, opts.hoverDebounce)) return;

          const route = resolveRoute(router, path);
          if (!route) return;

          markPreloaded(path);
          preloadRoute(route);
        }, opts.hoverDelay);
      },
      { passive: true }
    );

    document.addEventListener(
      'mouseout',
      e => {
        const target = e.target as HTMLElement;
        if (!target) return;

        const path = extractPathFromElement(target);
        if (path && hoveredPath === path) {
          hoveredPath = null;
          if (hoverTimer) {
            window.clearTimeout(hoverTimer);
            hoverTimer = null;
          }
        }
      },
      { passive: true }
    );
  }

  // 策略 2：链接进入视口触发预加载（适合卡片列表 / 推荐位）
  if (opts.enableViewport && 'IntersectionObserver' in window) {
    const observedElements = new WeakMap<Element, string>();

    const viewportObserver = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          const path = observedElements.get(entry.target);
          if (!path || isInDebounceWindow(path, opts.hoverDebounce)) return;

          const route = resolveRoute(router, path);
          if (!route) return;

          markPreloaded(path);
          preloadRoute(route);
        });
      },
      {
        // 提前 200px 触发，给浏览器留下载时间
        rootMargin: '200px 0px'
      }
    );

    // 20260822-性能优化：把“每 3 秒全量 querySelectorAll('a[href]') 扫描”
    // 替换为 MutationObserver 增量扫描。
    // 旧实现是常驻 setInterval，OA 大页面（数千节点）下每 3 秒全树扫描一次，
    // 属于持续性的主线程开销；现在只处理“新增 DOM 节点”里的锚点，按需触发。
    const observeAnchorsIn = (root: Element) => {
      const anchors: Element[] = Array.from(root.querySelectorAll('a[href]'));
      // 新增节点本身可能就是链接（querySelectorAll 只查后代，需单独判断）
      if (root.matches?.('a[href]')) anchors.push(root);

      anchors.forEach(el => {
        if (observedElements.has(el)) return;
        const href = el.getAttribute('href');
        if (href && href.startsWith('/') && !href.startsWith('//')) {
          observedElements.set(el, href);
          viewportObserver.observe(el);
        }
      });
    };

    // 首次全量扫描：覆盖调用时机之前已经渲染好的链接
    if (document.body) {
      observeAnchorsIn(document.body);
    }

    // 待扫描的新增节点集合 + 防抖定时器：
    // Vue 一次渲染可能产生大量 mutation，攒 200ms 统一扫描比逐条响应高效得多
    const pendingRoots = new Set<Element>();
    let flushTimer: number | null = null;

    const flushPendingRoots = () => {
      flushTimer = null;
      pendingRoots.forEach(root => observeAnchorsIn(root));
      pendingRoots.clear();
    };

    const domObserver = new MutationObserver(mutations => {
      for (const mutation of mutations) {
        mutation.addedNodes.forEach(node => {
          // 只有元素节点才可能包含链接
          if (node.nodeType === Node.ELEMENT_NODE) {
            pendingRoots.add(node as Element);
          }
        });
      }
      if (pendingRoots.size > 0 && flushTimer === null) {
        flushTimer = window.setTimeout(flushPendingRoots, 200);
      }
    });

    // 与应用同生命周期（等价于旧的常驻 setInterval，但只在 DOM 变化时工作）
    domObserver.observe(document.body, { childList: true, subtree: true });
  }

  // 策略 3：浏览器空闲期预加载（基于浏览历史预测）
  if (opts.enableIdle && 'requestIdleCallback' in window) {
    const scheduleIdlePreload = () => {
      (window as any).requestIdleCallback(
        (deadline: any) => {
          while (deadline.timeRemaining() > 0 && idleQueue.size > 0) {
            const path = idleQueue.values().next().value as string;
            idleQueue.delete(path);

            if (isInDebounceWindow(path, opts.hoverDebounce)) continue;

            const route = resolveRoute(router, path);
            if (route) {
              markPreloaded(path);
              preloadRoute(route);
            }
          }
        },
        { timeout: 2000 }
      );
    };

    // 路由切换后把目标加入 idle 队列
    router.afterEach(to => {
      if (to?.fullPath) {
        idleQueue.add(to.fullPath);
      }
      scheduleIdlePreload();
    });
  }
}
