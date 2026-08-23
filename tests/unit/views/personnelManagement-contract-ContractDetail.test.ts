/**
 * 合同详情页面 测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import ContractDetail from '@/views/personnelManagement/contract/ContractDetail.vue';

vi.mock('@/service/api/modules/personnel', () => ({
  fetchContractDetail: vi.fn()
}));
vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({ success: vi.fn(), error: vi.fn() })
}));

describe('ContractDetail - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    vi.clearAllMocks();
    wrapper = mount(ContractDetail, {
      props: { contractId: 1 },
      global: { stubs: { 'n-card': true, 'n-spin': true, 'n-descriptions': true, 'n-button': true } }
    });
    await flushPromises();
  });

  it('应该正确挂载组件', () => {
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示页面标题', () => {
    expect(wrapper.find('.page-title, h1').text()).toContain('合同详情');
  });
});

describe('ContractDetail - 数据加载', () => {
  it('应该正确加载合同详情', async () => {
    const mockData = {
      employeeName: '张三',
      contractType: '全职',
      startDate: '2024-01-01',
      endDate: '2026-12-31',
      status: '有效'
    };
    const { fetchContractDetail } = await import('@/service/api/modules/personnel');
    fetchContractDetail.mockResolvedValue({ data: mockData });
    
    const wrapper = mount(ContractDetail, {
      props: { contractId: 1 },
      global: { stubs: { 'n-card': true, 'n-spin': true, 'n-descriptions': true, 'n-button': true } }
    });
    await flushPromises();
    expect(wrapper.vm.contractDetail).toBeDefined();
  });
});

describe('ContractDetail - 用户交互', () => {
  it('应该触发下载事件', async () => {
    const wrapper = mount(ContractDetail, {
      props: { contractId: 1 },
      global: { stubs: { 'n-card': true, 'n-spin': true, 'n-descriptions': true, 'n-button': true } }
    });
    await wrapper.find('button').trigger('click');
    expect(wrapper.emitted('download')).toBeTruthy();
  });
});
