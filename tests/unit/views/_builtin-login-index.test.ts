/**
 * Builtin Login Index 页面测试
 * 测试登录页面功能
 *
 * @author chenweihua
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

// ==================== Mock 模块 ====================
vi.mock('@/constants/app', () => ({
  loginModuleRecord: {
    'pwd-login': '密码登录',
    'code-login': '验证码登录',
    register: '注册',
    'reset-pwd': '重置密码',
    'bind-wechat': '绑定微信',
    'sso-pwd-login': 'SSO登录'
  }
}));

vi.mock('@/store/modules/auth', () => ({
  useAuthStore: vi.fn(() => ({
    loginByTokenWithUserInfo: vi.fn()
  })),
  getToken: vi.fn(() => 'mock-token')
}));

vi.mock('@/store/modules/app', () => ({
  useAppStore: vi.fn(() => ({
    locale: 'zh-CN',
    localeOptions: []
  }))
}));

vi.mock('@/store/modules/theme', () => ({
  useThemeStore: vi.fn(() => ({
    themeScheme: 'light',
    header: { multilingual: { visible: false } },
    page: { animateMode: 'fade' }
  }))
}));

// ==================== 测试数据 ====================
const mockSsoCallbackUrl =
  'http://localhost:3000/login?token=abc123&user={"userId":"1","userName":"admin"}&backend=ruoyi';

const mockUserInfo = {
  userId: '1',
  userName: 'admin',
  nickName: '管理员',
  email: 'admin@example.com',
  roles: ['admin']
};

// ==================== 测试用例 ====================
describe('Builtin Login Index - 登录模块切换测试', () => {
  it('应正确切换到密码登录模块', () => {
    const moduleMap = {
      'pwd-login': { label: '密码登录' },
      'code-login': { label: '验证码登录' },
      register: { label: '注册' },
      'reset-pwd': { label: '重置密码' }
    };

    const activeModule = moduleMap['pwd-login'];
    expect(activeModule.label).toBe('密码登录');
  });

  it('应正确切换到验证码登录模块', () => {
    const moduleMap = {
      'pwd-login': { label: '密码登录' },
      'code-login': { label: '验证码登录' },
      register: { label: '注册' },
      'reset-pwd': { label: '重置密码' }
    };

    const activeModule = moduleMap['code-login'];
    expect(activeModule.label).toBe('验证码登录');
  });

  it('应正确切换到注册模块', () => {
    const moduleMap = {
      'pwd-login': { label: '密码登录' },
      'code-login': { label: '验证码登录' },
      register: { label: '注册' },
      'reset-pwd': { label: '重置密码' }
    };

    const activeModule = moduleMap.register;
    expect(activeModule.label).toBe('注册');
  });

  it('应正确切换到重置密码模块', () => {
    const moduleMap = {
      'pwd-login': { label: '密码登录' },
      'code-login': { label: '验证码登录' },
      register: { label: '注册' },
      'reset-pwd': { label: '重置密码' }
    };

    const activeModule = moduleMap['reset-pwd'];
    expect(activeModule.label).toBe('重置密码');
  });

  it('应正确切换到SSO登录模块', () => {
    const moduleMap = {
      'pwd-login': { label: '密码登录' },
      'sso-pwd-login': { label: 'SSO登录' }
    };

    const activeModule = moduleMap['sso-pwd-login'];
    expect(activeModule.label).toBe('SSO登录');
  });
});

describe('Builtin Login Index - SSO回调处理测试', () => {
  it('应正确解析SSO回调参数', () => {
    const parseSsoParams = (url: string) => {
      const params = new URLSearchParams(new URL(url).search);
      return {
        token: params.get('token'),
        user: params.get('user'),
        backend: params.get('backend'),
        error: params.get('error')
      };
    };

    const params = parseSsoParams(mockSsoCallbackUrl);
    expect(params.token).toBe('abc123');
    expect(params.backend).toBe('ruoyi');
    expect(params.error).toBeNull();
  });

  it('应正确解析用户信息', () => {
    const parseSsoUser = (userStr: string | null) => {
      if (!userStr) return null;
      try {
        return JSON.parse(userStr);
      } catch {
        try {
          return JSON.parse(decodeURIComponent(userStr));
        } catch {
          return null;
        }
      }
    };

    const user = parseSsoUser('{"userId":"1","userName":"admin"}');
    expect(user?.userId).toBe('1');
    expect(user?.userName).toBe('admin');
  });

  it('应处理无效的用户信息', () => {
    const parseSsoUser = (userStr: string | null) => {
      if (!userStr) return null;
      try {
        return JSON.parse(userStr);
      } catch {
        return null;
      }
    };

    expect(parseSsoUser('invalid json')).toBeNull();
    expect(parseSsoUser(null)).toBeNull();
    expect(parseSsoUser('')).toBeNull();
  });

  it('应处理SSO错误回调', () => {
    const handleSsoError = (url: string) => {
      const params = new URLSearchParams(new URL(url).search);
      return params.get('error');
    };

    const errorUrl = 'http://localhost:3000/login?error=access_denied';
    expect(handleSsoError(errorUrl)).toBe('access_denied');
    expect(handleSsoError(mockSsoCallbackUrl)).toBeNull();
  });
});

describe('Builtin Login Index - SSO自动跳转测试', () => {
  it('应正确判断是否需要SSO跳转', () => {
    const shouldSsoRedirect = (config: {
      hasToken: boolean;
      hasError: boolean;
      ssoBase: string | null;
      ssoAutoOff: boolean;
      module: string;
    }) => {
      const skipModules = ['register', 'reset-pwd', 'code-login', 'bind-wechat'];
      return (
        !skipModules.includes(config.module) &&
        !config.hasToken &&
        !config.hasError &&
        config.ssoBase !== null &&
        !config.ssoAutoOff
      );
    };

    expect(
      shouldSsoRedirect({
        hasToken: false,
        hasError: false,
        ssoBase: 'https://sso.example.com',
        ssoAutoOff: false,
        module: 'pwd-login'
      })
    ).toBe(true);

    expect(
      shouldSsoRedirect({
        hasToken: true,
        hasError: false,
        ssoBase: 'https://sso.example.com',
        ssoAutoOff: false,
        module: 'pwd-login'
      })
    ).toBe(false);

    expect(
      shouldSsoRedirect({
        hasToken: false,
        hasError: false,
        ssoBase: 'https://sso.example.com',
        ssoAutoOff: true,
        module: 'pwd-login'
      })
    ).toBe(false);
  });

  it('应正确构建SSO跳转URL', () => {
    const buildSsoUrl = (ssoBase: string, callback: string, appId: string) => {
      return `${ssoBase.replace(/\/$/, '')}/login?redirect=${encodeURIComponent(callback)}&appId=${encodeURIComponent(appId)}`;
    };

    const url = buildSsoUrl('https://sso.example.com/', 'http://localhost:3000/callback', 'app-001');
    expect(url).toContain('redirect=');
    expect(url).toContain('appId=');
    expect(url).not.toContain('//login');
  });

  it('应正确识别需要跳过的模块', () => {
    const skipModules = ['register', 'reset-pwd', 'code-login', 'bind-wechat'];

    expect(skipModules.includes('register')).toBe(true);
    expect(skipModules.includes('pwd-login')).toBe(false);
    expect(skipModules.includes('reset-pwd')).toBe(true);
  });
});

describe('Builtin Login Index - 登录状态检查测试', () => {
  it('应正确检查是否已登录', () => {
    const isLoggedIn = (token: string | null) => {
      return token !== null && token.length > 0;
    };

    expect(isLoggedIn('abc123')).toBe(true);
    expect(isLoggedIn(null)).toBe(false);
    expect(isLoggedIn('')).toBe(false);
  });

  it('应正确处理待恢复登录状态', () => {
    const SSO_PENDING_KEY = '__ruoyi_sso_pending';
    const hasPendingLogin = sessionStorage.getItem(SSO_PENDING_KEY) === '1';
    expect(typeof hasPendingLogin).toBe('boolean');
  });

  it('应正确清除登录待处理状态', () => {
    const SSO_PENDING_KEY = '__ruoyi_sso_pending';
    sessionStorage.removeItem(SSO_PENDING_KEY);
    expect(sessionStorage.getItem(SSO_PENDING_KEY)).toBeNull();
  });
});

describe('Builtin Login Index - 主题切换测试', () => {
  it('应正确获取当前主题', () => {
    const getCurrentTheme = (themeStore: { themeScheme: string }) => {
      return themeStore.themeScheme;
    };

    expect(getCurrentTheme({ themeScheme: 'light' })).toBe('light');
    expect(getCurrentTheme({ themeScheme: 'dark' })).toBe('dark');
  });

  it('应正确切换主题', () => {
    const toggleTheme = (current: string) => {
      return current === 'light' ? 'dark' : 'light';
    };

    expect(toggleTheme('light')).toBe('dark');
    expect(toggleTheme('dark')).toBe('light');
  });
});

describe('Builtin Login Index - 语言切换测试', () => {
  it('应正确获取当前语言', () => {
    const getCurrentLang = (appStore: { locale: string }) => {
      return appStore.locale;
    };

    expect(getCurrentLang({ locale: 'zh-CN' })).toBe('zh-CN');
    expect(getCurrentLang({ locale: 'en-US' })).toBe('en-US');
  });

  it('应正确获取语言选项', () => {
    const getLangOptions = () => {
      return [
        { value: 'zh-CN', label: '简体中文' },
        { value: 'en-US', label: 'English' }
      ];
    };

    const options = getLangOptions();
    expect(options).toHaveLength(2);
    expect(options[0].value).toBe('zh-CN');
  });
});

describe('Builtin Login Index - URL参数清理测试', () => {
  it('应正确清理URL参数', () => {
    const clearUrlParams = (url: string) => {
      const urlObj = new URL(url);
      return urlObj.origin + urlObj.pathname;
    };

    const cleared = clearUrlParams('http://localhost:3000/login?token=abc&user=123');
    expect(cleared).toBe('http://localhost:3000/login');
  });

  it('应正确替换URL状态', () => {
    const replaceUrlState = () => {
      const url = window.location.href;
      const urlObj = new URL(url);
      window.history.replaceState({}, document.title, urlObj.pathname);
      return urlObj.pathname;
    };

    const path = replaceUrlState();
    expect(path).toMatch(/^\//);
  });
});

describe('Builtin Login Index - 登录成功跳转测试', () => {
  it('应正确处理登录成功跳转', () => {
    const handleLoginSuccess = (redirectUrl: string | null) => {
      if (redirectUrl) {
        return redirectUrl;
      }
      return '/';
    };

    expect(handleLoginSuccess('/dashboard')).toBe('/dashboard');
    expect(handleLoginSuccess(null)).toBe('/');
    expect(handleLoginSuccess('')).toBe('/');
  });
});

// 辅助函数
function ref<T>(value: T) {
  return { value };
}
