/**
 * 工资管理页面 测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import Wages from '@/views/personnelManagement/wages.vue';

vi.mock('@/service/api/modules/personnel', () => ({
  fetchWageList: vi.fn(),
  fetchWageStatistics: vi.fn()
}));
vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({ success: vi.fn(), error: vi.fn() })
}));

describe('Wages - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    vi.clearAllMocks();
    wrapper = mount(Wages, {
      global: { stubs: { 'n-card': true, 'n-spin': true, 'n-data-table': true } }
    });
    await flushPromises();
  });

  it('应该正确挂载组件', () => {
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示页面标题', () => {
    expect(wrapper.find('.page-title, h1').text()).toContain('工资管理');
  });
});

describe('Wages - 数据加载', () => {
  it('应该正确加载工资列表', async () => {
    const mockList = [
      { id: 1, employeeName: '张三', month: '2024-01', amount: 10000 },
      { id: 2, employeeName: '李四', month: '2024-01', amount: 12000 }
    ];
    const { fetchWageList } = await import('@/service/api/modules/personnel');
    fetchWageList.mockResolvedValue({ data: mockList });
    
    const wrapper = mount(Wages, {
      global: { stubs: { 'n-card': true, 'n-spin': true, 'n-data-table': true } }
    });
    await flushPromises();
    expect(wrapper.vm.wageList).toHaveLength(2);
  });
});

describe('Wages - 状态管理', () => {
  it('应该正确初始化分页', async () => {
    const wrapper = mount(Wages, {
      global: { stubs: { 'n-card': true, 'n-spin': true, 'n-data-table': true } }
    });
    await flushPromises();
    expect(wrapper.vm.pagination.page).toBe(1);
  });
});
