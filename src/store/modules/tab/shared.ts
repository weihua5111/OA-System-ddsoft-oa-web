import type { Router } from 'vue-router';
import type { LastLevelRouteKey, RouteKey, RouteMap } from '@elegant-router/types';
import { isStandalonePath } from '@/constants/standalone-routes';
import { $t } from '@/locales';
import { getRoutePath } from '@/router/elegant/transform';

/**
 * Get all tabs
 *
 * @param tabs Tabs
 * @param homeTab Home tab
 */
export function getAllTabs(tabs: App.Global.Tab[], homeTab?: App.Global.Tab) {
  if (!homeTab) {
    return [];
  }

  const filterHomeTabs = tabs.filter(tab => tab.id !== homeTab.id);

  const fixedTabs = filterHomeTabs.filter(isFixedTab).sort((a, b) => a.fixedIndex! - b.fixedIndex!);

  const remainTabs = filterHomeTabs.filter(tab => !isFixedTab(tab));

  const allTabs = [homeTab, ...fixedTabs, ...remainTabs];

  return updateTabsLabel(allTabs);
}

/**
 * Is fixed tab
 *
 * @param tab
 */
function isFixedTab(tab: App.Global.Tab) {
  return tab.fixedIndex !== undefined && tab.fixedIndex !== null;
}

/**
 * Get tab id by route
 *
 * @param route
 */
export function getTabIdByRoute(route: App.Global.TabRoute) {
  const { path, query = {}, meta } = route;

  let id = path;

  if (meta.multiTab) {
    const queryKeys = Object.keys(query).sort();
    const qs = queryKeys.map(key => `${key}=${query[key]}`).join('&');

    id = `${path}?${qs}`;
  }

  return id;
}

/**
 * Get tab by route
 *
 * @param route
 */
export function getTabByRoute(route: App.Global.TabRoute) {
  const { name, path, fullPath = path, meta } = route;

  const { title, i18nKey, fixedIndexInTab } = meta;

  // Get icon and localIcon from getRouteIcons function
  const { icon, localIcon } = getRouteIcons(route);

  const label = i18nKey ? $t(i18nKey) : title;

  const tab: App.Global.Tab = {
    id: getTabIdByRoute(route),
    label,
    routeKey: name as LastLevelRouteKey,
    routePath: path as RouteMap[LastLevelRouteKey],
    fullPath,
    fixedIndex: fixedIndexInTab,
    icon,
    localIcon,
    i18nKey
  };

  return tab;
}

/**
 * The vue router will automatically merge the meta of all matched items, and the icons here may be affected by other
 * matching items, so they need to be processed separately
 *
 * @param route
 */
export function getRouteIcons(route: App.Global.TabRoute) {
  // Set default value for icon at the beginning
  let icon: string = route?.meta?.icon || import.meta.env.VITE_MENU_ICON;
  let localIcon: string | undefined = route?.meta?.localIcon;

  // Route.matched only appears when there are multiple matches,so check if route.matched exists
  if (route.matched) {
    // Find the meta of the current route from matched
    const currentRoute = route.matched.find(r => r.name === route.name);
    // If icon exists in currentRoute.meta, it will overwrite the default value
    icon = currentRoute?.meta?.icon || icon;
    localIcon = currentRoute?.meta?.localIcon;
  }

  return { icon, localIcon };
}

/**
 * Get default home tab
 *
 * @param router
 * @param homeRouteName routeHome in useRouteStore
 */
export function getDefaultHomeTab(router: Router, homeRouteName: LastLevelRouteKey) {
  // 20260816-修复：routeHome 可能是"路由 name"（如 'wecom_workbench'）或"路由路径"（如 '/wecom/workbench'，
  // 来自菜单管理的 href/routePath 字段）。getRoutePath 只接受 name 形式，路径形式必须直接使用原文，
  // 否则 homeRoutePath 为 undefined，homeTab.fullPath 变成 undefined，点击首页 tab 时
  // router.push(undefined) 会触发 "router.resolve() was passed an invalid location" 报错。
  const isPath = String(homeRouteName).startsWith('/');
  const homeRoutePath: string | undefined = isPath
    ? (homeRouteName as string)
    : getRoutePath(homeRouteName as LastLevelRouteKey);

  // 20260819-修复：当 homeRouteName 是路径时，从路由表按 path 查找 RouteRecord，
  // 获取其 i18nKey 实现中文标签，避免 tab 显示路径（如 '/wecom/workbench'）
  const routes = router.getRoutes();
  const homeRoute = isPath
    ? routes.find(route => route.path === homeRouteName)
    : routes.find(route => route.name === homeRouteName);

  if (homeRoute) {
    const tab = getTabByRoute(homeRoute);
    // 20260828-双模式路由（如工作台）的 homeTab 初始 fullPath 需要附加 _nav=1，
    // 确保首次点击首页标签时也带导航标记，显示完整框架布局而非全屏
    // 20261112-判据从手工名单改为直读路由声明（这里已拿到路由记录，无需 path 兜底）
    if (homeRoute.meta?.standalone === true && homeRoutePath) {
      tab.fullPath = `${homeRoutePath}?_nav=1`; // eslint-disable-line no-underscore-dangle -- URL 查询参数名，不可改名
    }
    return tab;
  }

  // fallback: 找不到路由时以路径或名称作为标签
  const i18nLabel = isPath ? '' : $t(`route.${homeRouteName}`);

  // 20261012-兜底分支也要带 _nav=1：initConstantRoute 阶段 home 独立访问页
  // （如工作台，非 constant 路由）尚未注册，会走到这里。若 fullPath 是裸路径，
  // 这个窗口内点击首页标签就会落到全屏（无菜单/侧栏/页签）。
  // 20261112-这里拿不到 route.meta，只能用派生名单按 path 判定（全仓仅两处需要，见 standalone-routes.ts 头注释）。
  // id 保持路径本身不变（与 getTabIdByRoute 的非 multiTab 取值对齐）。
  const fallbackFullPath = homeRoutePath && isStandalonePath(homeRoutePath) ? `${homeRoutePath}?_nav=1` : homeRoutePath;

  const homeTab: App.Global.Tab = {
    id: homeRoutePath || homeRouteName,
    label: i18nLabel || homeRouteName,
    routeKey: homeRouteName,
    routePath: homeRoutePath as RouteMap[LastLevelRouteKey],
    fullPath: fallbackFullPath
  };

  return homeTab;
}

/**
 * Is tab in tabs
 *
 * @param tab
 * @param tabs
 */
export function isTabInTabs(tabId: string, tabs: App.Global.Tab[]) {
  return tabs.some(tab => tab.id === tabId);
}

/**
 * Filter tabs by id
 *
 * @param tabId
 * @param tabs
 */
export function filterTabsById(tabId: string, tabs: App.Global.Tab[]) {
  return tabs.filter(tab => tab.id !== tabId);
}

/**
 * Filter tabs by ids
 *
 * @param tabIds
 * @param tabs
 */
export function filterTabsByIds(tabIds: string[], tabs: App.Global.Tab[]) {
  return tabs.filter(tab => !tabIds.includes(tab.id));
}

/**
 * extract tabs by all routes
 *
 * @param router
 * @param tabs
 */
export function extractTabsByAllRoutes(router: Router, tabs: App.Global.Tab[]) {
  const routes = router.getRoutes();

  const routeNames = routes.map(route => route.name);

  return tabs.filter(tab => routeNames.includes(tab.routeKey));
}

/**
 * Get fixed tabs
 *
 * @param tabs
 */
export function getFixedTabs(tabs: App.Global.Tab[]) {
  return tabs.filter(isFixedTab);
}

/**
 * Get fixed tab ids
 *
 * @param tabs
 */
export function getFixedTabIds(tabs: App.Global.Tab[]) {
  const fixedTabs = getFixedTabs(tabs);

  return fixedTabs.map(tab => tab.id);
}

/**
 * Reorder fixed tabs fixedIndex
 *
 * @param tabs
 */
export function reorderFixedTabs(tabs: App.Global.Tab[]) {
  const fixedTabs = getFixedTabs(tabs);
  fixedTabs.forEach((t, i) => {
    t.fixedIndex = i;
  });
}

/**
 * Update tabs label
 *
 * @param tabs
 */
function updateTabsLabel(tabs: App.Global.Tab[]) {
  const updated = tabs.map(tab => ({
    ...tab,
    label: tab.newLabel || tab.oldLabel || tab.label
  }));

  return updated;
}

/**
 * Update tab by i18n key
 *
 * @param tab
 */
export function updateTabByI18nKey(tab: App.Global.Tab) {
  const { i18nKey, label } = tab;

  return {
    ...tab,
    label: i18nKey ? $t(i18nKey) : label
  };
}

/**
 * Update tabs by i18n key
 *
 * @param tabs
 */
export function updateTabsByI18nKey(tabs: App.Global.Tab[]) {
  return tabs.map(tab => updateTabByI18nKey(tab));
}

/**
 * find tab by route name
 *
 * @param name
 * @param tabs
 */
export function findTabByRouteName(name: RouteKey, tabs: App.Global.Tab[]) {
  const routePath = getRoutePath(name);

  const tabId = routePath;
  const multiTabId = `${routePath}?`;

  return tabs.find(tab => tab.id === tabId || tab.id.startsWith(multiTabId));
}
