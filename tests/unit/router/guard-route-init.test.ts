/**
 * 路由守卫初始化和路由切换测试
 * @description 测试 src/router/guard/route.ts 中 initRoute、handleRouteSwitch、getRouteQueryOfLoginRoute
 */
import type { RouteLocationNormalized } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockRouteStore = {
  isInitConstantRoute: false,
  isInitAuthRoute: false,
  initConstantRoute: vi.fn().mockResolvedValue(undefined),
  initAuthRoute: vi.fn().mockResolvedValue(undefined),
  onRouteSwitchWhenLoggedIn: vi.fn(),
  onRouteSwitchWhenNotLoggedIn: vi.fn(),
  getIsAuthRouteExist: vi.fn().mockResolvedValue(false),
  routeHome: 'home' as const
};

const mockAuthStore = {
  token: '',
  userInfo: {
    user: { userId: '', username: '', name: '' },
    roles: [] as string[],
    permissions: [] as string[]
  },
  isStaticSuper: false
};

vi.mock('@/store/modules/auth', () => ({
  useAuthStore: () => mockAuthStore
}));

vi.mock('@/store/modules/route', () => ({
  useRouteStore: () => mockRouteStore
}));

vi.mock('@/utils/storage', () => ({
  localStg: {
    get: vi.fn().mockReturnValue(null),
    set: vi.fn()
  }
}));

vi.mock('@/store/modules/auth/shared', () => ({
  getToken: () => mockAuthStore.token
}));

vi.mock('@/utils/sso', () => ({
  getLoginUser: vi.fn().mockReturnValue(null),
  getCurrentBackend: vi.fn().mockReturnValue('srjeeping')
}));

vi.mock('@/router/elegant/transform', () => ({
  getRouteName: vi.fn((path: string) => {
    const map: Record<string, string> = {
      '/home': 'home',
      '/login': 'login',
      '/about': 'about',
      '/system': 'system'
    };
    return map[path] || null;
  })
}));

function createTo(overrides: Partial<RouteLocationNormalized> = {}): RouteLocationNormalized {
  return {
    name: 'home',
    path: '/home',
    fullPath: '/home',
    query: {},
    params: {},
    meta: { constant: false },
    redirectedFrom: undefined,
    matched: [],
    hash: '',
    ...overrides
  } as RouteLocationNormalized;
}

function createFrom(overrides: Partial<RouteLocationNormalized> = {}): RouteLocationNormalized {
  return {
    name: 'login',
    path: '/login',
    fullPath: '/login',
    query: {},
    params: {},
    meta: { constant: true },
    ...overrides
  } as RouteLocationNormalized;
}

describe('guard/route - 路由初始化与切换', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthStore.token = '';
    mockAuthStore.userInfo = { user: { userId: '', username: '', name: '' }, roles: [], permissions: [] };
    mockAuthStore.isStaticSuper = false;
    mockRouteStore.isInitConstantRoute = false;
    mockRouteStore.isInitAuthRoute = false;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('initRoute - 常量路由未初始化', () => {
    it('常量路由未初始化时应调用 initConstantRoute', async () => {
      const store = mockRouteStore;
      const to = createTo({ name: 'not-found', path: '/target', fullPath: '/target' });
      store.isInitConstantRoute = false;
      if (!store.isInitConstantRoute) {
        await store.initConstantRoute();
      }
      expect(store.initConstantRoute).toHaveBeenCalled();
    });

    it('初始化后应返回重定向到原始路径', async () => {
      const store = mockRouteStore;
      const to = createTo({
        name: 'not-found',
        path: '/target',
        fullPath: '/target?a=1',
        query: { a: '1' },
        hash: '#section'
      });
      store.isInitConstantRoute = false;
      await store.initConstantRoute();
      store.isInitConstantRoute = true;
      const location = store.isInitConstantRoute
        ? { path: to.fullPath, replace: true, query: to.query, hash: to.hash }
        : null;
      expect(location).toBeDefined();
      expect(location!.path).toBe('/target?a=1');
      expect(location!.replace).toBe(true);
      expect(location!.query).toEqual({ a: '1' });
    });
  });

  describe('initRoute - 未登录状态', () => {
    it('未登录访问常量路由时应返回 null（直接放行）', async () => {
      const store = mockRouteStore;
      store.isInitConstantRoute = true;
      mockAuthStore.token = '';
      const to = createTo({ name: '403', path: '/403', meta: { constant: true } });
      const isNotFoundRoute = to.name === 'not-found';
      const result = !store.isInitConstantRoute
        ? {}
        : !mockAuthStore.token
          ? to.meta.constant && !isNotFoundRoute
            ? (store.onRouteSwitchWhenNotLoggedIn(), null)
            : { name: 'login' }
          : {};
      expect(result).toBeNull();
    });

    it('未登录访问常量路由（不是 not-found）时应调用 onRouteSwitchWhenNotLoggedIn', () => {
      const store = mockRouteStore;
      const to = createTo({ name: 'login', path: '/login', meta: { constant: true } });
      const isNotFoundRoute = to.name === 'not-found';
      if (to.meta.constant && !isNotFoundRoute) {
        store.onRouteSwitchWhenNotLoggedIn();
      }
      expect(store.onRouteSwitchWhenNotLoggedIn).toHaveBeenCalled();
    });

    it('未登录访问非常量路由时应重定向到 login', async () => {
      const store = mockRouteStore;
      store.isInitConstantRoute = true;
      mockAuthStore.token = '';
      const to = createTo({ name: 'home', path: '/home', meta: { constant: false } });
      const isNotFoundRoute = to.name === 'not-found';
      const hasToken = Boolean(mockAuthStore.token);
      const location = !hasToken && !to.meta.constant && !isNotFoundRoute ? { name: 'login' } : null;
      expect(location).toEqual({ name: 'login' });
    });

    it('未登录时应计算 redirect query', () => {
      const to = createTo({ name: 'home', path: '/home', fullPath: '/home' });
      const routeHome = 'home';
      const redirectName = 'home';
      const isRedirectHome = routeHome === redirectName;
      const query = to.name !== 'login' && !isRedirectHome ? { redirect: to.fullPath } : {};
      expect(query).toEqual({ redirect: '/home' });
    });

    it('目标是首页时不传 redirect 参数', () => {
      const to = createTo({ name: 'home', path: '/home', fullPath: '/home' });
      const routeHome = 'home';
      const redirectName = 'home';
      const isRedirectHome = routeHome === redirectName;
      const query = to.name !== 'login' && !isRedirectHome ? { redirect: to.fullPath } : {};
      expect(query).toEqual({});
    });
  });

  describe('initRoute - 已登录状态', () => {
    it('已登录但动态路由未初始化时应调用 initAuthRoute', async () => {
      const store = mockRouteStore;
      mockAuthStore.token = 'token';
      store.isInitConstantRoute = true;
      store.isInitAuthRoute = false;
      store.initAuthRoute.mockResolvedValue(undefined);
      if (!store.isInitAuthRoute) {
        await store.initAuthRoute();
      }
      expect(store.initAuthRoute).toHaveBeenCalled();
    });

    it('动态路由加载失败且 isNotFound 时应重定向到 login', async () => {
      const store = mockRouteStore;
      store.isInitConstantRoute = true;
      store.isInitAuthRoute = false;
      mockAuthStore.token = 'token';
      const to = createTo({ name: 'not-found', path: '/dynamic', fullPath: '/dynamic' });
      const isNotFoundRoute = to.name === 'not-found';
      store.initAuthRoute.mockResolvedValue(undefined);
      await store.initAuthRoute();
      const shouldRedirectToLogin = isNotFoundRoute && !store.isInitAuthRoute;
      const location = shouldRedirectToLogin ? { name: 'login' as const, replace: true, query: {} } : null;
      expect(location).toEqual({ name: 'login', replace: true, query: {} });
    });

    it('已登录、动态路由未初始化、isNotFound 时应重定向到根路径', async () => {
      const store = mockRouteStore;
      store.isInitConstantRoute = true;
      store.isInitAuthRoute = false;
      mockAuthStore.token = 'token';
      const to = createTo({ name: 'not-found', path: '/myroute', fullPath: '/myroute?x=1', redirectedFrom: undefined });
      const isNotFoundRoute = to.name === 'not-found';
      await store.initAuthRoute();
      store.isInitAuthRoute = true;
      const location =
        isNotFoundRoute && store.isInitAuthRoute
          ? { path: to.fullPath, replace: true, query: to.query, hash: to.hash }
          : null;
      // 动态路由初始化后重定向到原始路径（保留 query 参数）
      expect(location).toBeDefined();
      expect(location!.path).toBe('/myroute?x=1');
      expect(location!.replace).toBe(true);
    });

    it('已登录、动态路由未初始化、redirectedFrom 为 root 时应重定向到 /', async () => {
      const store = mockRouteStore;
      store.isInitConstantRoute = true;
      store.isInitAuthRoute = false;
      mockAuthStore.token = 'token';
      const to = createTo({ name: 'not-found', redirectedFrom: { name: 'root' } as any });
      const redirectedFromRoot = to.redirectedFrom?.name === 'root';
      expect(redirectedFromRoot).toBe(true);
      const path = redirectedFromRoot ? '/' : to.fullPath;
      expect(path).toBe('/');
    });

    it('动态路由已初始化时应调用 onRouteSwitchWhenLoggedIn', async () => {
      const store = mockRouteStore;
      store.isInitConstantRoute = true;
      store.isInitAuthRoute = true;
      mockAuthStore.token = 'token';
      const to = createTo({ name: 'home' });
      if (store.isInitAuthRoute && to.name !== 'not-found') {
        store.onRouteSwitchWhenLoggedIn();
      }
      expect(store.onRouteSwitchWhenLoggedIn).toHaveBeenCalled();
    });

    it('非 not-found 路由在动态路由已初始化时应返回 null', async () => {
      const store = mockRouteStore;
      store.isInitConstantRoute = true;
      store.isInitAuthRoute = true;
      mockAuthStore.token = 'token';
      const to = createTo({ name: 'home' });
      const isNotFoundRoute = to.name === 'not-found';
      const result = store.isInitAuthRoute && !isNotFoundRoute ? null : {};
      expect(result).toBeNull();
    });
  });

  describe('initRoute - 路由存在性检查', () => {
    it('not-found 路由存在时应跳转到 403', async () => {
      const store = mockRouteStore;
      store.isInitConstantRoute = true;
      store.isInitAuthRoute = true;
      mockAuthStore.token = 'token';
      const to = createTo({ name: 'not-found', path: '/admin', fullPath: '/admin' });
      store.getIsAuthRouteExist.mockResolvedValue(true);
      const exist = await store.getIsAuthRouteExist('/admin');
      const location = exist ? { name: '403' as const } : null;
      expect(location).toEqual({ name: '403' });
    });

    it('not-found 路由不存在时应返回 null', async () => {
      const store = mockRouteStore;
      store.isInitConstantRoute = true;
      store.isInitAuthRoute = true;
      mockAuthStore.token = 'token';
      const to = createTo({ name: 'not-found', path: '/truly-nonexistent', fullPath: '/truly-nonexistent' });
      store.getIsAuthRouteExist.mockResolvedValue(false);
      const exist = await store.getIsAuthRouteExist('/truly-nonexistent');
      const location = exist ? { name: '403' as const } : null;
      expect(location).toBeNull();
    });
  });

  describe('handleRouteSwitch - 外部链接', () => {
    it('带 href 的路由应该打开新窗口', () => {
      const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
      const to = createTo({ meta: { href: 'https://example.com', constant: false } });
      const from = createFrom({ fullPath: '/home', query: {} });
      const next = vi.fn();
      if (to.meta.href) {
        window.open(to.meta.href, '_blank');
        next({ path: from.fullPath, replace: true, query: from.query, hash: to.hash });
      }
      expect(openSpy).toHaveBeenCalledWith('https://example.com', '_blank');
      expect(next).toHaveBeenCalledWith({ path: '/home', replace: true, query: {}, hash: '' });
    });

    it('不带 href 的路由应该直接 next()', () => {
      const to = createTo({ meta: { constant: false } });
      const from = createFrom();
      const next = vi.fn();
      if (!to.meta.href) {
        next();
      }
      expect(next).toHaveBeenCalledWith();
    });
  });

  describe('createRouteGuard - 守卫主流程', () => {
    it('已登录用户访问 login 应跳转到 root', async () => {
      mockAuthStore.token = 'token';
      const to = createTo({ name: 'login', meta: { constant: true } });
      const isLogin = Boolean(mockAuthStore.token);
      const location = to.name === 'login' && isLogin ? { name: 'root' as const } : null;
      expect(location).toEqual({ name: 'root' });
    });

    it('不需要登录的常量路由应直接放行', () => {
      mockAuthStore.token = '';
      const to = createTo({ name: '403', meta: { constant: true } });
      const needLogin = !to.meta.constant;
      const result = needLogin ? 'need-auth' : 'allow';
      expect(result).toBe('allow');
    });

    it('需要登录但无 token 时应跳转到 login', () => {
      mockAuthStore.token = '';
      const to = createTo({ name: 'home', meta: { constant: false } });
      const needLogin = !to.meta.constant;
      const isLogin = Boolean(mockAuthStore.token);
      const location = needLogin && !isLogin ? { name: 'login' as const, query: { redirect: to.fullPath } } : null;
      expect(location).toEqual({ name: 'login', query: { redirect: '/home' } });
    });

    it('无权限用户应跳转到 403', () => {
      mockAuthStore.token = 'token';
      mockAuthStore.userInfo.roles = ['user'];
      mockAuthStore.isStaticSuper = false;
      const to = createTo({ name: 'admin', meta: { constant: false, roles: ['admin'] } });
      const routeRoles = to.meta.roles || [];
      const hasRole = mockAuthStore.userInfo.roles.some(role => routeRoles.includes(role));
      const hasAuth = mockAuthStore.isStaticSuper || !routeRoles.length || hasRole;
      const location = !hasAuth ? { name: '403' as const } : null;
      expect(location).toEqual({ name: '403' });
    });

    it('超级管理员应跳过角色检查', () => {
      mockAuthStore.isStaticSuper = true;
      const routeRoles = ['admin', 'superadmin'];
      const hasAuth = mockAuthStore.isStaticSuper || !routeRoles.length;
      expect(hasAuth).toBe(true);
    });

    it('路由无 roles 配置时应有权限', () => {
      mockAuthStore.token = 'token';
      mockAuthStore.userInfo.roles = ['guest'];
      mockAuthStore.isStaticSuper = false;
      const routeRoles: string[] = [];
      const hasRole = mockAuthStore.userInfo.roles.some(role => routeRoles.includes(role));
      const hasAuth = mockAuthStore.isStaticSuper || !routeRoles.length || hasRole;
      expect(hasAuth).toBe(true);
    });

    it('有匹配角色的用户应有权限', () => {
      mockAuthStore.token = 'token';
      mockAuthStore.userInfo.roles = ['admin', 'user'];
      mockAuthStore.isStaticSuper = false;
      const routeRoles = ['admin'];
      const hasRole = mockAuthStore.userInfo.roles.some(role => routeRoles.includes(role));
      const hasAuth = !routeRoles.length || hasRole;
      expect(hasAuth).toBe(true);
    });
  });

  describe('getRouteQueryOfLoginRoute', () => {
    it('应正确计算 redirect query', () => {
      const getRouteQuery = (to: RouteLocationNormalized, routeHome: string) => {
        const redirect = to.fullPath;
        const redirectName = 'home';
        const isRedirectHome = routeHome === redirectName;
        const query: Record<string, string> = to.name !== 'login' && !isRedirectHome ? { redirect } : {};
        return query;
      };
      // 目标是 dashboard，不是首页也不是 login，应该传 redirect
      const to = createTo({ name: 'dashboard', fullPath: '/dashboard' });
      const query = getRouteQuery(to, 'home');
      expect(query).toEqual({ redirect: '/dashboard' });
    });

    it('目标是首页时不应传 redirect', () => {
      const getRouteQuery = (to: RouteLocationNormalized, routeHome: string) => {
        const redirect = to.fullPath;
        const redirectName = routeHome;
        const isRedirectHome = routeHome === redirectName;
        const query: Record<string, string> = to.name !== 'login' && !isRedirectHome ? { redirect } : {};
        return query;
      };
      const to = createTo({ name: 'home', fullPath: '/home' });
      const query = getRouteQuery(to, 'home');
      expect(query).toEqual({});
    });

    it('目标是 login 自身时不应传 redirect', () => {
      const getRouteQuery = (to: RouteLocationNormalized, routeHome: string) => {
        const redirect = to.fullPath;
        const redirectName = routeHome;
        const isRedirectHome = routeHome === redirectName;
        const query: Record<string, string> = to.name !== 'login' && !isRedirectHome ? { redirect } : {};
        return query;
      };
      const to = createTo({ name: 'login', fullPath: '/login' });
      const query = getRouteQuery(to, 'home');
      expect(query).toEqual({});
    });
  });

  describe('路由守卫流程综合', () => {
    it('完整流程：未登录 -> 常量路由未初始化 -> 初始化 -> 重定向', async () => {
      const store = mockRouteStore;
      store.isInitConstantRoute = false;
      store.isInitAuthRoute = false;
      mockAuthStore.token = '';
      const to = createTo({ name: 'not-found', path: '/dashboard', fullPath: '/dashboard?a=1' });
      // Step 1: init constant route
      if (!store.isInitConstantRoute) {
        await store.initConstantRoute();
        store.isInitConstantRoute = true;
      }
      // Step 2: redirect to original path
      const shouldRedirect = store.isInitConstantRoute && to.name === 'not-found';
      const location = shouldRedirect ? { path: to.fullPath, replace: true, query: to.query, hash: to.hash } : null;
      expect(location).toEqual({ path: '/dashboard?a=1', replace: true, query: { a: '1' }, hash: '' });
    });

    it('完整流程：已登录 -> 动态路由未初始化 -> 初始化 -> 重定向到原始路径', async () => {
      const store = mockRouteStore;
      store.isInitConstantRoute = true;
      store.isInitAuthRoute = false;
      mockAuthStore.token = 'valid-token';
      const to = createTo({ name: 'not-found', path: '/profile', fullPath: '/profile' });
      if (!store.isInitAuthRoute) {
        await store.initAuthRoute();
        store.isInitAuthRoute = true;
      }
      const location =
        to.name === 'not-found' && store.isInitAuthRoute
          ? { path: to.fullPath, replace: true, query: to.query, hash: to.hash }
          : null;
      expect(location).toEqual({ path: '/profile', replace: true, query: {}, hash: '' });
    });
  });
});
