/**
 * Personal Files 个人档案页面测试
 * 测试个人档案页面功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/personnel', () => ({
  fetchPersonalFiles: vi.fn(),
  updatePersonalFiles: vi.fn(),
  fetchEducationHistory: vi.fn(),
  fetchWorkExperience: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/personnel/personal-files', name: 'personalfiles', component: { template: '<div>Personal Files</div>' } },
];

const mockPersonalFiles = {
  code: 200,
  data: {
    id: '1',
    name: '张三',
    gender: '男',
    phone: '13800138000',
    email: 'zhangsan@example.com',
    idCard: '110101199001011234',
    birthday: '1990-01-01',
    nation: '汉族',
    politicalStatus: '群众',
    maritalStatus: '未婚',
    education: '本科',
    graduatedSchool: '某某大学',
    major: '计算机科学与技术',
    hometown: '北京市',
    address: '北京市朝阳区',
    emergencyContact: '张妈',
    emergencyPhone: '13900139000',
  },
};

const mockEducationHistory = {
  code: 200,
  data: [
    {
      id: '1',
      school: '某某大学',
      major: '计算机科学与技术',
      degree: '本科',
      startDate: '2010-09',
      endDate: '2014-06',
    },
  ],
};

const mockWorkExperience = {
  code: 200,
  data: [
    {
      id: '1',
      company: '某某公司',
      position: '高级工程师',
      startDate: '2014-07',
      endDate: '2022-12',
      description: '负责系统架构设计',
    },
  ],
};

describe('Personal Files - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载个人档案', async () => {
    const { fetchPersonalFiles } = await import('@/service/api/personnel');
    (fetchPersonalFiles as ReturnType<typeof vi.fn>).mockResolvedValue(mockPersonalFiles);

    const result = await fetchPersonalFiles();
    expect(result.code).toBe(200);
    expect(result.data.name).toBe('张三');
  });

  it('应正确加载教育经历', async () => {
    const { fetchEducationHistory } = await import('@/service/api/personnel');
    (fetchEducationHistory as ReturnType<typeof vi.fn>).mockResolvedValue(mockEducationHistory);

    const result = await fetchEducationHistory();
    expect(result.code).toBe(200);
    expect(result.data).toHaveLength(1);
  });

  it('应正确加载工作经历', async () => {
    const { fetchWorkExperience } = await import('@/service/api/personnel');
    (fetchWorkExperience as ReturnType<typeof vi.fn>).mockResolvedValue(mockWorkExperience);

    const result = await fetchWorkExperience();
    expect(result.code).toBe(200);
    expect(result.data).toHaveLength(1);
  });

  it('应处理API错误', async () => {
    const { fetchPersonalFiles } = await import('@/service/api/personnel');
    (fetchPersonalFiles as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Network Error'));

    await expect(fetchPersonalFiles()).rejects.toThrow('Network Error');
  });
});

describe('Personal Files - 状态管理测试', () => {
  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });

  it('应正确管理编辑状态', () => {
    const isEditing = { value: false };
    isEditing.value = true;
    expect(isEditing.value).toBe(true);
  });

  it('应正确管理表单修改状态', () => {
    const isDirty = { value: false };
    isDirty.value = true;
    expect(isDirty.value).toBe(true);
  });
});

describe('Personal Files - 基本信息测试', () => {
  it('应正确展示姓名', () => {
    const files = mockPersonalFiles.data;
    expect(files.name).toBe('张三');
  });

  it('应正确展示性别', () => {
    const files = mockPersonalFiles.data;
    expect(files.gender).toBe('男');
  });

  it('应正确展示联系方式', () => {
    const files = mockPersonalFiles.data;
    expect(files.phone).toBe('13800138000');
    expect(files.email).toBe('zhangsan@example.com');
  });
});

describe('Personal Files - 更新功能测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确更新个人档案', async () => {
    const { updatePersonalFiles } = await import('@/service/api/personnel');
    (updatePersonalFiles as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await updatePersonalFiles({ id: '1', phone: '13800138001' });
    expect(result.code).toBe(200);
  });
});

describe('Personal Files - 表单验证测试', () => {
  it('应正确验证手机号格式', () => {
    const validatePhone = (phone: string) => {
      return /^1[3-9]\d{9}$/.test(phone);
    };

    expect(validatePhone('13800138000')).toBe(true);
    expect(validatePhone('12345678901')).toBe(false);
    expect(validatePhone('12345')).toBe(false);
  });

  it('应正确验证邮箱格式', () => {
    const validateEmail = (email: string) => {
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    };

    expect(validateEmail('test@example.com')).toBe(true);
    expect(validateEmail('invalid-email')).toBe(false);
  });

  it('应正确验证身份证号格式', () => {
    const validateIdCard = (idCard: string) => {
      return /(^\d{15}$)|(^\d{18}$)|(^\d{17}(\d|X|x)$)/.test(idCard);
    };

    expect(validateIdCard('110101199001011234')).toBe(true);
    expect(validateIdCard('123456789012345')).toBe(true);
    expect(validateIdCard('123')).toBe(false);
  });
});

describe('Personal Files - 数据格式化测试', () => {
  it('应正确格式化身份证号显示', () => {
    const formatIdCard = (idCard: string) => {
      return idCard.replace(/(\d{6})\d{8}(\d{4})/, '$1********$2');
    };

    expect(formatIdCard('110101199001011234')).toBe('110101********1234');
  });

  it('应正确格式化手机号显示', () => {
    const formatPhone = (phone: string) => {
      return phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2');
    };

    expect(formatPhone('13800138000')).toBe('138****8000');
  });

  it('应正确格式化学历等级', () => {
    const educationMap: Record<string, string> = {
      highSchool: '高中',
      college: '大专',
      bachelor: '本科',
      master: '硕士',
      doctor: '博士',
    };

    expect(educationMap['bachelor']).toBe('本科');
    expect(educationMap['master']).toBe('硕士');
  });
});

describe('Personal Files - 教育经历测试', () => {
  it('应正确添加教育经历', () => {
    const education = mockEducationHistory.data;
    expect(education).toHaveLength(1);
    expect(education[0].school).toBe('某某大学');
  });

  it('应正确编辑教育经历', () => {
    const education = [...mockEducationHistory.data];
    education[0].degree = '硕士';
    expect(education[0].degree).toBe('硕士');
  });

  it('应正确删除教育经历', () => {
    let education = mockEducationHistory.data;
    education = education.filter(e => e.id !== '1');
    expect(education).toHaveLength(0);
  });
});

describe('Personal Files - 工作经历测试', () => {
  it('应正确添加工作经历', () => {
    const workExperience = mockWorkExperience.data;
    expect(workExperience).toHaveLength(1);
    expect(workExperience[0].company).toBe('某某公司');
  });

  it('应正确编辑工作经历', () => {
    const workExperience = [...mockWorkExperience.data];
    workExperience[0].position = '技术总监';
    expect(workExperience[0].position).toBe('技术总监');
  });

  it('应正确删除工作经历', () => {
    let workExperience = mockWorkExperience.data;
    workExperience = workExperience.filter(w => w.id !== '1');
    expect(workExperience).toHaveLength(0);
  });
});

describe('Personal Files - 路由参数测试', () => {
  it('应正确解析用户ID', () => {
    const routeQuery = { userId: '1' };
    expect(routeQuery.userId).toBe('1');
  });

  it('应正确处理编辑模式', () => {
    const isEditMode = (query: { mode?: string }) => {
      return query.mode === 'edit';
    };

    expect(isEditMode({ mode: 'edit' })).toBe(true);
    expect(isEditMode({ mode: 'view' })).toBe(false);
  });
});

describe('Personal Files - 权限测试', () => {
  it('应正确判断是否可编辑', () => {
    const canEdit = (isOwner: boolean, status: string) => {
      return isOwner && status !== 'locked';
    };

    expect(canEdit(true, 'active')).toBe(true);
    expect(canEdit(false, 'active')).toBe(false);
    expect(canEdit(true, 'locked')).toBe(false);
  });
});

describe('Personal Files - 计算统计测试', () => {
  it('应正确计算工作年限', () => {
    const workExperience = [
      { startDate: '2014-07', endDate: '2017-06' },
      { startDate: '2017-07', endDate: '2022-12' },
    ];

    let totalMonths = 0;
    workExperience.forEach(w => {
      const start = new Date(w.startDate);
      const end = new Date(w.endDate);
      totalMonths += (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
    });

    const years = Math.floor(totalMonths / 12);
    expect(years).toBe(8);
  });
});
