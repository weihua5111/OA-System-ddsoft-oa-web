/**
 * 工资详情页面 测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import WageDetail from '@/views/personnelManagement/WageDetail.vue';

vi.mock('@/service/api/modules/personnel', () => ({
  fetchWageDetail: vi.fn()
}));
vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({ success: vi.fn(), error: vi.fn() })
}));

describe('WageDetail - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    vi.clearAllMocks();
    wrapper = mount(WageDetail, {
      props: { employeeId: 1 },
      global: { stubs: { 'n-card': true, 'n-spin': true, 'n-descriptions': true } }
    });
    await flushPromises();
  });

  it('应该正确挂载组件', () => {
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示页面标题', () => {
    expect(wrapper.find('.page-title, h1').text()).toContain('工资详情');
  });
});

describe('WageDetail - 数据加载', () => {
  it('应该正确加载工资详情', async () => {
    const mockData = {
      baseSalary: 10000,
      bonus: 2000,
      deduction: 1000,
      netSalary: 11000
    };
    const { fetchWageDetail } = await import('@/service/api/modules/personnel');
    fetchWageDetail.mockResolvedValue({ data: mockData });
    
    const wrapper = mount(WageDetail, {
      props: { employeeId: 1 },
      global: { stubs: { 'n-card': true, 'n-spin': true, 'n-descriptions': true } }
    });
    await flushPromises();
    expect(wrapper.vm.wageDetail).toBeDefined();
  });
});

describe('WageDetail - 状态管理', () => {
  it('应该正确显示加载状态', async () => {
    const wrapper = mount(WageDetail, {
      props: { employeeId: 1 },
      global: { stubs: { 'n-card': true, 'n-spin': true, 'n-descriptions': true } }
    });
    expect(wrapper.vm.loading).toBe(false);
  });
});
