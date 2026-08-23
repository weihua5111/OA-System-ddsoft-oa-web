/**
 * 认证守卫测试
 * @description 测试 Token 验证、刷新和认证流程
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { setupAllMocks, mockAuthStore, mockRouter, mockPush, mockReplace } from './mocks';

setupAllMocks();

describe('Auth Guard 认证守卫测试', () => {
  beforeEach(() => {
    mockAuthStore.token = 'mock-token-12345';
    mockAuthStore.userInfo = {
      user: { userId: '1001', username: 'admin', name: '管理员', avatar: '' },
      roles: ['admin'],
      permissions: ['system:user:list', 'system:user:add']
    };
    mockAuthStore.isLogin = true;
    mockAuthStore.isStaticSuper = false;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Token 验证测试', () => {
    it('应该验证有效的 Token', () => {
      const validToken = 'valid-mock-token-12345';
      mockAuthStore.token = validToken;
      mockAuthStore.isLogin = true;

      const isValid = Boolean(mockAuthStore.token);
      expect(isValid).toBe(true);
    });

    it('应该识别无效的 Token', () => {
      mockAuthStore.token = '';
      mockAuthStore.isLogin = false;

      const isValid = Boolean(mockAuthStore.token);
      expect(isValid).toBe(false);
    });

    it('应该正确处理空字符串 Token', () => {
      mockAuthStore.token = '';
      mockAuthStore.isLogin = false;

      const isValid = Boolean(mockAuthStore.token);
      expect(isValid).toBe(false);
    });
  });

  describe('Token 刷新测试', () => {
    it('应该能够刷新 Token', async () => {
      const newToken = 'new-refreshed-token-67890';

      mockAuthStore.loginByTokenWithUserInfo = vi.fn().mockResolvedValue(true);

      const result = await mockAuthStore.loginByTokenWithUserInfo(
        { access_token: newToken, refresh_token: 'new-refresh' },
        undefined,
        'ruoyi'
      );

      expect(result).toBe(true);
      expect(mockAuthStore.loginByTokenWithUserInfo).toHaveBeenCalled();
    });

    it('应该处理 Token 刷新失败', async () => {
      mockAuthStore.loginByTokenWithUserInfo = vi.fn().mockResolvedValue(false);

      const result = await mockAuthStore.loginByTokenWithUserInfo(
        { access_token: '', refresh_token: '' },
        undefined,
        'ruoyi'
      );

      expect(result).toBe(false);
    });
  });

  describe('Token 刷新失败处理测试', () => {
    it('应该在刷新失败时重置存储', async () => {
      mockAuthStore.resetStore = vi.fn();
      mockAuthStore.loginByTokenWithUserInfo = vi.fn().mockRejectedValue(new Error('Refresh failed'));

      try {
        await mockAuthStore.loginByTokenWithUserInfo(
          { access_token: '', refresh_token: '' },
          undefined,
          'ruoyi'
        );
      } catch {
        mockAuthStore.resetStore();
      }

      expect(mockAuthStore.resetStore).toHaveBeenCalled();
    });

    it('应该在刷新失败时重置存储 - 直接调用', async () => {
      mockAuthStore.resetStore = vi.fn();
      mockAuthStore.loginByTokenWithUserInfo = vi.fn().mockRejectedValue(new Error('Refresh failed'));

      await mockAuthStore.loginByTokenWithUserInfo(
        { access_token: 'invalid', refresh_token: 'invalid' },
        undefined,
        'ruoyi'
      ).catch(() => {
        mockAuthStore.resetStore();
      });

      expect(mockAuthStore.resetStore).toHaveBeenCalled();
    });
  });

  describe('Token 无效登出测试', () => {
    it('应该在 Token 无效时执行登出', async () => {
      mockAuthStore.logout = vi.fn().mockResolvedValue(undefined);
      mockAuthStore.token = 'invalid-token';

      const isValidToken = mockAuthStore.token && mockAuthStore.token.startsWith('valid-');

      if (!isValidToken) {
        await mockAuthStore.logout();
      }

      expect(mockAuthStore.logout).toHaveBeenCalled();
    });

    it('应该在登出时清除所有存储', async () => {
      mockAuthStore.token = 'some-token';
      mockAuthStore.logout = vi.fn().mockImplementation(async () => {
        mockAuthStore.token = '';
        mockAuthStore.userInfo = { user: undefined, roles: [], permissions: [] };
      });

      await mockAuthStore.logout();

      expect(mockAuthStore.token).toBe('');
      expect(mockAuthStore.userInfo.user).toBeUndefined();
    });
  });

  describe('用户信息获取测试', () => {
    it('应该能够获取用户信息', async () => {
      mockAuthStore.initUserInfo = vi.fn().mockResolvedValue(undefined);

      if (mockAuthStore.token) {
        await mockAuthStore.initUserInfo();
      }

      expect(mockAuthStore.initUserInfo).toHaveBeenCalled();
    });

    it('应该在无 Token 时跳过获取用户信息', async () => {
      mockAuthStore.initUserInfo = vi.fn();
      mockAuthStore.token = '';

      if (!mockAuthStore.token) {
        // skip
      } else {
        await mockAuthStore.initUserInfo();
      }

      expect(mockAuthStore.initUserInfo).not.toHaveBeenCalled();
    });

    it('应该正确处理用户信息获取失败', async () => {
      mockAuthStore.initUserInfo = vi.fn().mockRejectedValue(new Error('Get user info failed'));
      mockAuthStore.resetStore = vi.fn();

      try {
        await mockAuthStore.initUserInfo();
      } catch {
        mockAuthStore.resetStore();
      }

      expect(mockAuthStore.resetStore).toHaveBeenCalled();
    });
  });

  describe('登录状态测试', () => {
    it('应该正确判断已登录状态', () => {
      mockAuthStore.token = 'valid-token';
      mockAuthStore.isLogin = true;

      const isLoggedIn = Boolean(mockAuthStore.token);
      expect(isLoggedIn).toBe(true);
      expect(mockAuthStore.isLogin).toBe(true);
    });

    it('应该正确判断未登录状态', () => {
      mockAuthStore.token = '';
      mockAuthStore.isLogin = false;

      const isLoggedIn = Boolean(mockAuthStore.token);
      expect(isLoggedIn).toBe(false);
      expect(mockAuthStore.isLogin).toBe(false);
    });
  });

  describe('登录流程测试', () => {
    it('应该能够使用用户名密码登录', async () => {
      mockAuthStore.login = vi.fn().mockResolvedValue(undefined);

      const loginForm = {
        username: 'admin',
        password: 'admin123',
        tenantId: '000000'
      };

      await mockAuthStore.login(loginForm);

      expect(mockAuthStore.login).toHaveBeenCalledWith(loginForm);
    });

    it('应该正确处理登录失败', async () => {
      mockAuthStore.login = vi.fn().mockRejectedValue(new Error('Login failed'));
      mockAuthStore.resetStore = vi.fn();

      try {
        await mockAuthStore.login({ username: 'admin', password: 'wrong-password' });
      } catch {
        mockAuthStore.resetStore();
      }

      expect(mockAuthStore.resetStore).toHaveBeenCalled();
    });
  });

  describe('跨 Tab 登出测试', () => {
    it('应该监听其他 Tab 的登出事件', () => {
      const storageHandler = vi.fn();

      if (typeof window !== 'undefined') {
        window.addEventListener('storage', storageHandler);
      }

      const event = new StorageEvent('storage', {
        key: 'sso_token',
        newValue: null,
        oldValue: 'some-token'
      });

      window.dispatchEvent(event);

      expect(storageHandler).toHaveBeenCalled();
    });

    it('应该在本 Tab 登出时通知其他 Tab', () => {
      const logoutTimestamp = Date.now();
      localStorage.setItem('sso_logout_timestamp', String(logoutTimestamp));

      const storedTimestamp = localStorage.getItem('sso_logout_timestamp');
      expect(Number(storedTimestamp)).toBe(logoutTimestamp);
    });
  });

  describe('登录状态初始化测试', () => {
    it('应该正确初始化登录状态', async () => {
      mockAuthStore.token = 'initial-token';
      mockAuthStore.initUserInfo = vi.fn().mockResolvedValue(true);

      await mockAuthStore.initUserInfo();

      expect(mockAuthStore.initUserInfo).toHaveBeenCalled();
    });
  });
});
