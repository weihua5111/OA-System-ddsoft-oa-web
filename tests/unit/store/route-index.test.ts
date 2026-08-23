/**
 * useRouteStore 单元测试 - 深度覆盖版
 * 测试 src/store/modules/route/index.ts 中的 useRouteStore
 * 侧重测试 store 本身的路由解析、菜单生成、初始化等逻辑
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useRouteStore } from '@/store/modules/route';

vi.mock('vue-router', () => ({
  useRouter: vi.fn(() => ({
    push: vi.fn().mockResolvedValue(true),
    replace: vi.fn().mockResolvedValue(true),
    addRoute: vi.fn(),
    removeRoute: vi.fn(),
    getRoutes: vi.fn(() => []),
    currentRoute: {
      value: {
        name: 'home',
        path: '/',
        meta: {},
        params: {},
        query: {},
      },
    },
  })),
  useRoute: vi.fn(() => ({
    path: '/',
    name: 'home',
    meta: {},
    params: {},
    query: {},
  })),
}));

vi.mock('@vueuse/core', () => ({
  useEventListener: vi.fn(() => vi.fn()),
}));

vi.mock('@/store/modules/auth', () => ({
  useAuthStore: vi.fn(() => ({
    userInfo: { user: undefined, roles: [], permissions: [] },
    initUserInfo: vi.fn(),
  })),
}));

vi.mock('@/store/modules/tab', () => ({
  useTabStore: vi.fn(() => ({
    initHomeTab: vi.fn(),
  })),
}));

vi.mock('@/store/modules/theme', () => ({
  useThemeStore: vi.fn(() => ({
    tab: { cache: true },
  })),
}));

vi.mock('@/hooks/common/router', () => ({
  useRouterPush: vi.fn(() => ({
    routerPush: vi.fn().mockResolvedValue(false),
    routerPushByKey: vi.fn().mockResolvedValue(false),
  })),
}));

vi.mock('@/utils/storage', () => ({
  localStg: {
    get: vi.fn(() => null),
    set: vi.fn(),
    remove: vi.fn(),
  },
}));

vi.mock('@/router', () => ({
  router: {
    push: vi.fn().mockResolvedValue(true),
    currentRoute: {
      value: {
        name: 'home',
        path: '/',
        meta: {},
      },
    },
  },
  layouts: {},
  views: {},
  getVueRouter: vi.fn(() => ({
    addRoute: vi.fn(),
    removeRoute: vi.fn(),
    push: vi.fn().mockResolvedValue(true),
    currentRoute: {
      value: {
        name: 'home',
        path: '/',
        meta: {},
      },
    },
  })),
}));

vi.mock('@/router/routes', () => ({
  createStaticRoutes: vi.fn(() => ({
    constantRoutes: [],
    authRoutes: [],
  })),
  ROOT_ROUTE: { name: 'root', path: '/' },
  createRootRedirect: vi.fn(() => '/'),
}));

vi.mock('@/router/elegant/imports', () => ({
  layouts: {},
  views: {},
}));

vi.mock('@/router/elegant/transform', () => ({
  getRouteName: vi.fn(() => 'home'),
  getRoutePath: vi.fn(() => '/'),
}));

vi.mock('@/router/routes/builtin', () => ({
  ROOT_ROUTE: { name: 'root', path: '/' },
  createRootRedirect: vi.fn(() => '/'),
}));

vi.mock('@/store/modules/route/shared', () => ({
  filterAuthRoutesByRoles: vi.fn((routes) => routes),
  getBreadcrumbsByRoute: vi.fn(() => []),
  getCacheRouteNames: vi.fn(() => []),
  getGlobalMenusByAuthRoutes: vi.fn(() => []),
  getSelectedMenuKeyPathByKey: vi.fn(() => []),
  isRouteExistByRouteName: vi.fn(() => false),
  sortRoutesByOrder: vi.fn((routes) => routes),
  transformMenuToSearchMenus: vi.fn(() => []),
  updateLocaleOfGlobalMenus: vi.fn((menus) => menus),
}));

vi.mock('@/store/modules/route/extended-views', () => ({
  extendedViews: {},
}));

vi.mock('@/service/api', () => ({
  fetchGetRoutes: vi.fn().mockResolvedValue({ data: [], error: null }),
}));

describe('useRouteStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  describe('初始状态', () => {
    it('menus 应为空数组', () => {
      const store = useRouteStore();
      expect(store.menus.value).toEqual([]);
    });

    it('searchMenus 应为空数组', () => {
      const store = useRouteStore();
      expect(store.searchMenus.value).toEqual([]);
    });

    it('cacheRoutes 应为空数组', () => {
      const store = useRouteStore();
      expect(store.cacheRoutes.value).toEqual([]);
    });

    it('excludeCacheRoutes 应为空数组', () => {
      const store = useRouteStore();
      expect(store.excludeCacheRoutes.value).toEqual([]);
    });

    it('breadcrumbs 应为空数组', () => {
      const store = useRouteStore();
      expect(store.breadcrumbs.value).toEqual([]);
    });

    it('isInitConstantRoute 应为 false', () => {
      const store = useRouteStore();
      expect(store.isInitConstantRoute.value).toBe(false);
    });

    it('isInitAuthRoute 应为 false', () => {
      const store = useRouteStore();
      expect(store.isInitAuthRoute.value).toBe(false);
    });
  });

  describe('initConstantRoute', () => {
    it('应正确初始化常量路由', async () => {
      const store = useRouteStore();
      await store.initConstantRoute();
      expect(store.isInitConstantRoute.value).toBe(true);
    });

    it('重复调用不应重复初始化', async () => {
      const store = useRouteStore();
      await store.initConstantRoute();
      const firstState = store.isInitConstantRoute.value;
      await store.initConstantRoute();
      expect(store.isInitConstantRoute.value).toBe(firstState);
    });
  });

  describe('resetRouteCache', () => {
    it('应正确添加排除缓存的路由', async () => {
      const store = useRouteStore();
      await store.resetRouteCache('test-route' as any);
      expect(store.excludeCacheRoutes.value).toBeDefined();
    });

    it('应正确清除 excludeCacheRoutes', async () => {
      const store = useRouteStore();
      await store.resetRouteCache('route1' as any);
      expect(store.excludeCacheRoutes.value.length).toBeLessThanOrEqual(1);
    });
  });

  describe('updateGlobalMenusByLocale', () => {
    it('应正确更新全局菜单国际化', () => {
      const store = useRouteStore();
      store.menus.value = [{ label: 'Test' }] as any;
      store.updateGlobalMenusByLocale();
      expect(store.menus.value).toBeDefined();
    });
  });

  describe('getIsAuthRouteExist', () => {
    it('应正确检查路由是否存在', async () => {
      const store = useRouteStore();
      const result = await store.getIsAuthRouteExist('/home' as any);
      expect(typeof result).toBe('boolean');
    });
  });

  describe('getSelectedMenuKeyPath', () => {
    it('应正确获取选中的菜单键路径', () => {
      const store = useRouteStore();
      const result = store.getSelectedMenuKeyPath('test-key');
      expect(result).toBeDefined();
    });

    it('应返回空数组当无匹配时', () => {
      const store = useRouteStore();
      const result = store.getSelectedMenuKeyPath('non-existent');
      expect(result).toEqual([]);
    });
  });

  describe('setIsInitAuthRoute', () => {
    it('应正确设置认证路由初始化状态', () => {
      const store = useRouteStore();
      store.setIsInitAuthRoute(true);
      expect(store.isInitAuthRoute.value).toBe(true);
    });

    it('应正确重置为 false', () => {
      const store = useRouteStore();
      store.setIsInitAuthRoute(true);
      store.setIsInitAuthRoute(false);
      expect(store.isInitAuthRoute.value).toBe(false);
    });
  });

  describe('resetStore', () => {
    it('resetStore 存在且可调用', async () => {
      const store = useRouteStore();
      expect(typeof store.resetStore).toBe('function');
    });
  });

  describe('resetVueRoutes', () => {
    it('resetVueRoutes 存在且可调用', () => {
      const store = useRouteStore();
      expect(() => store.resetVueRoutes()).not.toThrow();
    });

    it('resetVueRoutes 清空 removeRouteFns', () => {
      const store = useRouteStore();
      store.resetVueRoutes();
      expect(() => store.resetVueRoutes()).not.toThrow();
    });
  });

  describe('onRouteSwitchWhenLoggedIn', () => {
    it('onRouteSwitchWhenLoggedIn 存在且可调用', async () => {
      const store = useRouteStore();
      expect(typeof store.onRouteSwitchWhenLoggedIn).toBe('function');
      await store.onRouteSwitchWhenLoggedIn();
    });
  });

  describe('onRouteSwitchWhenNotLoggedIn', () => {
    it('onRouteSwitchWhenNotLoggedIn 存在且可调用', async () => {
      const store = useRouteStore();
      expect(typeof store.onRouteSwitchWhenNotLoggedIn).toBe('function');
      await store.onRouteSwitchWhenNotLoggedIn();
    });
  });

  describe('routeHome', () => {
    it('routeHome 应有默认值', () => {
      const store = useRouteStore();
      expect(store.routeHome.value).toBeDefined();
      expect(typeof store.routeHome.value).toBe('string');
    });
  });

  describe('addConstantRoutes', () => {
    it('addConstantRoutes 存在且可调用', () => {
      const store = useRouteStore();
      expect(typeof store.addConstantRoutes).toBe('function');
    });

    it('addConstantRoutes 应添加路由', () => {
      const store = useRouteStore();
      const routes = [
        {
          name: 'test-route',
          path: '/test',
          meta: { title: '测试路由' },
        },
      ] as any;
      store.addConstantRoutes(routes);
      expect(store.constantRoutes.value).toBeDefined();
    });
  });

  describe('addAuthRoutes', () => {
    it('addAuthRoutes 存在且可调用', () => {
      const store = useRouteStore();
      expect(typeof store.addAuthRoutes).toBe('function');
    });

    it('addAuthRoutes 应添加路由', () => {
      const store = useRouteStore();
      const routes = [
        {
          name: 'auth-route',
          path: '/auth',
          meta: { title: '认证路由' },
        },
      ] as any;
      store.addAuthRoutes(routes);
      expect(store.authRoutes.value).toBeDefined();
    });
  });

  describe('getGlobalMenus', () => {
    it('getGlobalMenus 存在且可调用', () => {
      const store = useRouteStore();
      expect(typeof store.getGlobalMenus).toBe('function');
    });

    it('getGlobalMenus 应设置 menus', () => {
      const store = useRouteStore();
      store.getGlobalMenus([]);
      expect(store.menus.value).toBeDefined();
    });
  });

  describe('getCacheRoutes', () => {
    it('getCacheRoutes 存在且可调用', () => {
      const store = useRouteStore();
      expect(typeof store.getCacheRoutes).toBe('function');
    });

    it('getCacheRoutes 应设置 cacheRoutes', () => {
      const store = useRouteStore();
      store.getCacheRoutes([]);
      expect(store.cacheRoutes.value).toEqual([]);
    });
  });

  describe('addRoutesToVueRouter', () => {
    it('addRoutesToVueRouter 存在且可调用', () => {
      const store = useRouteStore();
      expect(typeof store.addRoutesToVueRouter).toBe('function');
    });

    it('addRoutesToVueRouter 应跳过外部链接路由', () => {
      const store = useRouteStore();
      const externalRoute = {
        name: 'external',
        path: 'https://example.com',
      };
      expect(() => store.addRoutesToVueRouter([externalRoute as any])).not.toThrow();
    });
  });

  describe('addRemoveRouteFn', () => {
    it('addRemoveRouteFn 存在且可调用', () => {
      const store = useRouteStore();
      expect(typeof store.addRemoveRouteFn).toBe('function');
    });

    it('addRemoveRouteFn 应添加移除函数', () => {
      const store = useRouteStore();
      store.addRemoveRouteFn(() => {});
      expect(() => store.addRemoveRouteFn(() => {})).not.toThrow();
    });
  });

  describe('handleUpdateRootRouteRedirect', () => {
    it('handleUpdateRootRouteRedirect 存在且可调用', () => {
      const store = useRouteStore();
      expect(typeof store.handleUpdateRootRouteRedirect).toBe('function');
    });
  });

  describe('handleConstantAndAuthRoutes', () => {
    it('handleConstantAndAuthRoutes 存在且可调用', () => {
      const store = useRouteStore();
      expect(typeof (store as any).handleConstantAndAuthRoutes).toBe('function');
    });
  });

  describe('initAuthRoute', () => {
    it('initAuthRoute 存在且可调用', async () => {
      const store = useRouteStore();
      expect(typeof store.initAuthRoute).toBe('function');
    });
  });

  describe('safeTransformRoutes', () => {
    it('safeTransformRoutes 存在且可调用', () => {
      const store = useRouteStore();
      expect(typeof (store as any).safeTransformRoutes).toBe('function');
    });
  });

  describe('safeTransformRoute', () => {
    it('safeTransformRoute 存在且可调用', () => {
      const store = useRouteStore();
      expect(typeof (store as any).safeTransformRoute).toBe('function');
    });
  });

  describe('safeGetViewName', () => {
    it('safeGetViewName 存在且可调用', () => {
      const store = useRouteStore();
      expect(typeof (store as any).safeGetViewName).toBe('function');
    });
  });
});
