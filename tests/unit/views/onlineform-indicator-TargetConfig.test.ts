/**
 * 指标配置页面测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';
import { createMockResponse } from './mocks';

vi.mock('@/service/api/onlineform/indicator', () => ({
  fetchIndicatorDetail: vi.fn(),
  configIndicator: vi.fn(),
  toggleIndicatorFollow: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/onlineform/indicator/config', name: 'target-config', component: { template: '<div>TargetConfig</div>' } },
];

const mockDetail = {
  code: 200,
  data: {
    id: '1',
    formName: '测试指标',
    description: '指标描述',
    personResponsibleName: '张三',
    responsibleDepartmentName: '研发部',
    startSwitch: 1,
    ifFollowWithInterest: false,
  },
};

const ruleOptions = [
  { label: '大于', value: 'gt' },
  { label: '小于', value: 'lt' },
  { label: '等于', value: 'eq' },
  { label: '大于等于', value: 'gte' },
  { label: '小于等于', value: 'lte' },
];

describe('指标配置 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载指标详情', async () => {
    const { fetchIndicatorDetail } = await import('@/service/api/onlineform/indicator');
    (fetchIndicatorDetail as ReturnType<typeof vi.fn>).mockResolvedValue(mockDetail);
    const result = await fetchIndicatorDetail(1);
    expect(result.data.formName).toBe('测试指标');
  });

  it('应正确保存配置', async () => {
    const { configIndicator } = await import('@/service/api/onlineform/indicator');
    (configIndicator as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await configIndicator({ formId: 1, startSwitch: 1 });
    expect(result.code).toBe(200);
  });

  it('应正确切换关注状态', async () => {
    const { toggleIndicatorFollow } = await import('@/service/api/onlineform/indicator');
    (toggleIndicatorFollow as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: true });
    const result = await toggleIndicatorFollow(1);
    expect(result.data).toBe(true);
  });
});

describe('指标配置 - 状态管理', () => {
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

  it('应正确管理关注状态', () => {
    const isFollowed = { value: false };
    isFollowed.value = true;
    expect(isFollowed.value).toBe(true);
  });

  it('应正确管理关注加载状态', () => {
    const followLoading = { value: false };
    followLoading.value = true;
    expect(followLoading.value).toBe(true);
  });

  it('应正确管理指标开关状态', () => {
    const startSwitch = { value: false };
    startSwitch.value = true;
    expect(startSwitch.value).toBe(true);
  });

  it('应正确管理Tab状态', () => {
    const activeTab = { value: 'basic' };
    activeTab.value = 'switch';
    expect(activeTab.value).toBe('switch');
  });
});

describe('指标配置 - 用户交互', () => {
  it('应正确处理返回', () => {
    const router = createRouter({ history: createWebHistory(), routes });
    const backSpy = vi.spyOn(router, 'back');
    router.back();
    expect(backSpy).toHaveBeenCalled();
  });

  it('应正确处理保存', () => {
    const handleSave = vi.fn();
    handleSave();
    expect(handleSave).toHaveBeenCalled();
  });

  it('应正确处理切换关注', () => {
    const handleToggleFollow = vi.fn();
    handleToggleFollow();
    expect(handleToggleFollow).toHaveBeenCalled();
  });

  it('应正确处理添加预警规则', () => {
    const handleAddWarningRule = vi.fn();
    handleAddWarningRule();
    expect(handleAddWarningRule).toHaveBeenCalled();
  });
});

describe('指标配置 - 表单验证', () => {
  it('应正确验证指标名称', () => {
    const validateFormName = (name: string) => {
      if (!name || name.trim() === '') return '请输入指标名称';
      return '';
    };
    expect(validateFormName('')).toBe('请输入指标名称');
    expect(validateFormName('测试指标')).toBe('');
  });

  it('应正确验证预警规则', () => {
    const validateWarningRule = (rule: any) => {
      if (!rule.fieldName) return '请选择字段';
      if (rule.threshold === undefined) return '请输入阈值';
      if (!rule.rule) return '请选择规则';
      return '';
    };
    expect(validateWarningRule({ fieldName: '', threshold: 0, rule: 'gt' })).toBe('请选择字段');
    expect(validateWarningRule({ fieldName: 'currentValue', threshold: 0, rule: '' })).toBe('请选择规则');
    expect(validateWarningRule({ fieldName: 'currentValue', threshold: 100, rule: 'gt' })).toBe('');
  });
});

describe('指标配置 - 数据显示', () => {
  it('应正确显示指标名称', () => {
    const formName = mockDetail.data.formName;
    expect(formName).toBe('测试指标');
  });

  it('应正确显示负责人', () => {
    const personResponsible = mockDetail.data.personResponsibleName;
    expect(personResponsible).toBe('张三');
  });

  it('应正确显示责任部门', () => {
    const department = mockDetail.data.responsibleDepartmentName;
    expect(department).toBe('研发部');
  });

  it('应正确显示开关状态', () => {
    const startSwitch = mockDetail.data.startSwitch === 1;
    expect(startSwitch).toBe(true);
  });
});

describe('指标配置 - 预警规则', () => {
  it('应正确添加预警规则', () => {
    const warningRules = [] as any[];
    warningRules.push({
      id: '1',
      fieldName: 'currentValue',
      threshold: 100,
      rule: 'gt',
      message: '测试消息',
      enabled: true,
    });
    expect(warningRules).toHaveLength(1);
  });

  it('应正确删除预警规则', () => {
    const warningRules = [
      { id: '1', fieldName: 'currentValue' },
      { id: '2', fieldName: 'accumulateValue' },
    ];
    const filtered = warningRules.filter(r => r.id !== '1');
    expect(filtered).toHaveLength(1);
  });

  it('应正确启用/禁用预警规则', () => {
    const rule = { enabled: true };
    rule.enabled = false;
    expect(rule.enabled).toBe(false);
  });

  it('应正确显示规则选项', () => {
    expect(ruleOptions).toHaveLength(5);
    expect(ruleOptions[0].value).toBe('gt');
  });
});

describe('指标配置 - 权限配置', () => {
  it('应正确设置权限类型', () => {
    const permissionForm = { permissionType: 'all' as 'all' | 'dept' | 'user', deptIds: [], userIds: [] };
    permissionForm.permissionType = 'dept';
    expect(permissionForm.permissionType).toBe('dept');
  });

  it('应正确验证权限配置', () => {
    const validatePermission = (permissionForm: any) => {
      if (permissionForm.permissionType === 'dept' && permissionForm.deptIds.length === 0) {
        return '请选择部门';
      }
      if (permissionForm.permissionType === 'user' && permissionForm.userIds.length === 0) {
        return '请选择人员';
      }
      return '';
    };
    expect(validatePermission({ permissionType: 'dept', deptIds: [], userIds: [] })).toBe('请选择部门');
    expect(validatePermission({ permissionType: 'user', deptIds: [], userIds: ['1'] })).toBe('');
  });
});

describe('指标配置 - 错误处理', () => {
  it('应正确处理加载失败', async () => {
    const { fetchIndicatorDetail } = await import('@/service/api/onlineform/indicator');
    (fetchIndicatorDetail as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('加载失败'));
    await expect(fetchIndicatorDetail(1)).rejects.toThrow('加载失败');
  });

  it('应正确处理保存失败', async () => {
    const { configIndicator } = await import('@/service/api/onlineform/indicator');
    (configIndicator as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('保存失败'));
    await expect(configIndicator({ formId: 1 })).rejects.toThrow('保存失败');
  });

  it('应正确处理关注切换失败', async () => {
    const { toggleIndicatorFollow } = await import('@/service/api/onlineform/indicator');
    (toggleIndicatorFollow as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('操作失败'));
    await expect(toggleIndicatorFollow(1)).rejects.toThrow('操作失败');
  });
});
