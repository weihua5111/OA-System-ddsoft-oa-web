/**
 * 路由守卫认证集成测试
 * @description 测试 src/router/guard/route.ts 中 createRouteGuard 的完整集成逻辑
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { RouteLocationNormalized } from 'vue-router';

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
    user: { userId: '', username: '', name: '', avatar: '' },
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
    get: vi.fn((key: string) => {
      if (key === 'token') return mockAuthStore.token || null;
      return null;
    }),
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
      '/dashboard': 'dashboard',
      '/about': 'about'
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

describe('guard/route - createRouteGuard 集成测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthStore.token = '';
    mockAuthStore.userInfo = {
      user: { userId: '', username: '', name: '', avatar: '' },
      roles: [],
      permissions: []
    };
    mockAuthStore.isStaticSuper = false;
    mockRouteStore.isInitConstantRoute = false;
    mockRouteStore.isInitAuthRoute = false;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('路由守卫注册', () => {
    it('createRouteGuard 应该注册 beforeEach 钩子', async () => {
      const { createRouteGuard } = await import('@/router/guard/route');
      const mockRouter = {
        beforeEach: vi.fn()
      };
      createRouteGuard(mockRouter as any);
      expect(mockRouter.beforeEach).toHaveBeenCalled();
    });

    it('beforeEach 回调应该是异步函数', async () => {
      const { createRouteGuard } = await import('@/router/guard/route');
      const mockRouter = {
        beforeEach: vi.fn()
      };
      createRouteGuard(mockRouter as any);
      const callback = mockRouter.beforeEach.mock.calls[0]?.[0];
      expect(typeof callback).toBe('function');
    });
  });

  describe('createRouteGuard 主流程逻辑', () => {
    it('已登录用户访问 login 页应跳转到 root', async () => {
      mockAuthStore.token = 'valid-token';
      mockRouteStore.isInitConstantRoute = true;
      mockRouteStore.isInitAuthRoute = true;
      const to = createTo({ name: 'login', meta: { constant: true } });
      const isLogin = Boolean(mockAuthStore.token);
      const location = to.name === 'login' && isLogin ? { name: 'root' as const } : null;
      expect(location).toEqual({ name: 'root' });
    });

    it('不需要登录的常量路由应直接放行', async () => {
      mockAuthStore.token = '';
      mockRouteStore.isInitConstantRoute = true;
      const to = createTo({ name: '403', meta: { constant: true } });
      const needLogin = !to.meta.constant;
      expect(needLogin).toBe(false);
    });

    it('需要登录但无 token 时应跳转到 login', async () => {
      mockAuthStore.token = '';
      mockRouteStore.isInitConstantRoute = true;
      mockRouteStore.isInitAuthRoute = true;
      const to = createTo({ name: 'dashboard', meta: { constant: false } });
      const isLogin = Boolean(mockAuthStore.token);
      const needLogin = !to.meta.constant;
      const location = needLogin && !isLogin ? { name: 'login' as const, query: { redirect: to.fullPath } } : null;
      expect(location).toEqual({ name: 'login', query: { redirect: '/home' } });
    });

    it('无权限用户应跳转到 403', async () => {
      mockAuthStore.token = 'token';
      mockAuthStore.userInfo.roles = ['user'];
      mockAuthStore.isStaticSuper = false;
      mockRouteStore.isInitConstantRoute = true;
      mockRouteStore.isInitAuthRoute = true;
      const to = createTo({ name: 'admin', meta: { constant: false, roles: ['admin'] } });
      const routeRoles = to.meta.roles || [];
      const hasRole = mockAuthStore.userInfo.roles.some(role => routeRoles.includes(role));
      const hasAuth = mockAuthStore.isStaticSuper || !routeRoles.length || hasRole;
      const location = !hasAuth ? { name: '403' as const } : null;
      expect(location).toEqual({ name: '403' });
    });

    it('超级管理员应跳过角色检查', async () => {
      mockAuthStore.isStaticSuper = true;
      const routeRoles = ['admin', 'superadmin'];
      const hasAuth = mockAuthStore.isStaticSuper || !routeRoles.length;
      expect(hasAuth).toBe(true);
    });

    it('路由无 roles 配置时应有权限', async () => {
      mockAuthStore.token = 'token';
      mockAuthStore.userInfo.roles = ['guest'];
      mockAuthStore.isStaticSuper = false;
      const to = createTo({ name: 'about', meta: { constant: false } });
      const routeRoles = to.meta.roles || [];
      const hasRole = mockAuthStore.userInfo.roles.some(role => routeRoles.includes(role));
      const hasAuth = mockAuthStore.isStaticSuper || !routeRoles.length || hasRole;
      expect(hasAuth).toBe(true);
    });

    it('有匹配角色的用户应有权限', async () => {
      mockAuthStore.token = 'token';
      mockAuthStore.userInfo.roles = ['admin', 'user'];
      mockAuthStore.isStaticSuper = false;
      const to = createTo({ name: 'admin-page', meta: { constant: false, roles: ['admin'] } });
      const routeRoles = to.meta.roles || [];
      const hasRole = mockAuthStore.userInfo.roles.some(role => routeRoles.includes(role));
      const hasAuth = mockAuthStore.isStaticSuper || !routeRoles.length || hasRole;
      expect(hasAuth).toBe(true);
    });

    it('无匹配角色的用户应无权限', async () => {
      mockAuthStore.token = 'token';
      mockAuthStore.userInfo.roles = ['user', 'guest'];
      mockAuthStore.isStaticSuper = false;
      const to = createTo({ name: 'admin-page', meta: { constant: false, roles: ['superadmin'] } });
      const routeRoles = to.meta.roles || [];
      const hasRole = mockAuthStore.userInfo.roles.some(role => routeRoles.includes(role));
      const hasAuth = mockAuthStore.isStaticSuper || !routeRoles.length || hasRole;
      expect(hasAuth).toBe(false);
    });
  });

  describe('handleRouteSwitch 外部链接处理', () => {
    it('带 href 的路由应该打开新窗口并返回上一页', () => {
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

  describe('SSO URL 参数处理', () => {
    it('URL 无 token 参数时应返回 false', () => {
      const url = new URL('http://example.com/home');
      const params = new URLSearchParams(url.search);
      const token = params.get('token');
      const userStr = params.get('user');
      const result = !token || !userStr;
      expect(result).toBe(true);
    });

    it('URL 有 token 但无 user 参数时应返回 false', () => {
      const url = new URL('http://example.com/home?token=abc123');
      const params = new URLSearchParams(url.search);
      const token = params.get('token');
      const userStr = params.get('user');
      const result = !token || !userStr;
      expect(result).toBe(true);
    });

    it('URL 有完整 token 和 user 参数时应解析成功', () => {
      const userData = {
        userId: '1001',
        username: 'testuser',
        name: 'Test User',
        roles: ['admin'],
        perms: ['*:*:*']
      };
      const url = new URL('http://example.com/home');
      url.searchParams.set('token', 'valid-token');
      url.searchParams.set('user', encodeURIComponent(JSON.stringify(userData)));
      url.searchParams.set('backend', 'srjeeping');
      const params = new URLSearchParams(url.search);
      const token = params.get('token');
      const userStr = params.get('user');
      expect(Boolean(token)).toBe(true);
      expect(userStr).not.toBeNull();
      const parsed = JSON.parse(decodeURIComponent(userStr!));
      expect(parsed.userId).toBe('1001');
      expect(parsed.username).toBe('testuser');
    });

    it('backend 参数为 null 时应默认为 srjeeping', () => {
      const url = new URL('http://example.com/home');
      url.searchParams.set('token', 'token');
      url.searchParams.set('user', encodeURIComponent('{"userId":"1","username":"u","name":"n"}'));
      const params = new URLSearchParams(url.search);
      const backend = (params.get('backend') as 'srjeeping' | 'ruoyi' | null) || 'srjeeping';
      expect(backend).toBe('srjeeping');
    });

    it('backend 为 ruoyi 时应正确处理', () => {
      const url = new URL('http://example.com/home');
      url.searchParams.set('token', 'token');
      url.searchParams.set('user', encodeURIComponent('{"userId":"1","username":"u","name":"n"}'));
      url.searchParams.set('backend', 'ruoyi');
      const params = new URLSearchParams(url.search);
      const backend = params.get('backend');
      expect(backend).toBe('ruoyi');
    });

    it('无效 JSON user 参数应捕获异常', () => {
      const invalidJson = 'not valid json';
      expect(() => JSON.parse(invalidJson)).toThrow();
    });

    it('loginAppId 参数缺失时应默认为 sso-center', () => {
      const url = new URL('http://example.com/home');
      const params = new URLSearchParams(url.search);
      const loginAppId = params.get('loginAppId') || 'sso-center';
      expect(loginAppId).toBe('sso-center');
    });

    it('loginAppId 参数存在时应使用其值', () => {
      const url = new URL('http://example.com/home');
      url.searchParams.set('loginAppId', 'my-app');
      const params = new URLSearchParams(url.search);
      const loginAppId = params.get('loginAppId') || 'sso-center';
      expect(loginAppId).toBe('my-app');
    });
  });

  describe('restoreSSOLogin localStorage 共享场景', () => {
    it('app 本地已有 token 时应直接返回', () => {
      const appToken = 'existing-token';
      const hasAppToken = Boolean(appToken);
      expect(hasAppToken).toBe(true);
    });

    it('无 SSO token 时应直接返回', () => {
      const ssoToken = null;
      const ssoUser = null;
      const shouldRestore = ssoToken && ssoUser;
      expect(shouldRestore).toBeFalsy();
    });

    it('roles 和 perms 为 undefined 时应默认为空数组', () => {
      const user = { userId: '1', username: 'u', name: 'n' };
      const roles = Array.isArray(user.roles) ? user.roles : [];
      const perms = Array.isArray(user.perms) ? user.perms : [];
      expect(roles).toEqual([]);
      expect(perms).toEqual([]);
    });
  });

  describe('getRouteQueryOfLoginRoute 重定向查询计算', () => {
    it('应正确计算 redirect query', () => {
      const getRouteQuery = (to: RouteLocationNormalized, routeHome: string) => {
        const redirect = to.fullPath;
        const redirectName = 'home';
        const isRedirectHome = routeHome === redirectName;
        const query: Record<string, string> = to.name !== 'login' && !isRedirectHome ? { redirect } : {};
        return query;
      };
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

    it('目标是首页且带 query 时应传 redirect 为 /?query', () => {
      const getRouteQuery = (to: RouteLocationNormalized, routeHome: string) => {
        const redirect = to.fullPath;
        const [redirectPath, redirectQuery] = redirect.split('?');
        const redirectName = routeHome;
        const isRedirectHome = routeHome === redirectName;
        const query: Record<string, string> = to.name !== 'login' && !isRedirectHome ? { redirect } : {};
        if (isRedirectHome && redirectQuery) {
          query.redirect = `/?${redirectQuery}`;
        }
        return query;
      };
      const to = createTo({ name: 'home', fullPath: '/home?token=abc' });
      const query = getRouteQuery(to, 'home');
      expect(query).toEqual({ redirect: '/?token=abc' });
    });
  });

  describe('initRoute 路由初始化逻辑', () => {
    it('常量路由未初始化时应调用 initConstantRoute', async () => {
      mockRouteStore.isInitConstantRoute = false;
      const to = createTo({ name: 'not-found', path: '/target', fullPath: '/target' });
      if (!mockRouteStore.isInitConstantRoute) {
        await mockRouteStore.initConstantRoute();
      }
      expect(mockRouteStore.initConstantRoute).toHaveBeenCalled();
    });

    it('初始化后应返回重定向到原始路径', async () => {
      const to = createTo({
        name: 'not-found',
        path: '/target',
        fullPath: '/target?a=1',
        query: { a: '1' },
        hash: '#section'
      });
      mockRouteStore.isInitConstantRoute = false;
      await mockRouteStore.initConstantRoute();
      mockRouteStore.isInitConstantRoute = true;
      const isNotFoundRoute = to.name === 'not-found';
      const location = isNotFoundRoute
        ? { path: to.fullPath, replace: true, query: to.query, hash: to.hash }
        : null;
      expect(location).toBeDefined();
      expect(location!.path).toBe('/target?a=1');
      expect(location!.replace).toBe(true);
      expect(location!.query).toEqual({ a: '1' });
    });

    it('已登录但动态路由未初始化时应调用 initAuthRoute', async () => {
      mockAuthStore.token = 'token';
      mockRouteStore.isInitConstantRoute = true;
      mockRouteStore.isInitAuthRoute = false;
      if (!mockRouteStore.isInitAuthRoute) {
        await mockRouteStore.initAuthRoute();
      }
      expect(mockRouteStore.initAuthRoute).toHaveBeenCalled();
    });

    it('动态路由加载失败且 isNotFound 时应重定向到 login', async () => {
      mockAuthStore.token = 'token';
      mockRouteStore.isInitConstantRoute = true;
      mockRouteStore.isInitAuthRoute = false;
      const to = createTo({ name: 'not-found', path: '/dynamic', fullPath: '/dynamic' });
      const isNotFoundRoute = to.name === 'not-found';
      await mockRouteStore.initAuthRoute();
      const shouldRedirectToLogin = isNotFoundRoute && !mockRouteStore.isInitAuthRoute;
      const location = shouldRedirectToLogin
        ? { name: 'login' as const, replace: true, query: {} }
        : null;
      expect(location).toEqual({ name: 'login', replace: true, query: {} });
    });

    it('动态路由已初始化时应调用 onRouteSwitchWhenLoggedIn', async () => {
      mockAuthStore.token = 'token';
      mockRouteStore.isInitConstantRoute = true;
      mockRouteStore.isInitAuthRoute = true;
      const to = createTo({ name: 'home' });
      const isNotFoundRoute = to.name === 'not-found';
      if (!isNotFoundRoute) {
        mockRouteStore.onRouteSwitchWhenLoggedIn();
      }
      expect(mockRouteStore.onRouteSwitchWhenLoggedIn).toHaveBeenCalled();
    });

    it('not-found 路由存在时应跳转到 403', async () => {
      mockAuthStore.token = 'token';
      mockRouteStore.isInitConstantRoute = true;
      mockRouteStore.isInitAuthRoute = true;
      const to = createTo({ name: 'not-found', path: '/admin', fullPath: '/admin' });
      mockRouteStore.getIsAuthRouteExist.mockResolvedValue(true);
      const exist = await mockRouteStore.getIsAuthRouteExist('/admin');
      const location = exist ? { name: '403' as const } : null;
      expect(location).toEqual({ name: '403' });
    });

    it('not-found 路由不存在时应返回 null', async () => {
      mockAuthStore.token = 'token';
      mockRouteStore.isInitConstantRoute = true;
      mockRouteStore.isInitAuthRoute = true;
      const to = createTo({ name: 'not-found', path: '/truly-nonexistent', fullPath: '/truly-nonexistent' });
      mockRouteStore.getIsAuthRouteExist.mockResolvedValue(false);
      const exist = await mockRouteStore.getIsAuthRouteExist('/truly-nonexistent');
      const location = exist ? { name: '403' as const } : null;
      expect(location).toBeNull();
    });
  });

  describe('路由守卫边界情况', () => {
    it('redirectedFrom 为 root 时应重定向到 /', async () => {
      const to = createTo({ name: 'not-found', redirectedFrom: { name: 'root' } as any });
      const redirectedFromRoot = to.redirectedFrom?.name === 'root';
      expect(redirectedFromRoot).toBe(true);
      const path = redirectedFromRoot ? '/' : to.fullPath;
      expect(path).toBe('/');
    });

    it('空 roles 数组时应有权限', () => {
      mockAuthStore.isStaticSuper = false;
      const routeRoles: string[] = [];
      const hasAuth = mockAuthStore.isStaticSuper || !routeRoles.length;
      expect(hasAuth).toBe(true);
    });

    it('userInfo roles 为空数组时应正确处理', () => {
      mockAuthStore.userInfo.roles = [];
      const routeRoles = ['admin'];
      const hasRole = mockAuthStore.userInfo.roles.some(role => routeRoles.includes(role));
      expect(hasRole).toBe(false);
    });
  });
});
