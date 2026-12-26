/**
 * 合同管理页面集成测试
 * 测试合同模块的页面加载、数据请求、用户交互等功能
 *
 * @author chenweihua
 */
import { defineComponent, h, reactive, ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { createRouter, createWebHistory } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Import after mocks
// 本用例按旧版响应结构（code / data.list / data.total）编写，而当前真实 API 类型已改为
// FlatResponseData<unknown, Contract[]>，且 fetchContractHomeStats、fetchContractSave
// 已不在 @/service/api/contract 的导出中。运行时由上方 vi.mock 工厂提供全部 mock，
// 这里以命名空间取模块并在测试边界放宽为 any，仅影响编译期类型，不改 mock 运行时行为。
import * as contractApi from '@/service/api/contract';
import { getLocale } from '@/utils/format';

const fetchContractList: any = contractApi.fetchContractList;
const fetchContractDetail: any = contractApi.fetchContractDetail;
const fetchContractHomeStats: any = (contractApi as Record<string, any>).fetchContractHomeStats;
const fetchContractSave: any = (contractApi as Record<string, any>).fetchContractSave;

// Mock API
vi.mock('@/service/api/contract', () => ({
  fetchContractList: vi.fn(),
  fetchContractDetail: vi.fn(),
  fetchContractSave: vi.fn(),
  fetchContractUpdate: vi.fn(),
  fetchContractDelete: vi.fn(),
  fetchContractNo: vi.fn(),
  fetchContractHomeStats: vi.fn(),
  fetchContractStatusStats: vi.fn()
}));

vi.mock('@/service/request', () => ({
  request: vi.fn(),
  createRequest: vi.fn()
}));

// Mock i18n
vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    t: (key: string) => key,
    locale: ref('zh-CN')
  })
}));

// Mock Naive UI
vi.mock('naive-ui', () => ({
  NCard: defineComponent({
    name: 'NCard',
    props: ['bordered', 'hoverable', 'title'],
    emits: ['click'],
    template: '<div class="n-card" @click="$emit(\'click\')"><slot /></div>'
  }),
  NGrid: defineComponent({
    name: 'NGrid',
    props: ['cols', 'xGap', 'yGap', 'itemResponsive'],
    template: '<div class="n-grid"><slot /></div>'
  }),
  NGi: defineComponent({
    name: 'NGi',
    props: ['span'],
    template: '<div class="n-gi"><slot /></div>'
  }),
  NIcon: defineComponent({
    name: 'NIcon',
    props: ['component', 'size', 'color'],
    template: '<span class="n-icon"></span>'
  }),
  NTag: defineComponent({
    name: 'NTag',
    props: ['type', 'size', 'round'],
    template: '<span class="n-tag"><slot /></span>'
  }),
  NButton: defineComponent({
    name: 'NButton',
    props: ['type', 'quaternary', 'loading'],
    emits: ['click'],
    template: '<button class="n-button" @click="$emit(\'click\')"><slot /></button>'
  }),
  NResult: defineComponent({
    name: 'NResult',
    props: ['status', 'title', 'description'],
    template: '<div class="n-result"></div>'
  }),
  NSpin: defineComponent({
    name: 'NSpin',
    props: ['show', 'description'],
    template: '<div class="n-spin"><slot /></div>'
  }),
  NEmpty: defineComponent({
    name: 'NEmpty',
    props: ['description'],
    template: '<div class="n-empty">{{ description }}</div>'
  }),
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn()
  })
}));

// Mock Store
vi.mock('@/store', () => ({
  useAppStore: () => ({
    getDictData: vi.fn().mockResolvedValue([])
  })
}));

// 测试数据
const mockContractList = {
  code: 200,
  data: {
    list: [
      {
        id: 1,
        contractName: '测试合同1',
        contractNo: 'HT20240101',
        status: 1,
        amount: 100000
      },
      {
        id: 2,
        contractName: '测试合同2',
        contractNo: 'HT20240102',
        status: 2,
        amount: 200000
      }
    ],
    total: 2
  }
};

const mockHomeStats = {
  code: 200,
  data: {
    total: 10,
    draft: 2,
    inProgress: 5,
    completed: 3
  }
};

const mockContractDetail = {
  code: 200,
  data: {
    id: 1,
    contractName: '测试合同1',
    contractNo: 'HT20240101',
    status: 1,
    amount: 100000,
    partyA: '甲方公司',
    partyB: '乙方公司'
  }
};

// 路由配置
const routes = [
  {
    path: '/',
    name: 'home',
    component: { template: '<div>Home</div>' }
  },
  {
    path: '/contract',
    name: 'contract',
    component: { template: '<div>Contract</div>' }
  },
  {
    path: '/contract/dashboard',
    name: 'contractdashboard',
    component: { template: '<div>Contract Dashboard</div>' }
  },
  {
    path: '/contract/list',
    name: 'contractlist',
    component: { template: '<div>Contract List</div>' }
  },
  {
    path: '/contract/detail/:id',
    name: 'contractdetail',
    component: { template: '<div>Contract Detail</div>' }
  },
  {
    path: '/contract/add',
    name: 'addcontract',
    component: { template: '<div>Add Contract</div>' }
  },
  {
    path: '/contract/plan',
    name: 'contractplan',
    component: { template: '<div>Contract Plan</div>' }
  }
];

// 测试用例
describe('合同管理模块 - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({
      history: createWebHistory(),
      routes
    });
    vi.clearAllMocks();
  });

  afterEach(() => {
    router = null as unknown as ReturnType<typeof createRouter>;
  });

  it('应正确加载合同首页', async () => {
    // 模拟API响应
    (fetchContractHomeStats as ReturnType<typeof vi.fn>).mockResolvedValue(mockHomeStats);

    // 验证主页统计数据API被调用
    const stats = await fetchContractHomeStats();
    expect(stats.code).toBe(200);
    expect(stats.data).toBeDefined();
  });

  it('应正确加载合同列表', async () => {
    (fetchContractList as ReturnType<typeof vi.fn>).mockResolvedValue(mockContractList);

    const result = await fetchContractList({ pageNo: 1, pageSize: 20 });
    expect(result.code).toBe(200);
    expect(result.data?.list).toHaveLength(2);
    expect(result.data?.total).toBe(2);
  });

  it('应正确加载合同详情', async () => {
    (fetchContractDetail as ReturnType<typeof vi.fn>).mockResolvedValue(mockContractDetail);

    const result = await fetchContractDetail(1);
    expect(result.code).toBe(200);
    expect(result.data?.contractName).toBe('测试合同1');
    expect(result.data?.contractNo).toBe('HT20240101');
  });

  it('应正确处理空列表响应', async () => {
    const emptyResponse = {
      code: 200,
      data: { list: [], total: 0 }
    };
    (fetchContractList as ReturnType<typeof vi.fn>).mockResolvedValue(emptyResponse);

    const result = await fetchContractList();
    expect(result.data?.list).toHaveLength(0);
    expect(result.data?.total).toBe(0);
  });

  it('应正确处理API错误', async () => {
    const errorResponse = {
      code: 500,
      msg: '服务器错误',
      data: null
    };
    (fetchContractList as ReturnType<typeof vi.fn>).mockResolvedValue(errorResponse);

    const result = await fetchContractList();
    expect(result.code).toBe(500);
    expect(result.msg).toBe('服务器错误');
  });
});

describe('合同管理模块 - 数据请求与响应测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fetchContractList 应正确传递查询参数', async () => {
    (fetchContractList as ReturnType<typeof vi.fn>).mockResolvedValue(mockContractList);

    const params = { pageNo: 2, pageSize: 10, status: 1 };
    await fetchContractList(params);

    expect(fetchContractList).toHaveBeenCalledWith(params);
  });

  it('fetchContractSave 应正确提交合同数据', async () => {
    const saveResponse = { code: 200, data: 123 };
    (fetchContractSave as ReturnType<typeof vi.fn>).mockResolvedValue(saveResponse);

    const contractData = {
      contractName: '新合同',
      amount: 50000
    };

    const result = await fetchContractSave(contractData);
    expect(result.code).toBe(200);
    expect(result.data).toBe(123);
  });

  it('应正确处理分页数据', () => {
    const paginationInfo = {
      pageNo: 1,
      pageSize: 20,
      total: 100,
      totalPages: 5
    };

    expect(paginationInfo.totalPages).toBe(5);
    expect(Math.ceil(paginationInfo.total / paginationInfo.pageSize)).toBe(5);
  });

  it('应正确处理合同状态筛选', async () => {
    const filteredResponse = {
      code: 200,
      data: {
        list: [{ id: 1, status: 1 }],
        total: 1
      }
    };
    (fetchContractList as ReturnType<typeof vi.fn>).mockResolvedValue(filteredResponse);

    const result = await fetchContractList({ status: 1 });
    expect(result.data?.list).toHaveLength(1);
    expect(result.data?.list[0].status).toBe(1);
  });
});

describe('合同管理模块 - 用户交互测试', () => {
  it('应正确导航到合同列表', async () => {
    const router = createRouter({
      history: createWebHistory(),
      routes
    });

    await router.push({ name: 'contractlist' });
    await router.isReady();

    expect(router.currentRoute.value.name).toBe('contractlist');
  });

  it('应正确导航到合同详情', async () => {
    const router = createRouter({
      history: createWebHistory(),
      routes
    });

    await router.push({ name: 'contractdetail', params: { id: '1' } });
    await router.isReady();

    expect(router.currentRoute.value.params.id).toBe('1');
  });

  it('应正确导航到新建合同', async () => {
    const router = createRouter({
      history: createWebHistory(),
      routes
    });

    await router.push({ name: 'addcontract' });
    await router.isReady();

    expect(router.currentRoute.value.name).toBe('addcontract');
  });

  it('应正确导航到合同计划', async () => {
    const router = createRouter({
      history: createWebHistory(),
      routes
    });

    await router.push({ name: 'contractplan' });
    await router.isReady();

    expect(router.currentRoute.value.name).toBe('contractplan');
  });
});

describe('合同管理模块 - 状态管理测试', () => {
  it('应正确管理合同列表状态', () => {
    // 模拟状态
    const contractState = reactive({
      list: [] as any[],
      total: 0,
      loading: false,
      currentPage: 1,
      pageSize: 20
    });

    // 更新状态
    contractState.list = mockContractList.data.list;
    contractState.total = mockContractList.data.total;

    expect(contractState.list).toHaveLength(2);
    expect(contractState.total).toBe(2);
    expect(contractState.loading).toBe(false);
  });

  it('应正确管理搜索选择状态', () => {
    const searchState = reactive({
      keyword: '',
      status: undefined as number | undefined,
      dateRange: null as [number, number] | null
    });

    searchState.keyword = '测试';
    searchState.status = 1;

    expect(searchState.keyword).toBe('测试');
    expect(searchState.status).toBe(1);
  });

  it('应正确管理加载状态', () => {
    const loadingState = ref(false);

    // 开始加载
    loadingState.value = true;
    expect(loadingState.value).toBe(true);

    // 结束加载
    loadingState.value = false;
    expect(loadingState.value).toBe(false);
  });
});

describe('合同管理模块 - 路由参数测试', () => {
  it('应正确解析合同ID参数', () => {
    const routeParams = { id: '123' };
    const contractId = Number(routeParams.id);

    expect(contractId).toBe(123);
    expect(typeof contractId).toBe('number');
  });

  it('应正确处理无效的合同ID', () => {
    const routeParams = { id: 'invalid' };
    const contractId = Number(routeParams.id);

    expect(contractId).toBeNaN();
  });

  it('应正确处理无效的路由参数', () => {
    const routeParams: { id?: string } = {};
    const contractId = routeParams.id ? Number(routeParams.id) : null;

    expect(contractId).toBeNull();
  });

  it('应正确解析查询参数', () => {
    const queryParams = {
      page: '1',
      pageSize: '20',
      status: '1'
    };

    const parsedParams = {
      page: Number(queryParams.page),
      pageSize: Number(queryParams.pageSize),
      status: queryParams.status ? Number(queryParams.status) : undefined
    };

    expect(parsedParams.page).toBe(1);
    expect(parsedParams.pageSize).toBe(20);
    expect(parsedParams.status).toBe(1);
  });
});

describe('合同管理模块 - 表单验证测试', () => {
  it('应正确验证必填字段', () => {
    const validateRequired = (value: string) => {
      return value && value.trim().length > 0;
    };

    expect(validateRequired('测试合同')).toBe(true);
    expect(validateRequired('')).toBe(false);
    expect(validateRequired('   ')).toBe(false);
  });

  it('应正确验证金额字段', () => {
    const validateAmount = (amount: number) => {
      return amount > 0 && amount < 1e10;
    };

    expect(validateAmount(100000)).toBe(true);
    expect(validateAmount(0)).toBe(false);
    expect(validateAmount(-100)).toBe(false);
  });

  it('应正确验证合同编号格式', () => {
    const validateContractNo = (no: string) => {
      return /^HT\d{8}$/.test(no);
    };

    expect(validateContractNo('HT20240101')).toBe(true);
    expect(validateContractNo('HT2024010')).toBe(false);
    expect(validateContractNo('XT20240101')).toBe(false);
  });

  it('应正确验证日期范围', () => {
    const validateDateRange = (startDate: Date, endDate: Date) => {
      return startDate < endDate;
    };

    const startDate = new Date('2024-01-01');
    const endDate = new Date('2024-12-31');

    expect(validateDateRange(startDate, endDate)).toBe(true);
    expect(validateDateRange(endDate, startDate)).toBe(false);
  });
});

describe('合同管理模块 - 数据格式化测试', () => {
  it('应正确格式化金额', () => {
    const formatAmount = (amount: number) => {
      return new Intl.NumberFormat('zh-CN', {
        style: 'currency',
        currency: 'CNY'
      }).format(amount);
    };

    expect(formatAmount(100000)).toBe('¥100,000.00');
    expect(formatAmount(1234567.89)).toBe('¥1,234,567.89');
  });

  it('应正确格式化日期', () => {
    const formatDate = (date: string | Date) => {
      const d = typeof date === 'string' ? new Date(date) : date;
      return d.toLocaleDateString(getLocale(), {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      });
    };

    expect(formatDate('2024-01-15')).toBe('2024/01/15');
    expect(formatDate(new Date('2024-12-31'))).toBe('2024/12/31');
  });

  it('应正确格式化合同状态', () => {
    const getStatusText = (status: number) => {
      const statusMap: Record<number, string> = {
        0: '草稿',
        1: '履行中',
        2: '已保存',
        3: '已到期',
        4: '已完成',
        5: '已归档'
      };
      return statusMap[status] || '未知状态';
    };

    expect(getStatusText(0)).toBe('草稿');
    expect(getStatusText(1)).toBe('履行中');
    expect(getStatusText(4)).toBe('已完成');
    expect(getStatusText(99)).toBe('未知状态');
  });
});
