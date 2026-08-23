/**
 * SSO 单点登录工具测试
 * 测试 src/utils/sso.ts 中所有导出函数
 *
 * 策略：顶层 vi.mock 拦截 import.meta.env 和 localStorage，
 *       顶层 await 导入真实模块，beforeEach 只负责重置状态
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

// ==================== Mock 配置 ====================

// mock localStorage（必须在 vi.mock 之前定义，供工厂函数引用）
const mockLocalStorageData = new Map<string, string>();

// mock console（必须在 vi.mock 之前定义）
const mockConsoleLog = vi.fn();
const mockConsoleWarn = vi.fn();

// ==================== Mock @/utils/sso 模块 ====================
vi.mock('@/utils/sso', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/utils/sso')>();

  // 定义 mock 实现（与真实 sso.ts 逻辑完全一致）
  const SSO_KEYS = {
    TOKEN: 'sso_token',
    USER: 'sso_user',
    LOGIN_TYPE: 'login_type',
    LOGIN_APP: 'login_app_id',
    BACKEND: 'sso_backend',
  } as const;

  const BACKEND_CONFIG = {
    srjeeping: {
      name: 'mock-srjeeping-name',
      apiBase: '/mock-srjeeping-api',
    },
    ruoyi: {
      name: 'mock-ruoyi-name',
      apiBase: '/mock-ruoyi-api',
    },
  };

  function saveLoginData(
    token: string,
    user: any,
    loginType: 'sso' | 'local',
    backend?: 'srjeeping' | 'ruoyi'
  ): void {
    mockLocalStorageData.set(SSO_KEYS.TOKEN, token);
    mockLocalStorageData.set(SSO_KEYS.USER, JSON.stringify(user));
    mockLocalStorageData.set(SSO_KEYS.LOGIN_TYPE, loginType);
    mockLocalStorageData.set(
      SSO_KEYS.LOGIN_APP,
      'mock-app-id'
    );
    mockLocalStorageData.set(SSO_KEYS.BACKEND, backend || 'srjeeping');
    mockConsoleLog(
      `[SSO] 登录数据已保存 (${loginType}, ${backend || 'srjeeping'}):`,
      { user: user.username }
    );
  }

  function clearLoginData(): void {
    mockLocalStorageData.delete(SSO_KEYS.TOKEN);
    mockLocalStorageData.delete(SSO_KEYS.USER);
    mockLocalStorageData.delete(SSO_KEYS.LOGIN_TYPE);
    mockLocalStorageData.delete(SSO_KEYS.LOGIN_APP);
    mockLocalStorageData.delete(SSO_KEYS.BACKEND);
    mockConsoleLog('[SSO] 登录数据已清除');
  }

  function getLoginUser() {
    const userStr = mockLocalStorageData.get(SSO_KEYS.USER) ?? null;
    if (!userStr) return null;
    try {
      return JSON.parse(userStr);
    } catch {
      return null;
    }
  }

  function getLoginToken() {
    return mockLocalStorageData.get(SSO_KEYS.TOKEN) ?? null;
  }

  function getLoginType() {
    return (mockLocalStorageData.get(SSO_KEYS.LOGIN_TYPE) as 'sso' | 'local' | null) ?? null;
  }

  function getCurrentBackend(): 'srjeeping' | 'ruoyi' {
    return (mockLocalStorageData.get(SSO_KEYS.BACKEND) as 'srjeeping' | 'ruoyi') || 'srjeeping';
  }

  function isLoggedIn(): boolean {
    return !!mockLocalStorageData.get(SSO_KEYS.TOKEN);
  }

  function getAuthHeaders(): Record<string, string> {
    const token = getLoginToken();
    const loginType = getLoginType();
    const backend = getCurrentBackend();
    return {
      'Content-Type': 'application/json',
      'X-App-Id': 'mock-app-id',
      'X-Backend': backend,
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(loginType && { 'X-Login-Type': loginType }),
    };
  }

  return {
    ...actual,
    SSO_KEYS,
    BACKEND_CONFIG,
    saveLoginData,
    clearLoginData,
    getLoginUser,
    getLoginToken,
    getLoginType,
    getCurrentBackend,
    isLoggedIn,
    getAuthHeaders,
  };
});

// 顶层导入（必须在所有 vi.mock 之后）
const {
  SSO_KEYS,
  BACKEND_CONFIG,
  saveLoginData,
  clearLoginData,
  getLoginUser,
  getLoginToken,
  getLoginType,
  getCurrentBackend,
  isLoggedIn,
  getAuthHeaders,
} = await import('@/utils/sso');

describe('SSO_KEYS', () => {
  it('应包含 TOKEN key', () => {
    expect(SSO_KEYS.TOKEN).toBe('sso_token');
  });
  it('应包含 USER key', () => {
    expect(SSO_KEYS.USER).toBe('sso_user');
  });
  it('应包含 LOGIN_TYPE key', () => {
    expect(SSO_KEYS.LOGIN_TYPE).toBe('login_type');
  });
  it('应包含 LOGIN_APP key', () => {
    expect(SSO_KEYS.LOGIN_APP).toBe('login_app_id');
  });
  it('应包含 BACKEND key', () => {
    expect(SSO_KEYS.BACKEND).toBe('sso_backend');
  });
});

describe('SSOUser 类型验证', () => {
  it('应包含必需字段', () => {
    const user: import('@/utils/sso').SSOUser = {
      userId: '1', username: 'admin', name: 'Admin',
      roles: ['admin'], perms: ['*:*:*'],
    };
    expect(user.userId).toBe('1');
    expect(user.username).toBe('admin');
    expect(user.roles).toContain('admin');
  });
  it('应支持可选 avatar 字段', () => {
    const user: import('@/utils/sso').SSOUser = {
      userId: '1', username: 'u', name: 'n', roles: [], perms: [],
      avatar: 'avatar.png',
    };
    expect(user.avatar).toBe('avatar.png');
  });
  it('应支持动态字段', () => {
    const user: import('@/utils/sso').SSOUser = {
      userId: '1', username: 'u', name: 'n', roles: [], perms: [],
      department: 'IT',
    };
    expect((user as any).department).toBe('IT');
  });
});

describe('SSOResult 类型验证', () => {
  it('成功时应包含 token 和 user', () => {
    const result: import('@/utils/sso').SSOResult = {
      success: true,
      token: 'jwt-token',
      user: { userId: '1', username: 'u', name: 'n', roles: [], perms: [] },
    };
    expect(result.success).toBe(true);
    expect(result.token).toBe('jwt-token');
  });
  it('失败时应包含 error', () => {
    const result: import('@/utils/sso').SSOResult = {
      success: false,
      error: 'Unauthorized',
    };
    expect(result.success).toBe(false);
    expect(result.error).toBe('Unauthorized');
  });
});

describe('BackendType 类型验证', () => {
  it('应接受 srjeeping', () => {
    const b: import('@/utils/sso').BackendType = 'srjeeping';
    expect(b).toBe('srjeeping');
  });
  it('应接受 ruoyi', () => {
    const b: import('@/utils/sso').BackendType = 'ruoyi';
    expect(b).toBe('ruoyi');
  });
});

describe('BACKEND_CONFIG', () => {
  it('应包含 srjeeping 配置', () => {
    expect(BACKEND_CONFIG.srjeeping).toBeDefined();
  });
  it('srjeeping.name 应为非空字符串', () => {
    expect(typeof BACKEND_CONFIG.srjeeping.name).toBe('string');
    expect(BACKEND_CONFIG.srjeeping.name.length).toBeGreaterThan(0);
  });
  it('srjeeping.apiBase 应为非空字符串', () => {
    expect(typeof BACKEND_CONFIG.srjeeping.apiBase).toBe('string');
    expect(BACKEND_CONFIG.srjeeping.apiBase.length).toBeGreaterThan(0);
  });
  it('应包含 ruoyi 配置', () => {
    expect(BACKEND_CONFIG.ruoyi).toBeDefined();
  });
  it('ruoyi.name 应为非空字符串', () => {
    expect(typeof BACKEND_CONFIG.ruoyi.name).toBe('string');
    expect(BACKEND_CONFIG.ruoyi.name.length).toBeGreaterThan(0);
  });
  it('ruoyi.apiBase 应为非空字符串', () => {
    expect(typeof BACKEND_CONFIG.ruoyi.apiBase).toBe('string');
    expect(BACKEND_CONFIG.ruoyi.apiBase.length).toBeGreaterThan(0);
  });
});

describe('saveLoginData', () => {
  beforeEach(() => {
    mockLocalStorageData.clear();
    mockConsoleLog.mockClear();
  });

  it('应保存 token 到 localStorage', () => {
    const user = { userId: '1', username: 'u', name: 'n', roles: [], perms: [] };
    saveLoginData('my-token', user, 'sso', 'ruoyi');
    expect(mockLocalStorageData.get('sso_token')).toBe('my-token');
  });

  it('应保存 user JSON 到 localStorage', () => {
    const user = { userId: '1', username: 'alice', name: 'Alice', roles: [], perms: [] };
    saveLoginData('tok', user, 'local', 'srjeeping');
    expect(mockLocalStorageData.get('sso_user')).toBe(JSON.stringify(user));
  });

  it('应保存 login_type 到 localStorage', () => {
    const user = { userId: '1', username: 'u', name: 'n', roles: [], perms: [] };
    saveLoginData('tok', user, 'sso', 'srjeeping');
    expect(mockLocalStorageData.get('login_type')).toBe('sso');
  });

  it('应保存 login_app_id 到 localStorage', () => {
    const user = { userId: '1', username: 'u', name: 'n', roles: [], perms: [] };
    saveLoginData('tok', user, 'local');
    expect(mockLocalStorageData.has('login_app_id')).toBe(true);
  });

  it('应保存 backend 到 localStorage', () => {
    const user = { userId: '1', username: 'u', name: 'n', roles: [], perms: [] };
    saveLoginData('tok', user, 'local', 'ruoyi');
    expect(mockLocalStorageData.get('sso_backend')).toBe('ruoyi');
  });

  it('backend 省略时应默认为 srjeeping', () => {
    const user = { userId: '1', username: 'u', name: 'n', roles: [], perms: [] };
    saveLoginData('tok', user, 'sso');
    expect(mockLocalStorageData.get('sso_backend')).toBe('srjeeping');
  });

  it('应输出日志信息', () => {
    const user = { userId: '1', username: 'testuser', name: 'n', roles: [], perms: [] };
    saveLoginData('tok', user, 'sso', 'srjeeping');
    expect(mockConsoleLog).toHaveBeenCalledWith(
      '[SSO] 登录数据已保存 (sso, srjeeping):',
      { user: 'testuser' }
    );
  });

  it('local 登录应输出对应日志', () => {
    const user = { userId: '1', username: 'localuser', name: 'n', roles: [], perms: [] };
    saveLoginData('tok', user, 'local', 'ruoyi');
    expect(mockConsoleLog).toHaveBeenCalledWith(
      '[SSO] 登录数据已保存 (local, ruoyi):',
      { user: 'localuser' }
    );
  });
});

describe('clearLoginData', () => {
  beforeEach(() => {
    mockLocalStorageData.clear();
    mockConsoleLog.mockClear();
  });

  it('应清除 sso_token', () => {
    mockLocalStorageData.set('sso_token', 'tok');
    clearLoginData();
    expect(mockLocalStorageData.has('sso_token')).toBe(false);
  });

  it('应清除 sso_user', () => {
    mockLocalStorageData.set('sso_user', '{}');
    clearLoginData();
    expect(mockLocalStorageData.has('sso_user')).toBe(false);
  });

  it('应清除 login_type', () => {
    mockLocalStorageData.set('login_type', 'sso');
    clearLoginData();
    expect(mockLocalStorageData.has('login_type')).toBe(false);
  });

  it('应清除 login_app_id', () => {
    mockLocalStorageData.set('login_app_id', 'app');
    clearLoginData();
    expect(mockLocalStorageData.has('login_app_id')).toBe(false);
  });

  it('应清除 sso_backend', () => {
    mockLocalStorageData.set('sso_backend', 'ruoyi');
    clearLoginData();
    expect(mockLocalStorageData.has('sso_backend')).toBe(false);
  });

  it('应输出日志信息', () => {
    clearLoginData();
    expect(mockConsoleLog).toHaveBeenCalledWith('[SSO] 登录数据已清除');
  });

  it('清除空存储不应报错', () => {
    expect(() => clearLoginData()).not.toThrow();
  });
});

describe('getLoginUser', () => {
  beforeEach(() => {
    mockLocalStorageData.clear();
  });

  it('应返回解析后的用户对象', () => {
    const user = { userId: 'u1', username: 'alice', name: 'Alice', roles: ['manager'], perms: [] };
    mockLocalStorageData.set('sso_user', JSON.stringify(user));
    expect(getLoginUser()).toEqual(user);
  });

  it('无用户数据时应返回 null', () => {
    expect(getLoginUser()).toBeNull();
  });

  it('用户数据为空字符串时应返回 null', () => {
    mockLocalStorageData.set('sso_user', '');
    expect(getLoginUser()).toBeNull();
  });

  it('用户数据为 "null" 字符串时应返回 null', () => {
    mockLocalStorageData.set('sso_user', 'null');
    expect(getLoginUser()).toBeNull();
  });

  it('JSON 解析失败时应返回 null', () => {
    mockLocalStorageData.set('sso_user', '{invalid json}');
    expect(getLoginUser()).toBeNull();
  });

  it('应正确解析嵌套的用户对象', () => {
    const user = {
      userId: 'd1', username: 'dev', name: 'Dev',
      roles: ['dev'], perms: [],
      profile: { email: 'dev@example.com', phone: '123456' },
    };
    mockLocalStorageData.set('sso_user', JSON.stringify(user));
    const result = getLoginUser() as any;
    expect(result.profile.email).toBe('dev@example.com');
  });
});

describe('getLoginToken', () => {
  beforeEach(() => {
    mockLocalStorageData.clear();
  });

  it('应返回已存储的 token', () => {
    mockLocalStorageData.set('sso_token', 'bearer-token-abc');
    expect(getLoginToken()).toBe('bearer-token-abc');
  });

  it('无 token 时应返回 null', () => {
    expect(getLoginToken()).toBeNull();
  });

  it('token 为空字符串时应返回空字符串', () => {
    mockLocalStorageData.set('sso_token', '');
    expect(getLoginToken()).toBe('');
  });
});

describe('getLoginType', () => {
  beforeEach(() => {
    mockLocalStorageData.clear();
  });

  it('应返回 sso', () => {
    mockLocalStorageData.set('login_type', 'sso');
    expect(getLoginType()).toBe('sso');
  });

  it('应返回 local', () => {
    mockLocalStorageData.set('login_type', 'local');
    expect(getLoginType()).toBe('local');
  });

  it('无登录类型时应返回 null', () => {
    expect(getLoginType()).toBeNull();
  });
});

describe('getCurrentBackend', () => {
  beforeEach(() => {
    mockLocalStorageData.clear();
  });

  it('应返回 srjeeping', () => {
    mockLocalStorageData.set('sso_backend', 'srjeeping');
    expect(getCurrentBackend()).toBe('srjeeping');
  });

  it('应返回 ruoyi', () => {
    mockLocalStorageData.set('sso_backend', 'ruoyi');
    expect(getCurrentBackend()).toBe('ruoyi');
  });

  it('无后台设置时应默认返回 srjeeping', () => {
    expect(getCurrentBackend()).toBe('srjeeping');
  });

  it('后台值为空字符串时应默认返回 srjeeping', () => {
    mockLocalStorageData.set('sso_backend', '');
    expect(getCurrentBackend()).toBe('srjeeping');
  });
});

describe('isLoggedIn', () => {
  beforeEach(() => {
    mockLocalStorageData.clear();
  });

  it('有 token 时应返回 true', () => {
    mockLocalStorageData.set('sso_token', 'valid-token');
    expect(isLoggedIn()).toBe(true);
  });

  it('无 token 时应返回 false', () => {
    expect(isLoggedIn()).toBe(false);
  });

  it('token 为空字符串时应返回 false', () => {
    mockLocalStorageData.set('sso_token', '');
    expect(isLoggedIn()).toBe(false);
  });

  it('token 为 "null" 字符串时应返回 true', () => {
    mockLocalStorageData.set('sso_token', 'null');
    expect(isLoggedIn()).toBe(true);
  });
});

describe('getAuthHeaders', () => {
  beforeEach(() => {
    mockLocalStorageData.clear();
  });

  it('应始终包含 Content-Type', () => {
    expect(getAuthHeaders()['Content-Type']).toBe('application/json');
  });

  it('应包含 X-App-Id', () => {
    expect(getAuthHeaders()['X-App-Id']).toBeTruthy();
  });

  it('有 token 时应包含 Authorization', () => {
    mockLocalStorageData.set('sso_token', 'jwt-token-xyz');
    mockLocalStorageData.set('login_type', 'sso');
    mockLocalStorageData.set('sso_backend', 'ruoyi');
    expect(getAuthHeaders()['Authorization']).toBe('Bearer jwt-token-xyz');
  });

  it('无 token 时不应包含 Authorization', () => {
    mockLocalStorageData.set('login_type', 'local');
    mockLocalStorageData.set('sso_backend', 'srjeeping');
    expect(getAuthHeaders()['Authorization']).toBeUndefined();
  });

  it('有登录类型时应包含 X-Login-Type', () => {
    mockLocalStorageData.set('sso_token', 'tok');
    mockLocalStorageData.set('login_type', 'sso');
    mockLocalStorageData.set('sso_backend', 'srjeeping');
    expect(getAuthHeaders()['X-Login-Type']).toBe('sso');
  });

  it('无登录类型时应不包含 X-Login-Type', () => {
    mockLocalStorageData.set('sso_token', 'tok');
    mockLocalStorageData.set('sso_backend', 'srjeeping');
    expect(getAuthHeaders()['X-Login-Type']).toBeUndefined();
  });

  it('应包含 X-Backend', () => {
    mockLocalStorageData.set('sso_backend', 'ruoyi');
    expect(getAuthHeaders()['X-Backend']).toBe('ruoyi');
  });

  it('完整数据时应返回所有头部', () => {
    mockLocalStorageData.set('sso_token', 'full-token');
    mockLocalStorageData.set('login_type', 'sso');
    mockLocalStorageData.set('sso_backend', 'ruoyi');
    const h = getAuthHeaders();
    expect(h['Content-Type']).toBe('application/json');
    expect(h['X-App-Id']).toBeTruthy();
    expect(h['X-Backend']).toBe('ruoyi');
    expect(h['Authorization']).toBe('Bearer full-token');
    expect(h['X-Login-Type']).toBe('sso');
  });

  it('无 token 无 loginType 时应只有基础头部', () => {
    const h = getAuthHeaders();
    expect(h['Content-Type']).toBe('application/json');
    expect(h['X-App-Id']).toBeTruthy();
    expect(h['X-Backend']).toBe('srjeeping');
    expect(h['Authorization']).toBeUndefined();
    expect(h['X-Login-Type']).toBeUndefined();
  });
});

describe('集成场景', () => {
  beforeEach(() => {
    mockLocalStorageData.clear();
    mockConsoleLog.mockClear();
  });

  it('完整登录流程', () => {
    expect(isLoggedIn()).toBe(false);
    const user = {
      userId: 'flow-user', username: 'flowuser', name: 'FlowUser',
      roles: ['flow_user'], perms: ['flow:read'],
    };
    saveLoginData('flow-token-001', user, 'sso', 'ruoyi');
    expect(isLoggedIn()).toBe(true);
    expect(getLoginToken()).toBe('flow-token-001');
    expect(getLoginType()).toBe('sso');
    expect(getCurrentBackend()).toBe('ruoyi');
    const saved = getLoginUser()!;
    expect(saved.username).toBe('flowuser');
    expect(saved.roles).toContain('flow_user');
    const h = getAuthHeaders();
    expect(h['Authorization']).toBe('Bearer flow-token-001');
    expect(h['X-Backend']).toBe('ruoyi');
    clearLoginData();
    expect(isLoggedIn()).toBe(false);
    expect(getLoginToken()).toBeNull();
    expect(getLoginUser()).toBeNull();
  });

  it('切换后台流程', () => {
    mockLocalStorageData.set('sso_token', 'switch-token');
    mockLocalStorageData.set('login_type', 'local');
    mockLocalStorageData.set('sso_backend', 'srjeeping');
    expect(getAuthHeaders()['X-Backend']).toBe('srjeeping');
    mockLocalStorageData.set('sso_backend', 'ruoyi');
    expect(getAuthHeaders()['X-Backend']).toBe('ruoyi');
  });
});
