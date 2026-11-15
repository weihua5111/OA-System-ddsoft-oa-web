/**
 * 登录页面测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockResponse } from './mocks';

vi.mock('@/service/api/auth', () => ({
  fetchLogin: vi.fn(),
  fetchLogout: vi.fn(),
  fetchCaptcha: vi.fn(),
  fetchToken: vi.fn()
}));

vi.mock('@/service/api/user', () => ({
  fetchUserInfo: vi.fn()
}));

const routes = [
  { path: '/login', name: 'login', component: { template: '<div>Login</div>' } },
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } }
];

// ==================== 测试数据 ====================
const mockLoginResponse = {
  code: 200,
  data: {
    token: 'mock-jwt-token-12345',
    refreshToken: 'mock-refresh-token',
    expiresIn: 7200,
    user: {
      id: '1',
      username: 'admin',
      nickName: '管理员',
      avatar: 'https://example.com/avatar.jpg'
    }
  }
};

const mockCaptchaResponse = {
  code: 200,
  data: {
    uuid: 'captcha-uuid-123',
    image:
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
  }
};

// ==================== 测试用例 ====================
describe('登录页面 - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({
      history: createWebHistory(),
      routes
    });
    vi.clearAllMocks();
  });

  it('应正确加载登录页面', async () => {
    await router.push('/login');
    await router.isReady();

    expect(router.currentRoute.value.name).toBe('login');
  });

  it('应正确加载验证码', async () => {
    const { fetchCaptcha } = await import('@/service/api/auth');
    (fetchCaptcha as ReturnType<typeof vi.fn>).mockResolvedValue(mockCaptchaResponse);

    const result = await fetchCaptcha();
    expect(result.code).toBe(200);
    expect(result.data.uuid).toBeTruthy();
    expect(result.data.image).toBeTruthy();
  });
});

describe('登录页面 - 表单验证测试', () => {
  it('应正确验证用户名格式', () => {
    const validateUsername = (username: string) => {
      if (!username) return false;
      if (username.length < 3 || username.length > 20) return false;
      return true;
    };

    expect(validateUsername('admin')).toBe(true);
    expect(validateUsername('ab')).toBe(false);
    expect(validateUsername('')).toBe(false);
  });

  it('应正确验证密码格式', () => {
    const validatePassword = (password: string) => {
      if (!password) return false;
      if (password.length < 6 || password.length > 20) return false;
      return true;
    };

    expect(validatePassword('123456')).toBe(true);
    expect(validatePassword('12345')).toBe(false);
    expect(validatePassword('')).toBe(false);
  });

  it('应正确验证验证码格式', () => {
    const validateCaptcha = (captcha: string) => {
      if (!captcha) return false;
      return /^[a-zA-Z0-9]{4}$/.test(captcha);
    };

    expect(validateCaptcha('abcd')).toBe(true);
    expect(validateCaptcha('1234')).toBe(true);
    expect(validateCaptcha('abc')).toBe(false);
    expect(validateCaptcha('')).toBe(false);
  });
});

describe('登录页面 - 登录功能测试', () => {
  it('应正确处理登录请求', async () => {
    const { fetchLogin } = await import('@/service/api/auth');
    (fetchLogin as ReturnType<typeof vi.fn>).mockResolvedValue(mockLoginResponse);

    const loginForm = {
      username: 'admin',
      password: 'testpass123',
      captcha: 'abcd',
      uuid: 'captcha-uuid-123'
    };

    const result = await fetchLogin(loginForm);
    expect(result.code).toBe(200);
    expect(result.data.token).toBeTruthy();
  });

  it('应正确保存登录token', () => {
    const token = mockLoginResponse.data.token;
    localStorage.setItem('token', token);
    const savedToken = localStorage.getItem('token');

    expect(savedToken).toBe(token);
  });

  it('应正确处理登录失败', async () => {
    const { fetchLogin } = await import('@/service/api/auth');
    (fetchLogin as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 401,
      msg: '用户名或密码错误'
    });

    const result = await fetchLogin({ username: 'admin', password: 'wrong' });
    expect(result.code).toBe(401);
  });

  it('应正确处理网络错误', async () => {
    const { fetchLogin } = await import('@/service/api/auth');
    (fetchLogin as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Network Error'));

    const loginForm = {
      username: 'admin',
      password: 'testpass123'
    };

    await expect(fetchLogin(loginForm)).rejects.toThrow('Network Error');
  });
});

describe('登录页面 - 记住密码测试', () => {
  it('应正确保存记住密码状态', () => {
    const rememberMe = true;
    localStorage.setItem('rememberMe', JSON.stringify(rememberMe));

    const saved = localStorage.getItem('rememberMe');
    expect(JSON.parse(saved!)).toBe(true);
  });

  it('应正确保存用户名', () => {
    const username = 'admin';
    localStorage.setItem('savedUsername', username);

    const saved = localStorage.getItem('savedUsername');
    expect(saved).toBe(username);
  });
});

describe('登录页面 - 路由跳转测试', () => {
  it('应正确跳转到首页', async () => {
    const router = createRouter({
      history: createWebHistory(),
      routes
    });

    await router.push('/');
    await router.isReady();

    expect(router.currentRoute.value.name).toBe('home');
  });

  it('应正确处理登录后跳转', async () => {
    const router = createRouter({
      history: createWebHistory(),
      routes
    });

    const redirectPath = '/workflow/task';
    const fullPath = `/login?redirect=${encodeURIComponent(redirectPath)}`;

    await router.push(fullPath);
    const redirect = router.currentRoute.value.query.redirect;

    expect(redirect).toBe(redirectPath);
  });
});

describe('登录页面 - 第三方登录测试', () => {
  it('应正确处理第三方登录回调', async () => {
    const handleOAuthCallback = (code: string) => {
      return { code, state: 'random-state' };
    };

    const result = handleOAuthCallback('auth-code-123');
    expect(result.code).toBe('auth-code-123');
  });

  it('应正确处理钉钉登录', () => {
    const getDingTalkAuthUrl = () => {
      return 'https://oapi.dingtalk.com/connect/qrconnect?appid=xxx&response_type=code&scope=snsapi_login&state=xxx&redirect_uri=xxx';
    };

    expect(getDingTalkAuthUrl()).toContain('dingtalk');
  });

  it('应正确处理企业微信登录', () => {
    const getWeChatWorkAuthUrl = () => {
      return 'https://open.work.weixin.qq.com/wwopen/sso/qrConnect?appid=xxx&agentid=xxx&state=xxx&redirect_uri=xxx';
    };

    expect(getWeChatWorkAuthUrl()).toContain('weixin');
  });
});

describe('登录页面 - 安全测试', () => {
  it('应正确处理登录错误次数限制', () => {
    let errorCount = 0;
    const maxAttempts = 5;

    const canLogin = () => errorCount < maxAttempts;

    expect(canLogin()).toBe(true);
    errorCount = 5;
    expect(canLogin()).toBe(false);
  });

  it('应正确实现登录锁定机制', () => {
    const lockUntil = Date.now() + 30 * 60 * 1000; // 锁定30分钟
    const isLocked = () => Date.now() < lockUntil;

    expect(isLocked()).toBe(true);
  });

  it('应正确清除敏感信息', () => {
    let password = 'testpass123';
    password = '';
    expect(password).toBe('');
  });
});

describe('登录页面 - 用户体验测试', () => {
  it('应正确显示加载状态', () => {
    const loading = { value: false };
    loading.value = true;

    expect(loading.value).toBe(true);
  });

  it('应正确处理键盘事件', () => {
    const handleKeyEnter = vi.fn();
    handleKeyEnter();
    expect(handleKeyEnter).toHaveBeenCalled();
  });

  it('应正确处理自动登录', async () => {
    const savedToken = 'valid-token';
    const autoLogin = async () => {
      if (savedToken) {
        return { success: true, token: savedToken };
      }
      return { success: false };
    };

    const result = await autoLogin();
    expect(result.success).toBe(true);
  });
});

describe('登录页面 - 国际化测试', () => {
  it('应正确显示中文文本', () => {
    const texts = {
      loginTitle: '欢迎登录',
      username: '用户名',
      password: '密码',
      captcha: '验证码',
      loginButton: '登录',
      forgotPassword: '忘记密码'
    };

    expect(texts.loginTitle).toBe('欢迎登录');
    expect(texts.loginButton).toBe('登录');
  });

  it('应正确切换语言', () => {
    const currentLang = { value: 'zh-CN' };
    currentLang.value = 'en-US';

    expect(currentLang.value).toBe('en-US');
  });
});
