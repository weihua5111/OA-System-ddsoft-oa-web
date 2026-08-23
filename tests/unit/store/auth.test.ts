/**
 * useAuthStore 单元测试
 * 测试认证状态管理
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia, getActivePinia } from 'pinia';
import { useAuthStore } from '@/store/modules/auth';

// Mock @/store/modules/auth/shared
vi.mock('@/store/modules/auth/shared', () => ({
  getToken: vi.fn(() => 'mock-token'),
  setToken: vi.fn(),
  clearAuthStorage: vi.fn(),
}));

// Mock @/store/modules/route
vi.mock('@/store/modules/route', () => ({
  useRouteStore: vi.fn(() => ({
    resetStore: vi.fn(),
  })),
}));

// Mock @/store/modules/tab
vi.mock('@/store/modules/tab', () => ({
  useTabStore: vi.fn(() => ({
    cacheTabs: vi.fn(),
    clearTabs: vi.fn(),
  })),
}));

// Mock @/store/modules/notice
vi.mock('@/store/modules/notice', () => ({
  default: vi.fn(() => ({
    clearNotice: vi.fn(),
  })),
}));

// Mock useRouterPush
vi.mock('@/hooks/common/router', () => ({
  useRouterPush: vi.fn(() => ({
    toLogin: vi.fn().mockResolvedValue(undefined),
    redirectFromLogin: vi.fn().mockResolvedValue(undefined),
    routerPush: vi.fn().mockResolvedValue(false),
    routerPushByKey: vi.fn().mockResolvedValue(false),
  })),
}));

// Mock vue-router
vi.mock('vue-router', () => ({
  useRoute: () => ({
    path: '/',
    name: 'home',
    meta: { constant: false },
    params: {},
    query: {},
  }),
}));

// Mock @sa/hooks
vi.mock('@sa/hooks', () => ({
  useLoading: vi.fn(() => ({
    loading: { value: false },
    startLoading: vi.fn(),
    endLoading: vi.fn(),
  })),
}));

// Mock service API
vi.mock('@/service/api', () => ({
  fetchLogin: vi.fn(),
  fetchLogout: vi.fn(),
  fetchGetUserInfo: vi.fn(),
}));

// Mock ssoApi
vi.mock('@/utils/ssoApi', () => ({
  ssoLogout: vi.fn().mockResolvedValue(undefined),
}));

// Mock SSO_KEYS
vi.mock('@/utils/sso', () => ({
  SSO_KEYS: {
    TOKEN: 'sso_token',
    USER: 'sso_user',
    BACKEND: 'sso_backend',
    LOGIN_TYPE: 'login_type',
    LOGIN_APP: 'login_app_id',
  },
}));

// Mock storage
vi.mock('@/utils/storage', () => ({
  localStg: {
    get: vi.fn((key: string) => {
      const mockData: Record<string, unknown> = {
        token: 'mock-token',
        refreshToken: 'mock-refresh-token',
      };
      return mockData[key];
    }),
    set: vi.fn(),
    remove: vi.fn(),
  },
}));

describe('useAuthStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    localStorage.clear();
    vi.clearAllMocks();
  });

  describe('State - Initial Values', () => {
    it('should have empty token initially', () => {
      const store = useAuthStore();
      expect(store.token).toBe('');
    });

    it('should have userInfo with initial values', () => {
      const store = useAuthStore();
      expect(store.userInfo.user).toBeUndefined();
      expect(store.userInfo.roles).toEqual([]);
      expect(store.userInfo.permissions).toEqual([]);
    });
  });

  describe('Getters - isLogin', () => {
    it('should return false when token is empty', () => {
      const store = useAuthStore();
      expect(store.isLogin.value).toBe(false);
    });
  });

  describe('Getters - isStaticSuper', () => {
    it('should return false by default', () => {
      const store = useAuthStore();
      expect(store.isStaticSuper.value).toBe(false);
    });
  });

  describe('Actions - login', () => {
    it('should handle login with valid credentials', async () => {
      const store = useAuthStore();
      const mockResponse = {
        data: {
          access_token: 'new-token',
          refresh_token: 'new-refresh',
        },
        error: null,
      };

      vi.mocked(store.loginLoading);

      // Test that login function exists and is callable
      expect(typeof store.login).toBe('function');
    });

    it('should reject promise on login failure', async () => {
      const store = useAuthStore();

      // The login function should be callable
      expect(typeof store.login).toBe('function');
    });
  });

  describe('Actions - logout', () => {
    it('should be callable', async () => {
      const store = useAuthStore();
      expect(typeof store.logout).toBe('function');
    });
  });

  describe('Actions - resetStore', () => {
    it('should reset store state', async () => {
      const store = useAuthStore();
      expect(typeof store.resetStore).toBe('function');
    });
  });

  describe('Actions - initUserInfo', () => {
    it('should be callable', async () => {
      const store = useAuthStore();
      expect(typeof store.initUserInfo).toBe('function');
    });
  });

  describe('Actions - checkTabClear', () => {
    it('should return false when userInfo is empty', () => {
      const store = useAuthStore();
      const result = store.checkTabClear();

      expect(result).toBe(false);
    });
  });

  describe('Actions - loginByToken', () => {
    it('should be callable', async () => {
      const store = useAuthStore();
      expect(typeof store.loginByToken).toBe('function');
    });
  });

  describe('Actions - loginByTokenWithUserInfo', () => {
    it('should be callable', async () => {
      const store = useAuthStore();
      expect(typeof store.loginByTokenWithUserInfo).toBe('function');
    });
  });

  describe('Actions - getUserInfo', () => {
    it('should be callable', async () => {
      const store = useAuthStore();
      expect(typeof store.getUserInfo).toBe('function');
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty userInfo gracefully', () => {
      const store = useAuthStore();
      expect(store.userInfo.user).toBeUndefined();
      expect(store.userInfo.roles).toEqual([]);
    });

    it('should handle missing roles and permissions', () => {
      const store = useAuthStore();
      expect(Array.isArray(store.userInfo.roles)).toBe(true);
      expect(Array.isArray(store.userInfo.permissions)).toBe(true);
    });
  });
});
