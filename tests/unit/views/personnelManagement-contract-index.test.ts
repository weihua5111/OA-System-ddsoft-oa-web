/**
 * 合同列表页面 测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import ContractIndex from '@/views/personnelManagement/contract/index.vue';

vi.mock('@/service/api/modules/personnel', () => ({
  fetchContractList: vi.fn()
}));
vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({ success: vi.fn(), error: vi.fn() })
}));

describe('ContractIndex - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    vi.clearAllMocks();
    wrapper = mount(ContractIndex, {
      global: { stubs: { 'n-card': true, 'n-spin': true, 'n-data-table': true } }
    });
    await flushPromises();
  });

  it('应该正确挂载组件', () => {
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示页面标题', () => {
    expect(wrapper.find('.page-title, h1').text()).toContain('合同管理');
  });
});

describe('ContractIndex - 数据加载', () => {
  it('应该正确加载合同列表', async () => {
    const mockList = [
      { id: 1, employeeName: '张三', contractType: '全职', status: '有效' },
      { id: 2, employeeName: '李四', contractType: '兼职', status: '到期' }
    ];
    const { fetchContractList } = await import('@/service/api/modules/personnel');
    fetchContractList.mockResolvedValue({ data: mockList });
    
    const wrapper = mount(ContractIndex, {
      global: { stubs: { 'n-card': true, 'n-spin': true, 'n-data-table': true } }
    });
    await flushPromises();
    expect(wrapper.vm.contractList).toHaveLength(2);
  });
});
