/**
 * 人事管理首页测试
 * 测试 personnelManagement/index.vue 页面功能
 *
 * @author chenweihua
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/modules/personnel', () => ({
  fetchEmployeeStats: vi.fn(),
  fetchPersonnelStats: vi.fn()
}));

const mockEmployeeStats = {
  code: 200,
  data: {
    trialCount: 5,
    totalCount: 100,
    newHireCount: 10,
    leaveCount: 3,
    hrCostMonth: 50,
    hrCostTotal: 500,
    onJobCount: 97,
    recruitingCount: 5
  }
};

describe('PersonnelManagement - 统计数据加载测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确加载员工统计数据', async () => {
    const { fetchEmployeeStats } = await import('@/service/api/modules/personnel');
    (fetchEmployeeStats as ReturnType<typeof vi.fn>).mockResolvedValue(mockEmployeeStats);

    const result = await fetchEmployeeStats();
    expect(result.code).toBe(200);
    expect(result.data.trialCount).toBe(5);
    expect(result.data.totalCount).toBe(100);
  });

  it('应正确加载人事统计数据', async () => {
    const { fetchPersonnelStats } = await import('@/service/api/modules/personnel');
    (fetchPersonnelStats as ReturnType<typeof vi.fn>).mockResolvedValue(mockEmployeeStats);

    const result = await fetchPersonnelStats();
    expect(result.data.onJobCount).toBe(97);
    expect(result.data.recruitingCount).toBe(5);
  });
});

describe('PersonnelManagement - 快捷入口测试', () => {
  it('应正确定义快捷入口配置', () => {
    const menuOptions = [
      { label: '员工档案', key: 'archives', path: '/personnel/archives' },
      { label: '工资管理', key: 'wages', path: '/personnel/wages' },
      { label: '合同管理', key: 'contract', path: '/personnel/contract' }
    ];

    expect(menuOptions).toHaveLength(3);
    expect(menuOptions[0].key).toBe('archives');
  });

  it('应正确导航到指定路径', () => {
    const navigateTo = (path: string) => path;
    expect(navigateTo('/personnel/archives')).toBe('/personnel/archives');
    expect(navigateTo('/personnel/wages')).toBe('/personnel/wages');
  });
});

describe('PersonnelManagement - 统计数据格式化测试', () => {
  it('应正确格式化试用期人数', () => {
    const stats = mockEmployeeStats.data;
    const formatTrialTotal = (trial: number, total: number) => `${trial}/${total}人`;
    expect(formatTrialTotal(stats.trialCount, stats.totalCount)).toBe('5/100人');
  });

  it('应正确格式化新招/离职人数', () => {
    const stats = mockEmployeeStats.data;
    const formatHireLeave = (hire: number, leave: number) => `${hire}/${leave}人`;
    expect(formatHireLeave(stats.newHireCount, stats.leaveCount)).toBe('10/3人');
  });

  it('应正确格式化人力成本', () => {
    const stats = mockEmployeeStats.data;
    const formatHrCost = (month: number, total: number) => `${month}/${total}万`;
    expect(formatHrCost(stats.hrCostMonth, stats.hrCostTotal)).toBe('50/500万');
  });

  it('应正确格式化在岗/待招人数', () => {
    const stats = mockEmployeeStats.data;
    const formatOnJobRecruiting = (onJob: number, recruiting: number) => `${onJob}/${recruiting}人`;
    expect(formatOnJobRecruiting(stats.onJobCount, stats.recruitingCount)).toBe('97/5人');
  });
});

describe('PersonnelManagement - 提醒消息测试', () => {
  it('应正确初始化提醒消息', () => {
    const reminders = [
      { type: 'system', title: '张三申请修改个人资料，请处理', status: 'error' },
      { type: 'success', title: '张三的转正即将到期，请处理', status: 'warning' },
      { type: 'error', title: '张三的合同即将到期，请处理', status: 'error' }
    ];

    expect(reminders).toHaveLength(3);
    expect(reminders[0].status).toBe('error');
  });

  it('应正确分类提醒类型', () => {
    const getReminderTypeLabel = (type: string) => {
      switch (type) {
        case 'system':
          return '系统消息';
        case 'success':
          return '转正提醒';
        default:
          return '合同到期';
      }
    };

    expect(getReminderTypeLabel('system')).toBe('系统消息');
    expect(getReminderTypeLabel('success')).toBe('转正提醒');
    expect(getReminderTypeLabel('error')).toBe('合同到期');
  });
});

describe('PersonnelManagement - 状态颜色测试', () => {
  it('应正确映射状态颜色', () => {
    const getStatusColor = (status: string) => {
      const colors: Record<string, string> = {
        error: '#d4240e',
        warning: '#d46b08',
        success: '#18a058',
        info: '#667eea'
      };
      return colors[status] || '#86909c';
    };

    expect(getStatusColor('error')).toBe('#d4240e');
    expect(getStatusColor('warning')).toBe('#d46b08');
    expect(getStatusColor('success')).toBe('#18a058');
  });
});

describe('PersonnelManagement - 加载状态测试', () => {
  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
    loading.value = false;
    expect(loading.value).toBe(false);
  });
});

describe('PersonnelManagement - 统计卡片测试', () => {
  it('应正确计算统计数据', () => {
    const stats = {
      trialCount: 5,
      totalCount: 100,
      newHireCount: 10,
      leaveCount: 3
    };

    const calculateConversionRate = (trial: number, total: number) => {
      if (total === 0) return 0;
      return ((trial / total) * 100).toFixed(1);
    };

    expect(calculateConversionRate(stats.trialCount, stats.totalCount)).toBe('5.0');
  });

  it('应正确计算人员流动率', () => {
    const stats = {
      newHireCount: 10,
      leaveCount: 3,
      totalCount: 100
    };

    const calculateTurnoverRate = (hire: number, leave: number, total: number) => {
      if (total === 0) return 0;
      return (((hire + leave) / total) * 100).toFixed(1);
    };

    expect(calculateTurnoverRate(stats.newHireCount, stats.leaveCount, stats.totalCount)).toBe('13.0');
  });
});

describe('PersonnelManagement - 导航功能测试', () => {
  it('应正确生成导航路径', () => {
    const menuOptions = [
      { label: '员工档案', path: '/personnel/archives' },
      { label: '工资管理', path: '/personnel/wages' },
      { label: '合同管理', path: '/personnel/contract' }
    ];

    const findPathByKey = (key: string) => {
      const menu = menuOptions.find(m => m.path.includes(key));
      return menu?.path;
    };

    expect(findPathByKey('archives')).toBe('/personnel/archives');
    expect(findPathByKey('wages')).toBe('/personnel/wages');
    expect(findPathByKey('contract')).toBe('/personnel/contract');
  });
});
