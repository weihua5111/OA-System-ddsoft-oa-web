/**
 * 合同详情查看 测试
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import ContractDetails from '@/views/personnelManagement/contract/ContractDetails.vue';

describe('ContractDetails - 页面加载', () => {
  let wrapper: any;

  const defaultProps = {
    contract: {
      employeeName: '张三',
      contractType: '全职',
      startDate: '2024-01-01',
      endDate: '2026-12-31'
    }
  };

  it('应该正确挂载组件', () => {
    wrapper = mount(ContractDetails, {
      props: defaultProps,
      global: { stubs: { 'n-descriptions': true, 'n-descriptions-item': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示合同信息', () => {
    wrapper = mount(ContractDetails, {
      props: defaultProps,
      global: { stubs: { 'n-descriptions': true, 'n-descriptions-item': true } }
    });
    expect(wrapper.find('.contract-info').exists()).toBe(true);
  });
});

describe('ContractDetails - 数据渲染', () => {
  it('应该显示员工姓名', () => {
    const wrapper = mount(ContractDetails, {
      props: {
        contract: {
          employeeName: '张三',
          contractType: '全职',
          startDate: '2024-01-01',
          endDate: '2026-12-31'
        }
      },
      global: { stubs: { 'n-descriptions': true, 'n-descriptions-item': true } }
    });
    expect(wrapper.text()).toContain('张三');
  });
});
