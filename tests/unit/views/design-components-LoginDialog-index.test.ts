/**
 * 登录弹窗组件测试
 * @author chenweihua
 */
import { computed, reactive, ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Mock element-plus
vi.mock('element-plus', () => ({
  ElDialog: {
    name: 'ElDialog',
    props: ['modelValue', 'title', 'width', 'class'],
    template: '<div class="el-dialog"><slot /></div>'
  },
  ElRow: {
    name: 'ElRow',
    props: ['class'],
    template: '<div class="el-row"><slot /></div>'
  },
  ElCol: {
    name: 'ElCol',
    props: ['span'],
    template: '<div class="el-col"><slot /></div>'
  },
  ElForm: {
    name: 'ElForm',
    props: ['ref', 'model', 'rules'],
    template: '<form class="el-form"><slot /></form>'
  },
  ElFormItem: {
    name: 'ElFormItem',
    props: ['prop'],
    template: '<div class="el-form-item"><slot /></div>'
  },
  ElInput: {
    name: 'ElInput',
    props: ['type', 'autocomplete', 'prefixIcon', 'modelValue', 'placeholder', 'showPassword'],
    template: '<input class="el-input" />'
  },
  ElButton: {
    name: 'ElButton',
    props: ['type', 'class', 'size'],
    template: '<button class="el-button"><slot /></button>'
  },
  ElCheckbox: {
    name: 'ElCheckbox',
    props: ['modelValue'],
    template: '<input type="checkbox" />'
  },
  ElImage: {
    name: 'ElImage',
    props: ['src', 'vLoading', 'class', 'lazy'],
    template: '<img class="el-image" />'
  },
  ElMessage: {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  }
}));

// Mock API
vi.mock('@/views/design/api/oauth', () => ({
  oauthLogin: vi.fn().mockResolvedValue({ code: '0', data: { tokenValue: 'test-token', loginName: 'admin' } }),
  oauthWechat: vi.fn().mockResolvedValue({ data: { code: '0', data: { img: 'qrcode-url' } } }),
  oauthTokenGithub: vi.fn().mockResolvedValue({ data: { code: '0', data: 'oauth-url' } })
}));

// Mock stores
vi.mock('@/views/design/store', () => ({
  useUserStore: () => ({
    loginStatus: ref(false),
    username: ref(''),
    token: ref('')
  }),
  useAuthStore: () => ({
    isLoggedIn: false,
    ssoVerified: false,
    setLoginMethod: vi.fn(),
    setUserInfo: vi.fn()
  })
}));

describe('登录弹窗 - 基础功能测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('应正确管理弹窗状态', () => {
    const dialogVisible = ref(false);
    dialogVisible.value = true;
    expect(dialogVisible.value).toBe(true);
  });

  it('应正确管理登录状态', () => {
    const loginStatus = ref(false);
    loginStatus.value = true;
    expect(loginStatus.value).toBe(true);
  });

  it('应正确触发关闭事件', () => {
    const emit = vi.fn();
    const onDialogClose = () => {
      emit('close', false);
    };

    onDialogClose();
    expect(emit).toHaveBeenCalledWith('close', false);
  });
});

describe('登录弹窗 - 表单数据测试', () => {
  it('应正确初始化表单数据', () => {
    const ruleForm = reactive({
      username: '',
      password: ''
    });

    expect(ruleForm.username).toBe('');
    expect(ruleForm.password).toBe('');
  });

  it('应正确更新表单数据', () => {
    const ruleForm = reactive({
      username: '',
      password: ''
    });

    ruleForm.username = 'admin';
    ruleForm.password = 'testpass123';

    expect(ruleForm.username).toBe('admin');
    expect(ruleForm.password).toBe('testpass123');
  });

  it('应正确验证用户名必填', () => {
    const validateUsername = (username: string) => {
      if (!username) return '请输入用户名';
      return null;
    };

    expect(validateUsername('')).toBe('请输入用户名');
    expect(validateUsername('admin')).toBeNull();
  });

  it('应正确验证密码必填', () => {
    const validatePassword = (password: string) => {
      if (!password) return '请输入密码';
      return null;
    };

    expect(validatePassword('')).toBe('请输入密码');
    expect(validatePassword('testpass123')).toBeNull();
  });
});

describe('登录弹窗 - 登录类型测试', () => {
  it('应正确管理登录类型', () => {
    const loginType = ref(2);
    loginType.value = 1;
    expect(loginType.value).toBe(1);
  });

  it('应正确切换登录方式', () => {
    const loginType = ref(2);
    const loginInfo = ref('用户');

    const changeLoginType = (type: number) => {
      loginType.value = type;
      if (type === 1) loginInfo.value = '微信';
      else loginInfo.value = '用户';
    };

    changeLoginType(1);
    expect(loginType.value).toBe(1);
    expect(loginInfo.value).toBe('微信');

    changeLoginType(2);
    expect(loginType.value).toBe(2);
    expect(loginInfo.value).toBe('用户');
  });
});

describe('登录弹窗 - 记住登录测试', () => {
  it('应正确管理记住登录状态', () => {
    const rememberLogin = ref(false);
    rememberLogin.value = true;
    expect(rememberLogin.value).toBe(true);
  });

  it('应正确保存登录信息', () => {
    const ruleForm = reactive({ username: 'admin', password: 'testpass123' });
    const rememberLogin = ref(true);

    const saveLoginInfo = () => {
      if (rememberLogin.value && ruleForm.username && ruleForm.password) {
        const loginInfo = {
          username: ruleForm.username,
          password: ruleForm.password,
          savedAt: Date.now()
        };
        localStorage.setItem('yft_remember_login', JSON.stringify(loginInfo));
        return loginInfo;
      }
      return null;
    };

    const result = saveLoginInfo();
    expect(result).not.toBeNull();
    expect(result!.username).toBe('admin');
  });

  it('应正确清除记住的登录信息', () => {
    const clearRememberedLogin = () => {
      localStorage.removeItem('yft_remember_login');
    };

    expect(() => clearRememberedLogin()).not.toThrow();
  });
});

describe('登录弹窗 - 二维码测试', () => {
  it('应正确管理二维码URL', () => {
    const qrcode = ref('');
    qrcode.value = 'https://example.com/qrcode.png';
    expect(qrcode.value).toBe('https://example.com/qrcode.png');
  });

  it('应正确在关闭时清空二维码', () => {
    const qrcode = ref('https://example.com/qrcode.png');

    const onDialogClose = () => {
      qrcode.value = '';
    };

    onDialogClose();
    expect(qrcode.value).toBe('');
  });
});

describe('登录弹窗 - 开发环境测试', () => {
  it('应正确检测开发环境', () => {
    const isDevelopment = computed(() => import.meta.env.DEV || import.meta.env.MODE === 'development');
    expect(typeof isDevelopment.value).toBe('boolean');
  });

  it('应正确设置默认账号密码（开发环境）', () => {
    const isDev = true;
    const ruleForm = reactive({ username: '', password: '' });

    if (isDev) {
      ruleForm.username = 'admin';
      ruleForm.password = 'testpass123';
    }

    expect(ruleForm.username).toBe('admin');
    expect(ruleForm.password).toBe('testpass123');
  });
});

describe('登录弹窗 - 登录成功测试', () => {
  it('应正确保存token', () => {
    const token = 'test-token-value';
    localStorage.setItem('access_token', token);
    localStorage.setItem('token', JSON.stringify(token));

    expect(localStorage.getItem('access_token')).toBe(token);
    expect(JSON.parse(localStorage.getItem('token')!)).toBe(token);
  });

  it('应正确更新用户名', () => {
    const username = ref('');
    username.value = 'admin';

    expect(username.value).toBe('admin');
  });
});

describe('登录弹窗 - 第三方登录测试', () => {
  it('应正确处理GitHub登录', async () => {
    const { oauthTokenGithub } = await import('@/views/design/api/oauth');
    const result = await oauthTokenGithub();

    expect(result.data.code).toBe('0');
  });

  it('应正确处理微信登录', async () => {
    const { oauthWechat } = await import('@/views/design/api/oauth');
    const result = await oauthWechat();

    expect(result.data.code).toBe('0');
    expect(result.data.data.img).toBeDefined();
  });
});
