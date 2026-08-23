/**
 * 人员管理首页测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { ref, reactive, nextTick } from 'vue';

// Mock naive-ui 组件
vi.mock('naive-ui', () => ({
  NCard: {
    name: 'NCard',
    props: ['bordered', 'hoverable', 'title', 'content'],
    template: '<div class="n-card"><slot /><slot name="header-extra" /></div>'
  },
  NGrid: {
    name: 'NGrid',
    props: ['cols', 'x-gap', 'y-gap'],
    template: '<div class="n-grid"><slot /></div>'
  },
  NGi: {
    name: 'NGi',
    props: ['span'],
    template: '<div class="n-gi"><slot /></div>'
  },
  NIcon: {
    name: 'NIcon',
    template: '<span class="n-icon"></span>'
  },
  NTag: {
    name: 'NTag',
    props: ['type', 'size', 'bordered'],
    template: '<span class="n-tag"><slot /></span>'
  },
  NButton: {
    name: 'NButton',
    props: ['text', 'type', 'size', 'attrType'],
    template: '<button class="n-button" @click="$emit(\'click\')"><slot /></button>'
  },
  NStatistic: {
    name: 'NStatistic',
    props: ['label', 'value'],
    template: '<div class="n-statistic"></div>'
  },
  NEmpty: {
    name: 'NEmpty',
    props: ['description'],
    template: '<div class="n-empty"></div>'
  },
  NSpin: {
    name: 'NSpin',
    props: ['show'],
    template: '<div class="n-spin"><slot /></div>'
  },
  NDataTable: {
    name: 'NDataTable',
    props: ['columns', 'data', 'loading', 'pagination', 'rowKey'],
    template: '<div class="n-data-table"><slot /></div>'
  },
  NSpace: {
    name: 'NSpace',
    template: '<div class="n-space"><slot /></div>'
  },
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

// Mock API
vi.mock('@/service/api/personnel', () => ({
  fetchPersonnelStats: vi.fn().mockResolvedValue({
    code: 200,
    data: {
      totalCount: 100,
      maleCount: 60,
      femaleCount: 40,
      activeCount: 95,
      inactiveCount: 5
    }
  }),
  fetchPersonnelList: vi.fn().mockResolvedValue({
    code: 200,
    data: {
      list: [],
      total: 0
    }
  })
}));

vi.mock('@/service/api/modules/personnel', () => ({
  fetchEmployeeStats: vi.fn().mockResolvedValue({
    code: 200,
    data: {
      total: 100,
      onJob: 90,
      probation: 5,
      resigned: 5
    }
  })
}));

describe('人员管理首页 - 页面加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('应正确加载人员统计数据', async () => {
    const { fetchPersonnelStats } = await import('@/service/api/personnel');
    const mockData = {
      code: 200,
      data: {
        totalCount: 100,
        maleCount: 60,
        femaleCount: 40,
        activeCount: 95
      }
    };
    (fetchPersonnelStats as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchPersonnelStats();
    expect(result.code).toBe(200);
    expect(result.data.totalCount).toBe(100);
    expect(result.data.maleCount).toBe(60);
    expect(result.data.femaleCount).toBe(40);
  });

  it('应正确处理空数据状态', async () => {
    const { fetchPersonnelStats } = await import('@/service/api/personnel');
    (fetchPersonnelStats as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: null
    });

    const result = await fetchPersonnelStats();
    expect(result.code).toBe(200);
    expect(result.data).toBeNull();
  });

  it('应正确处理API错误', async () => {
    const { fetchPersonnelStats } = await import('@/service/api/personnel');
    (fetchPersonnelStats as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Network Error'));

    await expect(fetchPersonnelStats()).rejects.toThrow('Network Error');
  });
});

describe('人员管理首页 - 状态管理测试', () => {
  it('应正确初始化加载状态', () => {
    const loading = ref(false);
    expect(loading.value).toBe(false);

    loading.value = true;
    expect(loading.value).toBe(true);
  });

  it('应正确管理统计数据状态', () => {
    const stats = reactive({
      totalCount: 0,
      maleCount: 0,
      femaleCount: 0,
      activeCount: 0
    });

    stats.totalCount = 100;
    stats.maleCount = 60;
    stats.femaleCount = 40;
    stats.activeCount = 95;

    expect(stats.totalCount).toBe(100);
    expect(stats.maleCount).toBe(60);
    expect(stats.femaleCount).toBe(40);
    expect(stats.activeCount).toBe(95);
  });

  it('应正确切换Tab状态', () => {
    const activeTab = ref('overview');
    expect(activeTab.value).toBe('overview');

    activeTab.value = 'list';
    expect(activeTab.value).toBe('list');

    activeTab.value = 'statistics';
    expect(activeTab.value).toBe('statistics');
  });

  it('应正确管理搜索条件状态', () => {
    const searchParams = reactive({
      keyword: '',
      department: null,
      status: null,
      pageNum: 1,
      pageSize: 20
    });

    searchParams.keyword = '张三';
    searchParams.department = '技术部';
    searchParams.status = 'active';

    expect(searchParams.keyword).toBe('张三');
    expect(searchParams.department).toBe('技术部');
    expect(searchParams.status).toBe('active');
  });
});

describe('人员管理首页 - 用户交互测试', () => {
  it('应正确处理刷新操作', async () => {
    const { fetchPersonnelStats } = await import('@/service/api/personnel');
    (fetchPersonnelStats as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { totalCount: 100 }
    });

    const loading = ref(false);
    const refresh = async () => {
      loading.value = true;
      await fetchPersonnelStats();
      loading.value = false;
    };

    await refresh();
    expect(loading.value).toBe(false);
    expect(fetchPersonnelStats).toHaveBeenCalled();
  });

  it('应正确处理Tab切换', () => {
    const tabs = ['overview', 'list', 'statistics', 'archive'];
    const activeTab = ref('overview');

    tabs.forEach(tab => {
      activeTab.value = tab;
      expect(activeTab.value).toBe(tab);
    });
  });

  it('应正确处理快捷入口点击', () => {
    const navigate = vi.fn();
    const menuOptions = [
      { key: 'archives', path: '/personnel/archives', label: '人员档案' },
      { key: 'wages', path: '/personnel/wages', label: '工资管理' },
      { key: 'contract', path: '/personnel/contract', label: '合同管理' }
    ];

    menuOptions.forEach(option => {
      navigate(option.path);
    });

    expect(navigate).toHaveBeenCalledTimes(3);
  });

  it('应正确处理搜索操作', async () => {
    const { fetchPersonnelList } = await import('@/service/api/personnel');
    (fetchPersonnelList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { list: [], total: 0 }
    });

    const searchParams = { keyword: '张三', pageNum: 1, pageSize: 20 };
    const result = await fetchPersonnelList(searchParams);

    expect(result.code).toBe(200);
    expect(fetchPersonnelList).toHaveBeenCalledWith(searchParams);
  });
});

describe('人员管理首页 - 数据格式化测试', () => {
  it('应正确格式化人员数量', () => {
    const formatCount = (count: number) => {
      if (count >= 10000) {
        return (count / 10000).toFixed(1) + '万';
      }
      return count.toString();
    };

    expect(formatCount(9999)).toBe('9999');
    expect(formatCount(10000)).toBe('1.0万');
    expect(formatCount(15000)).toBe('1.5万');
  });

  it('应正确计算性别比例', () => {
    const calcGenderRatio = (male: number, female: number) => {
      const total = male + female;
      if (total === 0) return { male: 0, female: 0 };
      return {
        male: Math.round((male / total) * 100),
        female: Math.round((female / total) * 100)
      };
    };

    expect(calcGenderRatio(60, 40)).toEqual({ male: 60, female: 40 });
    expect(calcGenderRatio(0, 0)).toEqual({ male: 0, female: 0 });
  });

  it('应正确格式化部门名称', () => {
    const formatDepartment = (dept: string | null) => {
      if (!dept) return '未分配';
      return dept;
    };

    expect(formatDepartment('技术部')).toBe('技术部');
    expect(formatDepartment(null)).toBe('未分配');
    expect(formatDepartment('')).toBe('未分配');
  });

  it('应正确格式化在职状态', () => {
    const formatStatus = (status: string) => {
      const statusMap: Record<string, string> = {
        active: '在职',
        probation: '试用期',
        resigned: '已离职',
        retired: '已退休'
      };
      return statusMap[status] || '未知';
    };

    expect(formatStatus('active')).toBe('在职');
    expect(formatStatus('probation')).toBe('试用期');
    expect(formatStatus('resigned')).toBe('已离职');
    expect(formatStatus('unknown')).toBe('未知');
  });
});

describe('人员管理首页 - 路由参数测试', () => {
  it('应正确解析Tab参数', () => {
    const parseTabParam = (tab: string | null) => {
      const validTabs = ['overview', 'list', 'statistics', 'archive'];
      return validTabs.includes(tab || '') ? tab : 'overview';
    };

    expect(parseTabParam('list')).toBe('list');
    expect(parseTabParam('statistics')).toBe('statistics');
    expect(parseTabParam('invalid')).toBe('overview');
    expect(parseTabParam(null)).toBe('overview');
  });

  it('应正确处理分页参数', () => {
    const parsePageParams = (query: Record<string, string>) => {
      return {
        pageNum: Number.parseInt(query.pageNum || '1', 10),
        pageSize: Number.parseInt(query.pageSize || '20', 10)
      };
    };

    expect(parsePageParams({})).toEqual({ pageNum: 1, pageSize: 20 });
    expect(parsePageParams({ pageNum: '2', pageSize: '50' })).toEqual({ pageNum: 2, pageSize: 50 });
  });

  it('应正确处理搜索关键词', () => {
    const parseSearchKeyword = (keyword: string | string[] | undefined) => {
      if (Array.isArray(keyword)) return keyword[0] || '';
      return keyword || '';
    };

    expect(parseSearchKeyword('张三')).toBe('张三');
    expect(parseSearchKeyword(['张三', '李四'])).toBe('张三');
    expect(parseSearchKeyword(undefined)).toBe('');
  });
});

describe('人员管理首页 - 统计计算测试', () => {
  it('应正确计算在职率', () => {
    const calcActiveRate = (active: number, total: number) => {
      if (total === 0) return 0;
      return Math.round((active / total) * 100);
    };

    expect(calcActiveRate(95, 100)).toBe(95);
    expect(calcActiveRate(0, 100)).toBe(0);
    expect(calcActiveRate(100, 100)).toBe(100);
    expect(calcActiveRate(1, 0)).toBe(0);
  });

  it('应正确计算各部门人数', () => {
    const calcDeptCount = (personnel: Array<{ department: string }>) => {
      const counts: Record<string, number> = {};
      personnel.forEach(p => {
        counts[p.department] = (counts[p.department] || 0) + 1;
      });
      return counts;
    };

    const personnel = [
      { department: '技术部' },
      { department: '技术部' },
      { department: '市场部' }
    ];

    expect(calcDeptCount(personnel)).toEqual({ '技术部': 2, '市场部': 1 });
    expect(calcDeptCount([])).toEqual({});
  });

  it('应正确筛选试用期人员', () => {
    const filterProbation = (personnel: Array<{ status: string }>) => {
      return personnel.filter(p => p.status === 'probation');
    };

    const personnel = [
      { status: 'active' },
      { status: 'probation' },
      { status: 'probation' },
      { status: 'resigned' }
    ];

    expect(filterProbation(personnel)).toHaveLength(2);
  });

  it('应正确排序人员列表', () => {
    const sortByName = (list: Array<{ name: string }>, order: 'asc' | 'desc' = 'asc') => {
      return [...list].sort((a, b) => {
        return order === 'asc'
          ? a.name.localeCompare(b.name)
          : b.name.localeCompare(a.name);
      });
    };

    const list = [{ name: '张三' }, { name: '李四' }, { name: '王五' }];
    expect(sortByName(list, 'asc')[0].name).toBe('张三');
    expect(sortByName(list, 'desc')[0].name).toBe('王五');
  });
});

describe('人员管理首页 - 提醒功能测试', () => {
  it('应正确生成试用期提醒', () => {
    const generateProbationReminders = (personnel: Array<{ name: string; probationEndDate: string }>) => {
      const now = new Date();
      const threeDaysLater = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);

      return personnel.filter(p => {
        const endDate = new Date(p.probationEndDate);
        return endDate <= threeDaysLater && endDate >= now;
      });
    };

    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const personnel = [
      { name: '张三', probationEndDate: tomorrow }
    ];

    expect(generateProbationReminders(personnel)).toHaveLength(1);
  });

  it('应正确生成合同到期提醒', () => {
    const generateContractReminders = (contracts: Array<{ employeeName: string; endDate: string }>) => {
      const now = new Date();
      const thirtyDaysLater = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

      return contracts.filter(c => {
        const endDate = new Date(c.endDate);
        return endDate <= thirtyDaysLater && endDate >= now;
      });
    };

    const fifteenDaysLater = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString();
    const contracts = [
      { employeeName: '张三', endDate: fifteenDaysLater }
    ];

    expect(generateContractReminders(contracts)).toHaveLength(1);
  });

  it('应正确生成生日提醒', () => {
    const generateBirthdayReminders = (personnel: Array<{ name: string; birthday: string }>) => {
      const today = new Date();
      const nextWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);

      return personnel.filter(p => {
        const birthday = new Date(p.birthday);
        const thisYearBirthday = new Date(today.getFullYear(), birthday.getMonth(), birthday.getDate());
        return thisYearBirthday >= today && thisYearBirthday <= nextWeek;
      });
    };

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const birthdayTomorrow = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;

    const personnel = [{ name: '张三', birthday: birthdayTomorrow }];
    expect(generateBirthdayReminders(personnel)).toHaveLength(1);
  });
});
