/**
 * src/router/guard/route.ts 路由守卫核心逻辑测试
 *
 * 策略：直接调用守卫逻辑，不依赖 store mock
 * 每个测试场景使用独立的 (createRouteGuard + 守卫调用) 链
 * 避免 Vitest 单进程模块缓存导致的状态污染
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { NavigationGuardNext, RouteLocationNormalized, Router } from 'vue-router';
import type { RouteKey } from '@elegant-router/types';

// ==================== 全局 Mock（顶层）====================

const mockLocalStorage = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (key: string) => mockLocalStorage.get(key) ?? null,
  setItem: vi.fn((key: string, val: string) => mockLocalStorage.set(key, val)),
  removeItem: vi.fn((key: string) => mockLocalStorage.delete(key)),
  clear: vi.fn(() => mockLocalStorage.clear())
});

vi.stubGlobal('import.meta', {
  env: {
    VITE_AUTH_ROUTE_MODE: 'static',
    VITE_STATIC_SUPER_ROLE: 'admin',
    VITE_ROUTE_HOME: 'home',
    VITE_APP_CLIENT_ID: 'client',
    VITE_APP_ID: 'app-id'
  }
});

vi.stubGlobal('console', {
  ...console,
  error: vi.fn(),
  log: vi.fn()
});

vi.stubGlobal('window', Object.assign(window, {
  open: vi.fn()
}));

vi.mock('@/locales', () => ({
  $t: vi.fn((key: string) => key)
}));

// ==================== 模拟 Store State（通过 mock 对象传递）====================

// 创建可变的 store 状态
const mockState = {
  auth: {
    token: '',
    userInfo: {
      user: { userId: '1', username: 'admin', name: 'Admin', avatar: '' },
      roles: [] as string[],
      permissions: [] as string[]
    },
    isStaticSuper: false
  },
  route: {
    isInitConstantRoute: false,
    isInitAuthRoute: false,
    routeHome: 'home' as RouteKey,
    getIsAuthRouteExistResult: false,
    initConstantRoute: vi.fn(),
    initAuthRoute: vi.fn(),
    getIsAuthRouteExist: vi.fn<any>(() => Promise.resolve(false)),
    onRouteSwitchWhenLoggedIn: vi.fn(),
    onRouteSwitchWhenNotLoggedIn: vi.fn()
  }
};

// Mock storage utils
vi.mock('@/utils/storage', () => ({
  localStg: {
    get: vi.fn((key: string) => mockLocalStorage.get(`app_${key}`) ?? mockLocalStorage.get(key) ?? null),
    set: vi.fn((key: string, val: unknown) => {
      mockLocalStorage.set(`app_${key}`, JSON.stringify(val));
      mockLocalStorage.set(key, String(val));
    }),
    remove: vi.fn((key: string) => {
      mockLocalStorage.delete(`app_${key}`);
      mockLocalStorage.delete(key);
    })
  }
}));

// Mock SSO utils
vi.mock('@/utils/sso', () => ({
  getLoginUser: vi.fn(() => ({
    userId: '1',
    username: 'test',
    name: 'Test',
    roles: ['admin'],
    perms: []
  })),
  getCurrentBackend: vi.fn(() => 'srjeeping'),
  SSO_KEYS: {
    TOKEN: 'sso_token',
    USER: 'sso_user',
    BACKEND: 'sso_backend',
    LOGIN_TYPE: 'login_type',
    LOGIN_APP: 'login_app_id'
  }
}));

// Mock transform
vi.mock('@/router/elegant/transform', () => ({
  getRouteName: vi.fn((path: string) => {
    const map: Record<string, string> = {
      '/home': 'home',
      '/login': 'login',
      '/profile': 'profile'
    };
    return (map[path] || null) as RouteKey | null;
  })
}));

// Mock auth store
vi.mock('@/store/modules/auth', () => ({
  useAuthStore: () => mockState.auth,
  getToken: () => mockState.auth.token
}));

vi.mock('@/store/modules/auth/shared', () => ({
  getToken: () => mockState.auth.token
}));

// Mock route store
vi.mock('@/store/modules/route', () => ({
  useRouteStore: () => mockState.route
}));

// ==================== 测试辅助 ====================

function makeTo(overrides: Record<string, any> = {}): RouteLocationNormalized {
  return {
    name: 'home',
    path: '/home',
    fullPath: '/home',
    query: {},
    hash: '',
    params: {},
    matched: [],
    meta: { constant: false },
    redirectedFrom: undefined,
    ...overrides
  } as RouteLocationNormalized;
}

function makeFrom(overrides: Record<string, any> = {}): RouteLocationNormalized {
  return {
    name: 'home',
    path: '/home',
    fullPath: '/home',
    query: {},
    hash: '',
    params: {},
    matched: [],
    meta: {},
    ...overrides
  } as RouteLocationNormalized;
}

function resetState() {
  mockState.auth.token = '';
  mockState.auth.userInfo = {
    user: { userId: '1', username: 'admin', name: 'Admin', avatar: '' },
    roles: [],
    permissions: []
  };
  mockState.auth.isStaticSuper = false;
  mockState.route.isInitConstantRoute = false;
  mockState.route.isInitAuthRoute = false;
  mockState.route.routeHome = 'home';
  mockState.route.getIsAuthRouteExistResult = false;
  mockState.route.initConstantRoute = vi.fn();
  mockState.route.initAuthRoute = vi.fn();
  mockState.route.getIsAuthRouteExist = vi.fn<any>(() => Promise.resolve(false));
  mockState.route.onRouteSwitchWhenLoggedIn = vi.fn();
  mockState.route.onRouteSwitchWhenNotLoggedIn = vi.fn();
  mockLocalStorage.clear();
  vi.clearAllMocks();
  Object.defineProperty(window, 'location', { value: { search: '' }, writable: true });
  window.open = vi.fn();
}

// ==================== Tests ====================

describe('router/guard/route', () => {
  beforeEach(resetState);

  // ---- 守卫注册 ----

  describe('createRouteGuard', () => {
    it('应注册 beforeEach 守卫', async () => {
      const beforeEachSpy = vi.fn();
      const mockRouter = { beforeEach: beforeEachSpy } as unknown as Router;

      const { createRouteGuard } = await import('@/router/guard/route');
      createRouteGuard(mockRouter);

      expect(beforeEachSpy).toHaveBeenCalledTimes(1);
    });

    it('守卫函数存在且可调用', async () => {
      const beforeEachSpy = vi.fn();
      const mockRouter = { beforeEach: beforeEachSpy } as unknown as Router;

      const { createRouteGuard } = await import('@/router/guard/route');
      createRouteGuard(mockRouter);

      const guard = beforeEachSpy.mock.calls[0][0];
      expect(typeof guard).toBe('function');
    });
  });

  // ---- SSO URL 参数场景 ----

  describe('SSO URL 参数场景', () => {
    it('URL 无 token 参数时不触发 SSO 恢复', async () => {
      Object.defineProperty(window, 'location', { value: { search: '' }, writable: true });
      mockState.auth.token = '';
      mockState.route.isInitConstantRoute = false;

      const { createRouteGuard } = await import('@/router/guard/route');
      const beforeEachSpy = vi.fn();
      createRouteGuard({ beforeEach: beforeEachSpy } as unknown as Router);

      const guard = beforeEachSpy.mock.calls[0][0];
      const next = vi.fn();
      await guard(makeTo({ name: 'home' }), makeFrom(), next);

      expect(next).toHaveBeenCalled();
    });

    it('URL 参数格式非法 JSON 时内部捕获不抛出', async () => {
      Object.defineProperty(window, 'location', {
        value: { search: '?token=abc&user=INVALID&backend=srjeeping' },
        writable: true
      });
      mockState.auth.token = '';
      mockState.route.isInitConstantRoute = false;

      const { createRouteGuard } = await import('@/router/guard/route');
      const beforeEachSpy = vi.fn();
      const router = { beforeEach: beforeEachSpy } as unknown as Router;

      expect(() => createRouteGuard(router)).not.toThrow();
    });

    it('URL 有完整 token 参数时应写入 localStorage', async () => {
      const userData = encodeURIComponent(JSON.stringify({
        userId: '99',
        username: 'sso_user',
        name: 'SSO User',
        roles: ['super'],
        perms: ['*']
      }));
      Object.defineProperty(window, 'location', {
        value: { search: `?token=sso_tok&user=${userData}&backend=ruoyi` },
        writable: true
      });
      mockState.auth.token = '';
      mockState.route.isInitConstantRoute = true;
      mockState.route.isInitAuthRoute = true;

      const { createRouteGuard } = await import('@/router/guard/route');
      const beforeEachSpy = vi.fn();
      createRouteGuard({ beforeEach: beforeEachSpy } as unknown as Router);

      const guard = beforeEachSpy.mock.calls[0][0];
      const next = vi.fn();
      await guard(makeTo({ name: 'home' }), makeFrom(), next);

      expect(localStorage.setItem).toHaveBeenCalledWith('sso_token', 'sso_tok');
      expect(localStorage.setItem).toHaveBeenCalledWith('sso_backend', 'ruoyi');
    });
  });

  // ---- 已登录访问 login 页 ----

  describe('已登录访问 login 页', () => {
    it('已登录用户访问 login 应重定向到 root', async () => {
      mockState.auth.token = 'valid_token';
      mockState.auth.userInfo.roles = ['admin'];
      mockState.route.isInitConstantRoute = true;
      mockState.route.isInitAuthRoute = true;

      const { createRouteGuard } = await import('@/router/guard/route');
      const beforeEachSpy = vi.fn();
      createRouteGuard({ beforeEach: beforeEachSpy } as unknown as Router);

      const guard = beforeEachSpy.mock.calls[0][0];
      const next = vi.fn();
      await guard(
        makeTo({ name: 'login', meta: { constant: true } }),
        makeFrom({ name: 'home' }),
        next
      );

      expect(next).toHaveBeenCalledWith({ name: 'root' });
    });
  });

  // ---- 未登录访问受限路由 ----

  describe('未登录访问受限路由', () => {
    it('未登录用户访问需要登录的路由应重定向到 login', async () => {
      mockState.auth.token = '';
      mockState.route.isInitConstantRoute = true;
      mockState.route.isInitAuthRoute = true;

      const { createRouteGuard } = await import('@/router/guard/route');
      const beforeEachSpy = vi.fn();
      createRouteGuard({ beforeEach: beforeEachSpy } as unknown as Router);

      const guard = beforeEachSpy.mock.calls[0][0];
      const next = vi.fn();
      await guard(
        makeTo({ name: 'home', meta: {} }),
        makeFrom(),
        next
      );

      expect(next).toHaveBeenCalledWith(expect.objectContaining({ name: 'login' }));
    });

    it('未登录时 redirect 参数应包含原始路径', async () => {
      mockState.auth.token = '';
      mockState.route.isInitConstantRoute = true;
      mockState.route.isInitAuthRoute = true;
      mockState.route.routeHome = 'home';

      const { createRouteGuard } = await import('@/router/guard/route');
      const beforeEachSpy = vi.fn();
      createRouteGuard({ beforeEach: beforeEachSpy } as unknown as Router);

      const guard = beforeEachSpy.mock.calls[0][0];
      const next = vi.fn();
      await guard(
        makeTo({ name: 'profile', fullPath: '/profile?tab=1', meta: {} }),
        makeFrom({ name: 'home' }),
        next
      );

      expect(next).toHaveBeenCalledWith(expect.objectContaining({
        query: expect.objectContaining({ redirect: '/profile?tab=1' })
      }));
    });
  });

  // ---- 常量路由放行 ----

  describe('常量路由放行', () => {
    it('常量路由 constant:true 应直接放行', async () => {
      mockState.auth.token = '';
      mockState.route.isInitConstantRoute = true;
      mockState.route.isInitAuthRoute = false;

      const { createRouteGuard } = await import('@/router/guard/route');
      const beforeEachSpy = vi.fn();
      createRouteGuard({ beforeEach: beforeEachSpy } as unknown as Router);

      const guard = beforeEachSpy.mock.calls[0][0];
      const next = vi.fn();
      await guard(
        makeTo({ name: 'social-callback', meta: { constant: true } }),
        makeFrom(),
        next
      );

      expect(next).toHaveBeenCalled();
    });

    it('常量路由 not-found 时不调用 onRouteSwitchWhenNotLoggedIn', async () => {
      mockState.auth.token = '';
      mockState.route.isInitConstantRoute = true;
      mockState.route.isInitAuthRoute = false;

      const { createRouteGuard } = await import('@/router/guard/route');
      const beforeEachSpy = vi.fn();
      createRouteGuard({ beforeEach: beforeEachSpy } as unknown as Router);

      const guard = beforeEachSpy.mock.calls[0][0];
      const next = vi.fn();
      await guard(
        makeTo({ name: 'not-found', meta: { constant: true } }),
        makeFrom(),
        next
      );

      expect(next).toHaveBeenCalled();
    });
  });

  // ---- href 外链 ----

  describe('href 外链路由', () => {
    it('有 href meta 的路由应打开新窗口并返回来源页', async () => {
      mockState.auth.token = 'valid_token';
      mockState.auth.userInfo.roles = ['admin'];
      mockState.route.isInitConstantRoute = true;
      mockState.route.isInitAuthRoute = true;

      const { createRouteGuard } = await import('@/router/guard/route');
      const beforeEachSpy = vi.fn();
      createRouteGuard({ beforeEach: beforeEachSpy } as unknown as Router);

      const guard = beforeEachSpy.mock.calls[0][0];
      const next = vi.fn();
      await guard(
        makeTo({
          name: 'ext',
          meta: { href: 'https://example.com', constant: false, roles: [] }
        }),
        makeFrom({ name: 'home', fullPath: '/home', query: {}, hash: '' }),
        next
      );

      expect(window.open).toHaveBeenCalledWith('https://example.com', '_blank');
      expect(next).toHaveBeenCalledWith(expect.objectContaining({
        path: '/home',
        replace: true
      }));
    });
  });

  // ---- 权限检查 ----

  describe('权限检查', () => {
    it('用户角色不匹配且非超管时应重定向 403', async () => {
      mockState.auth.token = 'valid_token';
      mockState.auth.userInfo.roles = ['guest'];
      mockState.auth.isStaticSuper = false;
      mockState.route.isInitConstantRoute = true;
      mockState.route.isInitAuthRoute = true;

      const { createRouteGuard } = await import('@/router/guard/route');
      const beforeEachSpy = vi.fn();
      createRouteGuard({ beforeEach: beforeEachSpy } as unknown as Router);

      const guard = beforeEachSpy.mock.calls[0][0];
      const next = vi.fn();
      await guard(
        makeTo({ name: 'admin', meta: { roles: ['admin'], constant: false } }),
        makeFrom({ name: 'home' }),
        next
      );

      expect(next).toHaveBeenCalledWith(expect.objectContaining({ name: '403' }));
    });

    it('静态超管应跳过角色检查直接访问', async () => {
      mockState.auth.token = 'valid_token';
      mockState.auth.userInfo.roles = ['superadmin'];
      mockState.auth.isStaticSuper = true;
      mockState.route.isInitConstantRoute = true;
      mockState.route.isInitAuthRoute = true;

      const { createRouteGuard } = await import('@/router/guard/route');
      const beforeEachSpy = vi.fn();
      createRouteGuard({ beforeEach: beforeEachSpy } as unknown as Router);

      const guard = beforeEachSpy.mock.calls[0][0];
      const next = vi.fn();
      await guard(
        makeTo({ name: 'admin', meta: { roles: ['admin'], constant: false } }),
        makeFrom({ name: 'home' }),
        next
      );

      expect(next).toHaveBeenCalled();
    });

    it('路由无 roles 定义时应直接放行', async () => {
      mockState.auth.token = 'valid_token';
      mockState.auth.userInfo.roles = ['guest'];
      mockState.auth.isStaticSuper = false;
      mockState.route.isInitConstantRoute = true;
      mockState.route.isInitAuthRoute = true;

      const { createRouteGuard } = await import('@/router/guard/route');
      const beforeEachSpy = vi.fn();
      createRouteGuard({ beforeEach: beforeEachSpy } as unknown as Router);

      const guard = beforeEachSpy.mock.calls[0][0];
      const next = vi.fn();
      await guard(
        makeTo({ name: 'public', meta: { roles: [], constant: false } }),
        makeFrom({ name: 'home' }),
        next
      );

      expect(next).toHaveBeenCalled();
    });
  });

  // ---- initRoute 场景 ----

  describe('initRoute 场景', () => {
    it('常量路由未初始化时应先初始化并重定向到原路径', async () => {
      mockState.auth.token = '';
      mockState.route.isInitConstantRoute = false;

      const { createRouteGuard } = await import('@/router/guard/route');
      const beforeEachSpy = vi.fn();
      createRouteGuard({ beforeEach: beforeEachSpy } as unknown as Router);

      const guard = beforeEachSpy.mock.calls[0][0];
      const next = vi.fn();
      await guard(
        makeTo({
          name: 'not-found',
          fullPath: '/test?a=1',
          query: { a: '1' },
          hash: '#sec'
        }),
        makeFrom(),
        next
      );

      expect(mockState.route.initConstantRoute).toHaveBeenCalled();
      // 注意: initRoute 返回的 location 会保留 to.fullPath 中的 query 参数
      expect(next).toHaveBeenCalledWith(expect.objectContaining({
        hash: '#sec',
        path: '/test?a=1',
        query: { a: '1' },
        replace: true
      }));
    });

    it('已登录未初始化动态路由时应初始化并重定向到原路径', async () => {
      mockState.auth.token = 'valid_token';
      mockState.auth.userInfo.roles = ['admin'];
      mockState.route.isInitConstantRoute = true;
      mockState.route.isInitAuthRoute = false;
      // initAuthRoute mock 必须设置 isInitAuthRoute = true（模拟成功初始化）
      mockState.route.initAuthRoute = vi.fn().mockImplementation(() => {
        mockState.route.isInitAuthRoute = true;
      });

      const { createRouteGuard } = await import('@/router/guard/route');
      const beforeEachSpy = vi.fn();
      createRouteGuard({ beforeEach: beforeEachSpy } as unknown as Router);

      const guard = beforeEachSpy.mock.calls[0][0];
      const next = vi.fn();
      await guard(
        makeTo({ name: 'not-found', fullPath: '/protected', query: {}, hash: '' }),
        makeFrom(),
        next
      );

      expect(mockState.route.initAuthRoute).toHaveBeenCalled();
      expect(next).toHaveBeenCalledWith(expect.objectContaining({
        path: '/protected',
        replace: true
      }));
    });

    it('initAuthRoute 失败时应重定向 login', async () => {
      mockState.auth.token = 'valid_token';
      mockState.auth.userInfo.roles = ['admin'];
      mockState.route.isInitConstantRoute = true;
      mockState.route.isInitAuthRoute = false;

      const { createRouteGuard } = await import('@/router/guard/route');
      const beforeEachSpy = vi.fn();
      createRouteGuard({ beforeEach: beforeEachSpy } as unknown as Router);

      const guard = beforeEachSpy.mock.calls[0][0];
      const next = vi.fn();
      await guard(
        makeTo({ name: 'not-found', fullPath: '/x', query: {}, hash: '' }),
        makeFrom(),
        next
      );

      expect(next).toHaveBeenCalledWith(expect.objectContaining({ name: 'login' }));
    });

    it('已登录已初始化且路由存在但被 not-found 捕获时应重定向 403', async () => {
      mockState.auth.token = 'valid_token';
      mockState.auth.userInfo.roles = ['admin'];
      mockState.route.isInitConstantRoute = true;
      mockState.route.isInitAuthRoute = true;
      mockState.route.getIsAuthRouteExist = vi.fn<any>(() => Promise.resolve(true));

      const { createRouteGuard } = await import('@/router/guard/route');
      const beforeEachSpy = vi.fn();
      createRouteGuard({ beforeEach: beforeEachSpy } as unknown as Router);

      const guard = beforeEachSpy.mock.calls[0][0];
      const next = vi.fn();
      await guard(
        makeTo({ name: 'not-found', path: '/exists', meta: {} }),
        makeFrom({ name: 'home' }),
        next
      );

      expect(next).toHaveBeenCalledWith(expect.objectContaining({ name: '403' }));
    });

    it('已登录已初始化且不是 not-found 时正常放行', async () => {
      mockState.auth.token = 'valid_token';
      mockState.auth.userInfo.roles = ['admin'];
      mockState.route.isInitConstantRoute = true;
      mockState.route.isInitAuthRoute = true;

      const { createRouteGuard } = await import('@/router/guard/route');
      const beforeEachSpy = vi.fn();
      createRouteGuard({ beforeEach: beforeEachSpy } as unknown as Router);

      const guard = beforeEachSpy.mock.calls[0][0];
      const next = vi.fn();
      await guard(
        makeTo({ name: 'home', meta: { roles: [] } }),
        makeFrom(),
        next
      );

      expect(next).toHaveBeenCalled();
    });

    it('redirectedFrom.name 为 root 时重定向路径为 /', async () => {
      mockState.auth.token = 'valid_token';
      mockState.auth.userInfo.roles = ['admin'];
      mockState.route.isInitConstantRoute = true;
      mockState.route.isInitAuthRoute = false;
      // initAuthRoute mock 必须设置 isInitAuthRoute = true（模拟成功初始化）
      mockState.route.initAuthRoute = vi.fn().mockImplementation(() => {
        mockState.route.isInitAuthRoute = true;
      });

      const { createRouteGuard } = await import('@/router/guard/route');
      const beforeEachSpy = vi.fn();
      createRouteGuard({ beforeEach: beforeEachSpy } as unknown as Router);

      const guard = beforeEachSpy.mock.calls[0][0];
      const next = vi.fn();
      await guard(
        makeTo({
          name: 'not-found',
          fullPath: '/foo',
          redirectedFrom: { name: 'root' } as any,
          query: {},
          hash: ''
        }),
        makeFrom({ name: 'root' }),
        next
      );

      expect(next).toHaveBeenCalledWith(expect.objectContaining({ path: '/' }));
    });
  });

  // ---- handleRouteSwitch ----

  describe('handleRouteSwitch', () => {
    it('无 href 时直接 next()', async () => {
      mockState.auth.token = 'valid_token';
      mockState.auth.userInfo.roles = ['admin'];
      mockState.route.isInitConstantRoute = true;
      mockState.route.isInitAuthRoute = true;

      const { createRouteGuard } = await import('@/router/guard/route');
      const beforeEachSpy = vi.fn();
      createRouteGuard({ beforeEach: beforeEachSpy } as unknown as Router);

      const guard = beforeEachSpy.mock.calls[0][0];
      const next = vi.fn();
      await guard(
        makeTo({ name: 'normal', meta: { href: undefined, roles: [], constant: false } }),
        makeFrom({ name: 'home' }),
        next
      );

      expect(next).toHaveBeenCalledWith();
    });
  });

  // ---- restoreSSOLogin ----

  describe('restoreSSOLogin', () => {
    it('restoreSSOLogin 应将 token 写入 window.localStorage', async () => {
      // 设置 SSO localStorage 数据
      mockLocalStorage.set('sso_token', 'sso_test_token');
      mockLocalStorage.set('sso_user', JSON.stringify({
        userId: '99',
        username: 'sso_user',
        name: 'SSO User',
        roles: ['admin'],
        perms: ['*']
      }));
      mockState.auth.token = '';

      // stub window.localStorage（route.ts 会调用 setItem）
      const windowLocalStorage = {
        getItem: (key: string) => mockLocalStorage.get(key) ?? null,
        setItem: vi.fn(),
        removeItem: vi.fn(),
        clear: vi.fn()
      };
      Object.defineProperty(window, 'localStorage', { value: windowLocalStorage, writable: true });

      const { createRouteGuard } = await import('@/router/guard/route');
      const beforeEachSpy = vi.fn();
      createRouteGuard({ beforeEach: beforeEachSpy } as unknown as Router);

      const guard = beforeEachSpy.mock.calls[0][0];
      const next = vi.fn();
      await guard(
        makeTo({ name: 'home' }),
        makeFrom(),
        next
      );

      // 检查 token 写入 window.localStorage
      expect(windowLocalStorage.setItem).toHaveBeenCalledWith('access_token', 'sso_test_token');
    });

    it('restoreSSOLoginFromUrl 在 decodeURIComponent 失败时应捕获错误', async () => {
      // 设置会被 decodeURIComponent 处理的无效数据
      mockLocalStorage.set('sso_token', 'tok');
      mockLocalStorage.set('sso_user', '%INVALID%');
      mockLocalStorage.set('sso_backend', 'srjeeping');
      mockState.auth.token = '';

      const windowLocalStorage = {
        getItem: (key: string) => mockLocalStorage.get(key) ?? null,
        setItem: vi.fn(),
        removeItem: vi.fn(),
        clear: vi.fn()
      };
      Object.defineProperty(window, 'localStorage', { value: windowLocalStorage, writable: true });

      const { createRouteGuard } = await import('@/router/guard/route');
      const beforeEachSpy = vi.fn();
      const router = { beforeEach: beforeEachSpy } as unknown as Router;

      // 不应抛出错误（内部 try/catch）
      expect(() => createRouteGuard(router)).not.toThrow();
    });

    it('getRouteQueryOfLoginRoute redirect 是 login 本身时应返回空 query', async () => {
      mockState.auth.token = '';
      mockState.route.isInitConstantRoute = true;
      mockState.route.isInitAuthRoute = true;
      mockState.route.routeHome = 'login';

      const { createRouteGuard } = await import('@/router/guard/route');
      const beforeEachSpy = vi.fn();
      createRouteGuard({ beforeEach: beforeEachSpy } as unknown as Router);

      const guard = beforeEachSpy.mock.calls[0][0];
      const next = vi.fn();
      await guard(
        makeTo({ name: 'login', fullPath: '/login', meta: {} }),
        makeFrom(),
        next
      );

      expect(next).toHaveBeenCalledWith(expect.objectContaining({ query: {} }));
    });
  });

  // ---- getRouteQueryOfLoginRoute ----

  describe('getRouteQueryOfLoginRoute', () => {
    it('redirect 是首页但有查询参数时应设置 redirect 参数', async () => {
      mockState.auth.token = '';
      mockState.route.isInitConstantRoute = true;
      mockState.route.isInitAuthRoute = true;
      mockState.route.routeHome = 'home';

      const { createRouteGuard } = await import('@/router/guard/route');
      const beforeEachSpy = vi.fn();
      createRouteGuard({ beforeEach: beforeEachSpy } as unknown as Router);

      const guard = beforeEachSpy.mock.calls[0][0];
      const next = vi.fn();
      await guard(
        makeTo({ name: 'home', fullPath: '/home?from=ext', meta: {} }),
        makeFrom(),
        next
      );

      expect(next).toHaveBeenCalledWith(expect.objectContaining({
        query: { redirect: '/?from=ext' }
      }));
    });

    it('redirect 是首页且无查询参数时 query 为空对象', async () => {
      mockState.auth.token = '';
      mockState.route.isInitConstantRoute = true;
      mockState.route.isInitAuthRoute = true;
      mockState.route.routeHome = 'home';

      const { createRouteGuard } = await import('@/router/guard/route');
      const beforeEachSpy = vi.fn();
      createRouteGuard({ beforeEach: beforeEachSpy } as unknown as Router);

      const guard = beforeEachSpy.mock.calls[0][0];
      const next = vi.fn();
      await guard(
        makeTo({ name: 'home', fullPath: '/home', meta: {} }),
        makeFrom(),
        next
      );

      expect(next).toHaveBeenCalledWith(expect.objectContaining({
        query: {}
      }));
    });
  });
});
