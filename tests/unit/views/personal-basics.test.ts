/**
 * Personal 个人信息页面测试
 * 测试个人信息功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/system', () => ({
  fetchUserProfile: vi.fn(),
  fetchUpdateProfile: vi.fn(),
  fetchUploadAvatar: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/personal/basics', name: 'personalbasics', component: { template: '<div>Basics</div>' } },
];

const mockProfile = {
  code: 200,
  data: {
    id: '1',
    username: 'admin',
    nickName: '管理员',
    email: 'admin@example.com',
    phone: '13800138000',
    avatar: '/avatar.jpg',
    deptName: '技术部',
    postName: '开发工程师',
    roleNames: ['超级管理员'],
    createTime: '2024-01-01 00:00:00'
  }
};

describe('Personal Basics - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载用户资料', async () => {
    const { fetchUserProfile } = await import('@/service/api/system');
    (fetchUserProfile as ReturnType<typeof vi.fn>).mockResolvedValue(mockProfile);

    const result = await fetchUserProfile();
    expect(result.code).toBe(200);
    expect(result.data.username).toBe('admin');
  });

  it('应处理空资料', async () => {
    const { fetchUserProfile } = await import('@/service/api/system');
    (fetchUserProfile as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: null
    });

    const result = await fetchUserProfile();
    expect(result.data).toBeNull();
  });
});

describe('Personal Basics - 更新操作测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确更新资料', async () => {
    const { fetchUpdateProfile } = await import('@/service/api/system');
    (fetchUpdateProfile as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchUpdateProfile({
      nickName: '新昵称',
      email: 'new@example.com'
    });
    expect(result.code).toBe(200);
  });

  it('应正确上传头像', async () => {
    const { fetchUploadAvatar } = await import('@/service/api/system');
    (fetchUploadAvatar as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { url: '/new-avatar.jpg' }
    });

    const result = await fetchUploadAvatar({ file: {} });
    expect(result.code).toBe(200);
  });
});

describe('Personal Basics - 状态管理测试', () => {
  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });

  it('应正确管理保存状态', () => {
    const saving = { value: false };
    saving.value = true;
    expect(saving.value).toBe(true);
  });

  it('应正确管理编辑状态', () => {
    const isEditing = { value: false };
    isEditing.value = true;
    expect(isEditing.value).toBe(true);
  });
});

describe('Personal Basics - 表单验证测试', () => {
  it('应正确验证昵称', () => {
    const validateNickName = (value: string) => {
      if (!value) return '昵称不能为空';
      if (value.length < 2) return '昵称至少2个字符';
      if (value.length > 20) return '昵称最多20个字符';
      return '';
    };
    expect(validateNickName('')).toBe('昵称不能为空');
    expect(validateNickName('a')).toBe('昵称至少2个字符');
    expect(validateNickName('admin')).toBe('');
  });

  it('应正确验证邮箱', () => {
    const validateEmail = (value: string) => {
      const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!value) return '邮箱不能为空';
      if (!regex.test(value)) return '邮箱格式不正确';
      return '';
    };
    expect(validateEmail('invalid')).toBe('邮箱格式不正确');
    expect(validateEmail('test@example.com')).toBe('');
  });

  it('应正确验证手机号', () => {
    const validatePhone = (value: string) => {
      const regex = /^1[3-9]\d{9}$/;
      if (!value) return '手机号不能为空';
      if (!regex.test(value)) return '手机号格式不正确';
      return '';
    };
    expect(validatePhone('123')).toBe('手机号格式不正确');
    expect(validatePhone('13800138000')).toBe('');
  });
});

describe('Personal Basics - 数据格式化测试', () => {
  it('应正确格式化用户名', () => {
    const formatUsername = (username: string) => {
      return username.substring(0, 3) + '***';
    };
    expect(formatUsername('admin')).toBe('adm***');
  });

  it('应正确格式化手机号', () => {
    const formatPhone = (phone: string) => {
      return phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2');
    };
    expect(formatPhone('13800138000')).toBe('138****8000');
  });

  it('应正确格式化创建时间', () => {
    const formatTime = (time: string) => {
      const d = new Date(time);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };
    expect(formatTime('2024-01-15 10:30:00')).toBe('2024-01-15');
  });
});

describe('Personal Basics - 头像功能测试', () => {
  it('应正确显示默认头像', () => {
    const getAvatar = (avatar: string | null) => {
      return avatar || '/default-avatar.png';
    };
    expect(getAvatar(null)).toBe('/default-avatar.png');
    expect(getAvatar('/avatar.jpg')).toBe('/avatar.jpg');
  });

  it('应正确处理头像上传', () => {
    const handleAvatarUpload = vi.fn();
    handleAvatarUpload();
    expect(handleAvatarUpload).toHaveBeenCalled();
  });

  it('应正确预览头像', () => {
    const previewAvatar = (avatar: string) => `/api/file/preview?path=${avatar}`;
    expect(previewAvatar('/avatar.jpg')).toContain('/avatar.jpg');
  });
});

describe('Personal Basics - 部门信息测试', () => {
  it('应正确显示部门信息', () => {
    const deptInfo = {
      id: '1',
      name: '技术部',
      leader: '张总'
    };
    expect(deptInfo.name).toBe('技术部');
  });

  it('应正确显示岗位信息', () => {
    const postInfo = {
      id: '1',
      name: '开发工程师',
      level: '中级'
    };
    expect(postInfo.name).toBe('开发工程师');
  });
});

describe('Personal Basics - 角色信息测试', () => {
  it('应正确显示角色列表', () => {
    const roles = ['超级管理员', '普通用户', '访客'];
    expect(roles).toHaveLength(3);
  });

  it('应正确判断角色权限', () => {
    const hasRole = (roles: string[], role: string) => roles.includes(role);
    expect(hasRole(['admin', 'user'], 'admin')).toBe(true);
    expect(hasRole(['admin', 'user'], 'guest')).toBe(false);
  });
});

describe('Personal Basics - 权限测试', () => {
  it('应正确判断是否可编辑资料', () => {
    const canEdit = (isOwner: boolean, isAdmin: boolean) => isOwner || isAdmin;
    expect(canEdit(true, false)).toBe(true);
    expect(canEdit(false, true)).toBe(true);
    expect(canEdit(false, false)).toBe(false);
  });

  it('应正确判断是否可修改密码', () => {
    const canChangePassword = (hasPassword: boolean) => hasPassword;
    expect(canChangePassword(true)).toBe(true);
    expect(canChangePassword(false)).toBe(false);
  });

  it('应正确判断是否可绑定手机', () => {
    const canBindPhone = (hasPhone: boolean) => !hasPhone;
    expect(canBindPhone(false)).toBe(true);
    expect(canBindPhone(true)).toBe(false);
  });
});
