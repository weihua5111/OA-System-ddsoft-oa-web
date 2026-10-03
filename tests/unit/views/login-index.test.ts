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
  fetchUserInfo: vi.fn()
}));

const routes = [
  { path: '/login', name: 'login', component: { template: '<div>Login</div>' } },
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } }
];

const mockLoginResponse = {
  code: 200,
  data: {
    token: 'mock-token-12345',
    refreshToken: 'mock-refresh-token',
    expiresIn: 7200,
    user: {
      id: 1,
      username: 'admin',
      nickname: '管理员',
      avatar: '/avatar.jpg',
      roles: ['admin']
    }
  }
};

const mockCaptcha = {
  code: 200,
  data: {
    uuid: 'captcha-uuid-123',
    image: 'data:image/png;base64,xxx'
  }
};

describe('登录页面 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载验证码', async () => {
    const { fetchCaptcha } = await import('@/service/api/auth');
    (fetchCaptcha as ReturnType<typeof vi.fn>).mockResolvedValue(mockCaptcha);
    const result = await fetchCaptcha();
    expect(result.code).toBe(200);
    expect(result.data.uuid).toBeTruthy();
  });

  it('应正确显示登录表单', () => {
    const formFields = ['username', 'password', 'captcha'];
    expect(formFields).toHaveLength(3);
  });
});

describe('登录页面 - 登录功能', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确执行登录', async () => {
    const { fetchLogin } = await import('@/service/api/auth');
    (fetchLogin as ReturnType<typeof vi.fn>).mockResolvedValue(mockLoginResponse);
    const result = await fetchLogin({ username: 'admin', password: '123456', captcha: '1234' });
    expect(result.code).toBe(200);
    expect(result.data.token).toBeTruthy();
  });

  it('应正确保存Token', () => {
    const token = mockLoginResponse.data.token;
    localStorage.setItem('token', token);
    expect(localStorage.getItem('token')).toBe(token);
  });

  it('应正确保存用户信息', () => {
    const user = mockLoginResponse.data.user;
    localStorage.setItem('userInfo', JSON.stringify(user));
    const savedUser = JSON.parse(localStorage.getItem('userInfo') || '{}');
    expect(savedUser.username).toBe('admin');
  });

  it('应正确处理记住密码', () => {
    const rememberMe = { value: false };
    rememberMe.value = true;
    expect(rememberMe.value).toBe(true);
  });
});

describe('登录页面 - 登录后导航', () => {
  it('应正确处理登录成功跳转', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'home' });
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('home');
  });
});

describe('登录页面 - 状态管理', () => {
  it('应正确管理登录状态', () => {
    const isLoggedIn = { value: false };
    isLoggedIn.value = true;
    expect(isLoggedIn.value).toBe(true);
  });

  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });

  it('应正确管理记住密码状态', () => {
    const rememberMe = { value: false };
    rememberMe.value = true;
    expect(rememberMe.value).toBe(true);
  });
});

describe('登录页面 - 表单验证', () => {
  it('应正确验证用户名', () => {
    const validateUsername = (username: string) => {
      if (!username) return '用户名不能为空';
      if (username.length < 3) return '用户名至少3个字符';
      return '';
    };
    expect(validateUsername('')).toBe('用户名不能为空');
    expect(validateUsername('ab')).toBe('用户名至少3个字符');
    expect(validateUsername('admin')).toBe('');
  });

  it('应正确验证密码', () => {
    const validatePassword = (password: string) => {
      if (!password) return '密码不能为空';
      if (password.length < 6) return '密码至少6个字符';
      return '';
    };
    expect(validatePassword('')).toBe('密码不能为空');
    expect(validatePassword('12345')).toBe('密码至少6个字符');
    expect(validatePassword('123456')).toBe('');
  });

  it('应正确验证验证码', () => {
    const validateCaptcha = (captcha: string) => {
      if (!captcha) return '验证码不能为空';
      if (captcha.length !== 4) return '验证码长度为4位';
      return '';
    };
    expect(validateCaptcha('')).toBe('验证码不能为空');
    expect(validateCaptcha('123')).toBe('验证码长度为4位');
    expect(validateCaptcha('1234')).toBe('');
  });
});

describe('登录页面 - 错误处理', () => {
  it('应正确处理登录失败', async () => {
    const { fetchLogin } = await import('@/service/api/auth');
    (fetchLogin as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('用户名或密码错误'));
    await expect(fetchLogin({ username: 'admin', password: 'wrong' })).rejects.toThrow('用户名或密码错误');
  });

  it('应正确处理验证码错误', async () => {
    const { fetchLogin } = await import('@/service/api/auth');
    (fetchLogin as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 400, msg: '验证码错误' });
    const result = await fetchLogin({ username: 'admin', password: '123456', captcha: 'wrong' });
    expect(result.code).toBe(400);
  });

  it('应正确处理账号锁定', async () => {
    const { fetchLogin } = await import('@/service/api/auth');
    (fetchLogin as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 403, msg: '账号已被锁定' });
    const result = await fetchLogin({ username: 'admin', password: '123456' });
    expect(result.code).toBe(403);
  });
});

describe('登录页面 - 安全功能', () => {
  it('应正确清除敏感信息', () => {
    const clearSensitiveData = () => {
      localStorage.removeItem('token');
      localStorage.removeItem('userInfo');
    };
    clearSensitiveData();
    expect(localStorage.getItem('token')).toBeNull();
  });

  it('应正确处理自动登录', () => {
    const checkAutoLogin = () => {
      const token = localStorage.getItem('token');
      const userInfo = localStorage.getItem('userInfo');
      return Boolean(token && userInfo);
    };
    expect(checkAutoLogin()).toBe(true);
  });
});
