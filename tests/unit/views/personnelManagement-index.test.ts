/**
 * 员工管理首页 测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import PersonnelManagementIndex from '@/views/personnelManagement/index.vue';

vi.mock('@/service/api/modules/personnel', () => ({
  fetchEmployeeList: vi.fn(),
  fetchStatistics: vi.fn()
}));
vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({ success: vi.fn(), error: vi.fn() })
}));

describe('PersonnelManagementIndex - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    vi.clearAllMocks();
    wrapper = mount(PersonnelManagementIndex, {
      global: { stubs: { 'n-layout': true, 'n-layout-content': true, 'n-tabs': true } }
    });
    await flushPromises();
  });

  it('应该正确挂载组件', () => {
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示页面标题', () => {
    expect(wrapper.find('.page-title, h1').exists()).toBe(true);
  });

  it('应该初始化加载状态', () => {
    expect(wrapper.vm.loading).toBe(false);
  });
});

describe('PersonnelManagementIndex - 数据加载', () => {
  it('应该正确加载统计数据', async () => {
    const mockStats = {
      total: 100,
      onJob: 80,
      probation: 10,
      resigned: 10
    };
    const { fetchStatistics } = await import('@/service/api/modules/personnel');
    fetchStatistics.mockResolvedValue({ data: mockStats });
    
    const wrapper = mount(PersonnelManagementIndex, {
      global: { stubs: { 'n-layout': true, 'n-layout-content': true, 'n-tabs': true } }
    });
    await flushPromises();
    expect(wrapper.vm.statistics).toBeDefined();
  });
});

describe('PersonnelManagementIndex - 状态管理', () => {
  it('应该正确切换Tab', async () => {
    const wrapper = mount(PersonnelManagementIndex, {
      global: { stubs: { 'n-layout': true, 'n-layout-content': true, 'n-tabs': true } }
    });
    await flushPromises();
    wrapper.vm.activeTab = 'archives';
    expect(wrapper.vm.activeTab).toBe('archives');
  });
});
