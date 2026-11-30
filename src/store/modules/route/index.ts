import { computed, nextTick, ref, shallowRef } from 'vue';
import type { RouteComponent, RouteRecordRaw } from 'vue-router';
import { defineStore } from 'pinia';
import { useBoolean } from '@sa/hooks';
import type { CustomRoute, ElegantConstRoute, LastLevelRouteKey, RouteKey, RouteMap } from '@elegant-router/types';
import { getVueRouter } from '@/router';
// 20261112-chenweihua：直引具体模块，避免 dev 下经全量 barrel 转译整条 API 依赖图
import { fetchGetRoutes } from '@/service/api/route';
import { fetchGetDefaultMenu } from '@/service/api/system/menu-admin';
import type { AdminMenuNode } from '@/service/api/system/menu';
import { fetchGetAdminUserMenus } from '@/service/api/system/menu';
import { isNotNull } from '@/utils/common';
import { isSessionCredentialInvalid } from '@/utils/auth/tokenStore';
import { SetupStoreId } from '@/enum';
import type { AnyElegantRoute } from '@/router/routes';
import { createDynamicRoutes, createMenuHiddenRoutes, createStaticRoutes } from '@/router/routes';
import { views as elegantViews, layouts } from '@/router/elegant/imports';
import { ROOT_ROUTE, createRootRedirect } from '@/router/routes/builtin';
import { getRouteName, getRoutePath } from '@/router/elegant/transform';
import { isAuthFailure, useAuthStore } from '../auth';
import { getToken } from '../auth/shared';
import { useTabStore } from '../tab';
import { extendedViews } from './extended-views';
import {
  deduplicateBreadcrumbs,
  filterAuthRoutesByRoles,
  findFirstLeafMenu,
  findFirstLeafMenuNode,
  getBreadcrumbsByRoute,
  getCacheRouteNames,
  getGlobalMenusByAuthRoutes,
  getSelectedMenuKeyPathByKey,
  isRouteExistByRouteName,
  sortRoutesByOrder,
  transformMenuToSearchMenus,
  updateLocaleOfGlobalMenus
} from './shared';

export const useRouteStore = defineStore(SetupStoreId.Route, () => {
  function safeTransformRoutes(routes: AnyElegantRoute[]): RouteRecordRaw[] {
    return routes.flatMap(route => safeTransformRoute(route));
  }

  // views = elegantViews + extendedViews（设计器视图 + elegant-router 自动生成视图）
  // 20261128：view/layout 的 key 是运行时字符串（后端菜单名、extended-views 键），
  // 生成出来的 RouteKey 联合覆盖不到，这里显式声明成字符串索引。
  const views: Record<string, RouteComponent | (() => Promise<RouteComponent>)> = {
    ...elegantViews,
    ...extendedViews
  };
  const layoutComponents: Record<string, RouteComponent | (() => Promise<RouteComponent>)> = layouts;

  function safeTransformRoute(route: AnyElegantRoute): RouteRecordRaw[] {
    const vueRoutes: RouteRecordRaw[] = [];

    if (route.path.includes(':') && !route.props) {
      route.props = true;
    }

    const { name, path, component, children, ...rest } = route;
    const vueRoute = { name, path, ...rest } as RouteRecordRaw;

    try {
      if (component) {
        const isSingleLevel = component.includes('$') && !route.children?.length;
        if (isSingleLevel) {
          const [layoutComp, viewComp] = component.split('$');
          const layoutName = layoutComp.replace('layout.', '');
          // $ 符层级已是 `view.xxx`（与 elegant transform 一致），不可再截 `view.` 否则会变成 view.view.xxx
          const viewName = safeGetViewName(viewComp.startsWith('view.') ? viewComp : `view.${viewComp}`);
          if (!layoutComponents[layoutName]) throw new Error(`Layout "${layoutName}" not found`);
          if (!views[viewName]) throw new Error(`View "${viewName}" not found`);
          return [
            {
              path,
              component: layoutComponents[layoutName],
              meta: { title: route.meta?.title || '' },
              children: [{ name, path: '', component: views[viewName], ...rest } as RouteRecordRaw]
            }
          ];
        }
        if (component.startsWith('layout.')) {
          const layoutName = component.replace('layout.', '');
          if (!layoutComponents[layoutName]) throw new Error(`Layout "${layoutName}" not found`);
          vueRoute.component = layoutComponents[layoutName];
        } else if (component.startsWith('view.')) {
          vueRoute.component = views[safeGetViewName(component)];
        }
      }
    } catch (error: any) {
      console.error(`Error transforming route "${route.name}": ${error.toString()}`);
      return [];
    }

    if (children?.length) {
      if (!vueRoute.redirect) vueRoute.redirect = { name: children[0].name };
      const childRoutes = children.flatMap(child => safeTransformRoute(child));
      vueRoutes.push(...attachChildRoutes(route, vueRoute, childRoutes));
    }

    vueRoutes.unshift(vueRoute);
    return vueRoutes;
  }

  /**
   * 子路由挂载。20261104-chenweihua：非首层路由（name 带 '_'）按 elegant 约定要把子路由提到顶层，
   * 但顶层注册要求 path 以 '/' 开头。
   * 路由数据里这类父路由（如 oa_contract，path '/oa/contract'）的子路由写的是相对路径
   * （'home' / 'list' / 'detail/:id'），直接提到顶层会抛
   * 「Route paths should start with a "/"」——
   * 而这个异常发生在 addRoutesToVueRouter 的 forEach 里，会把它之后的所有路由一并中断，
   * 表现为全新浏览器首屏整页空白（老浏览器因为标签页没重载而完全看不出来）。
   * 这里把父路径补到相对子路径前面，语义与「本来就在父路径下」一致。
   */
  function attachChildRoutes(
    route: ElegantConstRoute,
    vueRoute: RouteRecordRaw,
    childRoutes: RouteRecordRaw[]
  ): RouteRecordRaw[] {
    if (!route.name.includes('_')) {
      vueRoute.children = childRoutes;
      return [];
    }
    return childRoutes.map(child => withParentPath(child, route.path));
  }

  /**
   * 顶层注册要求 path 以 '/' 开头：相对路径补上父路径，已经是绝对路径的原样返回。
   *
   * 20261104-chenweihua：只对「本来就会抛异常」的相对路径生效 ——
   * 现在能正常注册的路由（绝对路径 / 嵌套子路由）行为完全不变。
   */
  function withParentPath(child: RouteRecordRaw, parentPath: string): RouteRecordRaw {
    const childPath = child.path ?? '';
    if (!childPath || childPath.startsWith('/')) return child;
    const base = parentPath.endsWith('/') ? parentPath.slice(0, -1) : parentPath;
    return { ...child, path: `${base}/${childPath}` };
  }

  function safeGetViewName(component: string) {
    const raw = component.replace(/^view\./, '');
    if (Object.hasOwn(views, raw)) return raw;
    const kebab = raw.replace(/_/g, '-');
    if (Object.hasOwn(views, kebab)) return kebab;
    const snake = raw.replace(/-/g, '_');
    if (Object.hasOwn(views, snake)) return snake;
    throw new Error(`View component "${raw}" not found`);
  }

  const defaultIcon = import.meta.env.VITE_MENU_ICON;
  const authStore = useAuthStore();
  const tabStore = useTabStore();
  const { bool: isInitConstantRoute, setBool: setIsInitConstantRoute } = useBoolean();
  const { bool: isInitAuthRoute, setBool: setIsInitAuthRoute } = useBoolean();

  /**
   * Auth route mode
   *
   * It recommends to use static mode in the development environment, and use dynamic mode in the production
   * environment, if use static mode in development environment, the auth routes will be auto generated by plugin
   * "@elegant-router/vue"
   */
  const authRouteMode = ref(import.meta.env.VITE_AUTH_ROUTE_MODE);

  // 20260828-默认值从 'home' 改为 '/wecom/workbench'（路径格式）。
  // 原来默认 'home'（路由 name），在 initConstantRoute 阶段创建的 homeTab.id='/home'，
  // 与后续 addTab(currentRoute) 创建的 '/wecom/workbench' 标签不匹配，导致两个"工作台"标签。
  // 现在统一使用 /wecom/workbench，homeTab 和当前路由标签 ID 一致，不会重复。
  /** Home route key */
  const routeHome = ref(import.meta.env.VITE_ROUTE_HOME || '/wecom/workbench');

  /** constant routes */
  const constantRoutes = shallowRef<ElegantConstRoute[]>([]);

  function addConstantRoutes(routes: ElegantConstRoute[]) {
    const constantRoutesMap = new Map<string, ElegantConstRoute>([]);

    routes.forEach(route => {
      constantRoutesMap.set(route.name, route);
    });

    constantRoutes.value = Array.from(constantRoutesMap.values());
  }

  /** auth routes */
  const authRoutes = shallowRef<ElegantConstRoute[]>([]);

  /**
   * 后端返回的菜单项是否「可用」。
   *
   * 20261029-chenweihua-生产白屏防御：dynamic 模式的路由树完全来自
   * GET /system/menu/getRouters，后端异常（菜单字段缺失 + Jackson 省掉 null 字段）时
   * 数组里会混进 path 为 undefined 的项，下面 parseRouter 的 `route.path.startsWith`
   * 当场抛 `Cannot read properties of undefined`，异常穿透 initAuthRoute → 守卫 catch
   * → 无限跳登录页，登录页永远渲染不出来。
   *
   * 判据刻意只认「path 是不是字符串」而不要求非空：RuoYi 的子菜单 path 允许是空串，
   * 原逻辑会把它补成 `/父路径/`，属于既有行为，不在本次防御范围内改动。
   */
  function isUsableMenuRoute(route: ElegantConstRoute | undefined | null): route is ElegantConstRoute {
    return Boolean(route) && typeof route?.path === 'string';
  }

  /**
   * 20261127-chenweihua：已收进独立外壳（answer-shell）的子页，不再单独占主菜单。
   * /answer 改成壳组件后，管理端由壳内导航承接；但后端菜单种子里还留着一条顶级
   * 「问答管理」（path=answer_admin），dynamic 模式下会多出一个跳出外壳的入口。
   * 这里按 path 剔除，页面本身仍由常量路由 /answer/admin 直达。菜单种子清理后本名单可删。
   */
  const INTERNAL_SUBSYSTEM_MENU_PATHS = new Set(['answer_admin']);

  function isInternalSubsystemMenu(route: ElegantConstRoute): boolean {
    return INTERNAL_SUBSYSTEM_MENU_PATHS.has(route.path.replace(/^\//, ''));
  }

  /**
   * 20261127-chenweihua：后端菜单行仍指向旧的 `_business/answer/index` 页面组件，
   * 而前端已把它收进常驻外壳（view.answerShell + 子路由）。dynamic 模式下若让后端
   * 路由原样注册，会把 /answer 换成单页、外壳失效。这里按 path 认出这条菜单，
   * 用前端常量壳路由替换（保留后端标题/图标/排序与 perms 可见性判据），
   * 子路由仍为 hideInMenu，主菜单只留一个入口。后端菜单种子清理后可删本名单。
   */
  const SHELL_MENU_PATHS = new Set(['answer']);

  /**
   * 20261127-chenweihua：已下线的页面路由。
   * `/personnel/index` 人事概览不再提供入口；后端菜单仍可能返回同名路由，
   * 这里在注册前统一剔除，避免「菜单删了但直链还能打开」或「菜单残留点开 404」。
   * personnel_archives / personnel_wages / personnel_contract 不受影响。
   */
  const RETIRED_PAGE_ROUTE_NAMES = new Set(['personnel_index']);
  const RETIRED_PAGE_ROUTE_PATHS = new Set(['/personnel/index']);

  function isRetiredPageRoute(route: Pick<ElegantConstRoute, 'name' | 'path'>): boolean {
    const name = route.name?.toString() || '';
    const normalizedPath = `/${String(route.path || '')
      .replace(/^\/+|\/+$/g, '')
      .trim()}`;

    return RETIRED_PAGE_ROUTE_NAMES.has(name) || RETIRED_PAGE_ROUTE_PATHS.has(normalizedPath);
  }

  /** 递归剔除已下线页面；父级仅剩空壳时一并丢弃 */
  function excludeRetiredPageRoutes(routes: ElegantConstRoute[]): ElegantConstRoute[] {
    return routes.flatMap(route => {
      if (isRetiredPageRoute(route)) return [];

      if (!route.children?.length) return [route];

      const children = excludeRetiredPageRoutes(route.children);
      return children.length ? [{ ...route, children }] : [];
    });
  }

  function adoptShellMenuRoute(route: ElegantConstRoute): ElegantConstRoute | undefined {
    const normalized = route.path.startsWith('/') ? route.path : `/${route.path}`;
    if (!SHELL_MENU_PATHS.has(normalized.slice(1))) return undefined;
    const shell = constantRoutes.value.find(item => item.path === normalized && item.children?.length);
    if (!shell) return undefined;
    // 采纳后不走 parseRouter，须自行还原后端 visible=1 的隐藏语义
    const hidden = (route as { hidden?: boolean }).hidden === true;
    return {
      ...shell,
      meta: { ...shell.meta, ...route.meta, constant: true, hideInMenu: hidden } as NonNullable<ElegantConstRoute['meta']>
    };
  }

  function addAuthRoutes(routes: ElegantConstRoute[]) {
    const authRoutesMap = new Map<string, ElegantConstRoute>([]);

    routes.forEach(route => {
      if (!isUsableMenuRoute(route)) {
        console.warn('[parseRouter] 丢弃缺少 path 的菜单项:', route);
        return;
      }
      if (authRouteMode.value === 'dynamic') {
        const shell = adoptShellMenuRoute(route);
        if (shell) {
          authRoutesMap.set(shell.name, shell);
          return;
        }
        if (route.path === '/' && route.children?.length) {
          // 20261127-chenweihua：剔除已收进独立外壳的子页（见 INTERNAL_SUBSYSTEM_MENU_PATHS）
          route.children = route.children.filter(
            child => !(isUsableMenuRoute(child) && isInternalSubsystemMenu(child))
          );
          if (!route.children.length) return;
          // 20261029-chenweihua：取第一个「可用」子项（原样取 children[0] 时，脏数据会让
          // 下面 parseRouter(child) 里的 path 拼接直接抛错，整棵菜单树随之崩掉）。
          const child = route.children.find(isUsableMenuRoute);
          if (!child) {
            console.warn('[parseRouter] 根路径包装项的子菜单全部不可用，丢弃:', route);
            return;
          }
          // @ts-expect-error no hidden field
          child.hidden = route.hidden;
          parseRouter(child);
          child.name = Math.random().toString(36).slice(2, 12);
          Object.assign(route, child);
          delete route.children;
          authRoutesMap.set(route.name, route);
          return;
        }
        if (isInternalSubsystemMenu(route)) return;
        parseRouter(route);
      }

      // 20260326+陈伟华 Fix: RuoYi backend returns BOTH parent and child for FrameView menus,
      // with the same route name (e.g., monitor_admin). The child overwrites the parent in the Map,
      // losing the parent's children array needed by transform.ts to build the nested route structure.
      // When child (leaf, no children) would overwrite parent (container, has children), skip the child
      // to preserve the parent's children. The child's iframe URL is already stored in the parent's meta.
      const existing = authRoutesMap.get(route.name);
      if (existing && !route.children?.length && existing.children?.length) {
        return;
      }

      authRoutesMap.set(route.name, route);
    });

    const dynamicRoutes = createDynamicRoutes();

    dynamicRoutes.authRoutes.forEach(route => {
      const parent = authRoutesMap.get(route.name);
      if (parent && route.children) {
        parent.children?.push(...route.children);
        return;
      }
      // 20260326+陈伟华 Fix: Same skip logic for dynamic routes merge phase
      if (parent && !route.children?.length && parent.children?.length) {
        return;
      }
      // 20261030-chenweihua-需求「所有菜单都从接口获取」：dynamic 模式下这批前端页面已被
      // createDynamicRoutes 打上 meta.hideInMenu（只为「可直达」，不为「显示」）。
      // 一旦后端有同名菜单，走到这里就会被 set 覆盖成隐藏副本，接口菜单反而从侧边栏消失 ——
      // 与本需求正好相反，所以同名的情况一律以后端为准，只有「后端没有」的前端页面才登记进来。
      if (parent) return;

      authRoutesMap.set(route.name, route);
    });

    authRoutes.value = Array.from(authRoutesMap.values());
  }

  // eslint-disable-next-line complexity
  function parseRouter(route: ElegantConstRoute, parent?: ElegantConstRoute) {
    // 20261029-chenweihua-生产白屏防御：title 参与 i18nKey 判定，必须先保证是字符串。
    // meta 存在但没有 title（后端菜单名为空 / 字段漏给）时 route.meta.title 是 undefined，
    // 下面这行直接抛 `Cannot read properties of undefined (reading 'startsWith')`，
    // 异常穿透 initAuthRoute → 路由守卫 catch → 无限跳登录页（登录页因此永不渲染）。
    // 回退顺序：title → name → 占位文案，保证菜单总能显示点东西而不是整站崩。
    // 20261128：`route.meta ||= {}` 不会让 TS 收窄属性访问，这里落成局部 const 别名，
    // 后续统一用 meta 读写（同一个对象引用，运行时行为不变）。
    if (!route.meta) {
      route.meta = { title: '' };
    }
    const meta = route.meta ?? (route.meta = { title: '' });
    if (typeof meta.title !== 'string' || !meta.title) {
      meta.title = typeof route.name === 'string' && route.name ? route.name : '未命名菜单';
    }
    if (meta.title.startsWith('route.') || meta.title.startsWith('menu.')) {
      meta.i18nKey = meta.title as App.I18n.I18nKey;
    }
    const isLayout = route.component === 'Layout';
    const isFramePage = route.component === 'FrameView';
    const isParentLayout = route.component === 'ParentView';
    const isBlankLayout = route.component?.startsWith('layout.blank$view.');
    const isExternalLink = isNotNull(meta.link);

    // 20260326+陈伟华 SSO 兼容：backend 可能将外部链接放在 path 字段中（如 https://gitee.com/...）
    // 这类路由无需 path 拼接，直接跳过以避免 vue-router 报错 "Route paths should start with a /"
    const isExternalPath =
      route.path.startsWith('http://') || route.path.startsWith('https://') || route.path.startsWith('//');

    if (!isExternalPath) {
      route.path = route.path.startsWith('/') ? route.path : `/${route.path}`;
      route.path = parent ? parent.path + route.path : route.path;
    }

    // 20260326+陈伟华 SSO 兼容：
    // 1. route.component 为 undefined（如 ParentView 类型父路由）时，直接用 path 生成 name 避免崩溃
    // 2. backend 返回的 component 为非标准格式（如 'system/user/index'），需要先规范化为 view.* 格式
    const rawComponent = route.component;
    const hasBackendComponent = rawComponent && !['Layout', 'FrameView', 'ParentView'].includes(rawComponent);
    const isBackendNonStandard =
      hasBackendComponent && !rawComponent.startsWith('layout.') && !rawComponent.startsWith('view.');

    if (isBackendNonStandard) {
      // 20260328-陈伟华 路径段内 _ 改 -，确保生成的 name 与 imports.ts key 格式一致
      // backend 路径如 'system/user/auth-role' 或 'system/oss_config' ，统一用 '-' 连接
      // 转换链：路径段内 _ → -，再 / → _，驼峰 → kebab，全小写
      const normalized = rawComponent!
        .replace(/\/index$/, '')
        .replace(/_/g, '-') // 先把路径段内的下划线转连字符（先于 / 处理）
        .replace(/\//g, '_') // 再把 / 转下划线
        .replace(/([A-Z])/g, '-$1')
        .toLowerCase();
      route.name = normalized;
      if (route.children?.length) {
        // 有子路由：作为 layout.base 父容器
        route.component = 'layout.base';
      } else {
        // 无子路由：作为叶子视图
        route.component = parent ? `view.${normalized}` : `layout.base$view.${normalized}`;
      }
    } else if (rawComponent === undefined) {
      // route.component 为 undefined（如 ParentView），以 path 推导 name
      const name = route.path.substring(1).replaceAll('/', '_');
      route.name = parent ? `${parent.name}_${name}` : name;
    } else if (!route.name) {
      route.name = rawComponent
        .replace(/\/index$/, '')
        .replace(/\//g, '_')
        .replace(/([A-Z])/g, '-$1')
        .toLowerCase();
    }
    if (isLayout || isFramePage || isParentLayout) {
      const name = route.path.substring(1).replaceAll('/', '_');
      route.name = parent ? `${parent.name}_${name}` : name;
    }

    if (meta.icon?.startsWith('local-icon-')) {
      meta.localIcon = meta.icon.replace('local-icon-', 'menu-');
      delete meta.icon;
    } else if (!isNotNull(meta.icon)) {
      meta.icon = defaultIcon;
    }
    // @ts-expect-error no hidden field
    meta.hideInMenu = route.hidden;
    // @ts-expect-error meta.activeMenu is activeMenu type
    meta.activeMenu = meta.activeMenu?.substring(1);
    if (meta.hideInMenu && parent && !meta.activeMenu) {
      // @ts-expect-error parent.name is activeMenu type
      meta.activeMenu = parent.name;
    }
    // 是否需要keepAlive
    meta.keepAlive = !meta.noCache;

    if (isFramePage) {
      if (isExternalLink) {
        meta.href = String(meta.link);
        const random = Math.random().toString(36).slice(2, 12);
        route.name = random;
        route.path = `/${random}`;
        route.component = 'layout.base$view.iframe-page';
      } else {
        try {
          route.props = {
            // @ts-expect-error no query field
            url: JSON.parse(route.query)?.url
          };
        } catch {
          /* query 不是合法 JSON：按无 url 处理，iframe 页仍可正常打开 */
        }
      }
      route.component = parent && !isExternalLink ? 'view.iframe-page' : 'layout.base$view.iframe-page';
      // 20260326+陈伟华 Fix: 必须 return，否则会 fallthrough 到下面的 else-if 覆盖 component
      return;
    } else if (!isLayout && !isParentLayout && !isBlankLayout) {
      route.component = parent ? `view.${route.name}` : `layout.base$view.${route.name}`;
    } else if (!isBlankLayout) {
      route.component = isParentLayout ? undefined : 'layout.base';
    }

    // 20260607 fix: backend route names like app-classify/app-special are stable menu keys.
    // Do not overwrite them from component path, otherwise menu key -> route component mapping can drift
    // and clicking one menu may navigate to another cached/generated route.
    if (!isLayout && !isFramePage && !isParentLayout && rawComponent && !isBackendNonStandard) {
      route.name ||= rawComponent
        .replace(/\/index$/, '')
        .replace(/\//g, '_')
        .replace(/([A-Z])/g, '-$1')
        .toLowerCase();
    }

    delete meta.link;
    delete meta.noCache;
    // @ts-expect-error no query field
    delete route.query;
    // @ts-expect-error no hidden field
    delete route.hidden;

    // 20261029-chenweihua：子菜单同样先滤掉不可用项再递归，避免脏数据把整个父节点带崩。
    route.children = route.children?.filter(isUsableMenuRoute);
    route.children?.forEach(child => parseRouter(child, route));
  }

  const removeRouteFns: (() => void)[] = [];

  /** Global menus */
  const menus = ref<App.Global.Menu[]>([]);
  const searchMenus = computed(() => transformMenuToSearchMenus(menus.value));

  /** Get global menus */
  function getGlobalMenus(routes: ElegantConstRoute[]) {
    menus.value = getGlobalMenusByAuthRoutes(routes);
  }

  /** Update global menus by locale */
  function updateGlobalMenusByLocale() {
    menus.value = updateLocaleOfGlobalMenus(menus.value);
  }

  /** Cache routes */
  const cacheRoutes = ref<RouteKey[]>([]);

  /**
   * Exclude cache routes
   *
   * for reset route cache
   */
  const excludeCacheRoutes = ref<RouteKey[]>([]);

  /**
   * Get cache routes
   *
   * @param routes Vue routes
   */
  function getCacheRoutes(routes: RouteRecordRaw[]) {
    cacheRoutes.value = getCacheRouteNames(routes);
  }

  /**
   * Reset route cache
   *
   * @default router.currentRoute.value.name current route name
   * @param routeKey
   */
  async function resetRouteCache(routeKey?: RouteKey) {
    const routeName = routeKey || (getVueRouter().currentRoute.value.name as RouteKey);

    excludeCacheRoutes.value.push(routeName);

    await nextTick();

    excludeCacheRoutes.value = [];
  }

  /**
   * Global breadcrumbs
   * 通过 getBreadcrumbsByRoute 获取路由对应的面包屑路径，然后使用 deduplicateBreadcrumbs
   * 进行去重处理，过滤掉连续的重复项（如两个同名"工作流"目录导致的重复）
   */
  const breadcrumbs = computed(() =>
    deduplicateBreadcrumbs(getBreadcrumbsByRoute(getVueRouter().currentRoute.value, menus.value))
  );

  /** Reset store */
  async function resetStore() {
    const routeStore = useRouteStore();

    routeStore.$reset();

    resetVueRoutes();

    // after reset store, need to re-init constant route
    await initConstantRoute();
  }

  /** Reset vue routes */
  function resetVueRoutes() {
    removeRouteFns.forEach(fn => fn());
    removeRouteFns.length = 0;
  }

  /** init constant route */
  async function initConstantRoute() {
    if (isInitConstantRoute.value) return;

    const staticRoute = createStaticRoutes();

    // 20261030-chenweihua-需求「所有菜单都从接口获取，不能写死，写死的就不用显示」：
    // 侧边栏唯一的显示判据是 shared.ts 里 getGlobalMenusByAuthRoutes 的 `!route.meta?.hideInMenu`，
    // 而 handleConstantAndAuthRoutes 计算菜单时喂的是 constantRoutes + authRoutes 的全量合并，
    // 所以光把 createDynamicRoutes 那批前端页面隐掉还不够 —— 这里的 constantRoutes
    // 同样是硬编码菜单在生产侧边栏里的来源（customer-portal / app-admin / menu-admin / workai …）。
    //
    // 做法仍是「注册但隐藏」而不是「不注册」：这些 constant 页里有免登录入口（图标生成器、
    // 客户服务工作台、studio 等），登录前就要能直达，砍掉注册等于把它们变回 404。
    //
    // 判据用 authRouteMode 而不是无条件执行：本地 pnpm dev 走 static 模式，菜单本来就是前端写死的，
    // 一旦在这里隐藏就会连带清空开发环境的侧边栏 —— 那属于「不相关的功能」，必须保持原样。
    // 另外必须走 createMenuHiddenRoutes 的浅拷贝，禁止原地改 meta：createStaticRoutes 与
    // createDynamicRoutes 共用同一批模块级常量对象引用，原地写会把隐藏效果泄漏到 static 模式。
    addConstantRoutes(
      authRouteMode.value === 'dynamic'
        ? createMenuHiddenRoutes(staticRoute.constantRoutes)
        : staticRoute.constantRoutes
    );

    // 20260817-性能优化（4-B）：首帧只需登录页/免登录 constant 页可用，
    // 这里只注册常量路由，不再执行 handleConstantAndAuthRoutes 的全量
    // "常量+动态合并 → 241 条 transform → 注册 → 菜单/缓存计算"。
    // 完整的合并注册由 initAuthRoute（登录后）统一执行一次，避免同一批路由
    // 被 transform + addRoute 两遍。
    const sortedConstantRoutes = sortRoutesByOrder(constantRoutes.value);
    const constantVueRoutes = safeTransformRoutes(sortedConstantRoutes);
    addRoutesToVueRouter(constantVueRoutes);

    setIsInitConstantRoute(true);

    tabStore.initHomeTab();
  }

  /** Init auth route */
  async function initAuthRoute() {
    if (authRouteMode.value === 'dynamic') {
      // 20260817-性能优化（4-A）：动态路由模式下三个首屏接口互不依赖、并发发起，
      // 关键路径从串行 3 次 RTT 降到 1 次 RTT（首屏最大收益点）。
      //  - initUserInfo：权限判断依赖其 roles/permissions，但只须在路由放行前就绪；
      //  - initDynamicAuthRoute：fetchGetRoutes 由后端按 token 过滤返回，不依赖客户端 userInfo；
      //  - syncDefaultMenuRedirect：best-effort（内部已 try-catch），独立。
      const userInfoTask = authStore.userInfo.user?.userId
        ? Promise.resolve()
        : authStore
            .initUserInfo()
            // 20260808-防御：authStore.initUserInfo() 内部已经 try-catch，但若未来又被改回可能 throw 的实现，
            // 这里再兜一层，避免 fetchGetUserInfo 抛出的 BACKEND_ERROR 穿透到路由守卫造成首屏卡死。
            // 20261009-chenweihua：不再在这里 resetStore。
            // initUserInfo 已自行区分「凭据失效」（会 resetStore）与「暂时拿不到」（保留登录态）；
            // 走到catch 说明是意外异常，而「意外异常 = 登录过期」这个推断并不成立——
            // 保留它会让后端一次抖动就把已登录用户踢去登录页（用户观感：已登录却先跳登录页、
            // 刷新后又自己弹回主页面）。这里只记日志，登录态交给 initUserInfo 的判据决定。
            .catch(e => {
              console.error('[initAuthRoute] initUserInfo 抛错，保留当前登录态:', e);
            });
      const routesTask = initDynamicAuthRoute();
      const defaultMenuTask = syncDefaultMenuRedirect();

      const [, , defaultMenuLeaf] = await Promise.all([userInfoTask, routesTask, defaultMenuTask]);

      // 【20260811-新增】优先级：defaultMenu[0] > menus[0] > VITE_ROUTE_HOME > 'home'
      // 并发场景下 getRoutes 可能晚于 getDefaultMenu 返回，导致 handleConstantAndAuthRoutes
      // 内的 menus 兜底 redirect 后应用、覆盖默认菜单（"先错误后覆盖"）。
      // 因此这里在全部完成后按优先级重新应用一次默认菜单 redirect，保证最终路由指向正确。
      if (defaultMenuLeaf) {
        handleUpdateRootRouteRedirect(defaultMenuLeaf);
      }
    } else {
      // 静态路由模式：filterAuthRoutesByRoles 依赖 userInfo.roles，必须串行先取 userInfo
      if (!authStore.userInfo.user?.userId) {
        // 20260808-防御：authStore.initUserInfo() 内部已经 try-catch，但若未来又被改回可能 throw 的实现，
        // 这里再兜一层，避免 fetchGetUserInfo 抛出的 BACKEND_ERROR 穿透到路由守卫造成首屏卡死。
        // 20261009-chenweihua：与动态分支同理，catch 里不再 resetStore——
        // 意外异常不等于登录过期，清掉登录态只会把用户误踢到登录页。
        try {
          await authStore.initUserInfo();
        } catch (e) {
          console.error('[initAuthRoute] initUserInfo 抛错，保留当前登录态:', e);
          return;
        }
      }
      // 20261007-防御：initStaticAuthRoute 是纯前端过滤（filterAuthRoutesByRoles），
      // 不依赖网络，但一旦异常穿透到路由守卫会被当成「登录态失效」处理、把已登录用户
      // 丢到登录页且丢目标（见 route.ts 的 login 兜底分支）。这里兜一层，失败不阻断首屏放行。
      try {
        await initStaticAuthRoute();
      } catch (e) {
        console.error('[initAuthRoute] initStaticAuthRoute 抛错:', e);
      }
      // 【20260816-性能优化-修正】默认菜单加载已通过 "前端 Promise 单例缓存 + 后端菜单列表缓存"大幅提速
      // （菜单列表 DB→CACHED 约 8ms，默认类型已缓存），因此恢复为 await 等待 syncDefaultMenuRedirect：
      // 确保根路由 / 在首次导航放行前已重定向到"默认菜单的第一个节点"，避免解耦成后台异步后，
      // 首次导航落在 handleConstantAndAuthRoutes 的兜底（全局侧栏菜单树首叶）而被"先错误后覆盖"的跳转问题。
      // 20261007-防御：syncDefaultMenuRedirect 内部已静默兜底，这里再兜一层以防回归；
      // 失败只影响根路由 / 的默认重定向指向，不阻断登录用户进入目标页面。
      try {
        await syncDefaultMenuRedirect();
      } catch (e) {
        console.error('[initAuthRoute] syncDefaultMenuRedirect 抛错:', e);
      }
    }

    // 重新初始化首页 tab，使 homeTab 使用最终 routeHome（上面已按 defaultMenu > menus 优先级确定）
    // 20261007-防御：initHomeTab 在所有路由模式下都会执行，一旦异常穿透到守卫会触发登录兜底、
    // 已登录用户被丢到主页且丢目标。兜一层，失败不影响导航放行。
    try {
      tabStore.initHomeTab();
    } catch (e) {
      console.error('[initAuthRoute] initHomeTab 抛错:', e);
    }
  }

  /**
   * 【20260811-新增】加载默认菜单并更新根路由 redirect。
   * 流程：fetchGetDefaultMenu() → 根据 choose=1 找默认菜单类型 → 加载其节点树
   *       → findFirstLeafMenuNode() 找第一个可导航叶子 → handleUpdateRootRouteRedirect 更新根 redirect。
   * 静默失败：任意步骤异常不阻断应用启动，仅 console.warn。
   * 20260817-性能优化（4-A）：返回找到并应用的首叶 routeName（未找到返回 null），
   * 供 initAuthRoute 并发场景按 "defaultMenu > menus" 优先级重新应用，保证最终路由指向正确。
   */
  async function syncDefaultMenuRedirect(): Promise<LastLevelRouteKey | null> {
    try {
      const defaultMenuResult = await fetchGetDefaultMenu();
      if (!defaultMenuResult || !defaultMenuResult.menuNodes?.length) {
        console.warn('[route] 默认菜单为空，跳过根 redirect 更新');
        return null;
      }

      const firstLeaf = findFirstLeafMenuNode(defaultMenuResult.menuNodes);
      if (!firstLeaf) {
        console.warn('[route] 默认菜单无可导航叶子节点，跳过根 redirect 更新');
        return null;
      }

      const firstLeafKey = firstLeaf.routeName as LastLevelRouteKey;
      if (isRetiredPageRoute({ name: firstLeafKey, path: firstLeaf.routePath || '' })) {
        return null;
      }
      handleUpdateRootRouteRedirect(firstLeafKey);
      return firstLeafKey;
    } catch (e) {
      // 20261018-chenweihua：未登录冷启动（或凭据已失效）时，fetchGetDefaultMenu 按三态约定
      // 直接抛「会话凭据已失效，跳过默认菜单请求」——这是预期的静默短路分支（根本没打后端），
      // 不是故障：此时根 redirect 本就无从计算，用户登录成功后会重新初始化路由并正常应用。
      // 若照常 console.warn，登录页控制台就会出现这条噪音。其余异常（网络抖动、后端真实
      // 报错等）仍保留 warn，便于排查。
      if (isSessionCredentialInvalid()) return null;
      console.warn('[route] syncDefaultMenuRedirect 失败，不阻断应用启动:', e);
      return null;
    }
  }

  /**
   * 按「用户已授权菜单」过滤路由（菜单维度 RBAC，2026-10-15 新增）
   *
   * 背景：静态路由模式此前只按 route.meta.roles 过滤，完全不看菜单，导致
   * 「角色↔菜单」授权只影响按钮权限（perms），不影响侧栏可见性与路由可达性。
   * 这里追加一层菜单维度过滤，让「用户只能访问其角色被授权的菜单」真正生效。
   *
   * 【fail-safe 三道闸】任何一道不满足都原样返回，绝不因为授权数据缺失/不一致把用户锁在门外：
   *   1. 接口失败或返回空 → 不过滤；
   *   2. 授权菜单里没有任何 routeName → 不过滤；
   *   3. 过滤后一条路由都不剩 → 不过滤（说明 routeName 体系与前端路由名未对齐）。
   */
  async function filterAuthRoutesByUserMenus(routes: ElegantConstRoute[]): Promise<ElegantConstRoute[]> {
    const userId = authStore.userInfo.user?.userId;
    if (!userId) return routes;
    // 20261126-chenweihua：userId 可能来自 localStorage 的 sso_user 缓存，而此时内存里并没有
    // access token（登出 / 冷启动 / 会话过期）。无令牌拉用户菜单后端必然 401，登录页控制台
    // 就会出现无意义的红字；菜单维度的权限收敛等登录成功、路由重新初始化后再执行。
    if (!getToken()) return routes;

    try {
      const { data, error } = await fetchGetAdminUserMenus(userId);
      if (error || !Array.isArray(data) || data.length === 0) return routes;

      const allowed = new Set<string>();
      (data as AdminMenuNode[]).forEach(menu => {
        const routeName = typeof menu?.routeName === 'string' ? menu.routeName.trim() : '';
        if (routeName) allowed.add(routeName);
      });
      if (!allowed.size) return routes;

      const filtered = filterRoutesByAllowedRouteNames(routes, allowed);

      return filtered.length ? filtered : routes;
    } catch (e) {
      console.warn('[route] 按菜单过滤路由失败，回退为仅按角色过滤:', e);
      return routes;
    }
  }

  /** 递归保留：命中授权 routeName 的路由（其下子路由一并保留），或含有命中子孙的父路由 */
  function filterRoutesByAllowedRouteNames(routes: ElegantConstRoute[], allowed: Set<string>): ElegantConstRoute[] {
    const result: ElegantConstRoute[] = [];

    routes.forEach(route => {
      const name = route.name?.toString() || '';
      const children = route.children?.length ? filterRoutesByAllowedRouteNames(route.children, allowed) : [];

      // 自身被授权 → 整棵保留（子页面属于该菜单）
      if (name && allowed.has(name)) {
        result.push(route);
        return;
      }

      // 自身未被授权但子孙被授权 → 保留父壳 + 命中的子孙，保证导航可达
      if (children.length) {
        result.push({ ...route, children });
      }
    });

    return result;
  }

  /** Init static auth route */
  async function initStaticAuthRoute() {
    const { authRoutes: staticAuthRoutes } = createStaticRoutes();

    // 过滤掉 CRM 路由（已通过 addConstantToCrmRoutes 进入 constantRoutes，避免被 authRoutes 覆盖）
    const filteredAuthRoutes = staticAuthRoutes.filter(route => {
      const name = route.name?.toString() || '';
      return !name.startsWith('crm');
    });

    // 超管一律放行：除了静态超管，租户超管 admin / 系统超管 superadmin 也不受菜单收敛限制
    // （与 hooks/business/auth.ts 的 hasAuth 超管判定保持一致）
    const roles = authStore.userInfo.roles || [];
    const isSuperRole = authStore.isStaticSuper || roles.includes('admin') || roles.includes('superadmin');

    if (isSuperRole) {
      addAuthRoutes(filteredAuthRoutes);
    } else {
      const filteredByRoles = filterAuthRoutesByRoles(filteredAuthRoutes, roles);
      const filteredByMenus = await filterAuthRoutesByUserMenus(filteredByRoles);

      addAuthRoutes(filteredByMenus);
    }

    handleConstantAndAuthRoutes();

    setIsInitAuthRoute(true);
  }

  /** Init dynamic auth route */
  async function initDynamicAuthRoute() {
    const { data, error } = await fetchGetRoutes();

    if (!error) {
      // 过滤掉 CRM 路由（已通过 addConstantToCrmRoutes 进入 constantRoutes）
      const filteredData = (data || []).filter((route: ElegantConstRoute) => {
        const name = route.name?.toString() || '';
        return !name.startsWith('crm');
      });
      addAuthRoutes(filteredData);

      handleConstantAndAuthRoutes();
      // 【20260811-修改】handleUpdateRootRouteRedirect 已移至 handleConstantAndAuthRoutes 内部，
      // 由 findFirstLeafMenu 动态计算第一个菜单项作为首页，无需再手动调用。
      // 仅当 findFirstLeafMenu 返回空时（菜单为空），才 fallback 到 routeHome。

      setIsInitAuthRoute(true);
    } else if (isAuthFailure(error)) {
      // 20261029-chenweihua：与 initUserInfo / 请求层同口径 —— 只有服务端明确回了
      // 401/403（或响应体业务码 401/403）才认定「凭据确实失效」，才清会话。
      // 这里保留 resetStore 与请求层 handleUnauthorized 的收尾重复一次，属既有行为，
      // 不改动以免牵动会话清理时序。
      authStore.resetStore();
    } else {
      // 20261029-chenweihua-「问不到 ≠ 没登录」：其余失败（后端重启 / 网关 502 /
      // 网络超时 / DNS 不通）都是「暂时拿不到」，绝不能等同于「登录过期」。
      //
      // 原实现是「菜单接口一旦失败就 resetStore」，后果：
      // 1) 已登录用户被整站踢下线，还得重新输一次密码；
      // 2) 与请求层刚弹出来的「连不上后台服务」提示互相矛盾（一边说网络不通，一边把人登出）；
      // 3) 后端重启那几秒恰好打开页面的人被集体登出，而刷新后又自动登录回去。
      //
      // 保留登录态时刻意不置 isInitAuthRoute：ensureAuthRouteInit 的 promise 在 finally
      // 里被清空，下一次导航会自然重试拉菜单，后端一恢复就自愈，无需额外定时器。
      console.error('[route] 菜单接口暂不可用，保留登录态并在下次导航重试:', error);
    }
  }

  /** handle constant and auth routes */
  function handleConstantAndAuthRoutes() {
    // 20260326+陈伟华 SSO 兼容：合并 constantRoutes 和 authRoutes
    // 使用 Map 去重，以 name 为 key，后出现的同名路由会覆盖先前的
    const routesMap = new Map<string, ElegantConstRoute>();

    // 先添加 constantRoutes（优先级较低）
    constantRoutes.value.forEach(route => {
      routesMap.set(route.name, route);
    });

    // 再添加 authRoutes（优先级较高，后端动态路由覆盖同名静态路由）
    authRoutes.value.forEach(route => {
      routesMap.set(route.name, route);
    });

    const allRoutes = excludeRetiredPageRoutes(Array.from(routesMap.values()));
    const sortRoutes = sortRoutesByOrder(allRoutes);
    const vueRoutes = safeTransformRoutes(sortRoutes);
    resetVueRoutes();
    addRoutesToVueRouter(vueRoutes);

    getGlobalMenus(sortRoutes);

    // 【2026-09-01 修复】getGlobalMenus 在调用时基于当时的 i18n locale 计算 menu.label；
    //   若调用瞬间 i18n.messages 尚未就绪（例如 setupStore 在 setupI18n 之前触发，
    //   或 initAuthRoute 之前 layout 已读取过 menus），label 会被定格成原 key。
    //   这里在 menus 生成后强制用当前 i18n 状态再重算一次 label，保证菜单/面包屑的中文显示。
    updateGlobalMenusByLocale();

    getCacheRoutes(vueRoutes);

    // 【20260811-新增】动态计算根路由 redirect：取后端菜单的第一个叶子项。
    // 优先级：后端第一个菜单项 > VITE_ROUTE_HOME 环境变量 > 'home'（兼容 fallback）。
    // 放在 getGlobalMenus 之后执行，此时 menus 已就绪，static/dynamic 两种模式均可复用。
    const firstMenu = findFirstLeafMenu(menus.value);
    if (firstMenu) {
      // 20261030-一并传 routePath：dynamic 模式下 routeKey 是后端菜单名，
      // getRoutePath 解析不到时用它兜底，避免根重定向静默失效（登录后 404）。
      handleUpdateRootRouteRedirect(firstMenu.routeKey as LastLevelRouteKey, firstMenu.routePath);
    }
  }

  /**
   * Add routes to vue router
   *
   * @param routes Vue routes
   */
  function addRoutesToVueRouter(routes: RouteRecordRaw[]) {
    routes.forEach(route => {
      // 20260326+陈伟华 SSO 兼容：backend 返回的菜单中可能包含外部链接（如 https://gitee.com/...）
      // 这类路由不是合法的 vue-router 路径，必须跳过，否则 router.addRoute() 会抛出
      // "Route paths should start with a '/'" 错误，导致整个动态路由注册中断
      if (route.path.startsWith('http://') || route.path.startsWith('https://') || route.path.startsWith('//')) {
        console.warn(`[route] Skipping external link route: "${route.path}"`);
        return;
      }
      if (route.name === '403') {
        console.error('[route] Adding 403 route:', {
          name: route.name,
          path: route.path,
          children: route.children?.map(c => ({ n: c.name, p: c.path }))
        });
      }
      // 20261104-chenweihua：单条坏路由不能带走整张路由表。
      // addRoute 抛异常时 forEach 会中断，它之后的路由一条都注册不上，
      // 表现为首屏整页空白（登录页本身也在路由表里），
      // 而且控制台只有一条看不出「后面还有多少条没注册」的报错。
      // 这里改成逐条兜底：跳过这一条并记日志，其余路由照常注册。
      try {
        const removeFn = getVueRouter().addRoute(route);
        addRemoveRouteFn(removeFn);
      } catch (error) {
        // 20261104-chenweihua：route.name 的类型是 string | symbol，直接插进模板串会报
        // TS2731（symbol 隐式转 string 运行时可能失败），统一转成字符串再拼。
        console.error(`[route] 路由注册失败，已跳过（name=${String(route.name ?? '-')} path=${route.path}）:`, error);
      }
    });
  }

  /**
   * Add remove route fn
   *
   * @param fn
   */
  function addRemoveRouteFn(fn: () => void) {
    removeRouteFns.push(fn);
  }

  /**
   * Update root route redirect when auth route mode is dynamic
   *
   * @param redirectKey Redirect route key（支持两种格式）：
   *   - 路由 name：如 'wecom'，走 getRoutePath 转换
   *   - 路由路径：如 '/wecom'，直接用做 redirect（20260811-支持菜单管理 href 字段）
   * @param fallbackPath 菜单自带的路径（20261030-新增，dynamic 模式兜底用）
   */
  function handleUpdateRootRouteRedirect(redirectKey: LastLevelRouteKey, fallbackPath?: string) {
    let redirect: string | undefined;

    // 20260811-支持路径格式（如 /wecom /market/market/hhy/bazaar）
    if (String(redirectKey).startsWith('/')) {
      redirect = redirectKey;
    } else {
      redirect = getRoutePath(redirectKey as LastLevelRouteKey);
    }

    /**
     * 20261030-chenweihua-修复「生产登录后 404」的第二环：
     * getRoutePath 查的是 elegant-router 生成的静态 routeMap，而 dynamic 模式的路由名
     * 来自后端菜单（system_user / 纯数字随机名等），这些名字不在 routeMap 里 → 返回空 →
     * 下面 if (redirect) 整块跳过，根路由保持 builtin 的默认重定向、routeHome 也不更新，
     * 「/ 指向后端第一个菜单」这条 20260811 的设计在生产静默失效。
     * 这里退回使用 findFirstLeafMenu 一并返回的菜单自身路径：菜单树由已注册的路由生成，
     * 该路径就是当前用户实际可达的第一个页面，无需再经 routeMap 转换。
     */
    if (!redirect && typeof fallbackPath === 'string' && fallbackPath.startsWith('/')) {
      redirect = fallbackPath;
    }

    if (redirect) {
      const rootRoute: CustomRoute = {
        ...ROOT_ROUTE,
        // @ts-expect-error 与 builtin 一致：函数化 redirect 保留 SSO query
        redirect: createRootRedirect(redirect)
      };

      getVueRouter().removeRoute(rootRoute.name);

      const [rootVueRoute] = safeTransformRoutes([rootRoute]);

      getVueRouter().addRoute(rootVueRoute);

      // 同步更新 routeHome，使 tabStore.initHomeTab() 和路由守卫判断取到一致的值
      routeHome.value = redirect;
    }
  }

  /**
   * Get is auth route exist
   *
   * @param routePath Route path
   */
  async function getIsAuthRouteExist(routePath: RouteMap[RouteKey]) {
    const routeName = getRouteName(routePath);

    if (!routeName) {
      return false;
    }

    const { authRoutes: staticAuthRoutes } = createStaticRoutes();
    return isRouteExistByRouteName(routeName, staticAuthRoutes);
  }

  /**
   * Get selected menu key path
   *
   * @param selectedKey Selected menu key
   */
  function getSelectedMenuKeyPath(selectedKey: string) {
    return getSelectedMenuKeyPathByKey(selectedKey, menus.value);
  }

  async function onRouteSwitchWhenLoggedIn() {
    // some global init logic when logged in and switch route
  }

  async function onRouteSwitchWhenNotLoggedIn() {
    // some global init logic if it does not need to be logged in
  }

  return {
    resetStore,
    routeHome,
    menus,
    searchMenus,
    updateGlobalMenusByLocale,
    cacheRoutes,
    excludeCacheRoutes,
    resetRouteCache,
    breadcrumbs,
    initConstantRoute,
    isInitConstantRoute,
    initAuthRoute,
    isInitAuthRoute,
    setIsInitAuthRoute,
    getIsAuthRouteExist,
    getSelectedMenuKeyPath,
    onRouteSwitchWhenLoggedIn,
    onRouteSwitchWhenNotLoggedIn
  };
});
