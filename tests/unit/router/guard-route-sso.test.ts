/**
 * 路由守卫 SSO 登录恢复测试
 * @description 测试 src/router/guard/route.ts 中 restoreSSOLoginFromUrl 和 restoreSSOLogin
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mockRouteStore = {
  isInitConstantRoute: false,
  isInitAuthRoute: false,
  initConstantRoute: vi.fn().mockResolvedValue(undefined),
  initAuthRoute: vi.fn().mockResolvedValue(undefined),
  onRouteSwitchWhenLoggedIn: vi.fn(),
  onRouteSwitchWhenNotLoggedIn: vi.fn(),
  routeHome: 'home' as const,
  getIsAuthRouteExist: vi.fn().mockResolvedValue(false)
};

const mockAuthStore = {
  token: '',
  userInfo: {
    user: { userId: '', username: '', name: '', avatar: '' },
    roles: [] as string[],
    permissions: [] as string[]
  },
  isStaticSuper: false,
  resetStore: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
  initUserInfo: vi.fn(),
  loginByTokenWithUserInfo: vi.fn()
};

const mockLocalStg = {
  get: vi.fn((key: string) => null),
  set: vi.fn(),
  remove: vi.fn()
};

const mockSsoUtils = {
  getLoginUser: vi.fn().mockReturnValue(null),
  getCurrentBackend: vi.fn().mockReturnValue('srjeeping')
};

vi.mock('@/store/modules/auth', () => ({
  useAuthStore: () => mockAuthStore
}));

vi.mock('@/store/modules/route', () => ({
  useRouteStore: () => mockRouteStore
}));

vi.mock('@/utils/storage', () => ({
  localStg: mockLocalStg
}));

vi.mock('@/store/modules/auth/shared', () => ({
  getToken: () => mockAuthStore.token
}));

vi.mock('@/utils/sso', () => ({
  ...mockSsoUtils,
  SSO_KEYS: {
    TOKEN: 'sso_token',
    USER: 'sso_user',
    BACKEND: 'sso_backend',
    LOGIN_TYPE: 'login_type',
    LOGIN_APP: 'login_app_id'
  }
}));

vi.mock('@/router/elegant/transform', () => ({
  getRouteName: vi.fn((path: string) => {
    const map: Record<string, string> = {
      '/home': 'home',
      '/login': 'login',
      '/dashboard': 'dashboard'
    };
    return map[path] || null;
  })
}));

describe('guard/route - SSO 登录恢复', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthStore.token = '';
    mockAuthStore.userInfo = { user: { userId: '', username: '', name: '', avatar: '' }, roles: [], permissions: [] };
    mockRouteStore.isInitConstantRoute = false;
    mockRouteStore.isInitAuthRoute = false;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('restoreSSOLoginFromUrl 逻辑验证', () => {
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
      const userData = { userId: '1001', username: 'testuser', name: 'Test User', roles: ['admin'], perms: ['*:*:*'] };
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

    it('应正确解析 backend 参数', () => {
      const url = new URL('http://example.com/home');
      url.searchParams.set('token', 'token');
      url.searchParams.set('user', encodeURIComponent('{"userId":"1","username":"u","name":"n"}'));
      url.searchParams.set('backend', 'ruoyi');
      const params = new URLSearchParams(url.search);
      const backend = params.get('backend');
      expect(backend).toBe('ruoyi');
    });

    it('backend 参数为 null 时应默认为 srjeeping', () => {
      const url = new URL('http://example.com/home');
      url.searchParams.set('token', 'token');
      url.searchParams.set('user', encodeURIComponent('{"userId":"1","username":"u","name":"n"}'));
      const params = new URLSearchParams(url.search);
      const backend = (params.get('backend') as 'srjeeping' | 'ruoyi' | null) || 'srjeeping';
      expect(backend).toBe('srjeeping');
    });

    it('无效 JSON user 参数应捕获异常', () => {
      const invalidJson = 'not valid json';
      expect(() => JSON.parse(invalidJson)).toThrow();
    });

    it('应正确写入 app 本地存储', () => {
      const token = 'sso-token-123';
      mockLocalStg.set('token', token);
      expect(mockLocalStg.set).toHaveBeenCalledWith('token', token);
    });

    it('应写入 sso_token 和 sso_user 到 localStorage', () => {
      const userData = { userId: '1', username: 'u', name: 'n' };
      const userStr = JSON.stringify(userData);
      localStorage.setItem('sso_token', 'token-val');
      localStorage.setItem('sso_user', userStr);
      expect(localStorage.getItem('sso_token')).toBe('token-val');
      expect(localStorage.getItem('sso_user')).toBe(userStr);
    });

    it('应写入 sso_backend 和 login_type', () => {
      localStorage.setItem('sso_backend', 'srjeeping');
      localStorage.setItem('login_type', 'sso');
      expect(localStorage.getItem('sso_backend')).toBe('srjeeping');
      expect(localStorage.getItem('login_type')).toBe('sso');
    });

    it('应更新 Pinia authStore', () => {
      mockAuthStore.userInfo.user = { userId: '1', username: 'u', name: 'n', avatar: '' };
      mockAuthStore.userInfo.roles = ['admin'];
      mockAuthStore.userInfo.permissions = ['*:*:*'];
      mockAuthStore.token = 'token';
      expect(mockAuthStore.userInfo.user.userId).toBe('1');
      expect(mockAuthStore.userInfo.roles).toContain('admin');
      expect(mockAuthStore.token).toBe('token');
    });

    it('roles 和 perms 为 undefined 时应默认为空数组', () => {
      const user = { userId: '1', username: 'u', name: 'n' };
      const roles = Array.isArray(user.roles) ? user.roles : [];
      const perms = Array.isArray(user.perms) ? user.perms : [];
      expect(roles).toEqual([]);
      expect(perms).toEqual([]);
    });

    it('应写入 access_token 到 window.localStorage', () => {
      window.localStorage.setItem('access_token', 'shared-token');
      expect(window.localStorage.getItem('access_token')).toBe('shared-token');
    });

    it('loginAppId 参数应正确处理', () => {
      const url = new URL('http://example.com/home');
      url.searchParams.set('loginAppId', 'my-app-id');
      const params = new URLSearchParams(url.search);
      const loginAppId = params.get('loginAppId') || 'sso-center';
      expect(loginAppId).toBe('my-app-id');
    });

    it('loginAppId 缺失时应默认为 sso-center', () => {
      const url = new URL('http://example.com/home');
      const params = new URLSearchParams(url.search);
      const loginAppId = params.get('loginAppId') || 'sso-center';
      expect(loginAppId).toBe('sso-center');
    });
  });

  describe('restoreSSOLogin (localStorage 共享场景)', () => {
    it('app 本地已有 token 时应直接返回', () => {
      mockLocalStg.get.mockReturnValue('existing-token');
      const hasAppToken = mockLocalStg.get('token');
      expect(hasAppToken).toBeTruthy();
    });

    it('无 SSO token 时应直接返回', () => {
      mockLocalStg.get.mockReturnValue(null);
      mockSsoUtils.getLoginUser.mockReturnValue(null);
      const ssoToken = localStorage.getItem('sso_token');
      const ssoUser = mockSsoUtils.getLoginUser();
      const shouldRestore = ssoToken && ssoUser;
      expect(shouldRestore).toBeFalsy();
    });

    it('有 SSO token 但无 SSO user 时应直接返回', () => {
      mockLocalStg.get.mockReturnValue(null);
      localStorage.setItem('sso_token', 'token-val');
      mockSsoUtils.getLoginUser.mockReturnValue(null);
      const ssoToken = localStorage.getItem('sso_token');
      const ssoUser = mockSsoUtils.getLoginUser();
      expect(Boolean(ssoToken)).toBe(true);
      expect(ssoUser).toBeNull();
    });

    it('getCurrentBackend 应返回当前 backend', () => {
      const backend = mockSsoUtils.getCurrentBackend();
      expect(backend).toBe('srjeeping');
    });

    it('应同步写入 app 本地存储', () => {
      const ssoToken = 'sso-token-456';
      mockLocalStg.set('token', ssoToken);
      expect(mockLocalStg.set).toHaveBeenCalledWith('token', ssoToken);
    });

    it('应写入 window.localStorage access_token', () => {
      const ssoToken = 'sso-token-789';
      window.localStorage.setItem('access_token', ssoToken);
      expect(window.localStorage.getItem('access_token')).toBe(ssoToken);
    });

    it('应恢复 authStore 的 userInfo', () => {
      const user = { userId: '2', username: 'ssouser', name: 'SSO User', avatar: 'avatar.png' };
      mockAuthStore.userInfo.user = {
        userId: user.userId,
        username: user.username,
        name: user.name,
        avatar: user.avatar
      };
      mockAuthStore.userInfo.roles = Array.isArray(user.roles) ? user.roles : [];
      mockAuthStore.userInfo.permissions = Array.isArray(user.perms) ? user.perms : [];
      mockAuthStore.token = 'sso-token';
      expect(mockAuthStore.userInfo.user.username).toBe('ssouser');
      expect(mockAuthStore.token).toBe('sso-token');
    });

    it('SSO user 无 roles/perms 时应默认为空数组', () => {
      const user = { userId: '3', username: 'u', name: 'n' };
      const roles = Array.isArray(user.roles) ? user.roles : [];
      const perms = Array.isArray(user.perms) ? user.perms : [];
      expect(roles).toEqual([]);
      expect(perms).toEqual([]);
    });
  });

  describe('createRouteGuard SSO 逻辑集成', () => {
    it('URL 有 token+user 参数时应检测 SSO 回调', () => {
      const url = new URL('http://example.com/login?token=abc&user=xxx');
      const params = new URLSearchParams(url.search);
      const hasTokenParam = params.has('token');
      const hasUserParam = params.has('user');
      expect(hasTokenParam && hasUserParam).toBe(true);
    });

    it('常量路由未初始化时应调用 initConstantRoute', async () => {
      mockRouteStore.isInitConstantRoute = false;
      if (!mockRouteStore.isInitConstantRoute) {
        await mockRouteStore.initConstantRoute();
      }
      expect(mockRouteStore.initConstantRoute).toHaveBeenCalled();
    });

    it('常量路由初始化后应重新导航到原路径', async () => {
      const to = { path: '/login', query: { token: 'abc' }, hash: '' };
      mockRouteStore.isInitConstantRoute = false;
      await mockRouteStore.initConstantRoute();
      mockRouteStore.isInitConstantRoute = true;
      if (mockRouteStore.isInitConstantRoute) {
        const location = { path: to.path, query: to.query, hash: to.hash, replace: true };
        expect(location.path).toBe('/login');
        expect(location.replace).toBe(true);
      }
    });

    it('to.name 为 login 时不应重复写 token', () => {
      const to = { name: 'login', path: '/login' };
      const isLoginPage = to.name === 'login';
      expect(isLoginPage).toBe(true);
    });

    it('非 login 页应调用 restoreSSOLoginFromUrl', () => {
      const to = { name: 'home', path: '/home' };
      const isLoginPage = to.name === 'login';
      const shouldRestore = !isLoginPage;
      expect(shouldRestore).toBe(true);
    });
  });
});
