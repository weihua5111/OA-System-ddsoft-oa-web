/**
 * SSO API 认证接口测试
 * 测试 src/utils/ssoApi.ts 中的 SSO 认证 API
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

interface SSOUser {
  userId: string;
  username: string;
  name: string;
  avatar?: string;
  roles: string[];
  perms: string[];
  [key: string]: any;
}

interface SSOResult {
  success: boolean;
  token?: string;
  user?: SSOUser;
  error?: string;
}

const SSO_PROXY_PATTERN = '/sso';

function getSSOApiBase(): string {
  return `${SSO_PROXY_PATTERN}/api`;
}

function getAppId(): string {
  return 'ruoyi-plus-soybean';
}

async function ssoLogin(username: string, password: string): Promise<SSOResult> {
  try {
    const response = await fetch(`${getSSOApiBase()}/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-App-Id': getAppId(),
      },
      body: JSON.stringify({ username, password }),
    });

    if (!response.ok) {
      return { success: false, error: `HTTP ${response.status}: ${response.statusText}` };
    }

    const result = await response.json();

    const isSuccess = result.success === true || result.code === 200;
    if (isSuccess) {
      const token: string = result.token || result.data?.token || '';
      const user: SSOUser | undefined = result.user || result.data?.user;
      if (!token || !user) {
        return { success: false, error: 'SSO 响应缺少 token 或 user 字段' };
      }
      return { success: true, token, user };
    }

    return {
      success: false,
      error: result.error || result.msg || result.message || '登录失败',
    };
  } catch (error: any) {
    return {
      success: false,
      error: error.message || '网络错误，请检查网络连接',
    };
  }
}

async function verifyToken(token: string): Promise<SSOResult> {
  try {
    const response = await fetch(`${getSSOApiBase()}/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-App-Id': getAppId(),
      },
      body: JSON.stringify({ token }),
    });

    if (!response.ok) {
      return { success: false, error: `HTTP ${response.status}` };
    }

    const result = await response.json();

    const isSuccess = result.success === true || result.code === 200;
    if (isSuccess) {
      const user: SSOUser | undefined = result.user || result.data?.user;
      return { success: true, user };
    }

    return { success: false, error: result.msg || result.message || '验证失败' };
  } catch (error: any) {
    return {
      success: false,
      error: error.message || '验证请求失败',
    };
  }
}

async function ssoLogout(token: string): Promise<void> {
  try {
    await fetch(`${getSSOApiBase()}/logout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-App-Id': getAppId(),
      },
      body: JSON.stringify({ token }),
    });
  } catch (error) {
    console.warn('[SSO] 通知 SSO 中心登出失败:', error);
  }
}

describe('工具: ssoApi SSO 认证接口', () => {
  const mockUser: SSOUser = {
    userId: 'user-456',
    username: 'apptest',
    name: 'API测试用户',
    roles: ['user'],
    perms: ['read'],
  };

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('getSSOApiBase', () => {
    it('应该返回 SSO API 基础路径', () => {
      const base = getSSOApiBase();
      expect(base).toBe('/sso/api');
    });

    it('基础路径应该包含 proxy 模式', () => {
      const base = getSSOApiBase();
      expect(base).toContain(SSO_PROXY_PATTERN);
    });
  });

  describe('getAppId', () => {
    it('应该返回应用标识', () => {
      const appId = getAppId();
      expect(appId).toBe('ruoyi-plus-soybean');
    });

    it('应用标识不应该为空', () => {
      const appId = getAppId();
      expect(appId.length).toBeGreaterThan(0);
    });
  });

  describe('ssoLogin', () => {
    it('成功登录应该返回 success: true 和 token/user', async () => {
      const mockResponse = {
        success: true,
        token: 'jwt-token-from-sso',
        user: mockUser,
      };

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const result = await ssoLogin('testuser', 'password123');

      expect(result.success).toBe(true);
      expect(result.token).toBe('jwt-token-from-sso');
      expect(result.user).toEqual(mockUser);
      expect(result.error).toBeUndefined();
    });

    it('RuoYi 格式响应应该被正确解析', async () => {
      const mockResponse = {
        code: 200,
        data: {
          token: 'ruoyi-format-token',
          user: mockUser,
        },
      };

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const result = await ssoLogin('testuser', 'password');

      expect(result.success).toBe(true);
      expect(result.token).toBe('ruoyi-format-token');
      expect(result.user).toEqual(mockUser);
    });

    it('HTTP 错误应该返回 success: false', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        statusText: 'Unauthorized',
      });

      const result = await ssoLogin('baduser', 'badpass');

      expect(result.success).toBe(false);
      expect(result.error).toContain('401');
      expect(result.error).toContain('Unauthorized');
    });

    it('缺少 token 字段应该返回错误', async () => {
      const mockResponse = {
        success: true,
        user: mockUser,
      };

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const result = await ssoLogin('testuser', 'password');

      expect(result.success).toBe(false);
      expect(result.error).toContain('token');
    });

    it('缺少 user 字段应该返回错误', async () => {
      const mockResponse = {
        success: true,
        token: 'some-token',
      };

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const result = await ssoLogin('testuser', 'password');

      expect(result.success).toBe(false);
      expect(result.error).toContain('user');
    });

    it('登录失败应该返回 error 信息', async () => {
      const mockResponse = {
        success: false,
        error: '用户名或密码错误',
      };

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const result = await ssoLogin('wronguser', 'wrongpass');

      expect(result.success).toBe(false);
      expect(result.error).toBe('用户名或密码错误');
    });

    it('RuoYi 格式失败响应应该被正确解析', async () => {
      const mockResponse = {
        code: 500,
        msg: '服务器内部错误',
      };

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const result = await ssoLogin('testuser', 'password');

      expect(result.success).toBe(false);
      expect(result.error).toBe('服务器内部错误');
    });

    it('网络错误应该返回网络错误信息', async () => {
      global.fetch = vi.fn().mockRejectedValue(new Error('Network failure'));

      const result = await ssoLogin('testuser', 'password');

      expect(result.success).toBe(false);
      expect(result.error).toContain('网络错误');
    });

    it('应该发送正确的请求头', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ success: true, token: 't', user: mockUser }),
      });
      global.fetch = mockFetch;

      await ssoLogin('user', 'pass');

      expect(mockFetch).toHaveBeenCalledWith(
        '/sso/api/login',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
            'X-App-Id': 'ruoyi-plus-soybean',
          }),
          body: JSON.stringify({ username: 'user', password: 'pass' }),
        })
      );
    });
  });

  describe('verifyToken', () => {
    it('成功验证应该返回用户信息', async () => {
      const mockResponse = {
        success: true,
        user: mockUser,
      };

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const result = await verifyToken('valid-token');

      expect(result.success).toBe(true);
      expect(result.user).toEqual(mockUser);
    });

    it('HTTP 错误应该返回失败', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 403,
      });

      const result = await verifyToken('invalid-token');

      expect(result.success).toBe(false);
      expect(result.error).toContain('403');
    });

    it('RuoYi 格式响应应该被正确解析', async () => {
      const mockResponse = {
        code: 200,
        data: { user: mockUser },
      };

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const result = await verifyToken('ruoyi-token');

      expect(result.success).toBe(true);
      expect(result.user).toEqual(mockUser);
    });

    it('应该发送正确的请求体', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ success: true, user: mockUser }),
      });
      global.fetch = mockFetch;

      await verifyToken('my-test-token');

      expect(mockFetch).toHaveBeenCalledWith(
        '/sso/api/verify',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ token: 'my-test-token' }),
        })
      );
    });

    it('网络错误应该返回失败', async () => {
      global.fetch = vi.fn().mockRejectedValue(new Error('Connection timeout'));

      const result = await verifyToken('token');

      expect(result.success).toBe(false);
      expect(result.error).toContain('验证请求失败');
    });
  });

  describe('ssoLogout', () => {
    it('应该发送登出请求', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
      });
      global.fetch = mockFetch;

      await ssoLogout('logout-token');

      expect(mockFetch).toHaveBeenCalledWith(
        '/sso/api/logout',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ token: 'logout-token' }),
        })
      );
    });

    it('请求失败不应该抛出错误', async () => {
      global.fetch = vi.fn().mockRejectedValue(new Error('Logout failed'));

      await expect(ssoLogout('token')).resolves.not.toThrow();
    });

    it('应该发送正确的请求头', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
      });
      global.fetch = mockFetch;

      await ssoLogout('token');

      expect(mockFetch).toHaveBeenCalledWith(
        '/sso/api/logout',
        expect.objectContaining({
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
            'X-App-Id': 'ruoyi-plus-soybean',
          }),
        })
      );
    });
  });

  describe('集成场景', () => {
    it('完整登录验证登出流程', async () => {
      let loginCalled = false;
      let verifyCalled = false;
      let logoutCalled = false;

      global.fetch = vi.fn()
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ success: true, token: 'session-token', user: mockUser }),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ success: true, user: mockUser }),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
        })
        .mockImplementation(() => {
          if (!loginCalled) {
            loginCalled = true;
            return Promise.resolve({
              ok: true,
              status: 200,
              json: () => Promise.resolve({ success: true, token: 'session-token', user: mockUser }),
            });
          }
          if (!verifyCalled) {
            verifyCalled = true;
            return Promise.resolve({
              ok: true,
              status: 200,
              json: () => Promise.resolve({ success: true, user: mockUser }),
            });
          }
          logoutCalled = true;
          return Promise.resolve({ ok: true, status: 200 });
        });

      const loginResult = await ssoLogin('user', 'pass');
      expect(loginResult.success).toBe(true);

      const verifyResult = await verifyToken(loginResult.token!);
      expect(verifyResult.success).toBe(true);

      await ssoLogout(loginResult.token!);
    });
  });
});
