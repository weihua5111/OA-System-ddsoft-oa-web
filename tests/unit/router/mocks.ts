/**
 * 路由守卫和权限测试 Mock 策略
 * 统一管理所有测试中使用的 Mock 对象
 */
import type { Mock } from 'vitest';

// ============================================================
// Vue Router Mock
// ============================================================

export const mockPush = vi.fn();
export const mockReplace = vi.fn();
export const mockAddRoute = vi.fn();
export const mockRemoveRoute = vi.fn();
export const mockGetRoutes = vi.fn().mockReturnValue([]);

export const mockRouter = {
  push: mockPush,
  replace: mockReplace,
  addRoute: mockAddRoute,
  removeRoute: mockRemoveRoute,
  getRoutes: mockGetRoutes,
  beforeEach: vi.fn(),
  afterEach: vi.fn(),
  onBeforeRouteLeave: vi.fn(),
  onBeforeRouteUpdate: vi.fn(),
  currentRoute: {
    value: {
      name: 'home',
      path: '/home',
      fullPath: '/home',
      meta: { constant: false },
      query: {}
    }
  }
};

export const mockRoute = {
  name: 'home',
  path: '/home',
  fullPath: '/home',
  query: {},
  params: {},
  meta: { constant: false },
  redirectedFrom: undefined
};

export function setupVueRouterMock() {
  vi.mock('vue-router', () => ({
    useRouter: () => mockRouter,
    useRoute: () => mockRoute,
    onBeforeRouteLeave: vi.fn(),
    onBeforeRouteUpdate: vi.fn()
  }));
}

// ============================================================
// Auth Store Mock
// ============================================================

export const mockAuthUserInfo = {
  user: {
    userId: '1001',
    username: 'admin',
    name: '管理员',
    avatar: ''
  },
  roles: ['admin'],
  permissions: ['system:user:list', 'system:user:add', 'system:user:edit', '*:*:*']
};

export const mockAuthStore = {
  token: 'mock-token-12345',
  userInfo: { ...mockAuthUserInfo },
  isLogin: true,
  isStaticSuper: false,
  loginLoading: false,
  resetStore: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
  initUserInfo: vi.fn(),
  loginByTokenWithUserInfo: vi.fn()
};

export function setupAuthStoreMock() {
  vi.mock('@/store/modules/auth', () => ({
    useAuthStore: () => mockAuthStore
  }));

  vi.mock('@/store/modules/auth/shared', () => ({
    getToken: () => 'mock-token-12345',
    setToken: vi.fn(),
    clearAuthStorage: vi.fn()
  }));
}

// ============================================================
// Route Store Mock
// ============================================================

export const mockRouteStore = {
  isInitConstantRoute: false,
  isInitAuthRoute: false,
  menus: [],
  searchMenus: [],
  cacheRoutes: [],
  excludeCacheRoutes: [],
  breadcrumbs: [],
  routeHome: 'home' as const,
  resetStore: vi.fn(),
  initConstantRoute: vi.fn().mockResolvedValue(undefined),
  initAuthRoute: vi.fn().mockResolvedValue(undefined),
  getIsAuthRouteExist: vi.fn().mockResolvedValue(false),
  getSelectedMenuKeyPath: vi.fn().mockReturnValue([]),
  onRouteSwitchWhenLoggedIn: vi.fn(),
  onRouteSwitchWhenNotLoggedIn: vi.fn()
};

export function setupRouteStoreMock() {
  vi.mock('@/store/modules/route', () => ({
    useRouteStore: () => mockRouteStore
  }));
}

// ============================================================
// Storage Mock
// ============================================================

export const mockStorage: Record<string, string> = {
  token: '"mock-token-12345"',
  refreshToken: '"mock-refresh-token"'
};

export function setupStorageMock() {
  vi.mock('@/utils/storage', () => ({
    localStg: {
      get: (key: string) => mockStorage[key] || null,
      set: (key: string, value: unknown) => {
        mockStorage[key] = JSON.stringify(value);
      },
      remove: (key: string) => {
        delete mockStorage[key];
      },
      clear: () => {
        Object.keys(mockStorage).forEach(key => delete mockStorage[key]);
      }
    }
  }));
}

// ============================================================
// API Mock
// ============================================================

export const mockLoginResponse = {
  access_token: 'mock-access-token',
  refresh_token: 'mock-refresh-token',
  expires_in: 7200
};

export const mockUserInfoResponse = {
  user: {
    userId: '1001',
    username: 'admin',
    name: '管理员',
    avatar: ''
  },
  roles: ['admin'],
  permissions: ['system:user:list', 'system:user:add']
};

export const mockRoutesResponse = [
  {
    name: 'home',
    path: '/home',
    component: 'view.home',
    meta: { title: '首页' }
  },
  {
    name: 'system_user',
    path: '/system/user',
    component: 'layout.base',
    children: [
      {
        name: 'system_user_list',
        path: '/system/user/list',
        component: 'view.system_user_list',
        meta: { title: '用户管理' }
      }
    ]
  }
];

export function setupApiMock() {
  vi.mock('@/service/api', () => ({
    fetchLogin: vi.fn().mockResolvedValue({
      data: mockLoginResponse,
      error: null
    }),
    fetchGetUserInfo: vi.fn().mockResolvedValue({
      data: mockUserInfoResponse,
      error: null
    }),
    fetchGetRoutes: vi.fn().mockResolvedValue({
      data: mockRoutesResponse,
      error: null
    }),
    fetchLogout: vi.fn().mockResolvedValue({
      data: null,
      error: null
    })
  }));
}

// ============================================================
// SSO Mock
// ============================================================

export const mockSsoUtils = {
  getLoginUser: vi.fn().mockReturnValue(null),
  getCurrentBackend: vi.fn().mockReturnValue('srjeeping')
};

export function setupSsoMock() {
  vi.mock('@/utils/sso', () => ({
    SSO_KEYS: {
      TOKEN: 'sso_token',
      USER: 'sso_user',
      BACKEND: 'sso_backend',
      LOGIN_TYPE: 'login_type',
      LOGIN_APP: 'login_app_id'
    },
    getLoginUser: mockSsoUtils.getLoginUser,
    getCurrentBackend: mockSsoUtils.getCurrentBackend
  }));

  vi.mock('@/utils/ssoApi', () => ({
    ssoLogout: vi.fn().mockResolvedValue(undefined)
  }));
}

// ============================================================
// Router Transform Mock
// ============================================================

export function setupRouterTransformMock() {
  vi.mock('@/router/elegant/transform', () => ({
    getRouteName: vi.fn((path: string) => path.replace(/\//g, '_').replace(/^_/, '')),
    getRoutePath: vi.fn((name: string) => `/${name.replace(/_/g, '/')}`)
  }));
}

// ============================================================
// Router Guard Mock
// ============================================================

export function setupRouterGuardMock() {
  vi.mock('@/router/guard', () => ({
    createRouterGuard: vi.fn()
  }));
}

// ============================================================
// Locale Mock
// ============================================================

export function setupLocaleMock() {
  vi.mock('@/locales', () => ({
    $t: (key: string) => key
  }));
}

// ============================================================
// Setup All Mocks
// ============================================================

export function setupAllMocks() {
  setupVueRouterMock();
  setupAuthStoreMock();
  setupRouteStoreMock();
  setupStorageMock();
  setupApiMock();
  setupSsoMock();
  setupRouterTransformMock();
  setupRouterGuardMock();
  setupLocaleMock();
}
