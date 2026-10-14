/**
 * src/router/guard/route.ts 路由守卫核心逻辑测试
 *
 * 策略：直接调用守卫逻辑，不依赖 store mock
 * 每个测试场景使用独立的 (createRouteGuard + 守卫调用) 链
 * 避免 Vitest 单进程模块缓存导致的状态污染
 */
import type { NavigationGuardNext, RouteLocationNormalized, Router } from 'vue-router';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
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

vi.stubGlobal(
  'window',
  Object.assign(window, {
    open: vi.fn()
  })
);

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
  }),
  // 20261014-chenweihua：守卫的依赖图里 @/router/routes 会向本模块取这个导出，
  // mock 缺它时整个测试文件在 import 阶段就炸（16 个用例全体失败，
  // 报「No "transformElegantRoutesToVueRoutes" export is defined」）。
  // 测试全部走 mock 的 store，不会真的用它，给个空实现即可。
  transformElegantRoutesToVueRoutes: vi.fn(() => [])
}));

// Mock token 静默续期：既用于断言「登录页族不触发续期」，也避免真实实现发网络请求
const ensureSessionTokenSpy = vi.fn(() => Promise.resolve());
vi.mock('@/utils/auth/tokenStore', () => ({
  ensureSessionToken: () => ensureSessionTokenSpy()
}));

// Mock 自定义登录入口「回源」层：本地无记录时守卫会动态 import 它，
// 真实实现会拉 service/api（在单测里既慢又容易炸环），这里给个空实现。
vi.mock('@/utils/auth/customLoginEntry', () => ({
  resolveCustomLoginRoute: vi.fn(() => Promise.resolve(''))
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
  // 20261014-chenweihua：冷启动预热。
  //
  // 守卫模块的依赖图很大（store → hooks → router → routes…），Vite 首次转换它要 10s 量级
  // （改过源码后缓存失效，第一次跑必现）。不预热时，文件里第一个执行动态 import 的用例
  // 会吃满 vitest 默认 5s 超时，表现为「同一批用例时而全绿时而几条超时」的随机失败 ——
  // 与代码正确性无关。这里先用 30s 预算把它烤热，后续用例的动态 import 命中缓存。
  beforeAll(async () => {
    await import('@/router/guard/route');
  }, 30000);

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
      const userData = encodeURIComponent(
        JSON.stringify({
          userId: '99',
          username: 'sso_user',
          name: 'SSO User',
          roles: ['super'],
          perms: ['*']
        })
      );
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
      await guard(makeTo({ name: 'login', meta: { constant: true } }), makeFrom({ name: 'home' }), next);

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
      await guard(makeTo({ name: 'home', meta: {} }), makeFrom(), next);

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
      await guard(makeTo({ name: 'profile', fullPath: '/profile?tab=1', meta: {} }), makeFrom({ name: 'home' }), next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({
          query: expect.objectContaining({ redirect: '/profile?tab=1' })
        })
      );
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
      await guard(makeTo({ name: 'social-callback', meta: { constant: true } }), makeFrom(), next);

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
      await guard(makeTo({ name: 'not-found', meta: { constant: true } }), makeFrom(), next);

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
      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({
          path: '/home',
          replace: true
        })
      );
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
      await guard(makeTo({ name: 'public', meta: { roles: [], constant: false } }), makeFrom({ name: 'home' }), next);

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
      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({
          hash: '#sec',
          path: '/test?a=1',
          query: { a: '1' },
          replace: true
        })
      );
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
      await guard(makeTo({ name: 'not-found', fullPath: '/protected', query: {}, hash: '' }), makeFrom(), next);

      expect(mockState.route.initAuthRoute).toHaveBeenCalled();
      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({
          path: '/protected',
          replace: true
        })
      );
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
      await guard(makeTo({ name: 'not-found', fullPath: '/x', query: {}, hash: '' }), makeFrom(), next);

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
      await guard(makeTo({ name: 'not-found', path: '/exists', meta: {} }), makeFrom({ name: 'home' }), next);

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
      await guard(makeTo({ name: 'home', meta: { roles: [] } }), makeFrom(), next);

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
      mockLocalStorage.set(
        'sso_user',
        JSON.stringify({
          userId: '99',
          username: 'sso_user',
          name: 'SSO User',
          roles: ['admin'],
          perms: ['*']
        })
      );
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
      await guard(makeTo({ name: 'home' }), makeFrom(), next);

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
      await guard(makeTo({ name: 'login', fullPath: '/login', meta: {} }), makeFrom(), next);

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
      await guard(makeTo({ name: 'home', fullPath: '/home?from=ext', meta: {} }), makeFrom(), next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({
          query: { redirect: '/?from=ext' }
        })
      );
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
      await guard(makeTo({ name: 'home', fullPath: '/home', meta: {} }), makeFrom(), next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({
          query: {}
        })
      );
    });
  });

  // ============================================================
  // 20261014-chenweihua：显式指定内置登录样式的 URL 必须留在本地登录页
  //
  // 需求原文：「访问这些指定的 url 得到的登录页面是固定的，即用户输入 URL 访问的
  // 不跳到默认的登录页面，不走配置，只有用户没有指定 URL（/login、/）时才根据配置
  // 到不同的登录页。」——「全自定义」配置存在时，下面这些地址都不许被转发走。
  // ============================================================

  describe('显式指定内置登录样式的 URL', () => {
    const CUSTOM_ROUTE = '/studio/preview/2100402580249108482/2100402580249108483';

    function seedCustomEntry() {
      mockLocalStorage.set(
        'login_page_settings_v1',
        JSON.stringify({
          activeTemplate: 'custom',
          templates: { custom: { customRoute: CUSTOM_ROUTE } }
        })
      );
    }

    async function runGuard(to: RouteLocationNormalized) {
      const { createRouteGuard } = await import('@/router/guard/route');
      const beforeEachSpy = vi.fn();
      createRouteGuard({ beforeEach: beforeEachSpy } as unknown as Router);
      const guard = beforeEachSpy.mock.calls[0][0];
      const next = vi.fn();
      await guard(to, makeFrom(), next);
      return next;
    }

    it('未登录访问 /login/system 应放行，不跳自定义登录页', async () => {
      seedCustomEntry();
      mockState.auth.token = '';
      mockState.route.isInitConstantRoute = true;
      mockState.route.isInitAuthRoute = true;

      const next = await runGuard(
        makeTo({ name: 'login', path: '/login/system', fullPath: '/login/system', params: { module: 'system' } })
      );

      // 无参调用 = 原地放行；任何对象参数都意味着被转发走了
      expect(next).toHaveBeenCalledWith();
      expect(next.mock.calls[0][0]).toBeUndefined();
    });

    it('已登录（令牌可能已陈旧）访问 /login/system 也应放行，不转首页', async () => {
      seedCustomEntry();
      mockState.auth.token = 'stale_token';
      mockState.route.isInitConstantRoute = true;
      mockState.route.isInitAuthRoute = true;

      const next = await runGuard(
        makeTo({ name: 'login', path: '/login/system', fullPath: '/login/system', params: { module: 'system' } })
      );

      expect(next).toHaveBeenCalledWith();
      expect(next.mock.calls[0][0]).toBeUndefined();
    });

    it('未登录访问人工逃生通道 /login/fallback 应放行', async () => {
      seedCustomEntry();
      mockState.auth.token = '';
      mockState.route.isInitConstantRoute = true;
      mockState.route.isInitAuthRoute = true;

      const next = await runGuard(
        makeTo({ name: 'login', path: '/login/fallback', fullPath: '/login/fallback', params: { module: 'fallback' } })
      );

      expect(next).toHaveBeenCalledWith();
      expect(next.mock.calls[0][0]).toBeUndefined();
    });

    it('7 个内置样式地址逐个放行（/login/<样式>）', async () => {
      seedCustomEntry();
      mockState.auth.token = '';
      mockState.route.isInitConstantRoute = true;
      mockState.route.isInitAuthRoute = true;

      const styles = ['system', 'default', 'feishu', 'modern', 'darktech', 'minimal', 'gradient'];
      for (const style of styles) {
        const next = await runGuard(
          makeTo({ name: 'login', path: `/login/${style}`, fullPath: `/login/${style}`, params: { module: style } })
        );
        expect(next.mock.calls[0][0], `样式 ${style} 被转发了`).toBeUndefined();
      }
    });

    it('登录页族（含自定义登录入口）不做静默续期', async () => {
      seedCustomEntry();
      mockState.auth.token = '';
      mockState.route.isInitConstantRoute = true;
      mockState.route.isInitAuthRoute = true;

      // 显式样式登录页
      await runGuard(
        makeTo({ name: 'login', path: '/login/system', fullPath: '/login/system', params: { module: 'system' } })
      );
      // 自定义登录入口本身（冷启动首帧 to.name 还是 undefined）
      await runGuard(makeTo({ name: undefined, path: CUSTOM_ROUTE, fullPath: CUSTOM_ROUTE }));

      expect(ensureSessionTokenSpy).not.toHaveBeenCalled();
    });

    it('对照：已登录访问 /login（未指定样式）仍回首页', async () => {
      seedCustomEntry();
      mockState.auth.token = 'valid_token';
      mockState.route.isInitConstantRoute = true;
      mockState.route.isInitAuthRoute = true;

      const next = await runGuard(
        makeTo({ name: 'login', path: '/login', fullPath: '/login', meta: { constant: true } })
      );

      expect(next).toHaveBeenCalledWith({ name: 'root' });
    });

    it('对照：未登录访问自定义登录入口本身应放行（不被二次转发）', async () => {
      seedCustomEntry();
      mockState.auth.token = '';
      mockState.route.isInitConstantRoute = true;
      mockState.route.isInitAuthRoute = true;

      const next = await runGuard(makeTo({ name: undefined, path: CUSTOM_ROUTE, fullPath: CUSTOM_ROUTE }));

      expect(next).toHaveBeenCalledWith();
    });
  });

  // ============================================================
  // 20261014-chenweihua：守卫内联的样式 id 集合必须与 core 的解析结果一致
  // （守卫不能静态 import core —— ESM 环，见 route.ts 注释；代价是这份集合有两份，
  //  本用例是对拍，防止两边漂移。）
  // ============================================================

  describe('显式登录样式判据与 customLoginEntryCore 对拍', () => {
    it('同一批输入下两处结论必须一致', async () => {
      const { isExplicitLoginStylePath } = await import('@/router/guard/route');
      const { resolveForcedLoginTemplate } = await import('@/utils/auth/customLoginEntryCore');

      const ids = [
        // 强制样式（含 fallback）——两边都必须认
        'fallback',
        'system',
        'default',
        'feishu',
        'modern',
        'darktech',
        'minimal',
        'gradient',
        // 普通登录模块 / 非法值 —— 两边都必须不认
        'pwd-login',
        'code-login',
        'register',
        'reset-pwd',
        'bind-wechat',
        'sso-pwd-login',
        'custom',
        '',
        'unknown',
        'SYSTEM',
        'fehishu',
        'system/extra'
      ];

      for (const id of ids) {
        const guardSays = isExplicitLoginStylePath(`/login/${id}`);
        const coreSays = resolveForcedLoginTemplate(id) !== '';
        expect(guardSays, `id=${id}`).toBe(coreSays);
      }

      // 非登录路径一律不认
      for (const path of ['/login', '/login-settings', '/studio/preview/1/2', '/svc/login-settings']) {
        expect(isExplicitLoginStylePath(path), `path=${path}`).toBe(false);
      }
    });
  });
  // ---- 未登录直达自定义登录入口（用户诉求：不要先闪一下内置登录页）----

  describe('未登录直达自定义登录入口', () => {
    const CUSTOM_ENTRY = '/studio/preview/2100402580249108482/2100402580249108483';

    /** 写入「全自定义」配置，结构与设置页保存到 localStorage 的一致 */
    function seedCustomEntry() {
      mockLocalStorage.set(
        'login_page_settings_v1',
        JSON.stringify({
          activeTemplate: 'custom',
          templates: { custom: { customRoute: CUSTOM_ENTRY } }
        })
      );
    }

    /** 带 resolve 的 mock router —— 守卫用 router.resolve 校验自定义入口当前是否可达 */
    function buildRouter() {
      const beforeEachSpy = vi.fn();
      const resolve = vi.fn((path: string) => ({ name: 'studio_preview', path, matched: [{ path }] }));
      return { router: { beforeEach: beforeEachSpy, resolve } as unknown as Router, beforeEachSpy };
    }

    it('未登录访问首页时应直接去自定义入口，不得先跳到内置 /login', async () => {
      mockState.auth.token = '';
      mockState.route.isInitConstantRoute = true;
      mockState.route.isInitAuthRoute = true;
      seedCustomEntry();

      const { createRouteGuard } = await import('@/router/guard/route');
      const { router, beforeEachSpy } = buildRouter();
      createRouteGuard(router);

      const guard = beforeEachSpy.mock.calls[0][0];
      const next = vi.fn();
      // 访问 / 时 root redirect 已把目标指向首页（auth 路由），正是本条 bug 的触发场景
      await guard(
        makeTo({ name: 'home', path: '/wecom/workbench', fullPath: '/wecom/workbench?_nav=1', meta: {} }),
        makeFrom(),
        next
      );

      expect(next).toHaveBeenCalledWith(expect.objectContaining({ path: CUSTOM_ENTRY }));
      expect(next).not.toHaveBeenCalledWith(expect.objectContaining({ name: 'login' }));
    });

    it('常量路由未就绪时应先 initConstantRoute 再直达（否则 resolve 校验必然失败而回退 /login）', async () => {
      mockState.auth.token = '';
      mockState.route.isInitConstantRoute = false;
      seedCustomEntry();

      const { createRouteGuard } = await import('@/router/guard/route');
      const { router, beforeEachSpy } = buildRouter();
      createRouteGuard(router);

      const guard = beforeEachSpy.mock.calls[0][0];
      const next = vi.fn();
      await guard(
        makeTo({ name: 'home', path: '/wecom/workbench', fullPath: '/wecom/workbench', meta: {} }),
        makeFrom(),
        next
      );

      expect(mockState.route.initConstantRoute).toHaveBeenCalled();
      expect(next).toHaveBeenCalledWith(expect.objectContaining({ path: CUSTOM_ENTRY }));
    });

    it('未配置自定义入口时保持原行为：回退内置 /login', async () => {
      mockState.auth.token = '';
      mockState.route.isInitConstantRoute = true;
      mockState.route.isInitAuthRoute = true;

      const { createRouteGuard } = await import('@/router/guard/route');
      const { router, beforeEachSpy } = buildRouter();
      createRouteGuard(router);

      const guard = beforeEachSpy.mock.calls[0][0];
      const next = vi.fn();
      await guard(
        makeTo({ name: 'home', path: '/wecom/workbench', fullPath: '/wecom/workbench', meta: {} }),
        makeFrom(),
        next
      );

      expect(next).toHaveBeenCalledWith(expect.objectContaining({ name: 'login' }));
    });

    it('SSO 回调页不被直达逻辑弹走（否则登录回不来）', async () => {
      mockState.auth.token = '';
      mockState.route.isInitConstantRoute = true;
      mockState.route.isInitAuthRoute = true;
      seedCustomEntry();

      const { createRouteGuard } = await import('@/router/guard/route');
      const { router, beforeEachSpy } = buildRouter();
      createRouteGuard(router);

      const guard = beforeEachSpy.mock.calls[0][0];
      const next = vi.fn();
      await guard(
        makeTo({
          name: 'social-callback',
          path: '/social-callback',
          fullPath: '/social-callback',
          meta: { constant: true }
        }),
        makeFrom(),
        next
      );

      expect(next).not.toHaveBeenCalledWith(expect.objectContaining({ path: CUSTOM_ENTRY }));
    });

    it('已在自定义入口上时原地放行，不重复跳转（防循环）', async () => {
      mockState.auth.token = '';
      mockState.route.isInitConstantRoute = true;
      seedCustomEntry();

      const { createRouteGuard } = await import('@/router/guard/route');
      const { router, beforeEachSpy } = buildRouter();
      createRouteGuard(router);

      const guard = beforeEachSpy.mock.calls[0][0];
      const next = vi.fn();
      await guard(
        makeTo({ name: 'studio_preview', path: CUSTOM_ENTRY, fullPath: CUSTOM_ENTRY, meta: { constant: true } }),
        makeFrom(),
        next
      );

      expect(next).toHaveBeenCalledWith();
    });
  });
});
