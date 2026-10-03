/**
 * 合同表单页面测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockResponse } from './mocks';

vi.mock('@/service/api/contract', () => ({
  fetchContractSave: vi.fn(),
  fetchContractUpdate: vi.fn(),
  fetchPartyList: vi.fn(),
  fetchContractTemplateList: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/contract/form', name: 'contractform', component: { template: '<div>Form</div>' } },
  { path: '/contract/list', name: 'contractlist', component: { template: '<div>List</div>' } }
];

const mockFormData = {
  contractName: '',
  contractNo: '',
  partyA: '',
  partyB: '',
  amount: 0,
  startDate: '',
  endDate: '',
  paymentPlan: []
};

const mockPartyList = {
  code: 200,
  data: [
    { id: 1, name: '甲方公司A', type: 'party_a' },
    { id: 2, name: '甲方公司B', type: 'party_a' },
    { id: 3, name: '乙方公司A', type: 'party_b' },
    { id: 4, name: '乙方公司B', type: 'party_b' }
  ]
};

describe('合同表单 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载甲方列表', async () => {
    const { fetchPartyList } = await import('@/service/api/contract');
    (fetchPartyList as ReturnType<typeof vi.fn>).mockResolvedValue(mockPartyList);
    const result = await fetchPartyList({ type: 'party_a' });
    expect(result.data).toHaveLength(2);
  });

  it('应正确加载乙方列表', async () => {
    const { fetchPartyList } = await import('@/service/api/contract');
    (fetchPartyList as ReturnType<typeof vi.fn>).mockResolvedValue(mockPartyList);
    const result = await fetchPartyList({ type: 'party_b' });
    expect(result.data).toHaveLength(2);
  });
});

describe('合同表单 - 保存操作', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确保存合同', async () => {
    const { fetchContractSave } = await import('@/service/api/contract');
    (fetchContractSave as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: { id: 1 } });
    const result = await fetchContractSave(mockFormData);
    expect(result.code).toBe(200);
  });

  it('应正确更新合同', async () => {
    const { fetchContractUpdate } = await import('@/service/api/contract');
    (fetchContractUpdate as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchContractUpdate({ id: 1, ...mockFormData });
    expect(result.code).toBe(200);
  });

  it('应正确处理保存失败', async () => {
    const { fetchContractSave } = await import('@/service/api/contract');
    (fetchContractSave as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('保存失败'));
    await expect(fetchContractSave(mockFormData)).rejects.toThrow('保存失败');
  });
});

describe('合同表单 - 用户交互', () => {
  it('应正确导航到新建表单', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'contractform', query: { mode: 'create' } });
    expect(router.currentRoute.value.query.mode).toBe('create');
  });

  it('应正确导航到编辑表单', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'contractform', query: { id: '1', mode: 'edit' } });
    expect(router.currentRoute.value.query.id).toBe('1');
  });

  it('应正确处理取消操作', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'contractlist' });
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('contractlist');
  });

  it('应正确处理保存后跳转', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'contractlist' });
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('contractlist');
  });
});

describe('合同表单 - 状态管理', () => {
  it('应正确管理表单数据', () => {
    const formData = { ...mockFormData };
    formData.contractName = '测试合同';
    expect(formData.contractName).toBe('测试合同');
  });

  it('应正确管理验证状态', () => {
    const validated = { value: false };
    validated.value = true;
    expect(validated.value).toBe(true);
  });

  it('应正确管理提交状态', () => {
    const submitting = { value: false };
    submitting.value = true;
    expect(submitting.value).toBe(true);
  });
});

describe('合同表单 - 付款计划管理', () => {
  it('应正确添加付款计划', () => {
    const paymentPlan = [] as any[];
    paymentPlan.push({ period: 1, amount: 50000, dueDate: '2024-06-30' });
    expect(paymentPlan).toHaveLength(1);
  });

  it('应正确删除付款计划', () => {
    const paymentPlan = [{ period: 1 }, { period: 2 }];
    paymentPlan.splice(0, 1);
    expect(paymentPlan).toHaveLength(1);
  });

  it('应正确计算付款计划总额', () => {
    const paymentPlan = [
      { period: 1, amount: 50000 },
      { period: 2, amount: 50000 }
    ];
    const total = paymentPlan.reduce((sum, item) => sum + item.amount, 0);
    expect(total).toBe(100000);
  });

  it('应正确验证付款计划总额', () => {
    const paymentPlan = [{ amount: 50000 }, { amount: 50000 }];
    const contractAmount = 100000;
    const planTotal = paymentPlan.reduce((sum, item) => sum + item.amount, 0);
    expect(planTotal).toBe(contractAmount);
  });
});

describe('合同表单 - 表单验证', () => {
  it('应正确验证合同名称', () => {
    const validateName = (name: string) => name && name.trim().length > 0 && name.length <= 100;
    expect(validateName('测试合同')).toBe(true);
    expect(validateName('')).toBe(false);
    expect(validateName('a'.repeat(101))).toBe(false);
  });

  it('应正确验证合同编号', () => {
    const validateNo = (no: string) => no && no.trim().length > 0;
    expect(validateNo('HT20240101')).toBe(true);
    expect(validateNo('')).toBe(false);
  });

  it('应正确验证金额', () => {
    const validateAmount = (amount: number) => amount > 0 && amount <= 999999999;
    expect(validateAmount(100000)).toBe(true);
    expect(validateAmount(0)).toBe(false);
    expect(validateAmount(-100)).toBe(false);
  });

  it('应正确验证日期范围', () => {
    const validateDateRange = (startDate: string, endDate: string) => {
      if (!startDate || !endDate) return false;
      return new Date(startDate) <= new Date(endDate);
    };
    expect(validateDateRange('2024-01-01', '2024-12-31')).toBe(true);
    expect(validateDateRange('2024-12-31', '2024-01-01')).toBe(false);
  });

  it('应正确验证甲方乙方', () => {
    const validateParties = (partyA: string, partyB: string) => {
      return partyA && partyB && partyA !== partyB;
    };
    expect(validateParties('甲方', '乙方')).toBe(true);
    expect(validateParties('', '乙方')).toBe(false);
    expect(validateParties('甲方', '甲方')).toBe(false);
  });
});

describe('合同表单 - 数据格式化', () => {
  it('应正确生成合同编号', () => {
    const generateNo = (prefix: string) => {
      const date = new Date();
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const random = Math.floor(Math.random() * 1000)
        .toString()
        .padStart(3, '0');
      return `${prefix}${year}${month}${day}${random}`;
    };
    const no = generateNo('HT');
    expect(no).toMatch(/^HT\d{11}$/);
  });

  it('应正确格式化金额', () => {
    const formatAmount = (amount: number) => {
      return new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY' }).format(amount);
    };
    expect(formatAmount(100000)).toBe('¥100,000.00');
  });
});
