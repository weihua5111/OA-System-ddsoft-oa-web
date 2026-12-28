import type { RouteLocationNormalizedLoaded, RouteRecordRaw, _RouteRecordBase } from 'vue-router';
import type { ElegantConstRoute, LastLevelRouteKey, RouteKey, RouteMap } from '@elegant-router/types';
import { useSvgIcon } from '@/hooks/common/icon';
import { $t } from '@/locales';
import { convertMenuNodesToTree } from '@/views/_common/menu-admin/defaultMenu';
import type { AppMenuOption } from '@/views/_common/menu-admin/defaultMenu';

/**
 * Filter auth routes by roles
 *
 * @param routes Auth routes
 * @param roles Roles
 */
export function filterAuthRoutesByRoles(routes: ElegantConstRoute[], roles: string[]) {
  return routes.flatMap(route => filterAuthRouteByRoles(route, roles));
}

/**
 * Filter auth route by roles
 *
 * @param route Auth route
 * @param roles Roles
 */
function filterAuthRouteByRoles(route: ElegantConstRoute, roles: string[]): ElegantConstRoute[] {
  const routeRoles = (route.meta && route.meta.roles) || [];

  // if the route's "roles" is empty, then it is allowed to access
  const isEmptyRoles = !routeRoles.length;

  // if the user's role is included in the route's "roles", then it is allowed to access
  const hasPermission = routeRoles.some(role => roles.includes(role));

  const filterRoute = { ...route };

  if (filterRoute.children?.length) {
    filterRoute.children = filterRoute.children.flatMap(item => filterAuthRouteByRoles(item, roles));
  }

  // Exclude the route if it has no children after filtering
  if (filterRoute.children?.length === 0) {
    return [];
  }

  return hasPermission || isEmptyRoles ? [filterRoute] : [];
}

/**
 * sort route by order
 *
 * @param route route
 */
function sortRouteByOrder(route: ElegantConstRoute) {
  if (route.children?.length) {
    route.children.sort((next, prev) => (Number(next.meta?.order) || 0) - (Number(prev.meta?.order) || 0));
    route.children.forEach(sortRouteByOrder);
  }

  return route;
}

/**
 * sort routes by order
 *
 * @param routes routes
 */
export function sortRoutesByOrder(routes: ElegantConstRoute[]) {
  routes.sort((next, prev) => (Number(next.meta?.order) || 0) - (Number(prev.meta?.order) || 0));
  routes.forEach(sortRouteByOrder);

  return routes;
}

/**
 * Get global menus by auth routes
 *
 * @param routes Auth routes
 */
export function getGlobalMenusByAuthRoutes(routes: ElegantConstRoute[]) {
  const menus: App.Global.Menu[] = [];

  routes.forEach(route => {
    if (!route.meta?.hideInMenu) {
      const menu = getGlobalMenuByBaseRoute(route);

      if (route.children?.some(child => !child.meta?.hideInMenu)) {
        menu.children = getGlobalMenusByAuthRoutes(route.children);
      }

      menus.push(menu);
    }
  });

  return menus;
}

/**
 * Update locale of global menus
 *
 * @param menus
 */
export function updateLocaleOfGlobalMenus(menus: App.Global.Menu[]) {
  const result: App.Global.Menu[] = [];

  menus.forEach(menu => {
    const { i18nKey, label, children } = menu;

    const newLabel = i18nKey ? $t(i18nKey) : label;

    const newMenu: App.Global.Menu = {
      ...menu,
      label: newLabel
    };

    if (children?.length) {
      newMenu.children = updateLocaleOfGlobalMenus(children);
    }

    result.push(newMenu);
  });

  return result;
}

/**
 * Get global menu by route
 *
 * @param route
 */
function getGlobalMenuByBaseRoute(route: RouteLocationNormalizedLoaded | ElegantConstRoute) {
  const { SvgIconVNode } = useSvgIcon();

  const { name, path } = route;
  const { title, i18nKey, icon = import.meta.env.VITE_MENU_ICON, localIcon, iconFontSize } = route.meta ?? {};

  const label = i18nKey ? $t(i18nKey) : title!;

  const menu: App.Global.Menu = {
    key: name as string,
    label,
    i18nKey,
    routeKey: name as RouteKey,
    routePath: path as RouteMap[RouteKey],
    icon: SvgIconVNode({ icon, localIcon, fontSize: iconFontSize || 20 })
  };

  return menu;
}

/**
 * 获取需要缓存的路由名称列表
 *
 * @param routes Vue routes（支持多层级嵌套）
 * @returns 返回需要 keepAlive 缓存的路由名数组
 *
 * @description 【20260718-陈伟华-修改】曾把“所有有组件的路由”都默认缓存，
 * 目的是避免动态菜单缺失 keepAlive 配置导致切 tab 重新加载。
 *
 * @description 【20260822-性能优化-回退为按 meta.keepAlive 收集】
 * 全量缓存的副作用过大：540+ 个页面组件树永驻内存、页面内的后台轮询不会停、
 * 长会话内存无限膨胀（KeepAlive 又无 :max 上限）。
 * 现恢复为仅收集 meta.keepAlive === true 的路由，同时：
 *   1) 动态菜单路由在 route store 转换时已默认 keepAlive = !noCache，
 *      后端菜单的保活行为不受影响（如需不缓存，菜单配置 noCache 即可）；
 *   2) 静态路由需要保活的已在路由定义中显式 keepAlive: true；
 *   3) <KeepAlive> 侧额外增加了 :max 上限（见 global-content），防止内存无限增长。
 */
export function getCacheRouteNames(routes: RouteRecordRaw[]) {
  const cacheNames: LastLevelRouteKey[] = [];

  function collectCacheRoutes(routeList: RouteRecordRaw[]) {
    routeList.forEach(route => {
      // 处理当前层级的子路由（两级以内，有组件且显式声明保活的）
      route.children?.forEach(child => {
        if (child.component && child.meta?.keepAlive) {
          cacheNames.push(child.name as LastLevelRouteKey);
        }
        // 处理更深层级的嵌套路由（孙子路由）
        child.children?.forEach(grandchild => {
          if (grandchild.component && grandchild.meta?.keepAlive) {
            cacheNames.push(grandchild.name as LastLevelRouteKey);
          }
        });
      });
    });
  }

  collectCacheRoutes(routes);

  return cacheNames;
}

/**
 * Is route exist by route name
 *
 * @param routeName
 * @param routes
 */
export function isRouteExistByRouteName(routeName: RouteKey, routes: ElegantConstRoute[]) {
  return routes.some(route => recursiveGetIsRouteExistByRouteName(route, routeName));
}

/**
 * Recursive get is route exist by route name
 *
 * @param route
 * @param routeName
 */
function recursiveGetIsRouteExistByRouteName(route: ElegantConstRoute, routeName: RouteKey) {
  let isExist = route.name === routeName;

  if (isExist) {
    return true;
  }

  if (route.children && route.children.length) {
    isExist = route.children.some(item => recursiveGetIsRouteExistByRouteName(item, routeName));
  }

  return isExist;
}

/**
 * Get selected menu key path
 *
 * @param selectedKey
 * @param menus
 */
export function getSelectedMenuKeyPathByKey(selectedKey: string, menus: App.Global.Menu[]) {
  const keyPath: string[] = [];

  menus.some(menu => {
    const path = findMenuPath(selectedKey, menu);

    const find = Boolean(path?.length);

    if (find) {
      keyPath.push(...path!);
    }

    return find;
  });

  return keyPath;
}

/**
 * Find menu path
 *
 * @param targetKey Target menu key
 * @param menu Menu
 */
function findMenuPath(targetKey: string, menu: App.Global.Menu): string[] | null {
  const path: string[] = [];

  function dfs(item: App.Global.Menu): boolean {
    path.push(item.key);

    if (item.key === targetKey) {
      return true;
    }

    if (item.children) {
      for (const child of item.children) {
        if (dfs(child)) {
          return true;
        }
      }
    }

    path.pop();

    return false;
  }

  if (dfs(menu)) {
    return path;
  }

  return null;
}

/**
 * Transform menu to breadcrumb
 *
 * @param menu
 */
function transformMenuToBreadcrumb(menu: App.Global.Menu) {
  const { children, ...rest } = menu;

  const breadcrumb: App.Global.Breadcrumb = {
    ...rest
  };

  if (children?.length) {
    breadcrumb.options = children.map(transformMenuToBreadcrumb);
  }

  return breadcrumb;
}

/**
 * Get breadcrumbs by route
 *
 * @param route
 * @param menus
 */
export function getBreadcrumbsByRoute(
  route: RouteLocationNormalizedLoaded,
  menus: App.Global.Menu[]
): App.Global.Breadcrumb[] {
  const key = route.name as string;
  const activeKey = route.meta?.activeMenu;

  for (const menu of menus) {
    if (menu.key === key) {
      return [transformMenuToBreadcrumb(menu)];
    }

    if (menu.key === activeKey) {
      const ROUTE_DEGREE_SPLITTER = '_';

      const parentKey = key.split(ROUTE_DEGREE_SPLITTER).slice(0, -1).join(ROUTE_DEGREE_SPLITTER);

      const breadcrumbMenu = getGlobalMenuByBaseRoute(route);
      if (parentKey !== activeKey) {
        return [transformMenuToBreadcrumb(breadcrumbMenu)];
      }

      return [transformMenuToBreadcrumb(menu), transformMenuToBreadcrumb(breadcrumbMenu)];
    }

    if (menu.children?.length) {
      const result = getBreadcrumbsByRoute(route, menu.children);
      if (result.length > 0) {
        return [transformMenuToBreadcrumb(menu), ...result];
      }
    }
  }

  return [];
}

/**
 * 去重面包屑：过滤掉连续的重复项（基于 label）
 *
 * 背景说明：
 * 由于目录配置中存在两个同名的父级菜单（如两个"工作流"目录），导致面包屑路径中
 * 出现了连续的重复项，例如：工作流 / 工作流 / 步骤设置
 * 这个问题需要从目录配置根源修复（合并重复的目录），但目前暂不动目录配置，
 * 因此在前端面包屑渲染前进行去重处理。
 *
 * 去重逻辑：
 * - 只过滤连续的重复项，例如 [工作流, 工作流, 步骤设置] -> [工作流, 步骤设置]
 * - 非连续的重复项会保留，例如 [工作流, 其他, 工作流, 步骤设置] -> [工作流, 其他, 工作流, 步骤设置]
 * - 基于 label（显示文本）进行对比
 *
 * @param breadcrumbs 原始面包屑数组
 * @returns 去重后的面包屑数组
 */
export function deduplicateBreadcrumbs(breadcrumbs: App.Global.Breadcrumb[]): App.Global.Breadcrumb[] {
  return breadcrumbs.filter((item, index, arr) => {
    if (index === 0) return true;
    return item.label !== arr[index - 1].label;
  });
}

/**
 * Transform menu to searchMenus
 *
 * @param menus - menus
 * @param treeMap
 */
export function transformMenuToSearchMenus(menus: App.Global.Menu[], treeMap: App.Global.Menu[] = []): App.Global.Menu[] {
  if (menus && menus.length === 0) return [];
  return menus.reduce((acc, cur) => {
    if (!cur.children) {
      acc.push(cur);
    }
    if (cur.children && cur.children.length > 0) {
      transformMenuToSearchMenus(cur.children, treeMap);
    }
    return acc;
  }, treeMap);
}

/**
 * 【20260811-新增】从菜单树中递归找到第一个叶子菜单项（无 children 的菜单）。
 *
 * 设计说明：
 * - 按菜单树遍历顺序（广度优先），返回第一个叶子节点的 routeKey + routePath
 * - 叶子节点定义：children 为空/undefined/null
 * - 若整棵树为空，返回 undefined
 *
 * 用途：
 * - 动态菜单场景下，根路由 / 重定向到后端返回的第一个菜单项，
 *   不再依赖前端硬编码的 VITE_ROUTE_HOME 环境变量。
 */
export function findFirstLeafMenu(
  menus: App.Global.Menu[]
): { routeKey: RouteKey; routePath: RouteMap[RouteKey] } | undefined {
  if (!menus?.length) return undefined;

  // 队列辅助：按树序（父 → 子，同级按数组顺序）遍历
  const queue: App.Global.Menu[] = [...menus];
  while (queue.length > 0) {
    const item = queue.shift()!;

    // 叶子节点：children 为空或长度 0
    const isLeaf = !item.children || item.children.length === 0;

    if (isLeaf && item.routeKey) {
      return {
        routeKey: item.routeKey as RouteKey,
        routePath: item.routePath as RouteMap[RouteKey]
      };
    }

    // 非叶子节点：把子节点加入队列尾部（保持顺序）
    if (item.children?.length) {
      queue.push(...item.children);
    }
  }

  return undefined;
}

/**
 * 从菜单管理模块的默认菜单节点（MenuItem[]）中，
 * 找到和侧栏菜单渲染一致的第一个可导航菜单项。
 *
 * 直接复用 defaultMenu.ts 的 convertMenuNodesToTree 建树逻辑，
 * 取排序后的第一个有 routeName 或 routePath 的节点。
 *
 * 20260811-修复：某些叶子节点 route_name=null 但有 href（外链/外部页面），
 * 此时 href 直接作为 routePath 使用。
 */
export function findFirstLeafMenuNode(
  nodes: Array<Record<string, any>>
): { routeName: string; routePath?: string } | undefined {
  const menuOptions = convertMenuNodesToTree(nodes as any);
  if (!menuOptions?.length) return undefined;

  const findFirstLeaf = (opts: AppMenuOption[]): AppMenuOption | undefined => {
    for (const opt of opts) {
      if (opt.routeName || opt.routePath) return opt;
      const nodeHref = (opt._node as any)?.href;
      if (nodeHref) return opt;
      if (opt.children?.length) {
        const child = findFirstLeaf(opt.children);
        if (child) return child;
      }
    }
    return undefined;
  };

  const leaf = findFirstLeaf(menuOptions);
  if (leaf) {
    const leafHref = (leaf._node as any)?.href;
    return {
      routeName: leaf.routeName || leaf.routePath || leafHref || leaf.key,
      routePath: leaf.routePath || leafHref || undefined
    };
  }

  return undefined;
}
