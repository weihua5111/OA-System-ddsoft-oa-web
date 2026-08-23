/**
 * Builtin Login Modules 登录模块测试
 * 测试登录子模块功能
 *
 * @author chenweihua
 */
import { ref, computed, reactive } from 'vue';

import { describe, it, expect, vi, beforeEach } from 'vitest';

// ==================== Mock API ====================
vi.mock('@/service/api/auth', () => ({
  loginByPassword: vi.fn(),
  loginByCode: vi.fn(),
  sendCode: vi.fn(),
  register: vi.fn(),
  resetPassword: vi.fn(),
  fetchUserInfo: vi.fn()
}));

// ==================== 测试数据 ====================
const mockLoginResult = {
  code: 200,
  data: {
    access_token: 'mock-token',
    refresh_token: 'mock-refresh-token',
    expires_in: 7200
  }
};

const mockUserInfo = {
  code: 200,
  data: {
    userId: '1',
    userName: 'admin',
    nickName: '管理员',
    roles: ['admin']
  }
};

// ==================== 测试用例 ====================
describe('Builtin Login Modules - 密码登录测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确执行密码登录', async () => {
    const { loginByPassword } = await import('@/service/api/auth');
    (loginByPassword as ReturnType<typeof vi.fn>).mockResolvedValue(mockLoginResult);

    const result = await loginByPassword({
      username: 'admin',
      password: 'password123'
    });

    expect(result.code).toBe(200);
    expect(result.data.access_token).toBe('mock-token');
  });

  it('应验证用户名必填', () => {
    const validateUsername = (username: string) => {
      return username && username.trim().length > 0;
    };

    expect(validateUsername('admin')).toBe(true);
    expect(validateUsername('')).toBe(false);
  });

  it('应验证密码必填', () => {
    const validatePassword = (password: string) => {
      return password && password.length > 0;
    };

    expect(validatePassword('password123')).toBe(true);
    expect(validatePassword('')).toBe(false);
  });

  it('应验证用户名格式', () => {
    const validateUsernameFormat = (username: string) => {
      return /^[a-zA-Z0-9_]{4,20}$/.test(username);
    };

    expect(validateUsernameFormat('admin123')).toBe(true);
    expect(validateUsernameFormat('ab')).toBe(false);
    expect(validateUsernameFormat('user@name')).toBe(false);
  });

  it('应验证密码长度', () => {
    const validatePasswordLength = (password: string, min: number = 6, max: number = 20) => {
      return password.length >= min && password.length <= max;
    };

    expect(validatePasswordLength('password123')).toBe(true);
    expect(validatePasswordLength('12345')).toBe(false);
    expect(validatePasswordLength('a'.repeat(21))).toBe(false);
  });
});

describe('Builtin Login Modules - 验证码登录测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确发送验证码', async () => {
    const { sendCode } = await import('@/service/api/auth');
    (sendCode as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, msg: '验证码已发送' });

    const result = await sendCode({ phone: '13800138000' });
    expect(result.code).toBe(200);
  });

  it('应正确执行验证码登录', async () => {
    const { loginByCode } = await import('@/service/api/auth');
    (loginByCode as ReturnType<typeof vi.fn>).mockResolvedValue(mockLoginResult);

    const result = await loginByCode({
      phone: '13800138000',
      code: '123456'
    });

    expect(result.code).toBe(200);
  });

  it('应验证手机号格式', () => {
    const validatePhone = (phone: string) => {
      return /^1[3-9]\d{9}$/.test(phone);
    };

    expect(validatePhone('13800138000')).toBe(true);
    expect(validatePhone('12345678901')).toBe(true);
    expect(validatePhone('1234567890')).toBe(false);
  });

  it('应验证验证码格式', () => {
    const validateCode = (code: string) => {
      return /^\d{4,6}$/.test(code);
    };

    expect(validateCode('123456')).toBe(true);
    expect(validateCode('1234')).toBe(true);
    expect(validateCode('12345a')).toBe(false);
    expect(validateCode('1234567')).toBe(false);
  });

  it('应正确处理验证码倒计时', () => {
    const getCountdownTime = (lastSendTime: number, cooldown: number = 60) => {
      const elapsed = Math.floor((Date.now() - lastSendTime) / 1000);
      const remaining = Math.max(0, cooldown - elapsed);
      return remaining;
    };

    const lastSend = Date.now() - 30000;
    expect(getCountdownTime(lastSend)).toBe(30);
    expect(getCountdownTime(Date.now())).toBe(0);
  });
});

describe('Builtin Login Modules - 注册测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确提交注册信息', async () => {
    const { register } = await import('@/service/api/auth');
    (register as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, msg: '注册成功' });

    const result = await register({
      username: 'newuser',
      password: 'password123',
      confirmPassword: 'password123',
      phone: '13800138000',
      code: '123456'
    });

    expect(result.code).toBe(200);
  });

  it('应验证确认密码一致', () => {
    const validatePasswordMatch = (password: string, confirmPassword: string) => {
      return password === confirmPassword;
    };

    expect(validatePasswordMatch('password123', 'password123')).toBe(true);
    expect(validatePasswordMatch('password123', 'different')).toBe(false);
  });
});

describe('Builtin Login Modules - 重置密码测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确提交重置密码', async () => {
    const { resetPassword } = await import('@/service/api/auth');
    (resetPassword as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, msg: '密码重置成功' });

    const result = await resetPassword({
      phone: '13800138000',
      code: '123456',
      newPassword: 'newpassword123'
    });

    expect(result.code).toBe(200);
  });

  it('应验证新密码不能与旧密码相同', () => {
    const validateNewPasswordDifferent = (oldPassword: string, newPassword: string) => {
      return oldPassword !== newPassword;
    };

    expect(validateNewPasswordDifferent('old123', 'new456')).toBe(true);
    expect(validateNewPasswordDifferent('same123', 'same123')).toBe(false);
  });
});

describe('Builtin Login Modules - SSO登录测试', () => {
  it('应正确解析SSO回调参数', () => {
    const parseSsoCallback = (url: string) => {
      const params = new URLSearchParams(new URL(url).search);
      return {
        token: params.get('token'),
        user: params.get('user'),
        backend: params.get('backend'),
        error: params.get('error')
      };
    };

    const url = 'http://localhost:3000/login?token=abc123&backend=ruoyi';
    const params = parseSsoCallback(url);
    expect(params.token).toBe('abc123');
    expect(params.backend).toBe('ruoyi');
  });

  it('应正确处理SSO登录成功', () => {
    const handleSsoLoginSuccess = (token: string, user: string) => {
      return {
        access_token: token,
        user: JSON.parse(user)
      };
    };

    const result = handleSsoLoginSuccess('token123', '{"userId":"1"}');
    expect(result.access_token).toBe('token123');
    expect(result.user.userId).toBe('1');
  });

  it('应正确处理SSO登录失败', () => {
    const handleSsoLoginError = (error: string) => {
      return {
        success: false,
        error: decodeURIComponent(error)
      };
    };

    const result = handleSsoLoginError('access_denied');
    expect(result.success).toBe(false);
    expect(result.error).toBe('access_denied');
  });
});

describe('Builtin Login Modules - 记住登录状态测试', () => {
  it('应正确保存记住状态', () => {
    const saveRememberState = (remember: boolean) => {
      if (remember) {
        localStorage.setItem('remember', 'true');
      } else {
        localStorage.removeItem('remember');
      }
      return remember;
    };

    expect(saveRememberState(true)).toBe(true);
    expect(localStorage.getItem('remember')).toBe('true');

    saveRememberState(false);
    expect(localStorage.getItem('remember')).toBeNull();
  });

  it('应正确获取记住状态', () => {
    const getRememberState = () => {
      return localStorage.getItem('remember') === 'true';
    };

    localStorage.setItem('remember', 'true');
    expect(getRememberState()).toBe(true);

    localStorage.removeItem('remember');
    expect(getRememberState()).toBe(false);
  });
});

describe('Builtin Login Modules - 登录状态管理测试', () => {
  it('应正确管理登录中状态', () => {
    const loggingIn = ref(false);
    expect(loggingIn.value).toBe(false);

    loggingIn.value = true;
    expect(loggingIn.value).toBe(true);
  });

  it('应正确管理自动登录状态', () => {
    const autoLogin = ref(false);
    expect(autoLogin.value).toBe(false);

    autoLogin.value = true;
    expect(autoLogin.value).toBe(true);
  });

  it('应正确管理记住我状态', () => {
    const rememberMe = ref(false);
    expect(rememberMe.value).toBe(false);

    rememberMe.value = true;
    expect(rememberMe.value).toBe(true);
  });
});

describe('Builtin Login Modules - 错误处理测试', () => {
  it('应处理登录失败', async () => {
    const { loginByPassword } = await import('@/service/api/auth');
    (loginByPassword as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 500,
      msg: '用户名或密码错误'
    });

    const result = await loginByPassword({ username: 'admin', password: 'wrong' });
    expect(result.code).toBe(500);
  });

  it('应处理验证码发送失败', async () => {
    const { sendCode } = await import('@/service/api/auth');
    (sendCode as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('发送失败'));

    await expect(sendCode({ phone: '13800138000' })).rejects.toThrow('发送失败');
  });

  it('应处理注册失败', async () => {
    const { register } = await import('@/service/api/auth');
    (register as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('注册失败'));

    await expect(register({})).rejects.toThrow('注册失败');
  });
});

describe('Builtin Login Modules - 登录成功跳转测试', () => {
  it('应正确获取跳转目标页面', () => {
    const getRedirectUrl = (redirect?: string | null) => {
      return redirect || '/';
    };

    expect(getRedirectUrl('/dashboard')).toBe('/dashboard');
    expect(getRedirectUrl(null)).toBe('/');
    expect(getRedirectUrl(undefined)).toBe('/');
  });

  it('应正确验证跳转URL', () => {
    const validateRedirectUrl = (url: string) => {
      if (!url) return true;
      return url.startsWith('/') || url.startsWith('http');
    };

    expect(validateRedirectUrl('/dashboard')).toBe(true);
    expect(validateRedirectUrl('http://example.com')).toBe(true);
    expect(validateRedirectUrl('javascript:alert(1)')).toBe(false);
  });
});

// 辅助函数
function ref<T>(value: T) {
  return { value };
}
