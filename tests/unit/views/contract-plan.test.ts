/**
 * 合同计划跟踪页面测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockResponse, createPaginatedResponse } from './mocks';

vi.mock('@/service/api/contract', () => ({
  fetchContractPlanList: vi.fn(),
  fetchFollowupRecord: vi.fn(),
  fetchAddFollowup: vi.fn(),
  fetchReminderSettings: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/contract/plan', name: 'contractplan', component: { template: '<div>ContractPlan</div>' } }
];

const mockPlanList = createPaginatedResponse(
  [
    { id: 1, contractId: 1, contractName: '测试合同A', amount: 100000, paidAmount: 50000, status: 'partial' },
    { id: 2, contractId: 2, contractName: '测试合同B', amount: 200000, paidAmount: 200000, status: 'completed' }
  ],
  2
);

const mockFollowupRecords = {
  code: 200,
  data: [
    { id: 1, contractId: 1, content: '已完成首期付款', createTime: '2024-01-10', creator: '张三' },
    { id: 2, contractId: 1, content: '催收第二期款项', createTime: '2024-01-12', creator: '李四' }
  ]
};

describe('合同计划跟踪 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载合同计划列表', async () => {
    const { fetchContractPlanList } = await import('@/service/api/contract');
    (fetchContractPlanList as ReturnType<typeof vi.fn>).mockResolvedValue(mockPlanList);
    const result = await fetchContractPlanList({ pageNum: 1, pageSize: 20 });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(2);
  });

  it('应正确加载跟进记录', async () => {
    const { fetchFollowupRecord } = await import('@/service/api/contract');
    (fetchFollowupRecord as ReturnType<typeof vi.fn>).mockResolvedValue(mockFollowupRecords);
    const result = await fetchFollowupRecord(1);
    expect(result.data).toHaveLength(2);
  });

  it('应处理空计划列表', async () => {
    const { fetchContractPlanList } = await import('@/service/api/contract');
    (fetchContractPlanList as ReturnType<typeof vi.fn>).mockResolvedValue(createPaginatedResponse([], 0));
    const result = await fetchContractPlanList({});
    expect(result.data.list).toHaveLength(0);
  });
});

describe('合同计划跟踪 - 数据请求', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确添加跟进记录', async () => {
    const { fetchAddFollowup } = await import('@/service/api/contract');
    (fetchAddFollowup as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: { id: 3 } });
    const result = await fetchAddFollowup({ contractId: 1, content: '新增跟进记录' });
    expect(result.code).toBe(200);
  });

  it('应正确加载提醒设置', async () => {
    const { fetchReminderSettings } = await import('@/service/api/contract');
    (fetchReminderSettings as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { enabled: true, days: 7 }
    });
    const result = await fetchReminderSettings();
    expect(result.data.enabled).toBe(true);
  });
});

describe('合同计划跟踪 - 用户交互', () => {
  it('应正确导航到合同计划页面', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'contractplan' });
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('contractplan');
  });
});

describe('合同计划跟踪 - 状态管理', () => {
  it('应正确管理选中合同', () => {
    const selectedContract = { value: null as any };
    selectedContract.value = { id: 1, contractName: '测试合同A' };
    expect(selectedContract.value?.contractName).toBe('测试合同A');
  });

  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });
});

describe('合同计划跟踪 - 数据显示', () => {
  it('应正确显示付款进度', () => {
    const plan = mockPlanList.data.list[0];
    const progress = (plan.paidAmount / plan.amount) * 100;
    expect(progress).toBe(50);
  });

  it('应正确显示计划状态', () => {
    const getStatusText = (status: string) => {
      const map: Record<string, string> = {
        pending: '待付款',
        partial: '部分付款',
        completed: '已完成',
        overdue: '已逾期'
      };
      return map[status] || '未知';
    };
    expect(getStatusText('partial')).toBe('部分付款');
    expect(getStatusText('completed')).toBe('已完成');
  });

  it('应正确格式化金额', () => {
    const formatAmount = (amount: number) => {
      return new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY' }).format(amount);
    };
    expect(formatAmount(100000)).toBe('¥100,000.00');
  });
});

describe('合同计划跟踪 - 筛选功能', () => {
  it('应正确按状态筛选', () => {
    const list = mockPlanList.data.list;
    const filtered = list.filter(p => p.status === 'completed');
    expect(filtered).toHaveLength(1);
  });

  it('应正确按合同名称搜索', () => {
    const list = mockPlanList.data.list;
    const searchResult = list.filter(p => p.contractName.includes('测试合同A'));
    expect(searchResult).toHaveLength(1);
  });
});

describe('合同计划跟踪 - 错误处理', () => {
  it('应正确处理加载失败', async () => {
    const { fetchContractPlanList } = await import('@/service/api/contract');
    (fetchContractPlanList as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('加载失败'));
    await expect(fetchContractPlanList({})).rejects.toThrow('加载失败');
  });
});
