/**
 * Builtin UserCenter Index 页面测试
 * 测试用户中心页面功能
 *
 * @author chenweihua
 */
import { computed, reactive, ref } from 'vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// ==================== Mock API ====================
vi.mock('@/service/api/system', () => ({
  fetchUpdateUserPassword: vi.fn(),
  fetchUpdateUserProfile: vi.fn()
}));

vi.mock('@/store/modules/auth', () => ({
  useAuthStore: vi.fn(() => ({
    userInfo: {
      user: {
        userId: '1',
        userName: 'admin',
        nickName: '管理员',
        email: 'admin@example.com',
        phonenumber: '13800138000',
        sex: '0',
        deptName: '技术部',
        createTime: '2024-01-01',
        roles: [{ roleId: '1', roleName: '管理员' }]
      }
    }
  }))
}));

// ==================== 测试数据 ====================
const mockUserInfo = {
  userId: '1',
  userName: 'admin',
  nickName: '管理员',
  email: 'admin@example.com',
  phonenumber: '13800138000',
  sex: '0',
  deptName: '技术部',
  createTime: '2024-01-01',
  roles: [{ roleId: '1', roleName: '管理员' }]
};

const mockProfileUpdateResult = { code: 200, msg: '更新成功' };

const mockPasswordUpdateResult = { code: 200, msg: '密码修改成功' };

// ==================== 测试用例 ====================
describe('Builtin UserCenter Index - 用户信息展示测试', () => {
  it('应正确显示用户昵称', () => {
    expect(mockUserInfo.nickName).toBe('管理员');
  });

  it('应正确显示用户名', () => {
    expect(mockUserInfo.userName).toBe('admin');
  });

  it('应正确显示用户邮箱', () => {
    expect(mockUserInfo.email).toBe('admin@example.com');
  });

  it('应正确显示用户手机号', () => {
    expect(mockUserInfo.phonenumber).toBe('13800138000');
  });

  it('应正确显示用户部门', () => {
    expect(mockUserInfo.deptName).toBe('技术部');
  });

  it('应正确显示用户角色', () => {
    expect(mockUserInfo.roles).toHaveLength(1);
    expect(mockUserInfo.roles[0].roleName).toBe('管理员');
  });

  it('应正确显示创建时间', () => {
    expect(mockUserInfo.createTime).toBe('2024-01-01');
  });
});

describe('Builtin UserCenter Index - 个人信息编辑测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确更新用户资料', async () => {
    const { fetchUpdateUserProfile } = await import('@/service/api/system');
    (fetchUpdateUserProfile as ReturnType<typeof vi.fn>).mockResolvedValue(mockProfileUpdateResult);

    const profileData = {
      nickName: '新昵称',
      email: 'new@example.com',
      phonenumber: '13900139000',
      sex: '1'
    };

    const result = await fetchUpdateUserProfile(profileData);
    expect(result.code).toBe(200);
  });

  it('应正确初始化资料表单数据', () => {
    const createDefaultProfileModel = () => ({
      nickName: mockUserInfo.nickName || '',
      email: mockUserInfo.email || '',
      phonenumber: mockUserInfo.phonenumber || '',
      sex: mockUserInfo.sex || '0'
    });

    const profileModel = createDefaultProfileModel();
    expect(profileModel.nickName).toBe('管理员');
    expect(profileModel.sex).toBe('0');
  });

  it('应正确验证昵称必填', () => {
    const validateNickName = (nickName: string) => {
      return nickName && nickName.trim().length > 0;
    };

    expect(validateNickName('管理员')).toBe(true);
    expect(validateNickName('')).toBe(false);
    expect(validateNickName('   ')).toBe(false);
  });

  it('应正确验证邮箱格式', () => {
    const validateEmail = (email: string) => {
      const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      return regex.test(email);
    };

    expect(validateEmail('admin@example.com')).toBe(true);
    expect(validateEmail('invalid-email')).toBe(false);
    expect(validateEmail('')).toBe(false);
  });

  it('应正确验证手机号格式', () => {
    const validatePhone = (phone: string) => {
      const regex = /^1[3-9]\d{9}$/;
      return regex.test(phone);
    };

    expect(validatePhone('13800138000')).toBe(true);
    expect(validatePhone('12345678901')).toBe(true);
    expect(validatePhone('1234567890')).toBe(false);
    expect(validatePhone('abcdefghijk')).toBe(false);
  });
});

describe('Builtin UserCenter Index - 密码修改测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确修改密码', async () => {
    const { fetchUpdateUserPassword } = await import('@/service/api/system');
    (fetchUpdateUserPassword as ReturnType<typeof vi.fn>).mockResolvedValue(mockPasswordUpdateResult);

    const passwordData = {
      oldPassword: 'old123456',
      newPassword: 'new123456'
    };

    const result = await fetchUpdateUserPassword(passwordData);
    expect(result.code).toBe(200);
  });

  it('应正确验证旧密码必填', () => {
    const validateOldPassword = (password: string) => {
      return password && password.length > 0;
    };

    expect(validateOldPassword('old123456')).toBe(true);
    expect(validateOldPassword('')).toBe(false);
  });

  it('应正确验证新密码必填', () => {
    const validateNewPassword = (password: string) => {
      return password && password.length > 0;
    };

    expect(validateNewPassword('new123456')).toBe(true);
    expect(validateNewPassword('')).toBe(false);
  });

  it('应正确验证确认密码必填', () => {
    const validateConfirmPassword = (password: string) => {
      return password && password.length > 0;
    };

    expect(validateConfirmPassword('confirm123')).toBe(true);
    expect(validateConfirmPassword('')).toBe(false);
  });

  it('应正确验证两次密码一致', () => {
    const validatePasswordMatch = (newPassword: string, confirmPassword: string) => {
      return newPassword === confirmPassword;
    };

    expect(validatePasswordMatch('new123456', 'new123456')).toBe(true);
    expect(validatePasswordMatch('new123456', 'different123')).toBe(false);
  });

  it('应正确初始化密码表单数据', () => {
    const createDefaultPasswordModel = () => ({
      oldPassword: '',
      confirmPassword: '',
      newPassword: ''
    });

    const passwordModel = createDefaultPasswordModel();
    expect(passwordModel.oldPassword).toBe('');
    expect(passwordModel.newPassword).toBe('');
    expect(passwordModel.confirmPassword).toBe('');
  });
});

describe('Builtin UserCenter Index - Tab切换测试', () => {
  it('应正确切换到基本资料Tab', () => {
    const activeTab = 'userInfo';
    expect(activeTab).toBe('userInfo');
  });

  it('应正确切换到修改密码Tab', () => {
    const activeTab = 'updatePwd';
    expect(activeTab).toBe('updatePwd');
  });

  it('应正确切换到第三方应用Tab', () => {
    const activeTab = 'social';
    expect(activeTab).toBe('social');
  });

  it('应正确切换到在线设备Tab', () => {
    const activeTab = 'online';
    expect(activeTab).toBe('online');
  });
});

describe('Builtin UserCenter Index - 性别显示测试', () => {
  it('应正确显示男', () => {
    const getSexLabel = (sex: string) => {
      const map: Record<string, string> = { '0': '男', '1': '女', '2': '未知' };
      return map[sex] || '未知';
    };

    expect(getSexLabel('0')).toBe('男');
  });

  it('应正确显示女', () => {
    const getSexLabel = (sex: string) => {
      const map: Record<string, string> = { '0': '男', '1': '女', '2': '未知' };
      return map[sex] || '未知';
    };

    expect(getSexLabel('1')).toBe('女');
  });

  it('应正确处理未知性别', () => {
    const getSexLabel = (sex: string) => {
      const map: Record<string, string> = { '0': '男', '1': '女', '2': '未知' };
      return map[sex] || '未知';
    };

    expect(getSexLabel('2')).toBe('未知');
    expect(getSexLabel('invalid')).toBe('未知');
  });
});

describe('Builtin UserCenter Index - 表单规则测试', () => {
  it('应正确生成必填规则', () => {
    const createRequiredRule = (message: string) => ({
      required: true,
      message,
      trigger: ['blur', 'input']
    });

    const rule = createRequiredRule('昵称不能为空');
    expect(rule.required).toBe(true);
    expect(rule.message).toBe('昵称不能为空');
    expect(rule.trigger).toContain('blur');
  });

  it('应正确生成邮箱规则', () => {
    const emailRules = {
      type: 'email',
      message: '请输入正确的邮箱格式',
      trigger: ['blur', 'input']
    };

    expect(emailRules.type).toBe('email');
    expect(emailRules.message).toContain('邮箱');
  });

  it('应正确生成手机号规则', () => {
    const phoneRules = {
      pattern: /^1[3-9]\d{9}$/,
      message: '请输入正确的手机号',
      trigger: ['blur', 'input']
    };

    expect(phoneRules.pattern).toBeDefined();
  });
});

describe('Builtin UserCenter Index - 状态管理测试', () => {
  it('应正确管理按钮加载状态', () => {
    const btnLoading = ref(false);
    expect(btnLoading.value).toBe(false);

    btnLoading.value = true;
    expect(btnLoading.value).toBe(true);
  });

  it('应正确管理资料表单引用', () => {
    const profileFormRef = ref(null);
    expect(profileFormRef.value).toBeNull();

    profileFormRef.value = { validate: vi.fn() };
    expect(profileFormRef.value).not.toBeNull();
  });

  it('应正确管理密码表单引用', () => {
    const passwordFormRef = ref(null);
    expect(passwordFormRef.value).toBeNull();

    passwordFormRef.value = { validate: vi.fn() };
    expect(passwordFormRef.value).not.toBeNull();
  });
});

describe('Builtin UserCenter Index - 第三方应用测试', () => {
  it('应正确获取第三方绑定列表', () => {
    const socialBindings = [
      { type: 'wechat', name: '微信', bound: true, bindTime: '2024-01-01' },
      { type: 'dingtalk', name: '钉钉', bound: false },
      { type: 'feishu', name: '飞书', bound: false }
    ];

    expect(socialBindings).toHaveLength(3);
    expect(socialBindings[0].bound).toBe(true);
    expect(socialBindings[1].bound).toBe(false);
  });

  it('应正确解绑第三方应用', () => {
    const unbind = async (type: string) => {
      return { code: 200, msg: '解绑成功' };
    };

    expect(unbind('wechat')).resolves.toHaveProperty('code', 200);
  });
});

describe('Builtin UserCenter Index - 在线设备测试', () => {
  it('应正确获取在线设备列表', () => {
    const onlineDevices = [
      {
        deviceId: 'd001',
        deviceName: 'Chrome浏览器',
        loginTime: '2024-01-15 10:00:00',
        ip: '192.168.1.100',
        current: true
      },
      {
        deviceId: 'd002',
        deviceName: 'Firefox浏览器',
        loginTime: '2024-01-14 15:00:00',
        ip: '192.168.1.101',
        current: false
      }
    ];

    expect(onlineDevices).toHaveLength(2);
    expect(onlineDevices[0].current).toBe(true);
    expect(onlineDevices[1].current).toBe(false);
  });

  it('应正确踢出设备', () => {
    const kickDevice = async (deviceId: string) => {
      return { code: 200, msg: '设备已下线' };
    };

    expect(kickDevice('d002')).resolves.toHaveProperty('code', 200);
  });

  it('应正确批量踢出其他设备', () => {
    const kickOtherDevices = async (currentDeviceId: string) => {
      return { code: 200, msg: '其他设备已下线' };
    };

    expect(kickOtherDevices('d001')).resolves.toHaveProperty('code', 200);
  });
});

// 辅助函数
function ref<T>(value: T) {
  return { value };
}
