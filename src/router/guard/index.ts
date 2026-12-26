import { ref } from 'vue';
import type { Router } from 'vue-router';
import { createRouteGuard } from './route';
import { createProgressGuard } from './progress';
import { createDocumentTitleGuard } from './title';
import { createDesignGuard } from './design-guard';

/**
 * 【20260816-通用双模式布局】应用内导航标记
 *
 * 作用：区分"直接访问"与"应用内导航"，供 BaseLayout 判断是否隐藏系统布局：
 * - 直接访问（地址栏输入 URL / 从外部链接进入 / 新浏览器窗口）：隐藏布局，只显示业务内容
 * - 应用内导航（菜单点击 / 标签切换 / 页内跳转）：显示完整框架（左侧菜单 + 顶部导航 + 多页签标签栏）
 *
 * 判定方式（结合 Navigation Timing API 与 SPA 导航次数）：
 * 1. 页面加载时读取 performance 导航类型：
 *    - navigate（地址栏输入/外部链接）→ 清除标记 → 视为直接访问（隐藏布局）
 *    - reload / back_forward / restore（F5 刷新/前进后退/恢复标签页）→ 从 sessionStorage 恢复标记 → 保持进入前状态
 * 2. 加载完成后的任意一次 SPA 路由导航（afterEach 第 2 次起）→ 视为应用内导航并持久化标记
 *
 * 说明：URL 显式参数优先级更高（BaseLayout 中判断）：
 * - _full=1 → 强制全屏（新浏览器窗口打开，显式标记，不受刷新恢复影响）
 * - _nav=1  → 强制框架（菜单"当前窗口/tab标签页"打开名单内独立访问页）
 */
const APP_NAV_KEY = 'flowengine:app-nav-activated';

/** 页面加载时恢复/清除应用内导航标记（仅执行一次，模块加载时调用） */
function restoreAppNavOnLoad(): boolean {
  try {
    // getEntriesByType 返回基类 PerformanceEntry[]，navigation 条目的 type 在 PerformanceNavigationTiming 上
    const navType = (performance.getEntriesByType?.('navigation')?.[0] as PerformanceNavigationTiming | undefined)
      ?.type;
    if (navType === 'navigate') {
      // 地址栏输入/外部链接进入：视为直接访问，清除历史标记
      sessionStorage.removeItem(APP_NAV_KEY);
      return false;
    }
    // F5 刷新/前进后退/恢复标签页：恢复上次状态（框架内刷新仍是框架，全屏刷新仍是全屏）
    return sessionStorage.getItem(APP_NAV_KEY) === '1';
  } catch {
    return false;
  }
}

/** 应用内导航标记（响应式，BaseLayout 通过它决定是否显示系统布局） */
export const appNavActivated = ref(restoreAppNavOnLoad());

/**
 * 布局显示模式守卫：跟踪 SPA 导航，首次导航（页面加载本身）不改变状态，
 * 之后任意一次路由导航即视为应用内导航（显示完整框架）。
 */
export function createLayoutModeGuard(router: Router) {
  let firstNavigation = true;
  router.afterEach(to => {
    if (firstNavigation) {
      firstNavigation = false;
      // 冷启动经根路由 / 进入时，createRootRedirect 会给首页补 _nav=1（builtin.ts），
      // 这是「系统内进入首页」的显式框架意图。首次导航本来不走下面的激活分支，
      // 若不在这里补激活，BaseLayout 里 _nav 的 appNavActivated 生效条件不满足，
      // 独立访问页首页（/wecom/workbench）会误判成直接访问整页全屏，导航丢失。
      // 20261202-chenweihua：修复 f451d5156 给 _nav 加生效条件后引入的回归
      if (to.query._nav) {
        appNavActivated.value = true;
        try {
          sessionStorage.setItem(APP_NAV_KEY, '1');
        } catch {
          // sessionStorage 不可用时忽略（不影响当前会话内的内存判断）
        }
      }
      // 首次导航 = 页面加载本身，其余情况布局显示由加载时恢复结果 + URL 参数（_full/_nav）决定
      return;
    }
    if (!appNavActivated.value) {
      appNavActivated.value = true;
    }
    try {
      sessionStorage.setItem(APP_NAV_KEY, '1');
    } catch {
      // sessionStorage 不可用时忽略（不影响当前会话内的内存判断）
    }
  });
}

/**
 * Router guard
 *
 * @param router - Router instance
 */
export function createRouterGuard(router: Router) {
  createProgressGuard(router);
  createDesignGuard(router);
  // 通用双模式布局：应用内导航标记（直接访问隐藏布局 / 应用内导航显示框架）
  createLayoutModeGuard(router);
  // CRM 路由通过 routes/index.ts 中的 addConstantToCrmRoutes() 自动添加 constant: true
  createRouteGuard(router);
  createDocumentTitleGuard(router);
}
