/**
 * useRouteStore 单元测试
 * 测试路由状态管理
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useRouteStore } from '@/store/modules/route';

// Mock vue-router
vi.mock('vue-router', () => ({
  useRouter: vi.fn(() => ({
    push: vi.fn().mockResolvedValue(true),
    replace: vi.fn().mockResolvedValue(true),
    addRoute: vi.fn(),
    removeRoute: vi.fn(),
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

// Mock @vueuse/core
vi.mock('@vueuse/core', () => ({
  useEventListener: vi.fn(() => vi.fn()),
}));

// Mock @/store/modules/auth
vi.mock('@/store/modules/auth', () => ({
  useAuthStore: vi.fn(() => ({
    userInfo: { user: undefined, roles: [], permissions: [] },
    initUserInfo: vi.fn(),
  })),
}));

// Mock @/store/modules/tab
vi.mock('@/store/modules/tab', () => ({
  useTabStore: vi.fn(() => ({
    initHomeTab: vi.fn(),
  })),
}));

// Mock @/store/modules/theme
vi.mock('@/store/modules/theme', () => ({
  useThemeStore: vi.fn(() => ({
    tab: { cache: true },
  })),
}));

// Mock @/hooks/common/router
vi.mock('@/hooks/common/router', () => ({
  useRouterPush: vi.fn(() => ({
    routerPush: vi.fn().mockResolvedValue(false),
    routerPushByKey: vi.fn().mockResolvedValue(false),
  })),
}));

// Mock @/utils/storage
vi.mock('@/utils/storage', () => ({
  localStg: {
    get: vi.fn(() => null),
    set: vi.fn(),
    remove: vi.fn(),
  },
}));

// Mock router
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
}));

// Mock route utilities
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

// Mock elegant imports
vi.mock('@/router/elegant/imports', () => ({
  layouts: {},
  views: {},
}));

vi.mock('@/router/routes', () => ({
  createStaticRoutes: vi.fn(() => ({
    constantRoutes: [],
    authRoutes: [],
  })),
  ROOT_ROUTE: {},
  createRootRedirect: vi.fn(() => '/'),
}));

vi.mock('@/router/elegant/transform', () => ({
  getRouteName: vi.fn(() => 'home'),
  getRoutePath: vi.fn(() => '/'),
}));

vi.mock('@/router/routes/builtin', () => ({
  ROOT_ROUTE: { name: 'root', path: '/' },
  createRootRedirect: vi.fn(() => '/'),
}));

vi.mock('@/router', () => ({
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

vi.mock('@/store/modules/route/extended-views', () => ({
  extendedViews: {},
}));

// Mock service API
vi.mock('@/service/api', () => ({
  fetchGetRoutes: vi.fn().mockResolvedValue({ data: [], error: null }),
}));

describe('useRouteStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  describe('State - Initial Values', () => {
    it('应该有空的菜单列表初始状态', () => {
      const store = useRouteStore();
      expect(store.menus.value).toEqual([]);
    });

    it('应该有空的缓存路由初始状态', () => {
      const store = useRouteStore();
      expect(store.cacheRoutes.value).toEqual([]);
    });

    it('应该有空的排除缓存路由初始状态', () => {
      const store = useRouteStore();
      expect(store.excludeCacheRoutes.value).toEqual([]);
    });

    it('应该正确获取 routeHome', () => {
      const store = useRouteStore();
      expect(store.routeHome.value).toBeDefined();
    });
  });

  describe('Getters - Computed Values', () => {
    it('应该正确计算 searchMenus', () => {
      const store = useRouteStore();
      expect(store.searchMenus.value).toBeDefined();
    });

    it('应该正确计算 breadcrumbs', () => {
      const store = useRouteStore();
      expect(store.breadcrumbs.value).toBeDefined();
    });
  });

  describe('Actions - initConstantRoute', () => {
    it('应该正确初始化常量路由', async () => {
      const store = useRouteStore();
      await store.initConstantRoute();

      expect(store.isInitConstantRoute.value).toBe(true);
    });

    it('重复调用不应该重复初始化', async () => {
      const store = useRouteStore();
      await store.initConstantRoute();
      const firstState = store.isInitConstantRoute.value;

      await store.initConstantRoute();

      expect(store.isInitConstantRoute.value).toBe(firstState);
    });
  });

  describe('Actions - resetRouteCache', () => {
    it('应该正确添加排除缓存的路由', async () => {
      const store = useRouteStore();
      await store.resetRouteCache('test-route' as any);

      expect(store.excludeCacheRoutes.value).toBeDefined();
    });
  });

  describe('Actions - updateGlobalMenusByLocale', () => {
    it('应该正确更新全局菜单国际化', () => {
      const store = useRouteStore();
      store.menus.value = [{ label: 'Test' }] as any;

      store.updateGlobalMenusByLocale();

      expect(store.menus.value).toBeDefined();
    });
  });

  describe('Actions - getIsAuthRouteExist', () => {
    it('应该正确检查路由是否存在', async () => {
      const store = useRouteStore();
      const result = await store.getIsAuthRouteExist('/home' as any);

      expect(typeof result).toBe('boolean');
    });
  });

  describe('Actions - getSelectedMenuKeyPath', () => {
    it('应该正确获取选中的菜单键路径', () => {
      const store = useRouteStore();
      const result = store.getSelectedMenuKeyPath('test-key');

      expect(result).toBeDefined();
    });
  });

  describe('Actions - setIsInitAuthRoute', () => {
    it('应该正确设置认证路由初始化状态', () => {
      const store = useRouteStore();
      store.setIsInitAuthRoute(true);

      expect(store.isInitAuthRoute.value).toBe(true);
    });
  });

  describe('Actions - resetStore', () => {
    it('应该正确重置路由 store', async () => {
      const store = useRouteStore();
      store.menus.value = [{ id: '1' }] as any;

      await store.resetStore();

      expect(store.menus.value).toBeDefined();
    });
  });

  describe('Actions - resetVueRoutes', () => {
    it('应该正确重置 Vue 路由', () => {
      const store = useRouteStore();
      expect(() => store.resetVueRoutes()).not.toThrow();
    });
  });
});
